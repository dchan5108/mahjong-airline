import { t } from '../../content/zh-HK';
import { href } from '../../route';

/** 牌局中心。四人牌局、計番助手、番數表於 Phase 2–3 加入。 */
export function GamePage() {
  const h = t.game.hub;
  const pending = [
    [h.table, h.tableHint],
    [h.helper, h.helperHint],
    [h.reference, h.referenceHint],
  ] as const;
  return (
    <main className="page">
      <h1 className="page-title">{t.game.title}</h1>
      <ul className="list card game-menu">
        <li>
          <a className="game-menu-row" href={href('game/quick')}>
            <strong>{h.quick}</strong>
            <span className="muted">{h.quickHint}</span>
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
