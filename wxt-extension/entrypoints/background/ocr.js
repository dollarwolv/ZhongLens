import { browser } from "wxt/browser";
import { onMessage } from "webext-bridge/background";
// helpers
async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return await res.blob();
}

function cropFromCanvas(sourceCanvas, startX, startY, endX, endY) {
  const [width, height] = [endX - startX, endY - startY];

  const croppedCanvas = new OffscreenCanvas(width, height);
  const ctx = croppedCanvas.getContext("2d");

  ctx.drawImage(
    sourceCanvas,
    startX,
    startY,
    width,
    height,
    0,
    0,
    width,
    height,
  );

  return croppedCanvas;
}

function clamp(value, min, max) {
  // Keep a number inside an allowed range. For example, clamp(-5, 0, 100)
  // returns 0, and clamp(130, 0, 100) returns 100.
  return Math.max(min, Math.min(max, value));
}

function normalizeCropRect(cropRect, cssW, cssH) {
  // Crop overrides come from content scripts, so validate and clamp them before
  // drawing into an OffscreenCanvas.
  if (!cropRect) {
    return null;
  }

  // X coordinates must stay between the left and right viewport edges.
  const cropXStart = clamp(Number(cropRect.cropXStart), 0, cssW);
  const cropXEnd = clamp(Number(cropRect.cropXEnd), 0, cssW);
  // Y coordinates must stay between the top and bottom viewport edges.
  const cropYStart = clamp(Number(cropRect.cropYStart), 0, cssH);
  const cropYEnd = clamp(Number(cropRect.cropYEnd), 0, cssH);

  if (
    ![cropXStart, cropYStart, cropXEnd, cropYEnd].every(Number.isFinite) ||
    cropXEnd - cropXStart < 20 ||
    cropYEnd - cropYStart < 20
  ) {
    return null;
  }

  return {
    cropXStart,
    cropYStart,
    cropXEnd,
    cropYEnd,
  };
}

async function downscaleDataUrlToViewport(
  dataUrl,
  targetW,
  targetH,
  { crop = true, startX = 0, startY = 0, endX = targetW, endY = targetH } = {},
) {
  // create blob that can then be converted to a bitmap, which is required for chrome
  // to be able to draw on a canvas
  const blob = await dataUrlToBlob(dataUrl);
  const bitmap = await createImageBitmap(blob);

  // Keep the screenshot in the same coordinate system as the overlay.
  let canvas = new OffscreenCanvas(targetW, targetH);
  const ctx = canvas.getContext("2d");

  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  if (crop) {
    canvas = cropFromCanvas(canvas, startX, startY, endX, endY);
  }

  const outBlob = await canvas.convertToBlob({
    type: "image/png",
  });

  // convert blob to URL
  const outDataUrl = await new Promise((resolve) => {
    const r = new FileReader();
    r.onloadend = () => resolve(r.result);
    r.readAsDataURL(outBlob);
  });

  return outDataUrl;
}

async function ensureOffscreen() {
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({});
    const exists = contexts.some((c) => c.contextType === "OFFSCREEN_DOCUMENT");
    if (exists) return;
  }

  await chrome.offscreen.createDocument({
    url: chrome.runtime.getURL("/local-ocr.html"),
    reasons: ["WORKERS"],
    justification: "Run PaddleOCR locally using WebAssembly.",
  });
}

// Share the same loading page if two Firefox scans start together.
let firefoxPage;

function loadFirefoxPage() {
  if (!firefoxPage) {
    firefoxPage = new Promise((resolve, reject) => {
      const frame = document.createElement("iframe");
      frame.hidden = true;
      frame.src = browser.runtime.getURL("/local-ocr.html");
      frame.onload = () => {
        if (frame.contentWindow?.recognize) {
          resolve(frame.contentWindow);
        } else {
          frame.remove();
          firefoxPage = undefined;
          reject(new Error("Could not load the OCR page"));
        }
      };
      document.body.append(frame);
    });
  }
  return firefoxPage;
}

async function runLocalOcr(imageDataUrl) {
  // Firefox has a background page where we can embed the same OCR document.
  if (import.meta.env.FIREFOX) {
    const page = await loadFirefoxPage();
    return page.recognize(imageDataUrl);
  }

  // Chrome's service worker needs a separate document to run PaddleOCR.
  const response = await browser.runtime.sendMessage({
    type: "OCR_LOCAL",
    imageDataUrl,
  });
  if (!response?.ok) throw new Error(response?.error || "Local OCR failed");
  return response.result;
}

export function initOcrHandlers() {
  onMessage("CAPTURE_TAB", async ({ data }) => {
    // Tutorial scans use a one-shot crop and should not leave crop mode enabled.
    const shouldDisableCropAfterCapture = Boolean(
      data?.disableCropAfterCapture,
    );

    try {
      // take screenshot, data gets stored in dataURL
      const dataUrl = await browser.tabs.captureVisibleTab();

      // get settings
      const { crop, cropXStart, cropYStart, cropXEnd, cropYEnd } =
        await browser.storage.sync.get([
          "crop",
          "cropXStart",
          "cropYStart",
          "cropXEnd",
          "cropYEnd",
        ]);
      const cropOverride = normalizeCropRect(
        data?.cropOverride,
        data.cssW,
        data.cssH,
      );
      // Prefer the one-shot tutorial crop, otherwise fall back to stored user
      // crop settings.
      const effectiveCropEnabled = Boolean(cropOverride || crop);
      const effectiveCropXStart = cropOverride?.cropXStart ?? cropXStart;
      const effectiveCropYStart = cropOverride?.cropYStart ?? cropYStart;
      const effectiveCropXEnd = cropOverride?.cropXEnd ?? cropXEnd;
      const effectiveCropYEnd = cropOverride?.cropYEnd ?? cropYEnd;

      if (!import.meta.env.FIREFOX) await ensureOffscreen();

      const outDataUrl = await downscaleDataUrlToViewport(
        dataUrl,
        data.cssW,
        data.cssH,
        {
          crop: effectiveCropEnabled,
          startX: effectiveCropEnabled ? effectiveCropXStart : 0,
          startY: effectiveCropEnabled ? effectiveCropYStart : 0,
          endX: effectiveCropEnabled ? effectiveCropXEnd : data.cssW,
          endY: effectiveCropEnabled ? effectiveCropYEnd : data.cssH,
        },
      );

      const result = await runLocalOcr(outDataUrl);
      return {
        ok: true,
        mode: "local_ocr",
        result,
        scalingFactor: 1,
        crop: effectiveCropEnabled,
        startX: effectiveCropEnabled ? effectiveCropXStart : 0,
        startY: effectiveCropEnabled ? effectiveCropYStart : 0,
      };
    } catch (err) {
      console.error("CAPTURE_TAB failed:", err);
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      if (shouldDisableCropAfterCapture) {
        // Reset only the crop-mode flag; stored crop dimensions remain available
        // for users who intentionally configured them later.
        await browser.storage.sync.set({ crop: false });
      }
    }
  });
}
