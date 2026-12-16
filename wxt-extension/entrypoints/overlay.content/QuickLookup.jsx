import { useEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import Dictionary from "./Dictionary";
import { renderTextLayer } from "./lightDomTextLayer";
import { pointerCrop } from "./shiftHover";

function ScanSparkles({ cursor }) {
  // Leave the center clear so the word under the cursor stays readable.
  const stars = [
    [10, 15, 13, "#6ee7b7"],
    [32, 4, 9, "white"],
    [52, 18, 14, "#fff5a8"],
    [53, 43, 9, "#6ee7b7"],
    [27, 51, 12, "white"],
    [5, 37, 8, "#fff5a8"],
  ];
  return (
    <svg
      aria-label="Scanning nearby text"
      role="img"
      width="60"
      height="60"
      viewBox="0 0 60 60"
      style={{
        position: "fixed",
        left: cursor.x - 30,
        top: cursor.y - 30,
        pointerEvents: "none",
        filter: "drop-shadow(0 1px 2px #000b)",
      }}
    >
      {stars.map(([x, y, size, color], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${size / 16})`}>
          <path
            className="zl-twinkle"
            fill={color}
            style={{ animationDelay: `-${i * 0.15}s` }}
            d="M0 -8 Q1 -1 8 0 Q1 1 0 8 Q-1 1 -8 0 Q-1 -1 0 -8Z"
          />
        </g>
      ))}
    </svg>
  );
}

export default function QuickLookup({ point, preview = false }) {
  const layer = useRef(null);
  const [cursor, setCursor] = useState(point);
  const [captured, setCaptured] = useState(false);
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState("");

  const loading = !settings && !message;

  useEffect(() => {
    if (!loading) return;
    function follow(event) {
      setCursor({ x: event.clientX, y: event.clientY });
    }
    window.addEventListener("mousemove", follow);
    return () => window.removeEventListener("mousemove", follow);
  }, [loading]);

  useEffect(() => {
    if (preview) return;
    // Match notifications to this hold, even after a rapid release and retry.
    const quickScanId = crypto.randomUUID();
    function onCaptured(event) {
      if (event.type === "QUICK_SCAN_CAPTURED" && event.id === quickScanId) {
        setCaptured(true);
      }
    }
    chrome.runtime.onMessage.addListener(onCaptured);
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
          quickScanId,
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

    // Give Chrome a clean frame without sparkles before taking the screenshot.
    async function captureAfterPaint() {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      if (!closed) await scan();
    }

    captureAfterPaint().catch((error) => {
      if (closed) return;
      console.warn("Quick lookup failed", error);
      setMessage("Couldn’t scan. Release Shift and try again.");
    });
    return () => {
      closed = true;
      chrome.runtime.onMessage.removeListener(onCaptured);
    };
  }, [point, preview]);

  return (
    <div className="pointer-events-none fixed inset-0">
      <div ref={layer} className="absolute inset-0" />
      {loading && (preview || captured) && <ScanSparkles cursor={cursor} />}
      {settings && (
        <Dictionary
          layer={layer}
          cantonese={settings.cantoneseEnabled ?? false}
          initialPoint={cursor}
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
