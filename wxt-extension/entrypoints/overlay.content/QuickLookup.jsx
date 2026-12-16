import { useEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import Dictionary from "./Dictionary";
import { renderTextLayer } from "./lightDomTextLayer";
import { pointerCrop } from "./shiftHover";

// Stagger two loose rows of light above and below the text. Keep the
// center clear because the indicator stays visible during screen capture.
const lights = [
  [-31, -17, 2, "#98eaff"],
  [-20, -23, 3, "#e1fbff"],
  [-7, -19, 2, "#adffed"],
  [10, -22, 3, "#cbccff"],
  [24, -16, 2, "#ffffff"],
  [33, -20, 2, "#97dfff"],
  [-27, 21, 2, "#c8bcff"],
  [-13, 17, 3, "#ffffff"],
  [1, 23, 2, "#94e7ff"],
  [19, 20, 3, "#befff4"],
  [30, 15, 2, "#d4caff"],
];

function ScanLights({ cursor }) {
  return (
    <div
      role="img"
      aria-label="Scanning nearby text"
      style={{
        position: "fixed",
        left: cursor.x,
        top: cursor.y,
        transform: "scale(0.85)",
        transformOrigin: "top left",
        pointerEvents: "none",
      }}
    >
      {lights.map(([x, y, size, color], i) => (
        <span
          key={i}
          className="zl-scan-light"
          style={{
            left: x,
            top: y,
            width: size,
            height: size,
            color,
            // Offset the lower row so the two sweeps overlap.
            animationDelay: `${(x - 34) * 8 - (y > 0 ? 410 : 0)}ms`,
          }}
        />
      ))}
    </div>
  );
}

export default function QuickLookup({ point, preview = false }) {
  const layer = useRef(null);
  const [cursor, setCursor] = useState(point);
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
  }, [point, preview]);

  return (
    <div className="pointer-events-none fixed inset-0">
      <div ref={layer} className="absolute inset-0" />
      {loading && <ScanLights cursor={cursor} />}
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
