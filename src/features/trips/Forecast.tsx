import { useState } from 'react';
import { FORECAST_DEFAULT_MONTHS, FORECAST_MONTH_OPTIONS } from '../../config/app';
import { t } from '../../content/zh-HK';
import { convertToTrips, projectLoss, recentMonthlyNetLoss } from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { centsToInput, formatHKD, parseAmountToCents } from '../../domain/money';
import type { Destination, MahjongRecord } from '../../domain/types';

const TRIPS_DECIMALS = 2;

/** 未來航班取消預測：只在記憶體內計算，不儲存、不計入歷史統計。 */
export function Forecast({
  records,
  destination,
}: {
  records: MahjongRecord[];
  destination: Destination | null;
}) {
  const f = t.forecast;
  const history = recentMonthlyNetLoss(records, todayHK());
  const [amount, setAmount] = useState(() =>
    history.status === 'ok' && history.averageNetLossCents > 0
      ? centsToInput(history.averageNetLossCents)
      : '',
  );
  const [months, setMonths] = useState<number>(FORECAST_DEFAULT_MONTHS);

  const isEmpty = amount.trim() === '';
  const monthly = isEmpty ? 0 : parseAmountToCents(amount);
  const total = monthly === null ? null : projectLoss(monthly, months);
  const conversion =
    total !== null && destination ? convertToTrips(total, destination.budgetCents) : null;

  let summary: string;
  if (total === null) summary = f.invalid;
  else if (total === 0) summary = f.zeroSummary;
  else if (!destination || !conversion) summary = f.noDestination;
  else summary = f.summary(months, formatHKD(total), conversion.fullTrips, destination.name);

  return (
    <section className="card form forecast" aria-label={f.title}>
      <div className="tag">{f.tag}</div>
      <h2 className="section-title" style={{ margin: 0 }}>
        {f.title}
      </h2>
      <label className="field">
        {f.monthly}
        <input
          name="forecast-monthly"
          inputMode="decimal"
          autoComplete="off"
          placeholder="2000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      {history.status === 'ok' ? (
        <button
          type="button"
          className="link"
          onClick={() => setAmount(centsToInput(history.averageNetLossCents))}
        >
          {f.historyButton(
            formatHKD(history.averageNetLossCents),
            history.fromMonth,
            history.toMonth,
          )}
        </button>
      ) : (
        <p className="muted" style={{ margin: 0 }}>
          {f.noHistory}
        </p>
      )}
      <fieldset className="segmented" aria-label={f.monthsLabel}>
        {FORECAST_MONTH_OPTIONS.map((m) => (
          <button key={m} type="button" aria-pressed={months === m} onClick={() => setMonths(m)}>
            {f.months(m)}
          </button>
        ))}
      </fieldset>
      {!isEmpty && total !== null && (
        <div className="stat-grid">
          <div>
            <div className="stat-label">{f.total}</div>
            <div className="stat-value loss" data-testid="forecast-total">
              {formatHKD(total)}
            </div>
          </div>
          {destination && conversion && (
            <div>
              <div className="stat-label">{f.equivalent(destination.name)}</div>
              <div className="stat-value">
                {t.trips.tripsCount(conversion.trips.toFixed(TRIPS_DECIMALS))}
              </div>
              <div className="muted">
                {f.full} {t.pass.times(conversion.fullTrips)}
              </div>
            </div>
          )}
        </div>
      )}
      {!isEmpty && (
        <p className="pass-joke" style={{ margin: 0 }} data-testid="forecast-summary">
          {summary}
        </p>
      )}
      <p className="muted" style={{ margin: 0 }}>
        {f.disclaimer}
      </p>
    </section>
  );
}
