import { useEffect, useRef, useState } from 'react';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import type { Game, GameState } from '../../domain/mahjong/game';
import { seatWind } from '../../domain/mahjong/game';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { windName } from './summary';

const sw = t.game.swap;

/** 換位：揀兩位玩家交換座位。莊家位、圈風不變（規則見 domain/mahjong/game.ts）。 */
export function SwapSheet({
  game,
  state,
  onClose,
}: {
  game: Game;
  state: GameState;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Seat[]>([]);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const toggle = (seat: Seat) =>
    setPicked((p) => (p.includes(seat) ? p.filter((s) => s !== seat) : [...p, seat].slice(-2)));

  const confirmSwap = async () => {
    const [a, b] = picked;
    if (a === undefined || b === undefined) return;
    const saved = await repo.addRound(game.id, { kind: 'swap', a, b });
    if (saved.ok) onClose();
  };

  return (
    <dialog ref={ref} className="sheet" aria-label={sw.title} onClose={onClose}>
      <div className="sheet-body">
        <h2 className="sheet-title">{sw.title}</h2>
        <div className="sheet-seats swap-seats">
          {SEATS.map((seat) => (
            <button
              key={seat}
              type="button"
              className="chip"
              aria-pressed={picked.includes(seat)}
              onClick={() => toggle(seat)}
            >
              {windName(seatWind(seat, state.dealer.dealer))} {game.players[state.playerAt[seat]]}
            </button>
          ))}
        </div>
        <p className="muted game-detail">{sw.rule}</p>
        <div className="sheet-actions">
          <button type="button" className="btn" onClick={() => ref.current?.close()}>
            {t.game.sheet.cancel}
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={picked.length !== 2}
            onClick={confirmSwap}
          >
            {sw.confirm}
          </button>
        </div>
      </div>
    </dialog>
  );
}
