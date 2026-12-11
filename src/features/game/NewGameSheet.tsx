import { useState } from 'react';
import { t } from '../../content/zh-HK';
import { useSheet } from './useSheet';

const n = t.game.newGame;

export interface KeepChoice {
  players: boolean;
  rules: boolean;
}

/** 牌桌上「開新牌局」：揀沿用玩家／玩法；目前牌局會結束（紀錄保留）。 */
export function NewGameSheet({
  onConfirm,
  onClose,
}: {
  onConfirm: (keep: KeepChoice) => void;
  onClose: () => void;
}) {
  const [keep, setKeep] = useState<KeepChoice>({ players: true, rules: true });
  const sheet = useSheet(onClose);

  return (
    <dialog ref={sheet.ref} className="sheet" aria-label={n.title} onClose={sheet.onClose}>
      <div className="sheet-body">
        <h2 className="sheet-title">{n.title}</h2>
        <p className="muted">{n.note}</p>
        <div className="chips">
          {(['players', 'rules'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="chip"
              aria-pressed={keep[k]}
              onClick={() => setKeep({ ...keep, [k]: !keep[k] })}
            >
              {n.keep[k]}
            </button>
          ))}
        </div>
        <div className="sheet-actions">
          <button type="button" className="btn" onClick={() => sheet.close()}>
            {t.game.sheet.cancel}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              onConfirm(keep);
              sheet.close();
            }}
          >
            {n.confirm}
          </button>
        </div>
      </div>
    </dialog>
  );
}
