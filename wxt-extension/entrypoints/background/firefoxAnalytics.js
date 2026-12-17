import { browser } from "wxt/browser";
import {
  analyticsEnabled,
  analyticsPermission,
  firefoxEvent,
} from "../../lib/firefoxAnalytics";

async function sendAnalytics(message) {
  const payload = firefoxEvent(message.event, message.properties);
  if (!payload) return;

  // This local ID exists only after explicit opt-in. Never use Chrome's synced ID.
  const { firefoxAnalyticsId } =
    await browser.storage.local.get("firefoxAnalyticsId");
  if (!firefoxAnalyticsId) return;
  const permissions = await browser.permissions.getAll();
  if (!analyticsEnabled(firefoxAnalyticsId, permissions)) return;

  const host = import.meta.env.VITE_PUBLIC_POSTHOG_HOST;
  const key = import.meta.env.VITE_PUBLIC_POSTHOG_KEY;
  if (!host || !key) return;

  await fetch(`${host}/i/v0/e/`, {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: key,
      distinct_id: firefoxAnalyticsId,
      ...payload,
    }),
  });
}

export function initFirefoxAnalytics() {
  browser.permissions.onRemoved.addListener((removed) => {
    if (removed.data_collection?.includes(analyticsPermission)) {
      void browser.storage.local.remove("firefoxAnalyticsId");
    }
  });

  browser.runtime.onMessage.addListener((message) => {
    if (message?.type !== "FIREFOX_ANALYTICS") return;
    // A blocked analytics request should never interrupt a scan.
    return sendAnalytics(message).catch(() => undefined);
  });
}
