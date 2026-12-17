import { browser } from "wxt/browser";
import { Crop, Settings, CircleHelp, ArrowDown, X } from "lucide-react";
import zhongLensIcon from "@/assets/icon_zi_full.png";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { Link } from "react-router";
import { useEffect, useState } from "react";
import { captureEvent } from "@/lib/posthog";
import { formatShortcut } from "@/lib/shortcuts";
import { getOcrAnalyticsProperties } from "@/lib/ocrAnalytics";

const WEBSITE_URL = (
  import.meta.env.VITE_WEBSITE_URL || "https://www.zhonglens.dev"
).replace(/\/$/, "");
const TRY_PAGE_URL = `${WEBSITE_URL}/try`;

function App() {
  const [settings, setSettings] = useState({});
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [cropOverlayOpen, setCropOverlayOpen] = useState(false);
  const [OCROverlayOpen, setOCROverlayOpen] = useState(false);
  const [cropDims, setCropDims] = useState({});
  async function getOverlayState(overlayType) {
    // crop overlay
    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        throw new Error("No active tab found.");
      }

      const res = await browser.tabs.sendMessage(tab.id, {
        type: `GET_${overlayType}_OVERLAY_STATE`,
      });

      if (!res?.ok) {
        throw new Error(
          res?.error ||
            `Something went wrong getting ${overlayType} overlay state.`,
        );
      }

      if (overlayType === "CROP") setCropOverlayOpen(res.mounted);
      else if (overlayType === "OCR") setOCROverlayOpen(res.mounted);
    } catch (err) {
      console.error(err.message);
    }
  }

  async function controlOverlay(overlayType) {
    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        throw new Error("No active tab found.");
      }

      const res = await browser.tabs.sendMessage(tab.id, {
        type: `TOGGLE_${overlayType}_OVERLAY`,
      });

      if (!res?.ok) {
        throw new Error(
          res?.error ||
            `Something went wrong opening ${overlayType} overlay. Please try again.`,
        );
      }

      if (overlayType === "CROP") {
        setCropOverlayOpen(res.mounted);
        void captureEvent("crop_region_selection_opened", {
          mounted: res.mounted,
        });
      }
      if (overlayType === "OCR") {
        setOCROverlayOpen(res.mounted);
        if (res.mounted) {
          markCaptureTabButtonPressed();
          // Track the user's intent before the OCR overlay starts processing.
          const properties = await getOcrAnalyticsProperties({
            trigger: "popup",
          });
          void captureEvent("ocr_requested", properties);
        }
      }
    } catch (err) {
      console.error(err.message);
    }
  }

  function capturePopupOpened(settingsFromStorage) {
    void captureEvent("popup_opened", {
      crop_enabled: Boolean(settingsFromStorage.crop),
      has_completed_onboarding: Boolean(
        settingsFromStorage.hasCompletedOnboarding,
      ),
    });
  }

  async function notifyTryPagePopupOpened() {
    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) return;

      await browser.tabs.sendMessage(tab.id, {
        type: "ZHONGLENS_TRY_POPUP_OPENED",
      });
    } catch {
      // The active tab may not have the ZhongLens content script loaded.
    }
  }

  useEffect(() => {
    (async () => {
      const settingsFromStorage = await browser.storage.sync.get(null);
      setSettings(settingsFromStorage);
      setSettingsLoaded(true);
      void capturePopupOpened(settingsFromStorage);
      void notifyTryPagePopupOpened();
      getOverlayState("CROP");
      getOverlayState("OCR");
    })();

    // get crop settings to display
    chrome.storage.sync.get(
      ["cropXStart", "cropYStart", "cropXEnd", "cropYEnd"],
      (items) => {
        setCropDims({
          cropXStart: items.cropXStart,
          cropYStart: items.cropYStart,
          cropXEnd: items.cropXEnd,
          cropYEnd: items.cropYEnd,
        });
      },
    );
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    console.log(settings);
    chrome.storage.sync.set(settings);
    console.log("settings saved");
  }, [settingsLoaded, settings]);

  const cropModeEnabled = Boolean(settings.crop);
  const hasPressedCaptureTabButton = Boolean(
    settings.hasPressedCaptureTabButton,
  );
  const startOcrShortcutLabel = formatShortcut(settings.openOCRShortcut, [
    "ctrl",
    "o",
  ]);
  const showShiftTip =
    settings.hasCompletedOnboarding === false &&
    settings.dictionaryEnabled !== false &&
    settings.shiftHoverEnabled !== false &&
    !OCROverlayOpen;
  const showCaptureTabArrow =
    !showShiftTip &&
    settings.hasCompletedOnboarding === false &&
    !hasPressedCaptureTabButton &&
    !OCROverlayOpen;

  function markCaptureTabButtonPressed() {
    setSettings((prev) => ({
      ...prev,
      hasPressedCaptureTabButton: true,
    }));

    browser.storage.sync
      .set({ hasPressedCaptureTabButton: true })
      .catch((err) => {
        console.warn("Failed to persist Capture Tab onboarding state:", err);
      });
  }

  function toggleCropMode() {
    const newCrop = !cropModeEnabled;
    setSettings({ ...settings, crop: newCrop });
    void captureEvent("crop_mode_toggled", { enabled: newCrop });
    toast.success(
      `${cropModeEnabled ? "Now using fullscreen mode." : "Now using crop mode."}`,
      {
        position: "top-center",
        duration: 1500,
      },
    );
  }

  if (!settingsLoaded) {
    return <div className="w-86 p-4 text-center text-sm">Loading...</div>;
  }

  return (
    <div className="relative flex w-86 flex-col items-center gap-3 p-4">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            asChild
            variant="outline"
            size="icon-sm"
            className="absolute top-4 right-4 rounded-full"
          >
            <Link to="/faq" aria-label="Open FAQ">
              <CircleHelp />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>How to use ZhongLens</p>
        </TooltipContent>
      </Tooltip>
      <div className="flex w-full flex-row items-center justify-center gap-5">
        <img src="/icon/128.png" alt="ZhongLens logo" className="w-10" />

        <h1 className="text-2xl">ZhongLens v{chrome.runtime.getManifest().version}</h1>
      </div>
      {showShiftTip && (
        <p className="text-center text-sm leading-5">
          Hold{" "}
          <kbd className="bg-muted rounded border px-1.5 py-0.5 font-semibold">
            Shift
          </kbd>{" "}
          and hover over a Chinese word on the page to look it up.{" "}
          <Link
            to="/settings"
            className="text-muted-foreground text-xs underline"
          >
            Turn off in Settings
          </Link>
        </p>
      )}
      <div
        className={`relative mx-auto ${showCaptureTabArrow ? "mt-5" : ""} flex flex-col items-center justify-center`}
      >
        {showCaptureTabArrow && <CaptureTabHint />}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="bg-beige flex h-50 w-fit cursor-pointer flex-col items-center justify-center rounded-lg px-3.5 py-2 shadow-lg"
              onClick={() => controlOverlay("OCR")}
            >
              <img src={zhongLensIcon} className="w-35" alt="" />
              <span className="text-2xl font-semibold whitespace-nowrap">
                {OCROverlayOpen ? "Close overlay" : "Capture Tab"}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-1.5 text-white/80">
            <span className="">Hint: you can also press</span>
            <kbd className="bg-muted text-foreground rounded border px-1.5 py-0.5 font-mono text-[10px]">
              {startOcrShortcutLabel}
            </kbd>
            <span>to start OCR.</span>
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex flex-col gap-2">
        {!settings?.hasCompletedOnboarding && (
          <button
            className="text-muted-foreground hover:text-foreground text-xs underline transition-colors"
            onClick={() => {
              void captureEvent("onboarding_opened");
              chrome.tabs.create({
                url: `${TRY_PAGE_URL}?source=popup`,
              });
            }}
          >
            New here? Learn how to use ZhongLens
          </button>
        )}
        <div className="flex flex-row items-center justify-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                role="switch"
                aria-checked={cropModeEnabled}
                aria-label={
                  cropModeEnabled
                    ? "Crop mode is enabled"
                    : "Fullscreen mode is enabled"
                }
                className="relative flex cursor-pointer flex-col items-center justify-center rounded p-1.5 transition-shadow hover:shadow"
                onClick={toggleCropMode}
              >
                <span
                  className={`relative flex h-6 w-12 items-center rounded-full border px-1 text-[10px] font-medium transition-colors ${
                    cropModeEnabled
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-muted text-muted-foreground"
                  }`}
                >
                  <span
                    className={`bg-background text-foreground absolute top-0 flex size-5.5 items-center justify-center rounded-full shadow transition-[left] ${
                      cropModeEnabled ? "left-[calc(100%-1.375rem)]" : "left-0"
                    }`}
                  >
                    {cropModeEnabled ? (
                      <Crop className="size-4" />
                    ) : (
                      <X className="size-4" />
                    )}
                  </span>
                </span>
                <span className="text-sm">Crop Mode</span>
              </button>
            </TooltipTrigger>
            <TooltipContent className="flex flex-col items-center">
              <p>Crop to text location for</p>
              <p>better speed and accuracy.</p>
              <p>
                {cropModeEnabled
                  ? "Click to switch back to fullscreen mode."
                  : "Currently in fullscreen mode."}
              </p>
            </TooltipContent>
          </Tooltip>
          <Link
            to={"/settings"}
            className="flex cursor-pointer flex-col items-center justify-center rounded p-2 transition-shadow hover:shadow"
          >
            <Settings />
            <span className="text-sm">Settings</span>
          </Link>
        </div>
        {cropModeEnabled && (
          <div className="flex flex-col justify-center gap-2">
            <span className="text-center text-xs font-extralight">
              {Object.values(cropDims).some((value) => value === undefined)
                ? "You haven't selected a region to crop to yet. Use the button below to select it."
                : "Currently cropping to: " +
                  `(${cropDims.cropXStart} | ${cropDims.cropYStart}), (${cropDims.cropYEnd} | ${cropDims.cropYEnd})`}
            </span>
            <Button
              size={"xs"}
              variant={"secondary"}
              onClick={() => controlOverlay("CROP")}
            >
              {cropOverlayOpen ? "Close crop overlay" : "Select region to crop"}
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-col items-center justify-center gap-0.5">
        <span className="text-center text-xs font-light">
          Found a bug? Thought of a feature? Contact me at dev@zhonglens.dev.
        </span>
      </div>
    </div>
  );
}

function CaptureTabHint() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-8 left-1/2 z-10 flex -translate-x-1/2 items-center justify-center gap-1 whitespace-nowrap text-[#8f4f36] drop-shadow-[0_2px_8px_rgba(61,47,34,0.18)]"
    >
      <span className="text-base leading-tight font-bold">
        Click Capture Tab
      </span>
      <ArrowDown className="size-6 translate-y-0.5 stroke-[3]" />
    </div>
  );
}

export default App;
