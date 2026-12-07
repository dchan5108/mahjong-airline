import { BoardingPass } from '../../components/BoardingPass';
import { SettingsIcon } from '../../components/icons';
import { t } from '../../content/zh-HK';
import { useDestinations, useRecords, useSettings } from '../../data/hooks';
import {
  convertToTrips,
  filterByRange,
  resolveReferenceDestination,
  summarize,
} from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { formatHKD } from '../../domain/money';
import { href } from '../../route';
import { amountClass } from '../log/RecordRow';

function NetStat({
  label,
  cents,
  big = false,
  testId,
}: {
  label: string;
  cents: number;
  big?: boolean;
  testId?: string;
}) {
  return (
    <div className={big ? 'span-all' : undefined}>
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${big ? 'big' : ''} ${amountClass(cents)}`} data-testid={testId}>
        {formatHKD(cents, { signed: true })}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const records = useRecords();
  const destinations = useDestinations();
  const settings = useSettings();
  if (!records || !destinations || !settings) return <p className="page muted">{t.loading}</p>;

  const d = t.dashboard;
  const today = todayHK();
  const all = summarize(records);
  const month = summarize(filterByRange(records, 'month', today));
  const year = summarize(filterByRange(records, 'year', today));
  const main = resolveReferenceDestination(destinations, settings);
  const next = main ? convertToTrips(all.netLossCents, main.budgetCents) : null;

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <div className="greet">
            {settings.nickname ? (
              <>
                <span className="nickname">{settings.nickname}</span>
                {d.greetingSuffix}
              </>
            ) : (
              d.greetingAnonymous
            )}
          </div>
          <div className="muted">{t.slogan}</div>
        </div>
        <a className="icon-btn" href={href('settings')} aria-label={d.settingsLabel}>
          <SettingsIcon />
        </a>
      </header>

      <BoardingPass destination={main} netLossCents={all.netLossCents} />

      <section className="card stat-grid net-card">
        <NetStat label={d.all} cents={all.netCents} big testId="home-net" />
        <NetStat label={d.month} cents={month.netCents} />
        <NetStat label={d.year} cents={year.netCents} />
        <p className="span-all muted" style={{ margin: 0 }}>
          {all.netLossCents > 0 ? d.netLossLine : d.netOkLine}
        </p>
        {main && next && (
          <p className="span-all muted" style={{ margin: 0 }}>
            {d.nextTicket(main.name, formatHKD(next.gapCents))}
          </p>
        )}
      </section>

      <a className="btn primary" href={href('log/new')}>
        {d.quickAdd}
      </a>
      <p className="footer-joke">{d.footerJoke}</p>
    </main>
  );
}
