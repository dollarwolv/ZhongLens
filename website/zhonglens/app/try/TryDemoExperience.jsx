"use client";

import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import TryDemoCanvas from "./TryDemoCanvas";

export default function TryDemoExperience() {
  const [shiftEnabled, setShiftEnabled] = useState(true);
  const [scanCompleted, setScanCompleted] = useState(false);
  const [textHovered, setTextHovered] = useState(false);
  const [quickLookup, setQuickLookup] = useState(false);
  const celebrated = useRef(false);

  useEffect(() => {
    function handleMessage(event) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.source !== "zhonglens-extension") return;

      if (event.data.type === "ZHONGLENS_SHIFT_STATE") {
        setShiftEnabled(event.data.enabled);
      }
      if (event.data.type === "ZHONGLENS_OCR_COMPLETED") {
        setScanCompleted(true);
      }
      if (event.data.type === "ZHONGLENS_OCR_TEXT_HOVERED" && !celebrated.current) {
        celebrated.current = true;
        setQuickLookup(event.data.quickLookup === true);
        setTextHovered(true);
        shootConfetti();
      }
    }

    window.addEventListener("message", handleMessage);
    window.postMessage({ type: "ZHONGLENS_TUTORIAL_READY" }, window.location.origin);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <>
      <section className="mx-auto flex min-h-[calc(100svh-2.5rem)] max-w-7xl flex-col justify-center gap-4 py-4">
        <h1 aria-live="polite" className="mx-auto w-full max-w-4xl rounded-2xl bg-[#30231d] px-4 py-5 text-center text-2xl font-bold leading-relaxed text-white shadow-lg sm:text-4xl sm:leading-relaxed">
          {textHovered ? (
            quickLookup ? "You did it! Release Shift to close." : "You did it! Try another word."
          ) : scanCompleted ? (
            "Hover over the first character of a word."
          ) : shiftEnabled ? (
            <>Hold <kbd className="rounded-lg border-b-4 border-[#ba8436] bg-[#ffda83] px-3 py-1 font-sans text-[#30231d]">Shift</kbd> and hover over <span className="text-[#ffda83]">中</span> in 中文</>
          ) : (
            "Press Ctrl + O to scan the subtitle."
          )}
        </h1>
        <div
          id="demo-frame"
          // The extension uses this marker on /try to crop OCR to the demo only.
          data-zhonglens-demo-target
          className="mx-auto w-full max-w-[min(56rem,105svh)]"
        >
          <div
            className={`relative rounded-3xl border bg-[#fffdf8] p-3 shadow-xl shadow-[#3d2f22]/12 transition duration-500 ${
              scanCompleted
                ? "border-[#c8795a] shadow-[#8f4f36]/15"
                : "border-[#ded6c9]"
            }`}
          >
            <TryDemoCanvas
              completed={textHovered}
              readyToHover={scanCompleted && !textHovered}
            />
          </div>
        </div>

        <div className="mx-auto max-w-3xl space-y-2 text-center text-[#665f55]">
          <p aria-live="polite">
            {textHovered && quickLookup ? (
              <span className="rounded-md bg-[#ffedbd] px-2 py-1 text-[#30231d]">
                Release Shift, then press <strong>Ctrl + O</strong> to scan the entire visible page with Crop Mode off.
              </span>
            ) : (
              <>
                {shiftEnabled ? "For a full scan, press " : "Shift + hover is off. Press "}
                <strong>Ctrl + O</strong> or open ZhongLens and click <strong>Capture Tab</strong>.
              </>
            )}
          </p>
          <p className="text-sm">
            {shiftEnabled ? "Turn off Shift + hover" : "Manage Shift + hover"} in{" "}
            <strong>ZhongLens → Settings → Dictionary</strong>.
          </p>
        </div>
      </section>
    </>
  );
}

function shootConfetti() {
  const defaults = {
    origin: { x: 0.5, y: 0.8 },
    spread: 90,
    startVelocity: 56,
    gravity: 0.9,
    ticks: 220,
    zIndex: 10000,
    disableForReducedMotion: true,
  };

  confetti({
    ...defaults,
    particleCount: 90,
    scalar: 1,
    angle: 72,
  });

  window.setTimeout(() => {
    confetti({
      ...defaults,
      particleCount: 70,
      scalar: 0.85,
      angle: 90,
      spread: 95,
      startVelocity: 48,
    });
  }, 180);
}
