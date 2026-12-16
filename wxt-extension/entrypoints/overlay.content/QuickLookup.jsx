import { useEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import Dictionary from "./Dictionary";
import { renderTextLayer } from "./lightDomTextLayer";
import { pointerCrop } from "./shiftHover";

export default function QuickLookup({ point }) {
  const layer = useRef(null);
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let closed = false;
    const cssW = Math.round(window.visualViewport?.width ?? window.innerWidth);
    const cssH = Math.round(
      window.visualViewport?.height ?? window.innerHeight,
    );

    async function scan() {
      // The one-shot crop overrides the saved region without changing it.
      const response = await sendMessage(
        "CAPTURE_TAB",
        {
          cssW,
          cssH,
          cropOverride: pointerCrop(point, cssW, cssH),
        },
        "background",
      );
      if (closed) return;
      if (!response.ok) throw new Error(response.error);
      if (!response.result.length) {
        setMessage("No text nearby. Release Shift and try again.");
        return;
      }
      const preferences = await chrome.storage.sync.get([
        "cantoneseEnabled",
        "captionTextColor",
        "captionBgEnabled",
      ]);
      // A scan already in progress can finish after the key was released.
      if (closed) return;
      renderTextLayer({
        data: response.result,
        scalingFactor: response.scalingFactor,
        crop: response.crop,
        startX: response.startX,
        startY: response.startY,
        dictionaryLayer: layer.current,
        textColor: preferences.captionTextColor,
        bgEnabled: preferences.captionBgEnabled ?? true,
      });
      setSettings(preferences);
    }

    scan().catch((error) => {
      if (closed) return;
      console.warn("Quick lookup failed", error);
      setMessage("Couldn’t scan. Release Shift and try again.");
    });
    return () => {
      closed = true;
    };
  }, [point]);

  return (
    <div className="pointer-events-none fixed inset-0">
      <div ref={layer} className="absolute inset-0" />
      {settings && (
        <Dictionary
          layer={layer}
          cantonese={settings.cantoneseEnabled ?? false}
          initialPoint={point}
        />
      )}
      {message && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-lg bg-black/85 px-3 py-2 text-sm text-white"
        >
          {message}
        </div>
      )}
    </div>
  );
}
