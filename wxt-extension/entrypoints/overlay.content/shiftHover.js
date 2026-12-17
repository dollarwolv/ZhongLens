import { browser } from "wxt/browser";
// Keep the scan inside the viewport, including near the edge of a video.
export function pointerCrop(point, width, height) {
  const x = point.x - (window.visualViewport?.offsetLeft ?? 0);
  const y = point.y - (window.visualViewport?.offsetTop ?? 0);
  // A wide, shallow strip includes a centered half-screen subtitle even
  // when the pointer is over the very first or last character.
  const scanWidth = Math.min(width, Math.max(900, Math.round(width * 0.8)));
  const left = Math.max(
    0,
    Math.min(Math.round(x - scanWidth / 2), width - scanWidth),
  );
  const top = Math.max(0, Math.min(Math.round(y - 100), height - 200));
  return {
    cropXStart: left,
    cropYStart: top,
    cropXEnd: left + scanWidth,
    cropYEnd: Math.min(height, top + 200),
  };
}

function isEditing(element) {
  return (
    element?.isContentEditable ||
    element?.closest?.(
      'input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]',
    )
  );
}

function canScan(point) {
  let focused = document.activeElement;
  while (focused?.shadowRoot?.activeElement)
    focused = focused.shadowRoot.activeElement;
  const target = document.elementFromPoint(point.x, point.y);
  return (
    document.hasFocus() &&
    !document.hidden &&
    target &&
    document.designMode !== "on" &&
    !isEditing(focused) &&
    !isEditing(target) &&
    !document.getElementById("zhonglens-crop-overlay-dialog")
  );
}

export async function registerShiftHover(ctx, { busy, preview, open, close }) {
  const keys = ["shiftHoverEnabled", "dictionaryEnabled"];
  const settings = await browser.storage.sync.get(keys);
  let pointer;
  let waiting = false;
  let sample;
  let timer;
  let lastScan = -Infinity;

  function cancel() {
    clearTimeout(timer);
    waiting = false;
    sample = null;
    close();
  }

  function begin() {
    if (!pointer) return;
    if (busy() || !canScan(pointer)) return cancel();
    preview(pointer);
    sample = { point: pointer, time: performance.now() };
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (!pointer) return;
    // A held Shift key triggers at most one capture. Moving over nearby
    // words then uses the same OCR result until the user releases Shift.
    const delay = Math.max(320, lastScan + 600 - performance.now());
    timer = setTimeout(() => {
      waiting = false;
      if (busy() || !canScan(pointer)) return cancel();
      lastScan = performance.now();
      open(pointer);
    }, delay);
  }

  ctx.addEventListener(
    window,
    "keydown",
    (event) => {
      if (!event.isTrusted) return;
      if (
        event.key !== "Shift" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.isComposing
      ) {
        cancel();
        return;
      }
      if (
        event.repeat ||
        event.defaultPrevented ||
        busy() ||
        settings.shiftHoverEnabled === false ||
        settings.dictionaryEnabled === false ||
        event.composedPath().some(isEditing)
      )
        return;
      sample = null;
      waiting = true;
      begin();
    },
    { capture: true },
  );

  ctx.addEventListener(
    window,
    "mousemove",
    (event) => {
      if (!event.isTrusted) return;
      if (event.buttons) {
        pointer = undefined;
        cancel();
        return;
      }
      pointer = { x: event.clientX, y: event.clientY };
      if (!waiting) return;
      if (!sample) return begin();

      // Measure over short intervals so tiny hand movements don't reset the hold.
      const now = performance.now();
      const elapsed = now - sample.time;
      const distance = Math.hypot(
        pointer.x - sample.point.x,
        pointer.y - sample.point.y,
      );
      if (elapsed < 40 && distance < 48) return;
      if (distance > elapsed * 1.1) schedule();
      sample = { point: pointer, time: now };
    },
    { capture: true },
  );

  ctx.addEventListener(
    window,
    "keyup",
    (event) => {
      if (event.key === "Shift") cancel();
    },
    { capture: true },
  );
  ctx.addEventListener(window, "blur", cancel);
  ctx.addEventListener(window, "resize", cancel);
  ctx.addEventListener(document, "visibilitychange", cancel);
  ctx.addEventListener(document, "pointerdown", cancel, { capture: true });
  ctx.addEventListener(document, "scroll", cancel, { capture: true });
  ctx.addEventListener(document, "mouseleave", () => {
    pointer = undefined;
    cancel();
  });

  function update(changes, area) {
    if (area !== "sync") return;
    for (const key of keys) {
      if (!changes[key]) continue;
      settings[key] = changes[key].newValue;
      if (settings[key] === false) cancel();
    }
  }
  chrome.storage.onChanged.addListener(update);
  ctx.onInvalidated(() => {
    chrome.storage.onChanged.removeListener(update);
    cancel();
  });
}
