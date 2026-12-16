import { useState, useEffect, useRef } from "react";
import { sendMessage } from "webext-bridge/content-script";
import { captureEvent } from "@/lib/posthog";
import { getRemainingCloudOcrUses } from "@/lib/cloudOcr";
import {
  getOcrAnalyticsProperties,
  getOcrFailureCode,
  NO_TEXT_FOUND_ERROR,
} from "@/lib/ocrAnalytics";
import {
  getExperimentVariant,
  OCR_MODE_PLACEMENT_EXPERIMENT,
  OCR_MODE_PLACEMENT_VARIANTS,
} from "@/lib/experiments";
import {
  OCR_TEXT_HOVER_END_EVENT,
  OCR_TEXT_HOVER_EVENT,
  removeLightDomTextLayer,
  renderLightDomTextLayer,
} from "./lightDomTextLayer";
import OverlayToolbar from "./OverlayToolbar";

const OVERLAY_CHROME_REVEAL_DELAY_MS = 50;
const TOOLBAR_AUTO_HIDE_DELAY_MS = 50;
const TOOLBAR_AUTO_SHOW_DELAY_MS = 100;
const TRY_PAGE_HOSTS = new Set([
  "zhonglens.dev",
  "www.zhonglens.dev",
  "localhost",
  "127.0.0.1",
]);
// The try page marks the demo frame so tutorial instructions are not OCR'd.
const TRY_PAGE_DEMO_TARGET_SELECTOR = "[data-zhonglens-demo-target]";

