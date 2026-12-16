import { useEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import Dictionary from "./Dictionary";
import { renderTextLayer } from "./lightDomTextLayer";
import { pointerCrop } from "./shiftHover";

function ScanSparkles({ cursor }) {
  // Flip the cluster to the other side near the top and right edges.
  const left = cursor.x + 34 > window.innerWidth ? cursor.x - 31 : cursor.x + 7;
  const top = cursor.y < 30 ? cursor.y + 8 : cursor.y - 27;
  return (
    <svg
      aria-label="Scanning nearby text"
      role="img"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      style={{
        position: "fixed",
        left,
        top,
        pointerEvents: "none",
        filter: "drop-shadow(0 1px 2px #000b)",
      }}
    >
      <path
        className="zl-twinkle"
        fill="#6ee7b7"
        d="M9 5 Q10 13 17 14 Q10 15 9 23 Q8 15 1 14 Q8 13 9 5Z"
      />
      <path
        className="zl-twinkle"
        fill="white"
        style={{ animationDelay: "-0.3s" }}
        d="M18 0 Q19 5 23 6 Q19 7 18 12 Q17 7 13 6 Q17 5 18 0Z"
      />
      <path
        className="zl-twinkle"
        fill="#fff5a8"
        style={{ animationDelay: "-0.6s" }}
        d="M20 14 L21 17 L24 18 L21 19 L20 22 L19 19 L16 18 L19 17Z"
      />
    </svg>
  );
}

export default function QuickLookup({ point }) {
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

    scan().catch((error) => {
      if (closed) return;
      console.warn("Quick lookup failed", error);
      setMessage("Couldn’t scan. Release Shift and try again.");
    });
    return () => {
      closed = true;
      chrome.runtime.onMessage.removeListener(onCaptured);
    };
  }, [point]);

  return (
    <div className="pointer-events-none fixed inset-0">
      <div ref={layer} className="absolute inset-0" />
      {loading && captured && <ScanSparkles cursor={cursor} />}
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
