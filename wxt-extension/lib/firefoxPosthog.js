import { browser } from "wxt/browser";

// Only the background page sends Firefox analytics. A content script making
// the request itself could reveal the website in HTTP headers.
export async function captureEvent(event, properties) {
  try {
    await browser.runtime.sendMessage({
      type: "FIREFOX_ANALYTICS",
      event,
      properties,
    });
  } catch {
    // Don't interrupt a scan if the extension is being reloaded.
  }
}
