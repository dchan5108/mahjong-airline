import { BoardingPass } from '../../components/BoardingPass';
import { SettingsIcon } from '../../components/icons';
import { BACKUP_REMINDER_DAYS } from '../../config/app';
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

const DAY_MS = 24 * 60 * 60 * 1000;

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
  const needsBackup =
    records.length > 0 &&
    (!settings.lastBackupAt || Date.now() - settings.lastBackupAt > BACKUP_REMINDER_DAYS * DAY_MS);

  const next = main ? convertToTrips(all.netLossCents, main.budgetCents) : null;

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <div className="greet">{d.greeting(settings.nickname)}</div>
          <div className="muted">{t.slogan}</div>
        </div>
        <a className="icon-btn" href={href('settings')} aria-label={d.settingsLabel}>
          <SettingsIcon />
        </a>
      </header>

      {needsBackup && (
        <a className="notice" href={href('settings')}>
          {d.backupReminder}
        </a>
      )}

      <BoardingPass destination={main} netLossCents={all.netLossCents} />

      <section className="card stat-grid">
        <NetStat label={d.all} cents={all.netCents} big testId="home-net" />
        <NetStat label={d.month} cents={month.netCents} />
        <NetStat label={d.year} cents={year.netCents} />
        <p className="span-all muted" style={{ margin: 0 }}>
          {all.netLossCents > 0 ? d.netLossLine : d.netOkLine}
        </p>
        {main && next && (
          <div className="span-all next-ticket">
            <div className="muted">{d.nextTicket(main.name, formatHKD(next.gapCents))}</div>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${next.progress * 100}%` }} />
            </div>
          </div>
        )}
      </section>

      <a className="btn primary" href={href('log/new')}>
        {d.quickAdd}
      </a>
      <p className="notice">{d.footerJoke}</p>
    </main>
  );
}
