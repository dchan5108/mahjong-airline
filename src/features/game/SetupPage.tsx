import { type FormEvent, useState } from 'react';
import { MAX_PLAYER_NAME_LENGTH } from '../../config/app';
import { t } from '../../content/zh-HK';
import { useActiveGame, useSettings } from '../../data/hooks';
import { repo } from '../../data/repo';
import type { Players } from '../../domain/mahjong/game';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { isValidPlayerName } from '../../domain/mahjong/validate';
import type { Settings } from '../../domain/types';
import { href, navigate } from '../../route';
import { PayoutTable, RulesForm } from './RulesForm';
import { DEFAULT_DRAFT, draftFromRules, draftToRules } from './rulesDraft';
import { windName } from './summary';

const s = t.game.setup;

function SetupForm({ last, hasActive }: { last: Settings['lastGame']; hasActive: boolean }) {
  const [draft, setDraft] = useState(() => (last ? draftFromRules(last.rules) : DEFAULT_DRAFT));
  const [players, setPlayers] = useState<string[]>(() => [...(last?.players ?? s.defaultNames)]);
  const [me, setMe] = useState<Seat | undefined>(last?.me);
  const [dealer, setDealer] = useState<Seat>(0);
  const [error, setError] = useState<string | null>(null);

  const rules = draftToRules(draft);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rules) return setError(s.rulesInvalid);
    if (!players.every(isValidPlayerName)) return setError(s.nameInvalid);
    if (hasActive && !confirm(s.replaceConfirm)) return;
    await repo.createGame({
      rules,
      players: players as Players,
      ...(me !== undefined ? { me } : {}),
      initialDealer: dealer,
    });
    navigate('game/table');
  };

  return (
    <form className="form game-quick" onSubmit={onSubmit} noValidate>
      <RulesForm draft={draft} onChange={setDraft} gameOptions />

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
  );
}

export function SetupPage() {
  const settings = useSettings();
  const active = useActiveGame();
  if (!settings || active === undefined) return <p className="page muted">{t.loading}</p>;
  return (
    <main className="page">
      <div className="page-header">
        <a className="icon-btn" href={href('game')} aria-label={t.game.back}>
          ‹
        </a>
        <h1 className="page-title game-title">{s.title}</h1>
      </div>
      <SetupForm last={settings.lastGame} hasActive={!!active} />
    </main>
  );
}
