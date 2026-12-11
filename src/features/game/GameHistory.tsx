import { useState } from 'react';
import { t } from '../../content/zh-HK';
import { useFinishedGames, useLedgerGameIds } from '../../data/hooks';
import { toHKDate } from '../../domain/dates';
import { type Game, replay } from '../../domain/mahjong/game';
import { formatMinor } from '../../domain/mahjong/money';
import { SEATS } from '../../domain/mahjong/types';
import { LedgerForm } from './LedgerForm';
import { rulesSummary } from './summary';

const h = t.game.history;

function HistoryRow({ game, written }: { game: Game; written: boolean }) {
  const [open, setOpen] = useState(false);
  const { scores } = replay(game);
  const date = toHKDate(new Date(game.finishedAt ?? game.updatedAt));
  return (
    <li className="history-row">
      <div className="history-head">
        <strong>{date}</strong>
        <span className="muted">{rulesSummary(game.rules)}</span>
      </div>
      <p className="history-nets">
        {SEATS.map((p) => (
          <span
            key={p}
            className={scores[p] > 0 ? 'win' : scores[p] < 0 ? 'loss' : 'muted'}
            data-me={game.me === p || undefined}
          >
            {game.players[p]}{' '}
            {formatMinor(scores[p], game.rules.currency, { signed: true, symbol: false })}
          </span>
        ))}
      </p>
      {written ? (
        <span className="muted">{t.game.ledger.written}</span>
      ) : open ? (
        <LedgerForm game={game} onDone={() => setOpen(false)} />
      ) : (
        <button type="button" className="link" onClick={() => setOpen(true)}>
          {h.notWritten} · {t.game.ledger.write}
        </button>
      )}
    </li>
  );
}

/** 過往牌局：日期、玩家、玩法、最終淨輸贏、是否已寫入飛行紀錄。不設搜尋或篩選。 */
export function GameHistory() {
  const games = useFinishedGames();
  const written = useLedgerGameIds();
  if (!games || !written) return null;
  return (
    <section aria-labelledby="game-history">
      <h2 id="game-history" className="section-title">
        {h.title}
      </h2>
      {games.length ? (
        <ul className="list card history-list">
          {games.map((game) => (
            <HistoryRow key={game.id} game={game} written={written.has(game.id)} />
          ))}
        </ul>
      ) : (
        <p className="muted">{h.empty}</p>
      )}
    </section>
  );
}
