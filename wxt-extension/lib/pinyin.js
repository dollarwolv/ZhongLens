// CC-CEDICT stores tones as digits. Put each mark on the correct vowel.
export function pinyinSyllable(syllable) {
  const match = syllable.match(/^(.+)([1-5])$/);
  if (!match) return { text: syllable, tone: 5 };
  const tone = Number(match[2]);
  const text = match[1].replaceAll("u:", "ü").replaceAll("U:", "Ü");
  if (tone === 5) return { text, tone };

  // Prefer a or e, then the o in ou, otherwise the final vowel.
  let index = text.search(/[ae]|ou/i);
  if (index < 0) index = text.search(/[iouü](?!.*[iouü])/i);
  if (index < 0) return { text: syllable, tone };
  const marks = ["", "\u0304", "\u0301", "\u030c", "\u0300"];
  const marked = text.slice(0, index + 1) + marks[tone] + text.slice(index + 1);
  return { text: marked.normalize("NFC"), tone };
}
