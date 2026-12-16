import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sendMessage } from "webext-bridge/content-script";
import { pinyinSyllable } from "@/lib/pinyin";

const colors = ["", "#b91c1c", "#15803d", "#1d4ed8", "#9333a2", "#52525b"];

function Entry({ entry }) {
  return (
    <div style={{ padding: "8px 0", borderBottom: "1px solid #e6debc" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: "4px 10px",
        }}
      >
        <strong lang="zh" style={{ fontSize: 21, color: "#152347" }}>
          {entry.simplified}
          {entry.traditional !== entry.simplified && " " + entry.traditional}
        </strong>
        {!entry.spoken && (
          <span style={{ fontSize: 17, fontWeight: 600 }}>
            {entry.pinyin.split(" ").map((syllable, i) => {
              const { text, tone } = pinyinSyllable(syllable);
              return (
                <span key={i} style={{ color: colors[tone] }}>
                  {text}{" "}
                </span>
              );
            })}
          </span>
        )}
      </div>
      {entry.jyutping && (
        <div style={{ color: "#08665c", fontWeight: 600 }}>
          <small>粵 · Jyutping </small>
          {entry.jyutping}
        </div>
      )}
      <div>{entry.meaning}</div>
      {entry.cantoneseMeanings?.map((meaning, i) => (
        <div key={i}>
          <strong style={{ color: "#08665c" }}>粵 </strong>
          {meaning}
        </div>
      ))}
    </div>
  );
}

export default function Dictionary({ layer, cantonese }) {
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

    function hover(event) {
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
        } catch (error) {
          if (active === letter)
            setPopup({ entries: [], anchor: letter.getBoundingClientRect() });
          console.warn("Dictionary lookup failed", error);
        }
      }, 65);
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
    return () => {
      clear();
      container.removeEventListener("mouseover", hover);
      container.removeEventListener("mouseout", leave);
      window.removeEventListener("resize", clear);
    };
  }, [layer, cantonese]);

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
        width: "min(370px, 96vw)",
        overflowY: "auto",
        overscrollBehavior: "contain",
        background: "#fffbe5",
        color: "#20242c",
        border: "1px solid #948355",
        padding: "3px 14px",
        borderRadius: 8,
        boxShadow: "0 6px 24px #0004",
        font: "15px/1.45 system-ui, sans-serif",
        userSelect: "text",
        overflowWrap: "anywhere",
      }}
    >
      {popup.entries.length === 0 &&
        "Dictionary unavailable. Try scanning again."}
      {popup.entries.map((entry, i) => (
        <Entry key={i} entry={entry} />
      ))}
    </aside>
  );
}
