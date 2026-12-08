import { HAND_LIMIT, type GameState } from "@engine/engine";
import { useState } from "react";
import { CardArt } from "../art/scenery";
import { nextUseLabel, typeLabel } from "../lib/view";
import { Sheet } from "./Sheet";

/** Hand limit at month end: choose the cards to let go before the next month begins. */
export function DiscardSheet({ game, need, onConfirm, onClose }: { game: GameState; need: number; onConfirm: (cardIds: string[]) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const toggle = (cardId: string) =>
    setChosen((current) => (current.includes(cardId) ? current.filter((id) => id !== cardId) : current.length < need ? [...current, cardId] : current));
  const rest = need - chosen.length;
  return (
    <Sheet
      title={`手札は${HAND_LIMIT}枚まで`}
      onClose={onClose}
      className="discard-sheet"
      footer={
        <button type="button" className="btn btn-primary btn-wide" disabled={rest > 0} onClick={() => onConfirm(chosen)}>
          {rest > 0 ? `あと${rest}枚えらぼう` : `${chosen.length}枚すてて次の月へ`}
        </button>
      }
    >
      <p className="sheet-lead">
        次の月へ進む前に、あと<b>{need}枚</b>すてよう。すてたカードは捨て札へ。植えどきが遠いカードから手放すのがおすすめ。
      </p>
      <ul className="discard-list">
        {game.hand.map((card) => {
          const picked = chosen.includes(card.instanceId);
          return (
            <li key={card.instanceId}>
              <button type="button" className={`discard-item type-${card.type}${picked ? " is-picked" : ""}`} aria-pressed={picked} onClick={() => toggle(card.instanceId)}>
                <span className="discard-art">
                  <CardArt card={card} />
                </span>
                <span className="discard-text">
                  <strong>{card.name}</strong>
                  <small>
                    {typeLabel[card.type]}・{nextUseLabel(game, card)}
                  </small>
                </span>
                <span className="discard-mark" aria-hidden="true">
                  {picked ? "すてる" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
