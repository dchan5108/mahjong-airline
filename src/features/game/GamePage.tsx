import { t } from '../../content/zh-HK';
import { useActiveGame } from '../../data/hooks';
import { circleWind, replay } from '../../domain/mahjong/game';
import { formatMinor } from '../../domain/mahjong/money';
import { href } from '../../route';
import { rulesSummary, windName } from './summary';

/** 牌局中心。計番助手、番數表於 Phase 3 加入。 */
export function GamePage() {
  const h = t.game.hub;
  const active = useActiveGame();
  const state = active ? replay(active) : null;
  const pending = [
    [h.helper, h.helperHint],
    [h.reference, h.referenceHint],
  ] as const;
  return (
    <main className="page">
      <h1 className="page-title">{t.game.title}</h1>
      {active && state && (
        <a className="game-continue" href={href('game/table')}>
          <span className="game-detail">
            {h.continue} · {rulesSummary(active.rules)}
          </span>
          <strong>
            {h.continueLine(
              state.roundNo,
              t.game.circle(windName(circleWind(state))),
              active.me === undefined
                ? ''
                : formatMinor(state.scores[active.me], active.rules.currency, { signed: true }),
            )}
          </strong>
        </a>
      )}
      <ul className="list card game-menu">
        <li>
          <a className="game-menu-row" href={href('game/quick')}>
            <strong>{h.quick}</strong>
            <span className="muted">{h.quickHint}</span>
          </a>
        </li>
        <li>
          <a className="game-menu-row" href={href('game/new')}>
            <strong>{h.table}</strong>
            <span className="muted">{h.tableHint}</span>
          </a>
        </li>
        {pending.map(([title, hint]) => (
          <li key={title}>
            <div className="game-menu-row" aria-disabled="true">
              <strong>
                {title} <span className="tag">{h.comingSoon}</span>
              </strong>
              <span className="muted">{hint}</span>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
