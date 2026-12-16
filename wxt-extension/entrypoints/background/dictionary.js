import { onMessage } from "webext-bridge/background";
import { indexWords, lookup } from "../../lib/dictionary";

const dictionaries = new Map();

async function loadIndex(name) {
  const url = chrome.runtime.getURL("dictionary/" + name + ".gz");
  const response = await fetch(url);
  if (!response.ok) throw new Error("Cannot load " + name);
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return indexWords(await new Response(stream).text());
}

// Share one copy between tabs and between hovers while the worker is awake.
function getIndex(name) {
  if (!dictionaries.has(name)) {
    const pending = loadIndex(name).catch((error) => {
      dictionaries.delete(name);
      throw error;
    });
    dictionaries.set(name, pending);
  }
  return dictionaries.get(name);
}

export function initDictionary() {
  onMessage("LOOKUP_WORD", async ({ data }) => {
    const mandarin = await getIndex("cedict");
    let cantonese;
    if (data.cantonese) {
      cantonese = {
        readings: await getIndex("cccedict-canto-readings-150923"),
        words: await getIndex("cccanto-170202"),
      };
    }
    return lookup(data.text, mandarin, cantonese);
  });
}
