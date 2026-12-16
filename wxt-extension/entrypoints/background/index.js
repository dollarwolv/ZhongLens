import "webext-bridge/background";
import { initOcrHandlers } from "./ocr";
import { initGeneralHandlers } from "./general";

export default defineBackground(() => {
  initGeneralHandlers();
  initOcrHandlers();
});
