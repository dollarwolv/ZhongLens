import { browser } from "wxt/browser";
export const NO_TEXT_FOUND_ERROR = "No text found. Please try again.";

export function getOcrFailureCode(errorMessage) {
  if (String(errorMessage).toLowerCase().includes("no text found")) {
    return "no_text_found";
  }
  return "local_ocr_failed";
}

export async function getOcrAnalyticsProperties({ trigger, response } = {}) {
  // The tutorial can override the saved crop for a single scan.
  const { crop } = await browser.storage.sync.get("crop");
  const properties = {
    processing_mode: "local_ocr",
    crop_enabled: Boolean(response?.crop ?? crop),
  };

  if (trigger) properties.trigger = trigger;
  return properties;
}
