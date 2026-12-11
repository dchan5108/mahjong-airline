import { useEffect, useRef, useState } from 'react';
import { HK_MAX_FAN } from '../../config/mahjong/hk';
import { TW_MAX_TAI } from '../../config/mahjong/tw';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import { type Game, type GameState, type RoundInput, scoreRound } from '../../domain/mahjong/game';
import { hkMultiWinEnabled } from '../../domain/mahjong/hk';
import { formatMinor } from '../../domain/mahjong/money';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { Segmented, Stepper } from './controls';

const g = t.game;

/** 點食糊玩家後的 bottom sheet：揀出銃者、番／台數 → 預覽 → 確認。 */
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
  const maxPoints = variant === 'hk' ? HK_MAX_FAN : TW_MAX_TAI;
  const chips =
    variant === 'hk'
      ? Array.from({ length: 8 }, (_, i) => i + 3).filter(
          (f) => f >= minPoints && f <= rules.hk.capFan,
        )
      : [1, 2, 3, 4, 5, 6, 8, 10];

  const [selfDraw, setSelfDraw] = useState(false);
  const [discarder, setDiscarder] = useState<Seat | null>(null);
  const [points, setPoints] = useState(variant === 'hk' ? minPoints : 1);
  const [extras, setExtras] = useState<{ seat: Seat; points: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const multiAllowed = variant === 'hk' && hkMultiWinEnabled(rules.hk) && !selfDraw;
  const others = SEATS.filter((s) => s !== winner);
  const input: RoundInput | null = selfDraw
    ? { kind: 'win', winner, selfDraw: true, points }
    : discarder === null
      ? null
      : extras.length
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

  const pickDiscarder = (seat: Seat) => {
    setDiscarder(seat);
    setExtras((xs) => xs.filter((x) => x.seat !== seat));
  };

  const toggleExtra = (seat: Seat) =>
    setExtras((xs) =>
      xs.some((x) => x.seat === seat)
        ? xs.filter((x) => x.seat !== seat)
        : [...xs, { seat, points: minPoints }],
    );

  return (
    <dialog ref={ref} className="sheet" aria-label={g.sheet.title(name(winner))} onClose={onClose}>
      <div className="sheet-body">
        <h2 className="sheet-title">{g.sheet.title(name(winner))}</h2>
        <Segmented
          label={g.modeLabel}
          value={selfDraw}
          options={[
            { value: false, label: g.mode.discard[variant] },
            { value: true, label: g.mode.self },
          ]}
          onChange={(v) => {
            setSelfDraw(v);
            setExtras([]);
          }}
        />
        {!selfDraw && (
          <fieldset className="game-fieldset sheet-group">
            <legend className="stepper-label">{g.sheet.discarder[variant]}</legend>
            <div className="sheet-seats">
              {others.map((seat) => (
                <button
                  key={seat}
                  type="button"
                  className="chip"
                  aria-pressed={discarder === seat}
                  onClick={() => pickDiscarder(seat)}
                >
                  {name(seat)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <Stepper
          label={g.unit[variant]}
          value={points}
          min={0}
          max={maxPoints}
          onChange={setPoints}
          large
        />
        <div className="chips">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              className="chip"
              aria-pressed={points === c}
              onClick={() => setPoints(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {multiAllowed && discarder !== null && (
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
          <button type="button" className="btn" onClick={() => ref.current?.close()}>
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
    </dialog>
  );
}
