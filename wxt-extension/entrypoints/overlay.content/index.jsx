import ReactDOM from "react-dom/client";
import Overlay from "./Overlay";
import QuickLookup from "./QuickLookup";
import { registerShiftHover } from "./shiftHover";
import "~/assets/tailwind.app.css";
import { registerOverlayShortcuts } from "../../lib/shortcuts";
import { captureEvent } from "@/lib/posthog";
import { getOcrAnalyticsProperties } from "@/lib/ocrAnalytics";

const OCR_POPOVER_ID = "zhonglens-ocr-overlay-popover";
const TRY_PAGE_HOSTS = new Set([
  "zhonglens.dev",
  "www.zhonglens.dev",
  "localhost",
  "127.0.0.1",
]);

function isTryPage() {
  const normalizedPathname = window.location.pathname.replace(/\/$/, "");

  return (
    normalizedPathname === "/try" &&
    TRY_PAGE_HOSTS.has(window.location.hostname)
  );
}

function postTryPageEvent(payload) {
  if (!isTryPage()) return;

  window.postMessage(
    {
      source: "zhonglens-extension",
      version: 1,
      ...payload,
    },
    window.location.origin,
  );
}

// Popovers use the browser top layer like modal dialogs, but they do not make
// the rest of the document inert. That keeps OCR text compatible with popup
// dictionary extensions while still beating high-z-index page chrome.
function removeOcrPopover() {
  const popover = document.getElementById(OCR_POPOVER_ID);

  if (popover?.matches(":popover-open")) {
    popover.hidePopover();
  }

  popover?.remove();
}

// Keeps WXT's shadow host in the top layer without giving it a viewport-sized
// hit-test box. The React overlay still uses fixed-position children.
function pinShadowHostToTopLeft(shadowHost) {
  shadowHost.style.setProperty("position", "fixed", "important");
  shadowHost.style.setProperty("top", "0", "important");
  shadowHost.style.setProperty("left", "0", "important");
  shadowHost.style.setProperty("width", "0", "important");
  shadowHost.style.setProperty("height", "0", "important");
  shadowHost.style.setProperty("display", "block", "important");
  shadowHost.style.setProperty("overflow", "visible", "important");
  shadowHost.style.setProperty("pointer-events", "none", "important");
  shadowHost.style.setProperty("z-index", "2147483647", "important");
}

async function captureOcrRequestedFromShortcut() {
  try {
    const properties = await getOcrAnalyticsProperties({
      trigger: "shortcut",
    });
    await captureEvent("ocr_requested", properties);
  } catch (error) {
    // Analytics should never break the shortcut itself.
    console.warn("Failed to capture ocr_requested from shortcut:", error);
  }
}

export default defineContentScript({
  matches: ["<all_urls>"],
  cssInjectionMode: "ui",
  async main(ctx) {
    let quickPoint = null;
    const ui = await createShadowRootUi(ctx, {
      name: "zhonglens-ocr-overlay",
      position: "inline",
      anchor: () => document.documentElement,
      append: (anchor, shadowHost) => {
        removeOcrPopover();
        pinShadowHostToTopLeft(shadowHost);

        const popover = document.createElement("div");
        popover.id = OCR_POPOVER_ID;
        popover.setAttribute("popover", "manual");
        Object.assign(popover.style, {
          position: "fixed",
          top: "0",
          left: "0",
          width: "0",
          height: "0",
          maxWidth: "none",
          maxHeight: "none",
          margin: "0",
          padding: "0",
          border: "0",
          background: "transparent",
          overflow: "visible",
          pointerEvents: "none",
        });

        popover.append(shadowHost);
        anchor.append(popover);

        try {
          popover.showPopover();
        } catch {
          // If the browser cannot open the popover, the overlay still works as
          // a normal fixed element; it just loses top-layer priority.
        }
      },
      onMount: (container, _shadow, shadowHost) => {
        pinShadowHostToTopLeft(shadowHost);

        const app = document.createElement("div");
        container.append(app);

        const root = ReactDOM.createRoot(app);
        root.render(
          quickPoint ? (
            <QuickLookup point={quickPoint} preview />
          ) : (
            <Overlay onClose={() => ui.remove()} />
          ),
        );
        return root;
      },
      onRemove: (root) => {
        quickPoint = null;
        root?.unmount();
        removeOcrPopover();
      },
    });

    // Fullscreen players can move above a previously opened popover.
    ctx.addEventListener(document, "fullscreenchange", () => {
      const popover = document.getElementById(OCR_POPOVER_ID);
      if (!popover?.isConnected) return;
      if (popover.matches(":popover-open")) popover.hidePopover();
      popover.showPopover();
    });

    await registerShiftHover(ctx, {
      busy: () => ui.mounted && !quickPoint,
      preview: (point) => {
        quickPoint = point;
        ui.mount();
      },
      open: (point) => {
        // Reuse the preview and scan at the latest cursor position.
        if (quickPoint) ui.mounted.render(<QuickLookup point={point} />);
      },
      close: () => {
        // Shift release must never close a regular Ctrl+O scan.
        if (quickPoint) ui.remove();
      },
    });

    await registerOverlayShortcuts({
      openSettingKey: "openOCRShortcut",
      closeSettingKey: "closeOCRShortcut",
      openFallback: ["ctrl", "o"],
      closeFallback: ["ctrl", "l"],
      onOpen: () => {
        if (!ui.mounted) {
          ui.mount();
          void captureOcrRequestedFromShortcut();
        }
      },
      onClose: () => {
        ui.remove();
      },
      ctx,
    });

    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === "ZHONGLENS_TRY_POPUP_OPENED") {
        postTryPageEvent({
          type: "ZHONGLENS_POPUP_OPENED",
        });
        sendResponse({ ok: true });
        return; // sync response
      }

      if (msg?.type === "TOGGLE_OCR_OVERLAY") {
        try {
          if (!ui.mounted) {
            ui.mount();
            postTryPageEvent({
              type: "ZHONGLENS_CAPTURE_TAB_CLICKED",
            });
            sendResponse({ ok: true, mounted: true });
          } else {
            ui.remove();
            sendResponse({ ok: true, mounted: false });
          }
        } catch (error) {
          sendResponse({ ok: false, error: String(error) });
        }
        return; // sync response
      }

      if (msg?.type === "GET_OCR_OVERLAY_STATE") {
        try {
          sendResponse({ ok: true, mounted: !!ui.mounted });
        } catch (error) {
          sendResponse({ ok: false, error: String(error) });
        }
        return; // sync response
      }
    });
  },
});
