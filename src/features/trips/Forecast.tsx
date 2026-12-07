import { useState } from 'react';
import {
  FORECAST_DEFAULT_MONTHS,
  FORECAST_HISTORY_MONTHS,
  FORECAST_MONTH_OPTIONS,
} from '../../config/app';
import { t } from '../../content/zh-HK';
import { forecastFromHistory, recentMonthlyNetLoss, type TripMilestone } from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { centsToInput, formatHKD, parseAmountToCents } from '../../domain/money';
import type { Destination, MahjongRecord } from '../../domain/types';
import { ForecastChart } from './ForecastChart';

function milestoneWhen(m: TripMilestone): string {
  const f = t.forecast;
  if (m.status === 'projected') return f.inMonth(m.monthsFromNow);
  return m.monthsFromNow === 0 ? f.thisMonth : f.monthsAgo(-m.monthsFromNow);
}

/** 未來航班取消預測：只在記憶體內計算，不儲存、不計入歷史統計。 */
export function Forecast({
  records,
  destination,
}: {
  records: MahjongRecord[];
  destination: Destination | null;
}) {
  const f = t.forecast;
  const today = todayHK();
  const average = recentMonthlyNetLoss(records, today);
  const [amount, setAmount] = useState(() =>
    average.status === 'ok' && average.averageNetLossCents > 0
      ? centsToInput(average.averageNetLossCents)
      : '',
  );
  const [months, setMonths] = useState<number>(FORECAST_DEFAULT_MONTHS);

  const monthly = amount.trim() === '' ? 0 : parseAmountToCents(amount);
  const result =
    monthly === null
      ? null
      : forecastFromHistory(records, today, monthly, months, destination?.budgetCents ?? null);

  let summary: string;
  if (!result) summary = f.invalid;
  else if (!destination || result.endTrips === null || result.nowTrips === null)
    summary = f.noDestination;
  else if (monthly === 0) summary = f.zeroSummary;
  else summary = f.summary(result.endTrips, result.nowTrips, destination.name);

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
      {average.status === 'ok' ? (
        <button
          type="button"
          className="link"
          onClick={() => setAmount(centsToInput(average.averageNetLossCents))}
        >
          {f.historyButton(
            FORECAST_HISTORY_MONTHS,
            formatHKD(average.averageNetLossCents),
            average.fromMonth,
            average.toMonth,
          )}
        </button>
      ) : (
        <p className="muted" style={{ margin: 0 }}>
          {f.noHistory(FORECAST_HISTORY_MONTHS)}
        </p>
      )}
      <fieldset className="segmented" aria-label={f.monthsLabel}>
        {FORECAST_MONTH_OPTIONS.map((m) => (
          <button key={m} type="button" aria-pressed={months === m} onClick={() => setMonths(m)}>
            {f.months(m)}
          </button>
        ))}
      </fieldset>

      {result && monthly !== null && (
        <>
          <div className="forecast-hero">
            <span className="stat-label">{f.totalLabel(months)}</span>
            <span className="forecast-total loss" data-testid="forecast-total">
              {formatHKD(result.projectedLossCents)}
            </span>
            <span className="forecast-summary" data-testid="forecast-summary">
              {summary}
            </span>
          </div>
          <ForecastChart
            history={result.history}
            projectedLossCents={result.projectedLossCents}
            monthlyNetLossCents={monthly}
            months={months}
            budgetCents={destination?.budgetCents ?? null}
            milestones={result.plan.items}
          />
          <div className="forecast-legend" aria-hidden="true">
            {result.history.length > 1 && (
              <span>
                <i className="solid" />
                {f.legendActual}
              </span>
            )}
            <span>
              <i className="dashed" />
              {f.legendProjected}
            </span>
            {destination && <span>{f.legendBudget}</span>}
          </div>
          {destination && (
            <>
              {result.plan.items.length > 0 ? (
                <ul className="forecast-schedule" data-testid="forecast-schedule">
                  {result.plan.items.map((m) => (
                    <li key={m.trip}>
                      <span className="trip">{f.trip(m.trip)}</span>
                      <span className="when">{milestoneWhen(m)}</span>
                      <span className={`chip-status ${m.status}`}>{f.status[m.status]}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  {f.noTrips}
                </p>
              )}
              {(result.plan.earlierCancelled > 0 || result.plan.more > 0) && (
                <p className="muted" style={{ margin: 0 }}>
                  {result.plan.earlierCancelled > 0 &&
                    f.earlierCancelled(result.plan.earlierCancelled)}
                  {result.plan.more > 0 && f.more(result.plan.more)}
                </p>
              )}
            </>
          )}
        </>
      )}
      {!result && (
        <p className="error" role="alert">
          {f.invalid}
        </p>
      )}
      <p className="muted" style={{ margin: 0 }}>
        {f.disclaimer}
      </p>
    </section>
  );
}
