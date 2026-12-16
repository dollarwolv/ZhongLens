import { captureEvent } from "../../lib/posthog";
import { ensureActiveExperimentAssignments } from "../../lib/experiments";

const DEFAULT_CAPTION_TEXT_COLOR = "#f8fafc";
const WEBSITE_URL = (
  import.meta.env.VITE_WEBSITE_URL || "https://www.zhonglens.dev"
).replace(/\/$/, "");

async function ensureInstallTrackingState() {
  const syncStorage = await chrome.storage.sync.get("anonInstallId");
  if (!syncStorage["anonInstallId"]) {
    await chrome.storage.sync.set({
      ["anonInstallId"]: crypto.randomUUID(),
    });
  }

  await ensureActiveExperimentAssignments();
}

export function initGeneralHandlers() {
  void ensureInstallTrackingState();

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

    await chrome.storage.sync.set(defaultSettings);

    // Open the website tutorial.
    await chrome.tabs.create({
      url: `${WEBSITE_URL}/try?source=install`,
    });

    void captureEvent("installed");
  });
}
