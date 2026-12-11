import { useState } from 'react';
import { FALSE_WIN_DEALER_DEFAULT } from '../../config/mahjong/falseWin';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import { type Game, type GameState, scoreRound } from '../../domain/mahjong/game';
import { twFalseWinTai } from '../../domain/mahjong/tw';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { DeltaPreview, SheetHead } from './Sheet';
import { useSheet } from './useSheet';

const g = t.game;
const f = g.falseWin;

/** 詐糊：揀詐糊者 → 預覽四家收付 → 確認。賠付及莊家處理全部由 domain 計。 */
export function FalseWinSheet({
  game,
  state,
  onClose,
}: {
  game: Game;
  state: GameState;
  onClose: () => void;
}) {
  const { rules } = game;
  const variant = rules.variant;
  const name = (seat: Seat) => game.players[state.playerAt[seat]];
  const [seat, setSeat] = useState<Seat | null>(null);
  const [saving, setSaving] = useState(false);
  const sheet = useSheet(onClose);
  const result = seat === null ? null : scoreRound(rules, state, { kind: 'falseWin', seat });
  const rule = variant === 'hk' ? f.hkRule(rules.hk.capFan) : f.twRule;
  // 台灣：開局時冇台數上限又冇設 N → 唔可以記。
  const unavailable = variant === 'tw' && twFalseWinTai(rules.tw) === null;
  const message = unavailable
    ? g.sheet.errors.falseWinTaiMissing
    : result && !result.ok
      ? g.sheet.errors.notInteger
      : f.dealerNote[rules.falseWinDealer ?? FALSE_WIN_DEALER_DEFAULT];

  const confirm = async () => {
    if (seat === null || !result?.ok || saving) return;
    setSaving(true);
    const saved = await repo.addRound(game.id, { kind: 'falseWin', seat });
    setSaving(false);
    if (saved.ok) onClose();
  };

  return (
    <dialog ref={sheet.ref} className="sheet" aria-label={f.name[variant]} onClose={sheet.onClose}>
      <div className="sheet-body">
        <SheetHead title={f.name[variant]} onClose={sheet.close} />
        <p className="muted game-detail">{rule}</p>
        <fieldset className="game-fieldset sheet-group">
          <legend className="stepper-label">{f.pick[variant]}</legend>
          <div className="sheet-seats swap-seats">
            {SEATS.map((s) => (
              <button
                key={s}
                type="button"
                className="chip"
                aria-pressed={seat === s}
                disabled={unavailable}
                onClick={() => setSeat(s)}
              >
                {name(s)}
              </button>
            ))}
          </div>
        </fieldset>
        <DeltaPreview
          name={name}
          deltas={result?.ok ? result.round.deltas : null}
          currency={rules.currency}
        />
        <p className={unavailable ? 'error' : 'muted game-detail'} aria-live="polite">
          {message}
        </p>
        <div className="sheet-actions">
          <button type="button" className="btn" onClick={() => sheet.close()}>
            {g.sheet.cancel}
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!result?.ok || saving}
            onClick={confirm}
          >
            {f.confirm[variant]}
          </button>
        </div>
      </div>
    </dialog>
  );
}
