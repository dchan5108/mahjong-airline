import { useState } from 'react';
import { t } from '../../content/zh-HK';
import { useRecords } from '../../data/hooks';
import {
  filterByRange,
  monthlySeries,
  type Range,
  sortRecordsNewestFirst,
  summarize,
} from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { formatHKD } from '../../domain/money';
import type { MahjongRecord } from '../../domain/types';
import { navigate } from '../../route';
import { MonthlyChart } from './MonthlyChart';
import { RecordForm } from './RecordForm';
import { amountClass, RecordRow } from './RecordRow';

const RANGES: readonly Range[] = ['month', 'year', 'all'];

type FormMode = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; record: MahjongRecord };

function Stat({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone}`}>{value}</div>
    </div>
  );
}

/** 飛行紀錄：記帳 + 統計 + 歷史列表，統計及列表共用同一時間範圍。 */
export function LogPage({ startAdding = false }: { startAdding?: boolean }) {
  const records = useRecords();
  const [range, setRange] = useState<Range>('month');
  const [form, setForm] = useState<FormMode>(startAdding ? { kind: 'new' } : { kind: 'closed' });
  const l = t.log;

  const closeForm = () => {
    setForm({ kind: 'closed' });
    if (startAdding) navigate('log');
  };

  const today = todayHK();
  const inRange = records ? filterByRange(records, range, today) : [];
  const sum = summarize(inRange);

  return (
    <main className="page">
      <h1 className="page-title">{l.title}</h1>
      {form.kind === 'closed' ? (
        <button type="button" className="btn primary" onClick={() => setForm({ kind: 'new' })}>
          {l.quickAdd}
        </button>
      ) : (
        <RecordForm
          key={form.kind === 'edit' ? form.record.id : 'new'}
          editing={form.kind === 'edit' ? form.record : undefined}
          onDone={closeForm}
        />
      )}
      <fieldset className="segmented" aria-label={l.rangesLabel}>
        {RANGES.map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
            {l.ranges[r]}
          </button>
        ))}
      </fieldset>
      {!records ? (
        <p className="muted">{t.loading}</p>
      ) : inRange.length === 0 ? (
        <p className="card muted">{l.empty}</p>
      ) : (
        <>
          <section className="card stat-grid" data-testid="log-summary">
            <div className="span-all">
              <Stat
                label={l.net}
                value={formatHKD(sum.netCents, { signed: true })}
                tone={`big ${amountClass(sum.netCents)}`}
              />
            </div>
            <Stat label={l.totalLoss} value={formatHKD(sum.totalLossCents)} tone="loss" />
            <Stat label={l.totalWin} value={formatHKD(sum.totalWinCents)} tone="win" />
            <Stat label={l.count} value={String(sum.count)} />
            <Stat
              label={l.average}
              value={formatHKD(sum.averageNetCents, { signed: true })}
              tone={amountClass(sum.averageNetCents)}
            />
            <Stat label={l.maxLoss} value={formatHKD(sum.maxSingleLossCents)} tone="loss" />
            <Stat label={l.maxWin} value={formatHKD(sum.maxSingleWinCents)} tone="win" />
          </section>
          <section className="card">
            <h2 className="section-title">{l.monthly}</h2>
            <MonthlyChart points={monthlySeries(records, range, today)} />
          </section>
          <section className="card">
            <h2 className="section-title">{l.history(l.ranges[range])}</h2>
            <ul className="list" data-testid="record-list">
              {sortRecordsNewestFirst(inRange).map((r) => (
                <li key={r.id}>
                  <RecordRow
                    record={r}
                    onSelect={(record) => {
                      setForm({ kind: 'edit', record });
                      window.scrollTo({ top: 0 });
                    }}
                  />
                </li>
              ))}
            </ul>
            <p className="muted" style={{ margin: 'var(--space-2) 0 0' }}>
              {l.tapToEdit}
            </p>
          </section>
        </>
      )}
    </main>
  );
}
