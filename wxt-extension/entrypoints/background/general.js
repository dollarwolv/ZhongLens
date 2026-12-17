import { browser } from "wxt/browser";
import { captureEvent } from "@/lib/posthog";

const DEFAULT_CAPTION_TEXT_COLOR = "#f8fafc";
const WEBSITE_URL = (
  import.meta.env.VITE_WEBSITE_URL || "https://www.zhonglens.dev"
).replace(/\/$/, "");

export function initGeneralHandlers() {
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type !== "TOGGLE_CROP_OVERLAY_FROM_CONTENT") {
      return;
    }

    const tabId = sender.tab?.id;

    if (tabId == null) {
      sendResponse({ ok: false, error: "No sender tab found." });
      return;
    }

    chrome.tabs.sendMessage(tabId, { type: "TOGGLE_CROP_OVERLAY" }, (res) => {
      if (chrome.runtime.lastError) {
        sendResponse({
          ok: false,
          error: chrome.runtime.lastError.message,
        });
        return;
      }

      sendResponse(res);
    });

    return true;
  });

  chrome.runtime.onInstalled.addListener(async ({ reason }) => {
    // Keep existing crop, shortcut and appearance settings on updates.
    if (reason !== "install") return;

    const defaultSettings = {
      crop: false,
      cropXStart: 0,
      cropYStart: 0,
      cropXEnd: undefined,
      cropYEnd: undefined,
      captionBgEnabled: true,
      captionTextColor: DEFAULT_CAPTION_TEXT_COLOR,
      overlayToolbarHidden: false,
      openOCRShortcut: ["ctrl", "o"],
      closeOCRShortcut: ["ctrl", "l"],
      openCropShortcut: ["ctrl", "u"],
      closeCropShortcut: ["ctrl", "i"],
      hasPressedCaptureTabButton: false,
      hasCompletedOnboarding: false,
    };

    await browser.storage.sync.set(defaultSettings);

    // Open the website tutorial.
    await browser.tabs.create({
      url: `${WEBSITE_URL}/try?source=install`,
    });

    // Firefox users have not opted in when the extension is installed.
    if (!import.meta.env.FIREFOX) void captureEvent("installed");
  });
}
