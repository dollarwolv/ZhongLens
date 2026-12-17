import { initFirefoxAnalytics } from "./firefoxAnalytics";
import { initDictionary } from "./dictionary";
import "webext-bridge/background";
import { initOcrHandlers } from "./ocr";
import { initGeneralHandlers } from "./general";

export default defineBackground(() => {
  if (import.meta.env.FIREFOX) initFirefoxAnalytics();
  initGeneralHandlers();
  initDictionary();
  initOcrHandlers();
});
