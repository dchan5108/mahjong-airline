import { useState } from 'react';
import { t } from '../../content/zh-HK';
import { useActiveGame } from '../../data/hooks';
import { repo } from '../../data/repo';
import { type Game, playedRounds, replay } from '../../domain/mahjong/game';
import { formatMinor } from '../../domain/mahjong/money';
import { settle } from '../../domain/mahjong/settle';
import { SEATS } from '../../domain/mahjong/types';
import { href, navigate } from '../../route';
import { LedgerForm } from './LedgerForm';

const s = t.game.settle;

function Settlement({ game }: { game: Game }) {
  const [copied, setCopied] = useState<string | null>(null);
  const { scores } = replay(game);
  const fmt = (m: number, signed = false) => formatMinor(m, game.rules.currency, { signed });
  const net = [...SEATS].sort((a, b) => scores[b] - scores[a]);
  const transfers = settle(scores);
  const name = (seat: number) => game.players[seat] ?? '';

  const copy = async () => {
    const text = [
      ...net.map((seat) => s.textNet(name(seat), fmt(scores[seat], true))),
      ...transfers.map((x) => s.textTransfer(name(x.from), name(x.to), fmt(x.amount))),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(s.copied);
    } catch {
      setCopied(s.copyFailed);
    }
  };

  const finish = async () => {
    if (!confirm(s.finishConfirm)) return;
    await repo.finishGame(game.id);
    navigate('game');
  };

  return (
    <main className="page game-ui game-quick">
      <div className="page-header">
        <a className="icon-btn" href={href('game')} aria-label={s.back}>
          ‹
        </a>
        <h1 className="page-title game-title">{s.title}</h1>
        <span className="muted">{s.meta(playedRounds(game.rounds), game.rules.currency)}</span>
      </div>
      <dl className="settle-net">
        {net.map((seat) => (
          <div key={seat} className="settle-item">
            <dt>{name(seat)}</dt>
            <dd className={scores[seat] > 0 ? 'win' : scores[seat] < 0 ? 'loss' : 'muted'}>
              {fmt(scores[seat], true)}
            </dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="settle-transfers">
        <h2 id="settle-transfers" className="section-title">
          {s.transfers(transfers.length)}
        </h2>
        {transfers.length ? (
          <ul className="list">
            {transfers.map((x) => (
              <li key={`${x.from}-${x.to}`} className="settle-row">
                <span>
                  {name(x.from)} → {name(x.to)}
                </span>
                <strong>{fmt(x.amount)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{s.none}</p>
        )}
      </section>
      <button type="button" className="btn" onClick={copy}>
        {s.copy}
      </button>
      {copied && <p className="muted game-detail">{copied}</p>}
      <section aria-labelledby="settle-ledger">
        <h2 id="settle-ledger" className="section-title">
          {t.game.ledger.title}
        </h2>
        <LedgerForm game={game} finish onDone={() => navigate('game')} />
      </section>
      <button type="button" className="btn danger" onClick={finish}>
        {s.finish}
      </button>
    </main>
  );
}

export function SettlePage() {
  const game = useActiveGame();
  if (game === undefined) return <p className="page muted">{t.loading}</p>;
  if (!game)
    return (
      <main className="page">
        <p className="muted">{t.game.board.noGame}</p>
        <a className="btn primary" href={href('game')}>
          {t.game.board.startNew}
        </a>
      </main>
    );
  return <Settlement game={game} />;
}
