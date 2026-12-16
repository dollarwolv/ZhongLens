"use client";

import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { ArrowRight } from "lucide-react";
import TryDemoCanvas from "./TryDemoCanvas";

export default function TryDemoExperience() {
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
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

  if (!welcomeDismissed) {
    return (
      <section className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-5xl items-center justify-center px-2">
        <div className="w-full max-w-2xl rounded-4xl border border-[#ded6c9] bg-[#fffdf8] px-8 py-12 text-center shadow-2xl shadow-[#3d2f22]/10 sm:px-12 sm:py-14">
          <p className="mb-4 text-sm font-semibold tracking-[0.18em] text-[#8f4f36] uppercase">
            20-second tutorial
          </p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-[#191510] sm:text-5xl">
            Welcome to ZhongLens!
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-lg leading-8 text-[#665f55]">
            {shiftEnabled ? (
              <>Hold <strong>Shift</strong> and hover over a Chinese word to see its meaning. Release Shift to close the dictionary.</>
            ) : (
              <>Press <strong>Ctrl + O</strong> to scan, then hover over a Chinese word to see its meaning.</>
            )}
          </p>
          <button
            type="button"
            onClick={() => setWelcomeDismissed(true)}
            className="mt-9 inline-flex items-center cursor-pointer justify-center gap-2 rounded-full bg-[#191510] px-6 py-3 text-base font-bold text-[#fffdf8] shadow-lg shadow-[#3d2f22]/15 transition hover:bg-[#2a241d] focus-visible:ring-2 focus-visible:ring-[#8f4f36] focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Get started!
            <ArrowRight className="size-5" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-7xl flex-col justify-center gap-6">
        <h1 aria-live="polite" className="mx-auto mt-5 min-h-10 max-w-4xl text-center text-xl font-semibold text-[#3d2f22] sm:text-3xl">
          {textHovered ? (
            quickLookup ? "You did it! Release Shift to close." : "You did it! Try another word."
          ) : scanCompleted ? (
            "Hover over the first character of a word."
          ) : shiftEnabled ? (
            <>Hold <kbd className="rounded-lg border border-[#d8cfc2] bg-white px-3 py-1 font-sans text-[0.9em] shadow-sm">Shift</kbd> and hover over 中 in 中文</>
          ) : (
            "Press Ctrl + O to scan the subtitle."
          )}
        </h1>
        <div
          id="demo-frame"
          // The extension uses this marker on /try to crop OCR to the demo only.
          data-zhonglens-demo-target
          className="mx-auto w-full max-w-4xl"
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
          <p>
            {shiftEnabled ? "For a full scan, press " : "Shift + hover is off. Press "}
            <strong>Ctrl + O</strong> or open ZhongLens and click <strong>Capture Tab</strong>.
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
