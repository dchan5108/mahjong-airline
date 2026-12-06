import { type ChangeEvent, useState } from 'react';
import { MAX_BACKUP_FILE_BYTES } from '../../config/app';
import { t } from '../../content/zh-HK';
import { useDestinations, useSettings } from '../../data/hooks';
import { repo } from '../../data/repo';
import { parseBackup } from '../../domain/backup';
import { resolveReferenceDestination, sortByBudget } from '../../domain/calc';
import { toHKDate } from '../../domain/dates';
import { exportBackupFile } from './backupFile';

export function SettingsPage() {
  const destinations = useDestinations();
  const settings = useSettings();
  const [message, setMessage] = useState<string | null>(null);
  const s = t.settings;
  if (!destinations || !settings) return <p className="page muted">{t.loading}</p>;

  const reference = resolveReferenceDestination(destinations, settings);

  const onExport = async () => {
    setMessage(null);
    try {
      await exportBackupFile();
    } catch {
      setMessage(s.exportFailed);
    }
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 容許再次選擇同一個檔案
    if (!file) return;
    setMessage(null);
    if (file.size > MAX_BACKUP_FILE_BYTES) return setMessage(s.importTooLarge);

    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      return setMessage(s.importReadError);
    }
    const parsed = parseBackup(json);
    if (!parsed.ok) return setMessage(s.importInvalid(parsed.error));

    if (window.confirm(s.importOfferBackup)) {
      try {
        if (!(await exportBackupFile())) return;
      } catch {
        return setMessage(s.exportFailed);
      }
    }
    const { records, destinations: dests } = parsed.data;
    if (!window.confirm(s.importConfirm(records.length, dests.length))) return;
    try {
      await repo.replaceAll(parsed.data);
      setMessage(s.importDone);
    } catch {
      setMessage(s.importFailed);
    }
  };

  return (
    <main className="page">
      <div className="page-header">
        <h1 className="page-title">{s.title}</h1>
        <a className="icon-btn" href="#/" aria-label={t.nav.dashboard}>
          ✕
        </a>
      </div>

      <section className="card form">
        <label className="field">
          {s.reference}
          <select
            value={reference?.id ?? ''}
            disabled={destinations.length === 0}
            onChange={(e) => void repo.updateSettings({ referenceDestinationId: e.target.value })}
          >
            {sortByBudget(destinations).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <p className="muted" style={{ margin: 0 }}>
          {s.referenceHint}
        </p>
      </section>

      <section className="card form">
        <h2 className="section-title">{s.backupTitle}</h2>
        <p className="notice">{s.backupWarning}</p>
        <p className="muted" style={{ margin: 0 }}>
          {s.originWarning}
        </p>
        <p className="muted" style={{ margin: 0 }}>
          {settings.lastBackupAt
            ? s.lastBackup(toHKDate(new Date(settings.lastBackupAt)))
            : s.neverBackedUp}
        </p>
        <div className="actions">
          <button type="button" className="btn primary" onClick={onExport}>
            {s.export}
          </button>
          <label className="btn">
            {s.import}
            <input
              type="file"
              accept="application/json,.json"
              onChange={onImport}
              hidden
              data-testid="import-input"
            />
          </label>
        </div>
        {message && (
          <p className="notice" role="status" style={{ whiteSpace: 'pre-line' }}>
            {message}
          </p>
        )}
      </section>

      <section className="card form">
        <p className="muted" style={{ margin: 0 }}>
          {s.privacy}
        </p>
        <p className="muted" style={{ margin: 0 }}>
          {s.about}
        </p>
        <p className="muted" style={{ margin: 0 }}>
          {s.version(__APP_VERSION__)}
        </p>
      </section>
    </main>
  );
}
