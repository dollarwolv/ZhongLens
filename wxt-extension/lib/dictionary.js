// Both dictionary formats start with traditional and simplified headwords.
// Keep the original lines and parse pronunciations only for matching words.
export function indexWords(source) {
  const index = new Map();
  for (const line of source.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const [traditional, simplified] = line.split(" ", 2);
    if (!simplified) continue;
    for (const word of new Set([traditional, simplified])) {
      if (!index.has(word)) index.set(word, []);
      index.get(word).push(line);
    }
  }
  return index;
}

function parseEntry(line) {
  const match = line.match(
    /^(\S+) (\S+) \[([^\]]+)\](?: \{([^}]+)\})?(?: \/(.*)\/)?/,
  );
  if (!match) return null;
  const [, traditional, simplified, pinyin, jyutping, meaning] = match;
  return {
    traditional,
    simplified,
    pinyin,
    jyutping,
    meaning: meaning?.replaceAll("/", "; "),
  };
}

function entries(index, word) {
  return (index?.get(word) ?? []).map(parseEntry).filter(Boolean);
}

export function lookup(text, mandarin, cantonese) {
  const matches = [];
  const characters = Array.from(text);
  // Start at the hovered character. Show the longest word before shorter matches.
  for (let length = characters.length; length > 0; length--) {
    const word = characters.slice(0, length).join("");
    const definitions = entries(mandarin, word);
    const readings = entries(cantonese?.readings, word);
    const spoken = entries(cantonese?.words, word);

    for (const entry of definitions) {
      // Match the reading to the pronunciation, especially for words like 行.
      const readingsForEntry = readings.filter(
        (r) =>
          r.traditional === entry.traditional &&
          r.pinyin.toLowerCase() === entry.pinyin.toLowerCase(),
      );
      const sounds = readingsForEntry.map((r) => r.jyutping);
      entry.jyutping = [...new Set(sounds)].join(" / ");
      entry.length = length;
    }
    // A word can occur in both dictionaries. Keep its extra Cantonese
    // meanings under the same headword when the readings already agree.
    for (const entry of spoken) {
      if (!entry.meaning) continue;
      const sameWord = definitions.find(
        (d) =>
          d.traditional === entry.traditional && d.jyutping === entry.jyutping,
      );
      if (!sameWord) {
        definitions.push({ ...entry, length, spoken: true });
      } else if (sameWord.meaning !== entry.meaning) {
        sameWord.cantoneseMeanings ??= [];
        sameWord.cantoneseMeanings.push(entry.meaning);
      }
    }
    matches.push(...definitions);
    if (matches.length >= 8) break;
  }
  return matches.slice(0, 8);
}
