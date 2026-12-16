import { completeTutorial } from "./tutorial";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import { pinyinSyllable } from "@/lib/pinyin";

// Zhongwen's standard tone palette, indexed by Mandarin tone number.
const colors = ["", "#ee363e", "#f47c36", "#73bb4f", "#649cd3", "#a0a0a0"];

// Combine alternate Cantonese readings of the same sense, e.g. 丸 jyun2/jyun4.
function displayRows(entries) {
  const rows = [];
  for (const entry of entries) {
    if (!entry.spoken) rows.push(entry);
    const meanings = entry.spoken
      ? [entry.meaning]
      : (entry.cantoneseMeanings ?? []);
    for (const meaning of meanings) {
      const existing = rows.find(
        (row) =>
          row.spoken &&
          row.traditional === entry.traditional &&
          row.pinyin === entry.pinyin &&
          row.meaning === meaning,
      );
      if (existing) {
        existing.jyutping += "/" + entry.jyutping;
      } else {
        rows.push({ ...entry, meaning, spoken: true });
      }
    }
  }
  return rows;
}

function Entry({ entry }) {
  // Some Cantonese entries join numbered Pinyin syllables without spaces.
  const syllables = entry.pinyin
    .replace(/([1-5])(?=[a-zü])/gi, "$1 ")
    .split(/\s+/);
  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          columnGap: 10,
          fontSize: 16,
          lineHeight: "25px",
        }}
      >
        <span
          lang="zh"
          style={{ fontSize: 18, color: "#7070e0", marginRight: 4 }}
        >
          {entry.simplified}
          {entry.traditional !== entry.simplified && " " + entry.traditional}
        </span>
        <span>
          {syllables.map((syllable, i) => {
            const { text, tone } = pinyinSyllable(syllable);
            return (
              <span key={i} style={{ color: colors[tone] }}>
                {i > 0 && " "}
                {text}
              </span>
            );
          })}
        </span>
        {entry.jyutping && <span>{entry.jyutping}</span>}
        {entry.spoken && <span style={{ marginLeft: "auto" }}>Cant.</span>}
      </div>
      <div>{entry.meaning}</div>
    </div>
  );
}

export default function Dictionary({ layer, cantonese, initialPoint }) {
  const [popup, setPopup] = useState(null);
  const card = useRef(null);
  const hideTimer = useRef();
  const scheduleHide = useRef();

  useEffect(() => {
    const container = layer.current;
    let active;
    let highlighted = [];
    let lookupTimer;

    function clear() {
      clearTimeout(lookupTimer);
      clearTimeout(hideTimer.current);
      active = null;
      for (const letter of highlighted) {
        letter.style.background = "";
        letter.style.color = "";
        letter.style.textShadow = "";
      }
      highlighted = [];
      setPopup(null);
    }

    function hover(event, delay = 65) {
      const letter = event.target;
      if (!letter.hasAttribute("data-character")) return;
      clearTimeout(hideTimer.current);
      if (active === letter) return;
      clear();
      if (!/\p{Script=Han}/u.test(letter.textContent)) return;
      active = letter;
      // Wait briefly so moving across a sentence doesn't request every character.
      lookupTimer = setTimeout(async () => {
        if (!letter.isConnected) return;
        const letters = Array.from(letter.parentElement.children);
        const start = letters.indexOf(letter);
        const text = letters
          .slice(start, start + 24)
          .map((el) => el.textContent)
          .join("");
        try {
          const entries = await sendMessage(
            "LOOKUP_WORD",
            { text, cantonese },
            "background",
          );
          // A slow first lookup may finish after the pointer has moved.
          if (active !== letter || !entries.length || !letter.isConnected)
            return;
          highlighted = letters.slice(start, start + entries[0].length);
          for (const el of highlighted) {
            el.style.background = "#ffe16a";
            el.style.color = "#161616";
            el.style.textShadow = "none";
          }
          setPopup({ entries, anchor: letter.getBoundingClientRect() });
          // A quick scan alone doesn't finish the demo. Wait for a real definition.
          if (initialPoint) completeTutorial(true);
        } catch (error) {
          if (active === letter)
            setPopup({ entries: [], anchor: letter.getBoundingClientRect() });
          console.warn("Dictionary lookup failed", error);
        }
      }, delay);
    }

    function leave() {
      // Give the pointer time to cross the gap and scroll the dictionary.
      clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(clear, 180);
    }
    scheduleHide.current = leave;
    container.addEventListener("mouseover", hover);
    container.addEventListener("mouseout", leave);
    window.addEventListener("resize", clear);
    // OCR may finish while the mouse is still. Look up the character already
    // under the pointer without requiring another mouse movement.
    if (initialPoint) {
      const root = container.getRootNode();
      const target = root.elementFromPoint(initialPoint.x, initialPoint.y);
      if (target?.matches(":hover") && container.contains(target))
        hover({ target }, 0);
    }
    return () => {
      clear();
      container.removeEventListener("mouseover", hover);
      container.removeEventListener("mouseout", leave);
      window.removeEventListener("resize", clear);
    };
  }, [layer, cantonese, initialPoint]);

  useLayoutEffect(() => {
    if (!popup) return;
    const { anchor } = popup;
    const el = card.current;
    const below = window.innerHeight - anchor.bottom;
    const above = anchor.top;
    const useBelow = below >= 300 || below >= above;
    el.style.maxHeight =
      Math.min(380, Math.max(80, (useBelow ? below : above) - 18)) + "px";
    el.style.left =
      Math.max(
        8,
        Math.min(anchor.left, window.innerWidth - el.offsetWidth - 8),
      ) + "px";
    el.style.top =
      Math.max(
        8,
        useBelow ? anchor.bottom + 7 : anchor.top - el.offsetHeight - 7,
      ) + "px";
  }, [popup]);

  if (!popup) return null;
  return (
    <aside
      ref={card}
      aria-label="Chinese dictionary"
      dir="ltr"
      onMouseEnter={() => clearTimeout(hideTimer.current)}
      onMouseLeave={() => scheduleHide.current()}
      style={{
        position: "fixed",
        zIndex: 2147483647,
        pointerEvents: "auto",
        // Short lookups stay narrow, while long definitions wrap at the screen edge.
        width: "max-content",
        maxWidth: "min(610px, calc(100vw - 16px))",
        boxSizing: "border-box",
        overflowY: "auto",
        overscrollBehavior: "contain",
        background: "#ffffbf",
        color: "#000",
        border: "1px solid #d0d0d0",
        padding: 4,
        borderRadius: 5,
        boxShadow: "6px 7px 10px -3px rgba(0, 0, 0, 0.38)",
        font: "12px/16px Tahoma, Geneva, sans-serif",
        textAlign: "left",
        letterSpacing: "normal",
        userSelect: "text",
        overflowWrap: "anywhere",
      }}
    >
      {popup.entries.length === 0 &&
        "Dictionary unavailable. Try scanning again."}
      {displayRows(popup.entries).map((entry, i) => (
        <Entry key={i} entry={entry} />
      ))}
    </aside>
  );
}
