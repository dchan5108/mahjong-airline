import { BoardingPass } from '../../components/BoardingPass';
import { BACKUP_REMINDER_DAYS, RECENT_RECORDS_COUNT } from '../../config/app';
import { t } from '../../content/zh-HK';
import { useDestinations, useRecords, useSettings } from '../../data/hooks';
import {
  filterByRange,
  nextMilestone,
  resolveReferenceDestination,
  sortRecordsNewestFirst,
  summarize,
} from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { formatHKD } from '../../domain/money';
import { href } from '../../route';
import { amountClass, RecordRow } from '../records/RecordRow';

const DAY_MS = 24 * 60 * 60 * 1000;

function NetStat({ label, cents, big = false }: { label: string; cents: number; big?: boolean }) {
  return (
    <div>
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${big ? 'big' : ''} ${amountClass(cents)}`}>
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

  const today = todayHK();
  const all = summarize(records);
  const month = summarize(filterByRange(records, 'month', today));
  const year = summarize(filterByRange(records, 'year', today));
  const reference = resolveReferenceDestination(destinations, settings);
  const milestone = nextMilestone(all.netLossCents, destinations);
  const recent = sortRecordsNewestFirst(records).slice(0, RECENT_RECORDS_COUNT);
  const needsBackup =
    records.length > 0 &&
    (!settings.lastBackupAt || Date.now() - settings.lastBackupAt > BACKUP_REMINDER_DAYS * DAY_MS);

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1 className="page-title">{t.appName}</h1>
          <div className="muted">{t.slogan}</div>
        </div>
        <a className="icon-btn" href={href('settings')} aria-label={t.dashboard.settingsLabel}>
          ⚙
        </a>
      </header>

      {needsBackup && (
        <a className="notice" href={href('settings')}>
          {t.dashboard.backupReminder}
        </a>
      )}

      <BoardingPass destination={reference} netLossCents={all.netLossCents} />

      <section className="card stat-grid">
        <NetStat label={t.dashboard.month} cents={month.netCents} />
        <NetStat label={t.dashboard.year} cents={year.netCents} />
        <div style={{ gridColumn: '1 / -1' }}>
          <NetStat label={t.dashboard.all} cents={all.netCents} big />
        </div>
        <div>
          <div className="stat-label">{t.dashboard.count}</div>
          <div className="stat-value">{all.count}</div>
        </div>
        <NetStat label={t.dashboard.average} cents={all.averageNetCents} />
        <div>
          <div className="stat-label">{t.dashboard.totalLoss}</div>
          <div className="stat-value loss">{formatHKD(all.totalLossCents)}</div>
        </div>
        <div>
          <div className="stat-label">{t.dashboard.totalWin}</div>
          <div className="stat-value win">{formatHKD(all.totalWinCents)}</div>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">{t.dashboard.milestone}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {milestone.status === 'next'
            ? t.dashboard.milestoneNext(milestone.destination.name, formatHKD(milestone.gapCents))
            : milestone.status === 'allReached'
              ? t.dashboard.milestoneAllReached
              : t.dashboard.milestoneNone}
        </p>
      </section>

      <section className="card">
        <div className="page-header">
          <h2 className="section-title">{t.dashboard.recent}</h2>
          {recent.length > 0 && (
            <a href={href('records')} className="muted">
              {t.dashboard.viewAll}
            </a>
          )}
        </div>
        {recent.length === 0 ? (
          <div className="form">
            <p className="muted" style={{ margin: 0 }}>
              {t.dashboard.empty}
            </p>
            <a className="btn primary" href={href('records')}>
              {t.dashboard.addFirst}
            </a>
          </div>
        ) : (
          <ul className="list">
            {recent.map((r) => (
              <li key={r.id}>
                <RecordRow record={r} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
