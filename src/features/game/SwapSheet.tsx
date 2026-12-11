import { useEffect, useRef, useState } from 'react';
import { MAX_PLAYER_NAME_LENGTH } from '../../config/app';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import type { Game, GameState, Players } from '../../domain/mahjong/game';
import { seatWind } from '../../domain/mahjong/game';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { isValidPlayerName } from '../../domain/mahjong/validate';
import { windName } from './summary';

const sw = t.game.swap;

/**
 * 換位／改名。換位：揀兩位玩家交換座位（莊家位、圈風不變，規則見 domain/mahjong/game.ts）。
 * 改名：只改顯示名稱，座位、累計及紀錄不變。
 */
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
  const [names, setNames] = useState<string[]>(() => [...game.players]);
  const [status, setStatus] = useState<string | null>(null);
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
    if (saved.ok) ref.current?.close();
  };

  const namesValid = names.every(isValidPlayerName);
  const saveNames = async () => {
    if (!namesValid) return setStatus(t.game.setup.nameInvalid);
    await repo.renamePlayers(game.id, names as Players);
    setStatus(sw.saved);
  };

  return (
    <dialog ref={ref} className="sheet" aria-label={sw.title} onClose={onClose}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 className="sheet-title">{sw.title}</h2>
          <button type="button" className="link" onClick={() => ref.current?.close()}>
            {t.game.close}
          </button>
        </div>

        <fieldset className="game-fieldset sheet-group">
          <legend className="stepper-label">{sw.pick}</legend>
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
        </fieldset>
        <p className="muted game-detail">{sw.rule}</p>
        <button
          type="button"
          className="btn primary"
          disabled={picked.length !== 2}
          onClick={confirmSwap}
        >
          {sw.confirm}
        </button>

        <fieldset className="game-fieldset sheet-group swap-rename">
          <legend className="stepper-label">{sw.rename}</legend>
          {SEATS.map((player) => (
            <label key={player} className="field">
              <span className="sr-only">{sw.nameOf(game.players[player])}</span>
              <input
                value={names[player]}
                maxLength={MAX_PLAYER_NAME_LENGTH}
                autoComplete="off"
                onChange={(e) => {
                  const next = [...names];
                  next[player] = e.target.value;
                  setNames(next);
                  setStatus(null);
                }}
              />
            </label>
          ))}
        </fieldset>
        {status && <p className={status === sw.saved ? 'muted' : 'error'}>{status}</p>}
        <button type="button" className="btn" onClick={saveNames}>
          {sw.saveNames}
        </button>
      </div>
    </dialog>
  );
}
