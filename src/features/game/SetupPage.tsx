import { type FormEvent, useState } from 'react';
import { DiceIcon } from '../../components/icons';
import { MAX_PLAYER_NAME_LENGTH } from '../../config/app';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import { rollDice, seatFromDice } from '../../domain/mahjong/dice';
import type { Players } from '../../domain/mahjong/game';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { isValidPlayerName } from '../../domain/mahjong/validate';
import type { Settings } from '../../domain/types';
import { DiceFaces } from './Dice';
import { useGameTools } from './GameTools';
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
  const [dice, setDice] = useState<{ values: number[]; dealer: Seat } | null>(null);

  const rules = draftToRules(draft);
  const tools = useGameTools(draft);

  /** 擲骰定莊：由東位（座位 0）數起；之後仍可手動改莊。 */
  const rollForDealer = () => {
    const values = rollDice();
    const rolled = seatFromDice(
      values.reduce((a, b) => a + b, 0),
      0,
    );
    setDice({ values, dealer: rolled });
    setDealer(rolled);
  };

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
      <h1 className="page-title game-title">{s.title}</h1>
      <nav className="tool-row" aria-label={t.game.tools}>
        {tools.buttons.quick}
        {tools.buttons.reference}
        {tools.buttons.history}
      </nav>
      <form className="form game-quick" onSubmit={onSubmit} noValidate>
        <RulesPanel draft={draft} onChange={setDraft} gameOptions />

        <fieldset className="game-fieldset game-players">
          <legend className="stepper-label">{s.players}</legend>
          <div className="dice-setup">
            <button type="button" className="btn dice-btn" onClick={rollForDealer}>
              <DiceIcon />
              {dice ? t.game.dice.again : t.game.dice.rollForDealer}
            </button>
            {dice && (
              <div aria-live="polite">
                <DiceFaces values={dice.values} />
                <p className="muted game-detail">
                  {t.game.dice.dealerResult(players[dice.dealer] ?? '')}
                </p>
              </div>
            )}
          </div>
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
      {tools.sheet}
    </main>
  );
}
