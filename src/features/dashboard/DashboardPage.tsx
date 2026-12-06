import { BoardingPass } from '../../components/BoardingPass';
import { BACKUP_REMINDER_DAYS } from '../../config/app';
import { t } from '../../content/zh-HK';
import { useDestinations, useRecords, useSettings } from '../../data/hooks';
import { resolveReferenceDestination, summarize } from '../../domain/calc';
import { formatHKD } from '../../domain/money';
import { href } from '../../route';
import { amountClass } from '../log/RecordRow';

const DAY_MS = 24 * 60 * 60 * 1000;

export function DashboardPage() {
  const records = useRecords();
  const destinations = useDestinations();
  const settings = useSettings();
  if (!records || !destinations || !settings) return <p className="page muted">{t.loading}</p>;

  const d = t.dashboard;
  const all = summarize(records);
  const main = resolveReferenceDestination(destinations, settings);
  const needsBackup =
    records.length > 0 &&
    (!settings.lastBackupAt || Date.now() - settings.lastBackupAt > BACKUP_REMINDER_DAYS * DAY_MS);

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <div className="greet">{d.greeting(settings.nickname)}</div>
          <div className="muted">{t.slogan}</div>
        </div>
        <a className="icon-btn" href={href('settings')} aria-label={d.settingsLabel}>
          ⚙
        </a>
      </header>

      {needsBackup && (
        <a className="notice" href={href('settings')}>
          {d.backupReminder}
        </a>
      )}

      <section className="card">
        <div className="stat-label">{d.net}</div>
        <div className={`stat-value big ${amountClass(all.netCents)}`} data-testid="home-net">
          {formatHKD(all.netCents, { signed: true })}
        </div>
        <div className="muted">{all.netLossCents > 0 ? d.netLossLine : d.netOkLine}</div>
      </section>

      <BoardingPass destination={main} netLossCents={all.netLossCents} />

      <a className="btn primary" href={href('log/new')}>
        {d.quickAdd}
      </a>
      <p className="notice">{d.footerJoke}</p>
    </main>
  );
}
