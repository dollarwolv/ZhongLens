// Only fixed event names and known values can leave Firefox. In particular,
// never copy arbitrary properties, URLs, OCR text or raw error messages.
const events = new Set([
  "popup_opened",
  "settings_opened",
  "crop_region_selection_opened",
  "crop_mode_toggled",
  "onboarding_opened",
  "onboarding_completed",
  "ocr_requested",
  "ocr_started",
  "ocr_completed",
  "ocr_cancelled",
  "ocr_failed",
]);

export function firefoxEvent(event, input = {}) {
  if (!events.has(event)) return null;

  const properties = {
    browser: "Firefox",
    $geoip_disable: true,
    $process_person_profile: false,
  };
  for (const key of [
    "enabled",
    "mounted",
    "crop_enabled",
    "has_completed_onboarding",
  ]) {
    if (typeof input[key] === "boolean") properties[key] = input[key];
  }
  if (["popup", "shortcut", "shift_hover"].includes(input.trigger)) {
    properties.trigger = input.trigger;
  }
  if (["no_text_found", "local_ocr_failed"].includes(input.error_code)) {
    properties.error_code = input.error_code;
  }
  if (Number.isFinite(input.duration_ms) && input.duration_ms >= 0) {
    properties.duration_ms = Math.round(input.duration_ms);
  }
  return { event, properties };
}

export const analyticsPermission = "technicalAndInteraction";

// Firefox can grant its permission during installation, before the user has
// opted in to ZhongLens. Neither permission alone is sufficient.
export function analyticsEnabled(id, permissions) {
  return Boolean(
    id && permissions.data_collection?.includes(analyticsPermission),
  );
}
