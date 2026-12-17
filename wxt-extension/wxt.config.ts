import { extensionOpenCV } from "./scripts/extension-opencv";
import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "ZhongLens",
    permissions: browser === "firefox" ? ["storage"] : ["storage", "offscreen"],
    ...(browser === "firefox"
      ? {
          // Firefox needs a stable extension ID for storage.sync.
          browser_specific_settings: {
            gecko: {
              id: "zhonglens@zhonglens.dev",
              data_collection_permissions: {
                required: ["none"],
                optional: ["technicalAndInteraction"],
              },
            },
          },
        }
      : {
            key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA5QX0bnk8nrI56AcRAVQhbDH53JESy9vamUSsEPcLhoVOwuKbyy2PUUDU6SYWB17e4WK6rB6zvs97LuuaG1sAWSak+DpMR1hOINjHe+bU7zS0ScYJXFuktC4iO4H5zIvhQJyokXo9/o/soAHBakdb7zC4TynO1CuVRzaI9NB671U7pTSHsDikXqheQE8xoCRQ4b2Gjd9s4ufNQOo7yh9gal+W+HEXYEDfH6ovj1egYMncZVIMc2mQ0fSg5EmkTY5W/NEEf5RDL6x4+9UpAr4kwu/J+RZiBYEYoS22jBo7LvsdTmDNuR4axwWqqO9Dq0eeTfLATYjOiWWk8mWgdi/h2QIDAQAB",
        }),
    version: "0.4.0",
    host_permissions: ["<all_urls>"],
    content_security_policy: {
      extension_pages:
        "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
  }),
  hooks: {
    "build:publicAssets"(wxt, files) {
      if (wxt.config.browser !== "firefox") return;
      files.push({
        absoluteSrc: path.resolve("node_modules/.cache/zhonglens/firefox/opencv.wasm"),
        relativeDest: "opencv.wasm",
      });
    },
  },
  vite: ({ browser }) => ({
    plugins: [tailwindcss()],
    resolve: {
      alias: [
        // Keep Chrome's website-origin collection out of Firefox bundles.
        {
          find: "#posthog-client",
          replacement: path.resolve(
            __dirname,
            browser === "firefox" ? "lib/firefoxPosthog.js" : "lib/chromePosthog.js",
          ),
        },
        { find: "@techstark/opencv-js", replacement: extensionOpenCV(browser) },
        { find: "@", replacement: path.resolve(__dirname, "./") },
        // Only bundle the CPU runtime. The default also includes WebGPU.
        { find: /^onnxruntime-web$/, replacement: "onnxruntime-web/wasm" },
      ],
    },
  }),
});
