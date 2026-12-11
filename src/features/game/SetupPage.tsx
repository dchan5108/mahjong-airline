import { type FormEvent, useState } from 'react';
import { MAX_PLAYER_NAME_LENGTH } from '../../config/app';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import type { Players } from '../../domain/mahjong/game';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { isValidPlayerName } from '../../domain/mahjong/validate';
import type { Settings } from '../../domain/types';
import { GameHistory } from './GameHistory';
import { QuickCalcSheet } from './QuickCalcSheet';
import { PayoutTable, RulesPanel } from './RulesForm';
import { DEFAULT_DRAFT, draftFromRules, draftToRules } from './rulesDraft';
import { windName } from './summary';

const s = t.game.setup;

/** 開局預填：上次開局設定，或牌桌「開新牌局」揀咗沿用嘅部分。 */
export type NewGamePrefill = Partial<NonNullable<Settings['lastGame']>>;

/** 開局：規則收合（沿用上次），玩家預設 A–D，一撳開始。 */
export function NewGame({ last }: { last: NewGamePrefill | undefined }) {
  const [draft, setDraft] = useState(() =>
    last?.rules ? draftFromRules(last.rules) : DEFAULT_DRAFT,
  );
  const [players, setPlayers] = useState<string[]>(() => [...(last?.players ?? s.defaultNames)]);
  const [me, setMe] = useState<Seat | undefined>(last?.me);
  const [dealer, setDealer] = useState<Seat>(0);
  const [error, setError] = useState<string | null>(null);
  const [quick, setQuick] = useState(false);

  const rules = draftToRules(draft);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rules) return setError(s.rulesInvalid);
    if (!players.every(isValidPlayerName)) return setError(s.nameInvalid);
    await repo.createGame({
      rules,
      players: players as Players,
      ...(me !== undefined ? { me } : {}),
      initialDealer: dealer,
    });
    // 建立後 GamePage 會自動轉為四方桌。
  };

  return (
    <main className="page game-ui">
      <div className="page-header">
        <h1 className="page-title game-title">{s.title}</h1>
        <button type="button" className="btn" onClick={() => setQuick(true)}>
          {t.game.quick}
        </button>
      </div>
      <form className="form game-quick" onSubmit={onSubmit} noValidate>
        <RulesPanel draft={draft} onChange={setDraft} gameOptions />

        <fieldset className="game-fieldset game-players">
          <legend className="stepper-label">{s.players}</legend>
          {SEATS.map((seat) => (
            <div key={seat} className="game-player">
              <span className="game-wind">{windName(seat)}</span>
              <label className="field">
                <span className="sr-only">{s.playerName(windName(seat))}</span>
                <input
                  value={players[seat]}
                  maxLength={MAX_PLAYER_NAME_LENGTH}
                  autoComplete="off"
                  onChange={(e) => {
                    const next = [...players];
                    next[seat] = e.target.value;
                    setPlayers(next);
                    setError(null);
                  }}
                />
              </label>
              <button
                type="button"
                className="chip"
                aria-pressed={dealer === seat}
                aria-label={`${s.dealer}：${players[seat]}`}
                onClick={() => setDealer(seat)}
              >
                {t.game.board.dealerTag}
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={me === seat}
                aria-label={`${s.meLabel}${players[seat]}`}
                onClick={() => setMe(me === seat ? undefined : seat)}
              >
                {s.me}
              </button>
            </div>
          ))}
        </fieldset>

        {rules && (
          <details className="game-paytable">
            <summary>{t.game.table.title}</summary>
            <PayoutTable rules={rules} />
          </details>
        )}
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn primary">
          {s.start}
        </button>
      </form>
      <GameHistory />
      {quick && <QuickCalcSheet initial={draft} onClose={() => setQuick(false)} />}
    </main>
  );
}
