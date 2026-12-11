import { type FormEvent, useState } from 'react';
import { MAX_NOTE_LENGTH } from '../../config/app';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import { isValidISODate, todayHK } from '../../domain/dates';
import type { Game } from '../../domain/mahjong/game';
import { myNet } from '../../domain/mahjong/ledger';
import { formatMinor } from '../../domain/mahjong/money';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { parseAmountToCents } from '../../domain/money';

const l = t.game.ledger;

/**
 * 牌局寫入飛行紀錄（找數頁及過往牌局共用）。
 * finish = 進行中牌局：寫入同時結束，確保金額係最終數字。
 */
export function LedgerForm({
  game,
  finish = false,
  onDone,
}: {
  game: Game;
  finish?: boolean;
  onDone?: () => void;
}) {
  const [me, setMe] = useState<Seat | undefined>(game.me);
  const [hkd, setHkd] = useState('');
  const [date, setDate] = useState(() => todayHK());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { currency } = game.rules;
  const net = me === undefined ? null : myNet(game, me);
  const needsHkd = currency !== 'HKD' && net !== null && net !== 0;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (me === undefined) return setError(l.errors.me);
    if (!isValidISODate(date)) return setError(l.errors.date);
    const hkdCents = needsHkd ? parseAmountToCents(hkd) : null;
    if (needsHkd && !hkdCents) return setError(l.errors.hkdRequired);
    setSaving(true);
    const result = await repo.writeGameToLedger(game.id, { me, date, note, hkdCents }, { finish });
    setSaving(false);
    if (!result.ok) return setError(l.errors[result.error]);
    onDone?.();
  };

  return (
    <form className="form ledger-form" onSubmit={onSubmit} noValidate>
      {game.me === undefined && (
        <fieldset className="game-fieldset sheet-group">
          <legend className="stepper-label">{l.who}</legend>
          <div className="chips">
            {SEATS.map((p) => (
              <button
                key={p}
                type="button"
                className="chip"
                aria-pressed={me === p}
                onClick={() => {
                  setMe(p);
                  setError(null);
                }}
              >
                {game.players[p]}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {net !== null && (
        <p className={net > 0 ? 'win' : net < 0 ? 'loss' : 'muted'}>
          <strong>{l.myNet(formatMinor(net, currency, { signed: true }))}</strong>
        </p>
      )}
      {needsHkd && (
        <label className="field">
          {l.hkd}
          <input
            inputMode="decimal"
            autoComplete="off"
            value={hkd}
            onChange={(e) => {
              setHkd(e.target.value);
              setError(null);
            }}
          />
          <span className="muted">{l.hkdHint}</span>
        </label>
      )}
      <label className="field">
        {l.date}
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="field">
        {l.note}
        <input value={note} maxLength={MAX_NOTE_LENGTH} onChange={(e) => setNote(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" className="btn primary" disabled={saving}>
        {finish ? l.writeAndFinish : l.write}
      </button>
    </form>
  );
}
