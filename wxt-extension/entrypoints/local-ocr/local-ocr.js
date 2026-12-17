import { PaddleOCR } from "@paddleocr/paddleocr-js";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

// Keep the models in memory between scans, including when two scans start together.
let enginePromise;

function getEngine() {
  if (!enginePromise) {
    enginePromise = PaddleOCR.create({
      textDetectionModelName: "PP-OCRv5_mobile_det",
      textDetectionModelAsset: { url: chrome.runtime.getURL("paddle/det.tar") },
      textRecognitionModelName: "PP-OCRv5_mobile_rec",
      textRecognitionModelAsset: { url: chrome.runtime.getURL("paddle/rec.tar") },
      ortOptions: {
        backend: "wasm",
        numThreads: 1,
        wasmPaths: { wasm: new URL(wasmUrl, location.href).href },
      },
    }).catch((error) => {
      // Allow the next scan to retry if loading failed.
      enginePromise = undefined;
      throw error;
    });
  }
  return enginePromise;
}

async function recognize(imageDataUrl) {
  const engine = await getEngine();
  const image = await fetch(imageDataUrl);
  const [result] = await engine.predict(await image.blob(), {
    textRecScoreThresh: 0.9, // Match the Python backend.
  });

  // Return only the text and coordinates needed by the overlay.
  return result.items.map(({ text, poly }) => [text, poly]);
}

// Firefox embeds this page in its background page and can call it directly.
if (import.meta.env.FIREFOX) {
  window.recognize = recognize;
} else {
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type !== "OCR_LOCAL") return;

    recognize(msg.imageDataUrl)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: String(error) }));

    return true; // Keep the message channel open while OCR runs.
  });
}
