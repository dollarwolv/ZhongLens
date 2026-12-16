import { useEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import Dictionary from "./Dictionary";
import { renderTextLayer } from "./lightDomTextLayer";
import { pointerCrop } from "./shiftHover";

const colors = ["#98eaff", "#e1fbff", "#adffed", "#cbccff", "#ffffff"];

function scatterLights() {
  // Give each light a different direction and distance, leaving the center clear.
  const count = 9;
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + Math.random()) / count) * 2 * Math.PI;
    const distance = 10 + Math.random() * 9;
    return {
      left: Math.cos(angle) * distance,
      top: Math.sin(angle) * distance,
      size: 1.2 + Math.random() * 0.7,
      color: colors[i % colors.length],
      duration: 700 + Math.random() * 350,
      // Stagger the pulses independently of the light's position.
      delay: -((i * 317) % 800),
    };
  });
}

function ScanLights({ cursor }) {
  // Scatter once per Shift hold so moving the cursor won't shuffle the lights.
  const [lights] = useState(scatterLights);

  return (
    <div
      role="img"
      aria-label="Scanning nearby text"
      style={{
        position: "fixed",
        left: cursor.x,
        top: cursor.y,
        pointerEvents: "none",
      }}
    >
      {lights.map(({ left, top, size, color, duration, delay }, i) => (
        <span
          key={i}
          className="zl-scan-light"
          style={{
            left,
            top,
            width: size,
            height: size,
            color,
            animationDuration: `${duration}ms`,
            animationDelay: `${delay}ms`,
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
