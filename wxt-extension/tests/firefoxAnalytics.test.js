import test from "node:test";
import assert from "node:assert/strict";
import { analyticsEnabled, firefoxEvent } from "../lib/firefoxAnalytics.js";

test("Firefox requires both local opt-in and current browser permission", () => {
  const granted = { data_collection: ["technicalAndInteraction"] };
  assert.equal(analyticsEnabled(undefined, granted), false);
  assert.equal(analyticsEnabled("id", {}), false);
  assert.equal(analyticsEnabled("id", granted), true);
  assert.equal(analyticsEnabled("id", { data_collection: [] }), false);
});

test("Firefox analytics drops raw errors, origins, screenshots and text", () => {
  const result = firefoxEvent("ocr_failed", {
    trigger: "shift_hover",
    duration_ms: 123.4,
    error_code: "local_ocr_failed",
    full_error_code: "failed at https://example.com",
    page_origin: "https://example.com",
    extension_origin: "moz-extension://example",
    text: "你好",
    screenshot: "data:image/png;base64,abc",
  });
  assert.deepEqual(result.properties, {
    browser: "Firefox",
    $geoip_disable: true,
    $process_person_profile: false,
    trigger: "shift_hover",
    duration_ms: 123,
    error_code: "local_ocr_failed",
  });
});

test("Unexpected strings cannot pass through allowed event fields", () => {
  const url = "https://example.com";
  assert.equal(firefoxEvent(url), null);
  const event = firefoxEvent("ocr_failed", {
    trigger: url,
    error_code: url,
    duration_ms: url,
    crop_enabled: url,
  });
  assert.equal(JSON.stringify(event).includes(url), false);
});
