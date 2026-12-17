import { browser } from "wxt/browser";
import { captureEvent } from "@/lib/posthog";

const TRY_PAGE_HOSTS = new Set([
  "zhonglens.dev",
  "www.zhonglens.dev",
  "localhost",
  "127.0.0.1",
]);

export function isTryPage() {
  const normalizedPathname = window.location.pathname.replace(/\/$/, "");

  return (
    normalizedPathname === "/try" &&
    TRY_PAGE_HOSTS.has(window.location.hostname)
  );
}

export function postTryPageEvent(payload) {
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

// Share only the effective shortcut state with our tutorial. The page
// cannot change the user's preferences or initiate a scan.
export function registerTutorial(ctx) {
  if (!isTryPage()) return;
  async function reportState() {
    const settings = await browser.storage.sync.get([
      "shiftHoverEnabled",
      "dictionaryEnabled",
    ]);
    postTryPageEvent({
      type: "ZHONGLENS_SHIFT_STATE",
      enabled:
        settings.shiftHoverEnabled !== false &&
        settings.dictionaryEnabled !== false,
    });
  }

  function onSettingsChange(changes, area) {
    if (
      area === "sync" &&
      (changes.shiftHoverEnabled || changes.dictionaryEnabled)
    ) {
      void reportState();
    }
  }

  // Either the website or the extension can finish loading first.
  ctx.addEventListener(window, "message", (event) => {
    if (
      event.origin === window.location.origin &&
      event.source === window &&
      event.data?.type === "ZHONGLENS_TUTORIAL_READY"
    )
      void reportState();
  });
  chrome.storage.onChanged.addListener(onSettingsChange);
  ctx.onInvalidated(() =>
    chrome.storage.onChanged.removeListener(onSettingsChange),
  );
  void reportState();
}

let completed = false;

export function completeTutorial(quickLookup = false) {
  if (
    completed ||
    !isTryPage() ||
    !document.querySelector("[data-zhonglens-demo-target]")
  )
    return;
  completed = true;
  postTryPageEvent({ type: "ZHONGLENS_OCR_TEXT_HOVERED", quickLookup });
  browser.storage.sync.set({ hasCompletedOnboarding: true }).catch(() => {
    completed = false;
  });
  void captureEvent("onboarding_completed", { source: "try_page" });
}
