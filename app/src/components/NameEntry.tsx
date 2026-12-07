import { useState } from "react";
import { Icon } from "../art/Icon";
import { feedback } from "../lib/feedback";
import { NAME_CHARS, NAME_LENGTH } from "../lib/ranking";

const chars = [...NAME_CHARS];

function initialSlots(previous: string): string[] {
  const letters = [...previous].filter((char) => chars.includes(char)).slice(0, NAME_LENGTH);
  while (letters.length < NAME_LENGTH) letters.push("A");
  return letters;
}

/** Old arcade-style initials: three slots, ▲▼ to roll each letter, or tap a letter on the board. */
export function NameEntry({ previous, onSubmit, onSkip }: { previous: string; onSubmit: (name: string) => void; onSkip: () => void }) {
  const [slots, setSlots] = useState(() => initialSlots(previous));
  const [cursor, setCursor] = useState(0);

  const roll = (slot: number, step: number) => {
    feedback.tap();
    setCursor(slot);
    setSlots((current) => current.map((char, index) => (index === slot ? chars[(chars.indexOf(char) + step + chars.length) % chars.length] : char)));
  };

  const put = (char: string) => {
    feedback.tap();
    setSlots((current) => current.map((value, index) => (index === cursor ? char : value)));
    setCursor((current) => Math.min(NAME_LENGTH - 1, current + 1));
  };

  return (
    <section className="name-entry" aria-label="ランキングに名前を登録">
      <p className="name-entry-title">
        <Icon name="trophy" size={18} /> ランキングに名前をのこそう
      </p>
      <div className="name-slots">
        {slots.map((char, index) => (
          <div key={index} className={`name-slot${index === cursor ? " on" : ""}`}>
            <button type="button" className="slot-arrow" onClick={() => roll(index, 1)} aria-label={`${index + 1}文字目を次の文字に`}>
              ▲
            </button>
            <button type="button" className="slot-char" onClick={() => setCursor(index)} aria-label={`${index + 1}文字目：${char}`}>
              {char}
            </button>
            <button type="button" className="slot-arrow" onClick={() => roll(index, -1)} aria-label={`${index + 1}文字目を前の文字に`}>
              ▼
            </button>
          </div>
        ))}
      </div>
      <div className="name-board" role="group" aria-label="文字盤">
        {chars.map((char) => (
          <button key={char} type="button" onClick={() => put(char)}>
            {char}
          </button>
        ))}
      </div>
      <div className="name-actions">
        <button type="button" className="btn btn-ghost" onClick={onSkip}>
          登録しない
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            feedback.success(2);
            onSubmit(slots.join(""));
          }}
        >
          とうろく
        </button>
      </div>
    </section>
  );
}
