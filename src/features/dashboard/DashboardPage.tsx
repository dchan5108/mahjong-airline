import { BoardingPass } from '../../components/BoardingPass';
import { SettingsIcon } from '../../components/icons';
import { t } from '../../content/zh-HK';
import { useDestinations, useRecords, useSettings } from '../../data/hooks';
import { convertToTrips, resolveReferenceDestination, summarize } from '../../domain/calc';
import { formatHKD } from '../../domain/money';
import { href } from '../../route';

export function DashboardPage() {
  const records = useRecords();
  const destinations = useDestinations();
  const settings = useSettings();
  if (!records || !destinations || !settings) return <p className="page muted">{t.loading}</p>;

  const d = t.dashboard;
  const all = summarize(records);
  const main = resolveReferenceDestination(destinations, settings);
  const next = main ? convertToTrips(all.netLossCents, main.budgetCents) : null;

  return (
    <main className="page home-page">
      <header className="page-header">
        <div>
          <h1 className="page-title sponsor-title">
            {d.title}
            {settings.nickname && (
              <span className="sponsor-name">
                {d.titleSeparator}
                {settings.nickname}
              </span>
            )}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {d.slogan}
          </p>
        </div>
        <a className="icon-btn" href={href('settings')} aria-label={d.settingsLabel}>
          <SettingsIcon />
        </a>
      </header>

      <BoardingPass destination={main} netLossCents={all.netLossCents} />

      {(all.netLossCents > 0 || (main && next)) && (
        <section className="card home-status">
          {all.netLossCents > 0 && (
            <p className="home-loss-line" style={{ margin: 0 }}>
              {d.netLossLine}
            </p>
          )}
          {main && next && (
            <p className="muted" style={{ margin: 0 }}>
              {d.nextTicket(main.name, formatHKD(next.gapCents))}
            </p>
          )}
        </section>
      )}

      <a className="btn primary" href={href('log/new')}>
        {d.quickAdd}
      </a>
      <p className="footer-joke">{d.footerJoke}</p>
    </main>
  );
}
