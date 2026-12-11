import { useState } from 'react';
import { HK_MAX_FAN } from '../../config/mahjong/hk';
import { TW_PICK_MAX_TAI } from '../../config/mahjong/tw';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import { type Game, type GameState, type RoundInput, scoreRound } from '../../domain/mahjong/game';
import { hkMultiWinEnabled } from '../../domain/mahjong/hk';
import { formatMinor } from '../../domain/mahjong/money';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { Stepper } from './controls';
import { HelperSheet } from './HelperSheet';
import { useSheet } from './useSheet';

const g = t.game;

/** 點食糊玩家後的 bottom sheet：左欄番／台數、右欄出銃者（或自摸）→ 預覽 → 確認。 */
export function WinSheet({
  game,
  state,
  winner,
  onClose,
}: {
  game: Game;
  state: GameState;
  winner: Seat;
  onClose: () => void;
}) {
  const { rules } = game;
  /** 座位 → 目前坐喺度嘅玩家名稱。 */
  const name = (seat: Seat) => game.players[state.playerAt[seat]];
  const variant = rules.variant;
  const minPoints = variant === 'hk' ? rules.hk.minFan : 0;

  const pointList =
    variant === 'hk'
      ? Array.from(
          { length: Math.max(0, rules.hk.capFan - minPoints + 1) },
          (_, i) => minPoints + i,
        )
      : Array.from({ length: (rules.tw.capTai || TW_PICK_MAX_TAI) + 1 }, (_, i) => i);

  /** 出銃者座位，或 'self' = 自摸。 */
  const [who, setWho] = useState<Seat | 'self' | null>(null);
  const [points, setPoints] = useState(variant === 'hk' ? minPoints : 1);
  const [multi, setMulti] = useState(false);
  const [extras, setExtras] = useState<{ seat: Seat; points: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const [helper, setHelper] = useState(false);
  const sheet = useSheet(onClose);

  const selfDraw = who === 'self';
  const discarder = typeof who === 'number' ? who : null;
  const multiAllowed = variant === 'hk' && hkMultiWinEnabled(rules.hk);
  const others = SEATS.filter((s) => s !== winner);
  const input: RoundInput | null = selfDraw
    ? { kind: 'win', winner, selfDraw: true, points }
    : discarder === null
      ? null
      : multi && extras.length
        ? { kind: 'multiWin', discarder, winners: [{ seat: winner, points }, ...extras] }
        : { kind: 'win', winner, selfDraw: false, discarder, points };
  const result = input ? scoreRound(rules, state, input) : null;

  let message: string = g.sheet.errors.invalidSeats[variant];
  if (result?.ok) message = g.sheet.balanced;
  else if (result && !result.ok)
    message =
      result.error === 'belowMinFan'
        ? g.sheet.errors.belowMinFan(minPoints)
        : result.error === 'invalidSeats'
          ? g.sheet.errors.invalidSeats[variant]
          : g.sheet.errors[result.error];

  const confirmRound = async () => {
    if (!input || !result?.ok || saving) return;
    setSaving(true);
    const saved = await repo.addRound(game.id, input);
    setSaving(false);
    if (saved.ok) onClose();
  };

  const pickWho = (next: Seat | 'self') => {
    setWho(next);
    if (next === 'self') {
      setMulti(false);
      setExtras([]);
    } else setExtras((xs) => xs.filter((x) => x.seat !== next));
  };

  const toggleExtra = (seat: Seat) =>
    setExtras((xs) =>
      xs.some((x) => x.seat === seat)
        ? xs.filter((x) => x.seat !== seat)
        : [...xs, { seat, points: minPoints }],
    );

  const lastPoint = pointList[pointList.length - 1];
  const pointLabel = (p: number) =>
    variant === 'hk' && p === lastPoint ? g.sheet.capPlus(p) : String(p);

  return (
    <dialog
      ref={sheet.ref}
      className="sheet"
      aria-label={g.sheet.title(name(winner))}
      onClose={sheet.onClose}
    >
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 className="sheet-title">{g.sheet.title(name(winner))}</h2>
          {multiAllowed && (
            <button
              type="button"
              className="chip"
              aria-pressed={multi}
              disabled={discarder === null}
              onClick={() => {
                setMulti(!multi);
                setExtras([]);
              }}
            >
              {g.sheet.multiToggle}
            </button>
          )}
        </div>
        <div className="win-cols">
          <fieldset className="game-fieldset">
            <legend className="stepper-label">
              {g.unit[variant]}{' '}
              <button type="button" className="link" onClick={() => setHelper(true)}>
                {g.helper.open[variant]}
              </button>
            </legend>
            <div className="pick-list">
              {pointList.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="pick-item"
                  aria-pressed={points === p}
                  onClick={() => setPoints(p)}
                >
                  {pointLabel(p)}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="game-fieldset">
            <legend className="stepper-label">{g.sheet.discarder[variant]}</legend>
            <div className="pick-list">
              {others.map((seat) => (
                <button
                  key={seat}
                  type="button"
                  className="pick-item"
                  aria-pressed={who === seat}
                  onClick={() => pickWho(seat)}
                >
                  {name(seat)}
                </button>
              ))}
              <button
                type="button"
                className="pick-item"
                aria-pressed={selfDraw}
                onClick={() => pickWho('self')}
              >
                {g.sheet.selfDraw}
              </button>
            </div>
          </fieldset>
        </div>
        {multi && discarder !== null && (
          <fieldset className="game-fieldset sheet-group">
            <legend className="stepper-label">{g.sheet.moreWinners}</legend>
            <div className="sheet-seats">
              {others
                .filter((s) => s !== discarder)
                .map((seat) => (
                  <button
                    key={seat}
                    type="button"
                    className="chip"
                    aria-pressed={extras.some((x) => x.seat === seat)}
                    onClick={() => toggleExtra(seat)}
                  >
                    {name(seat)}
                  </button>
                ))}
            </div>
            {extras.map((x) => (
              <Stepper
                key={x.seat}
                label={`${name(x.seat)} ${g.unit.hk}`}
                value={x.points}
                min={0}
                max={HK_MAX_FAN}
                onChange={(v) =>
                  setExtras((xs) => xs.map((y) => (y.seat === x.seat ? { ...y, points: v } : y)))
                }
              />
            ))}
          </fieldset>
        )}
        <dl className="sheet-preview">
          {SEATS.map((seat) => {
            const d = result?.ok ? result.round.deltas[seat] : 0;
            return (
              <div key={seat}>
                <dt>{name(seat)}</dt>
                <dd className={d > 0 ? 'win' : d < 0 ? 'loss' : 'muted'}>
                  {result?.ok ? formatMinor(d, rules.currency, { signed: true }) : '—'}
                </dd>
              </div>
            );
          })}
        </dl>
        <p className={result?.ok || !input ? 'muted game-detail' : 'error'} aria-live="polite">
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
            onClick={confirmRound}
          >
            {g.sheet.confirm}
          </button>
        </div>
      </div>
      {helper && (
        <HelperSheet
          variant={variant}
          // 超過爆棚／列表上限按最後一格計；低於起糊照帶入，由確認時提示。
          onApply={(n) => setPoints(Math.min(n, lastPoint ?? n))}
          onClose={() => setHelper(false)}
        />
      )}
    </dialog>
  );
}