function isTryPage() {
  const normalizedPathname = window.location.pathname.replace(/\/$/, "");

  return (
    normalizedPathname === "/try" && TRY_PAGE_HOSTS.has(window.location.hostname)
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

function notifyTryPageOcrCompleted({ mode, textBlocksCount }) {
  postTryPageEvent({
    type: "ZHONGLENS_OCR_COMPLETED",
    processing_mode: mode,
    text_blocks_count: textBlocksCount,
  });
}

function notifyTryPageOcrTextHovered() {
  postTryPageEvent({
    type: "ZHONGLENS_OCR_TEXT_HOVERED",
  });
}

function waitForNextPaint() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
}

function getTryPageDemoCropOverride({ cssW, cssH }) {
  // Only the /try demo gets an automatic crop; normal pages use settings.
  if (!isTryPage()) {
    return null;
  }

  const target = document.querySelector(TRY_PAGE_DEMO_TARGET_SELECTOR);
  const rect = target?.getBoundingClientRect();

  if (!rect) {
    return null;
  }

  const visualViewport = window.visualViewport;
  const viewportOffsetX = visualViewport?.offsetLeft ?? 0;
  const viewportOffsetY = visualViewport?.offsetTop ?? 0;
  // Convert the target's viewport rect into the CSS-pixel crop coordinates
  // expected by the background OCR pipeline.
  const cropXStart = Math.max(0, Math.floor(rect.left - viewportOffsetX));
  const cropYStart = Math.max(0, Math.floor(rect.top - viewportOffsetY));
  const cropXEnd = Math.min(cssW, Math.ceil(rect.right - viewportOffsetX));
  const cropYEnd = Math.min(cssH, Math.ceil(rect.bottom - viewportOffsetY));

  if (cropXEnd - cropXStart < 20 || cropYEnd - cropYStart < 20) {
    return null;
  }

  return {
    cropXStart,
    cropYStart,
    cropXEnd,
    cropYEnd,
  };
}

export default ({ onClose }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState([]);
  const [scalingFactor, setScalingFactor] = useState(1);
  const [crop, setCrop] = useState(false);
  const [startX, setStartX] = useState(0);
  const [startY, setStartY] = useState(0);
  const [status, setStatus] = useState("Analyzing...");
  const [mode, setMode] = useState();
  const [settings, setSettings] = useState({});
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [overlayChromeVisible, setOverlayChromeVisible] = useState(false);
  const [toolbarAutoHidden, setToolbarAutoHidden] = useState(false);
  const overlayChromeTimerRef = useRef(null);
  const tryPageOnboardingCompletedRef = useRef(false);
  // The auto-hide refs keep delayed hover work predictable. React state drives
  // rendering, while these refs let timeout/event callbacks see the latest
  // timer, current state, and already-scheduled state without re-rendering.
  const toolbarAutoHideTimerRef = useRef(null);
  const toolbarAutoHiddenRef = useRef(false);
  const pendingToolbarAutoHiddenRef = useRef(null);

  async function getSettings() {
    const experimentVariant = await getExperimentVariant(
      OCR_MODE_PLACEMENT_EXPERIMENT,
    );
    const response = await chrome.storage.sync.get(null);
    setSettings({
      ...response,
      [OCR_MODE_PLACEMENT_EXPERIMENT.storageKey]: experimentVariant,
    });
    setMode(response.serverProcessingEnabled ? "Cloud OCR" : "Local OCR");
    return response;
  }

  async function getSubscriptionStatus() {
    try {
      const res = await sendMessage(
        "GET_SUBSCRIPTION_STATUS",
        { useCached: true },
        "background",
      );

      if (res?.ok) {
        setIsSubscribed(Boolean(res.userSubscribed));
      }
    } catch (error) {
      console.error("Failed to get subscription status:", error);
    }
  }

  async function screenshot() {
    // Start timing before the screenshot request so duration_ms covers the
    // whole OCR wait from the user's point of view.
    const startedAt = performance.now();
    setError("");
    setData([]);
    removeLightDomTextLayer();
    // A fresh scan should always start with visible toolbar chrome and no
    // leftover hover timer from the previous OCR result.
    window.clearTimeout(toolbarAutoHideTimerRef.current);
    pendingToolbarAutoHiddenRef.current = null;
    toolbarAutoHiddenRef.current = false;
    setToolbarAutoHidden(false);
    setOverlayChromeVisible(false);
    window.clearTimeout(overlayChromeTimerRef.current);
    await waitForNextPaint();
    overlayChromeTimerRef.current = window.setTimeout(() => {
      setOverlayChromeVisible(true);
    }, OVERLAY_CHROME_REVEAL_DELAY_MS);
    setLoading(true);
    const { cssW, cssH } = getViewportCssSize();
    // On /try, crop this one scan to the demo frame so changing instructions
    // never become part of the OCR result.
    const cropOverride = getTryPageDemoCropOverride({ cssW, cssH });
    setStatus("Processing image...");
    const res = await sendMessage(
      "CAPTURE_TAB",
      {
        cssW,
        cssH,
        cropOverride,
        disableCropAfterCapture: Boolean(cropOverride),
      },
      "background",
    );
    if (!res.ok) {
      const fullErrorCode = res?.error || "OCR failed.";
      const eventProperties = await getOcrAnalyticsProperties({
        response: res,
      });
      void captureEvent("ocr_failed", {
        ...eventProperties,
        duration_ms: Math.round(performance.now() - startedAt),
        error_code: getOcrFailureCode(
          fullErrorCode,
          eventProperties.processing_mode,
        ),
        full_error_code: fullErrorCode,
      });
      setError(fullErrorCode);
      setData([]);
      removeLightDomTextLayer();
      setLoading(false);
      setOverlayChromeVisible(true);
      window.clearTimeout(overlayChromeTimerRef.current);
      return;
    }
    setStatus("Untangling response...");
    const resultData = res?.result;
    const mode = res?.mode;

    let data = [];

    if (mode === "server_ocr") {
      data = resultData.rec_texts.map((text, index) => {
        return [text, resultData.rec_polys[index]];
      });
    } else if (mode === "local_ocr") {
      data = resultData;
    }

    // This event means OCR work actually started and returned a response.
    // Keep these property names aligned with ocr_requested for easy comparison.
    void captureEvent("ocr_started", {
      processing_mode: mode,
      crop_enabled: Boolean(res?.crop),
    });

    const eventProperties = await getOcrAnalyticsProperties({ response: res });
    if (data.length === 0) {
      void captureEvent("ocr_failed", {
        ...eventProperties,
        duration_ms: Math.round(performance.now() - startedAt),
        error_code: "no_text_found",
        full_error_code: NO_TEXT_FOUND_ERROR,
      });
      setError(NO_TEXT_FOUND_ERROR);
      setData([]);
      removeLightDomTextLayer();
      setLoading(false);
      setOverlayChromeVisible(true);
      window.clearTimeout(overlayChromeTimerRef.current);
      return;
    }

    void captureEvent("ocr_completed", {
      ...eventProperties,
      duration_ms: Math.round(performance.now() - startedAt),
      text_blocks_count: data.length,
    });
    setStartX(res?.startX);
    setStartY(res?.startY);
    setScalingFactor(res?.scalingFactor);
    setCrop(res?.crop);
    setData(data);
    setLoading(false);
    setOverlayChromeVisible(true);
    window.clearTimeout(overlayChromeTimerRef.current);
    notifyTryPageOcrCompleted({
      mode,
      textBlocksCount: data.length,
    });
  }

  async function updateOverlaySetting(updates) {
    setSettings((currentSettings) => ({
      ...currentSettings,
      ...updates,
    }));
    await chrome.storage.sync.set(updates);
  }

  async function toggleCropMode() {
    const newCrop = !cropModeEnabled;
    await updateOverlaySetting({ crop: newCrop });
    void captureEvent("crop_mode_toggled", { enabled: newCrop });

    if (newCrop && !selectedCropBox) {
      editCropRegion();
    }
  }

  async function toggleCloudOcrMode() {
    const newEnabled = !cloudOcrEnabled;
    await updateOverlaySetting({ serverProcessingEnabled: newEnabled });
    setMode(newEnabled ? "Cloud OCR" : "Local OCR");
    void captureEvent("cloud_ocr_toggled", { enabled: newEnabled });
  }

  async function updateOverlayToolbarHidden(hidden) {
    await updateOverlaySetting({ overlayToolbarHidden: hidden });
  }

  function editCropRegion() {
    chrome.runtime.sendMessage(
      { type: "TOGGLE_CROP_OVERLAY_FROM_CONTENT" },
      (res) => {
        if (chrome.runtime.lastError || !res?.ok) {
          console.error(
            chrome.runtime.lastError?.message ||
              res?.error ||
              "Failed to toggle crop overlay.",
          );
        }
      },
    );
  }

  async function scanAgain() {
    if (loading) {
      return;
    }

    await getSettings();
    await screenshot();
  }

  function getViewportCssSize() {
    const vv = window.visualViewport;
    return {
      cssW: Math.round(vv?.width ?? window.innerWidth),
      cssH: Math.round(vv?.height ?? window.innerHeight),
    };
  }

  useEffect(() => {
    void (async () => {
      await getSettings();
      await getSubscriptionStatus();
      await screenshot();
    })();

    return () => {
      window.clearTimeout(overlayChromeTimerRef.current);
      window.clearTimeout(toolbarAutoHideTimerRef.current);
      removeLightDomTextLayer();
    };
  }, []);

  useEffect(() => {
    const handleStorageChange = (changes, areaName) => {
      if (areaName !== "sync") {
        return;
      }

      setSettings((currentSettings) => {
        const nextSettings = { ...currentSettings };

        for (const [key, change] of Object.entries(changes)) {
          nextSettings[key] = change.newValue;
        }

        return nextSettings;
      });

      if (changes.serverProcessingEnabled) {
        setMode(
          changes.serverProcessingEnabled.newValue ? "Cloud OCR" : "Local OCR",
        );
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  useEffect(() => {
    const updateToolbarAutoHiddenAfterDelay = (nextAutoHidden) => {
      // If the toolbar is already in the requested state, cancel any stale
      // pending timer and leave the UI alone.
      if (nextAutoHidden === toolbarAutoHiddenRef.current) {
        window.clearTimeout(toolbarAutoHideTimerRef.current);
        pendingToolbarAutoHiddenRef.current = null;
        return;
      }

      // Mousemove fires repeatedly over the same OCR span. If we already have
      // the same hide/show action queued, do not restart the delay.
      if (nextAutoHidden === pendingToolbarAutoHiddenRef.current) {
        return;
      }

      // A new requested state replaces the previous pending state. For example,
      // leaving text before the hide timer fires cancels the hide and queues a
      // show instead.
      window.clearTimeout(toolbarAutoHideTimerRef.current);
      pendingToolbarAutoHiddenRef.current = nextAutoHidden;
      toolbarAutoHideTimerRef.current = window.setTimeout(
        () => {
          // The timer has now become the real rendered state.
          pendingToolbarAutoHiddenRef.current = null;
          toolbarAutoHiddenRef.current = nextAutoHidden;
          setToolbarAutoHidden(nextAutoHidden);
        },
        nextAutoHidden
          ? TOOLBAR_AUTO_HIDE_DELAY_MS
          : TOOLBAR_AUTO_SHOW_DELAY_MS,
      );
    };

    const handleOcrTextHover = (event) => {
      notifyTryPageOcrTextHovered();

      if (isTryPage() && !tryPageOnboardingCompletedRef.current) {
        tryPageOnboardingCompletedRef.current = true;
        chrome.storage.sync.set({ hasCompletedOnboarding: true }).catch(() => {
          tryPageOnboardingCompletedRef.current = false;
        });
        void captureEvent("onboarding_completed", { source: "try_page" });
      }

      // lightDomTextLayer decides whether the hovered OCR text sits in the
      // toolbar's area. Bottom-third text asks the toolbar to fade out.
      updateToolbarAutoHiddenAfterDelay(
        event.detail?.shouldHideToolbar === true,
      );
    };
    const handleOcrTextHoverEnd = () => {
      // When the user leaves OCR text, bring the toolbar back after the short
      // show delay unless another hover event cancels it first.
      updateToolbarAutoHiddenAfterDelay(false);
    };

    window.addEventListener(OCR_TEXT_HOVER_EVENT, handleOcrTextHover);
    window.addEventListener(OCR_TEXT_HOVER_END_EVENT, handleOcrTextHoverEnd);

    return () => {
      window.removeEventListener(OCR_TEXT_HOVER_EVENT, handleOcrTextHover);
      window.removeEventListener(
        OCR_TEXT_HOVER_END_EVENT,
        handleOcrTextHoverEnd,
      );
      window.clearTimeout(toolbarAutoHideTimerRef.current);
      pendingToolbarAutoHiddenRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (error || data.length === 0) {
      removeLightDomTextLayer();
      return;
    }

    void renderLightDomTextLayer({
      data,
      scalingFactor,
      crop,
      startX,
      startY,
    });
  }, [data, scalingFactor, crop, startX, startY, error]);

  const selectedCropBox = (() => {
    const xStart = Number(settings.cropXStart);
    const yStart = Number(settings.cropYStart);
    const xEnd = Number(settings.cropXEnd);
    const yEnd = Number(settings.cropYEnd);
    const width = xEnd - xStart;
    const height = yEnd - yStart;

    if (![xStart, yStart, width, height].every(Number.isFinite)) {
      return null;
    }

    if (width <= 0 || height <= 0) {
      return null;
    }

    return { xStart, yStart, width, height };
  })();

  const cropModeEnabled = Boolean(settings.crop);
  const cropBox = cropModeEnabled ? selectedCropBox : null;
  const cloudOcrEnabled = Boolean(settings.serverProcessingEnabled);
  const overlayToolbarHidden = Boolean(settings.overlayToolbarHidden);
  const cloudOcrRemainingCount = getRemainingCloudOcrUses(
    settings.cloudOcrFreeUseCount,
  );
  const showCloudUsage = cloudOcrEnabled && !isSubscribed;
  const showCloudOcrSwitch =
    settings[OCR_MODE_PLACEMENT_EXPERIMENT.storageKey] !==
    OCR_MODE_PLACEMENT_VARIANTS.CLOUD_FIRST;
  const scanAgainDisabled =
    loading ||
    (!data.length && !error) ||
    (cropModeEnabled && !selectedCropBox);
  const showOverlayChrome = overlayChromeVisible;

  return (
    <div
      className="font-noto pointer-events-none fixed top-0 left-0 h-screen w-screen"
      style={{ zIndex: 2147483647, fontSize: "16px" }}
    >
      {showOverlayChrome && (
        <button
          type="button"
          aria-label="Close overlay"
          className="text-overlay-text hover:border-overlay-accent/60 hover:text-overlay-accent focus-visible:ring-overlay-accent/70 pointer-events-auto absolute top-[20px] right-[20px] flex h-[48px] w-[48px] cursor-pointer items-center justify-center rounded-full border border-[color:var(--overlay-border)] bg-[var(--overlay-surface)] shadow-[0_18px_48px_rgba(0,0,0,0.36),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md transition-colors duration-150 hover:bg-[var(--overlay-surface-strong)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 focus-visible:outline-none"
          onClick={onClose}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M18 6L6 18M6 6l12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
      {showOverlayChrome && loading && (
        <div
          className="zhonglens-crop-shimmer border-overlay-accent/70 absolute overflow-hidden border-2 bg-[rgba(3,7,18,0.05)] shadow-[0_0_0_1px_rgba(3,7,18,0.35),0_0_28px_rgba(52,211,153,0.2)]"
          style={{
            top: cropBox?.yStart || 0,
            left: cropBox?.xStart || 0,
            width: cropBox?.width || "100vw",
            height: cropBox?.height || "100vh",
          }}
        />
      )}
      {showOverlayChrome && loading && (
        <div className="text-overlay-text absolute top-[50%] left-[50%] flex min-w-[240px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-lg border border-[color:var(--overlay-border)] bg-[var(--overlay-surface)] px-[22px] py-[20px] text-center shadow-[var(--overlay-shadow)] backdrop-blur-xl">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="text-overlay-accent block animate-spin"
          >
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="14 10"
            />
          </svg>
          <span className="mt-[12px] text-[15px] leading-[20px] font-medium">
            {status}
          </span>
          <span className="text-overlay-muted mt-[4px] text-[12px] leading-[16px]">
            Using {mode} - Crop {cropModeEnabled ? "enabled" : "disabled"}.
          </span>
          <span className="text-overlay-muted mt-[4px] text-[10px] leading-[16px]">
            {cropBox
              ? "Scan taking too long? Move crop to only include the most important text."
              : "Scan taking too long? Make sure to crop the scanning region."}
          </span>
        </div>
      )}
      {showOverlayChrome && error && (
        <div className="absolute top-[50%] left-[50%] flex max-w-[min(420px,calc(100vw-48px))] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-[14px] border border-[color:var(--overlay-border)] bg-[var(--overlay-surface)] px-[22px] py-[18px] text-center shadow-[var(--overlay-shadow)] backdrop-blur-xl">
          <span className="text-[15px] leading-[20px] font-medium text-[#fda4af]">
            {error}
          </span>
        </div>
      )}
      {showOverlayChrome && (
        <OverlayToolbar
          loading={loading}
          cropModeEnabled={cropModeEnabled}
          cloudOcrEnabled={cloudOcrEnabled}
          showCloudUsage={showCloudUsage}
          showCloudOcrSwitch={showCloudOcrSwitch}
          cloudOcrRemainingCount={cloudOcrRemainingCount}
          scanAgainDisabled={scanAgainDisabled}
          hidden={overlayToolbarHidden}
          autoHidden={toolbarAutoHidden}
          onToggleCropMode={toggleCropMode}
          onEditCropRegion={editCropRegion}
          onToggleCloudOcrMode={toggleCloudOcrMode}
          onScanAgain={scanAgain}
          onHiddenChange={updateOverlayToolbarHidden}
        />
      )}
    </div>
  );
};
