import test from "node:test";
import assert from "node:assert/strict";
// WXT chooses the browser API when the module loads. Set up the fake first.
globalThis.chrome = {};
const { pointerCrop, registerShiftHover } = await import(
  "../entrypoints/overlay.content/shiftHover.js"
);

test("Crop stays within small screens and against the bottom right corner", () => {
  globalThis.window = {};
  assert.deepEqual(pointerCrop({ x: 990, y: 799 }, 1000, 800), {
    cropXStart: 100,
    cropYStart: 600,
    cropXEnd: 1000,
    cropYEnd: 800,
  });
  assert.deepEqual(pointerCrop({ x: 7, y: 10 }, 320, 180), {
    cropXStart: 0,
    cropYStart: 0,
    cropXEnd: 320,
    cropYEnd: 180,
  });
});

test("Hovering at either end captures the entire centered subtitle", () => {
  globalThis.window = {};
  for (const x of [480, 1440]) {
    const crop = pointerCrop({ x, y: 920 }, 1920, 1080);
    assert.ok(crop.cropXStart < 480 && crop.cropXEnd > 1440);
    assert.equal(crop.cropXEnd - crop.cropXStart, 1536);
    assert.equal(crop.cropYEnd - crop.cropYStart, 200);
  }
});

test("Shift needs a deliberate hold outside editors and scans only once", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const listeners = {};
  const ctx = {
    addEventListener(target, type, fn) {
      listeners[type] = fn;
    },
    onInvalidated() {},
  };
  globalThis.window = {};
  globalThis.document = {
    hasFocus: () => true,
    elementFromPoint: () => ({}),
    getElementById: () => null,
  };
  globalThis.chrome.storage = {
    sync: { get: async () => ({}) },
    onChanged: {
      addListener(fn) {
        listeners.settings = fn;
      },
    },
  };
  let previewing = false;
  let visible = false;
  const scans = [];
  await registerShiftHover(ctx, {
    busy: () => visible,
    preview() {
      previewing = true;
    },
    open(point) {
      scans.push(point);
      visible = true;
    },
    close() {
      previewing = false;
      visible = false;
    },
  });
  const shift = { key: "Shift", isTrusted: true, composedPath: () => [] };
  const move = (x) =>
    listeners.mousemove({ clientX: x, clientY: 100, isTrusted: true });
  move(90);
  for (const cancel of [
    () => listeners.keyup(shift),
    () => listeners.keydown({ ...shift, key: "A" }),
    () => listeners.pointerdown(),
    () => listeners.scroll(),
    () => listeners.blur(),
  ]) {
    listeners.keydown(shift);
    assert.equal(previewing, true);
    assert.equal(scans.length, 0);
    t.mock.timers.tick(100);
    cancel();
    assert.equal(previewing, false);
    t.mock.timers.tick(700);
  }
  document.activeElement = { isContentEditable: true };
  listeners.keydown(shift);
  t.mock.timers.tick(700);
  document.activeElement = null;
  listeners.keydown({ ...shift, ctrlKey: true });
  t.mock.timers.tick(700);
  assert.equal(scans.length, 0);

  listeners.keydown(shift);
  t.mock.timers.tick(280);
  move(250);
  t.mock.timers.tick(280);
  assert.equal(scans.length, 0);
  t.mock.timers.tick(60);
  assert.equal(visible, true);
  move(260);
  listeners.keydown({ ...shift, repeat: true });
  t.mock.timers.tick(700);
  assert.deepEqual(scans, [{ x: 250, y: 100 }]);
  listeners.keyup(shift);
  assert.equal(visible, false);
  listeners.keydown(shift);
  assert.equal(previewing, true);
  for (let x = 261; x <= 270; x++) {
    move(x);
    t.mock.timers.tick(30);
  }
  t.mock.timers.tick(320); // Includes the cooldown from the previous scan.
  assert.deepEqual(scans[1], { x: 270, y: 100 });
  listeners.keyup(shift);
  listeners.settings({ shiftHoverEnabled: { newValue: false } }, "sync");
  listeners.keydown(shift);
  t.mock.timers.tick(900);
  assert.equal(scans.length, 2);
});
