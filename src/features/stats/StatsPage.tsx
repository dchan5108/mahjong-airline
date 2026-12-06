import { useState } from 'react';
import { t } from '../../content/zh-HK';
import { useRecords } from '../../data/hooks';
import { filterByRange, monthlySeries, type Range, summarize } from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { formatHKD } from '../../domain/money';
import { amountClass } from '../records/RecordRow';
import { MonthlyChart } from './MonthlyChart';

const RANGES: readonly Range[] = ['month', 'year', 'all'];

function Stat({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone}`}>{value}</div>
    </div>
  );
}

export function StatsPage() {
  const records = useRecords();
  const [range, setRange] = useState<Range>('month');
  const s = t.stats;

  const today = todayHK();
  const inRange = records ? filterByRange(records, range, today) : [];
  const sum = summarize(inRange);
  const totalBoth = sum.totalLossCents + sum.totalWinCents;

  return (
    <main className="page">
      <h1 className="page-title">{s.title}</h1>
      <fieldset className="segmented" aria-label={s.title}>
        {RANGES.map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
            {s.ranges[r]}
          </button>
        ))}
      </fieldset>
      {!records ? (
        <p className="muted">{t.loading}</p>
      ) : inRange.length === 0 ? (
        <p className="card muted">{s.empty}</p>
      ) : (
        <>
          <section className="card stat-grid">
            <Stat
              label={s.net}
              value={formatHKD(sum.netCents, { signed: true })}
              tone={amountClass(sum.netCents)}
            />
            <Stat label={s.count} value={String(sum.count)} />
            <Stat
              label={s.average}
              value={formatHKD(sum.averageNetCents, { signed: true })}
              tone={amountClass(sum.averageNetCents)}
            />
            <div />
            <Stat label={s.maxLoss} value={formatHKD(sum.maxSingleLossCents)} tone="loss" />
            <Stat label={s.maxWin} value={formatHKD(sum.maxSingleWinCents)} tone="win" />
          </section>
          <section className="card form">
            <h2 className="section-title">{s.lossVsWin}</h2>
            <div className="page-header">
              <span className="loss">{formatHKD(sum.totalLossCents)}</span>
              <span className="win">{formatHKD(sum.totalWinCents)}</span>
            </div>
            <div className="progress" style={{ background: 'var(--color-win)' }} aria-hidden="true">
              <span
                style={{
                  width: `${totalBoth === 0 ? 0 : (sum.totalLossCents / totalBoth) * 100}%`,
                }}
              />
            </div>
          </section>
          <section className="card">
            <h2 className="section-title">{s.monthly}</h2>
            <MonthlyChart points={monthlySeries(records, range, today)} />
          </section>
        </>
      )}
    </main>
  );
}
