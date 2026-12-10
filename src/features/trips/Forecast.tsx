import { useState } from 'react';
import { FORECAST_HISTORY_MONTHS } from '../../config/app';
import { t } from '../../content/zh-HK';
import {
  cancellationShift,
  type ForecastResult,
  forecastFromHistory,
  recentMonthlyNet,
  type TripMilestone,
} from '../../domain/calc';
import { todayHK } from '../../domain/dates';
import { centsToInput, formatHKD, parseAmountToCents } from '../../domain/money';
import type { Destination, MahjongRecord } from '../../domain/types';
import { ForecastChart } from './ForecastChart';

type Direction = 'loss' | 'win';

function milestoneWhen(m: TripMilestone): string {
  const f = t.forecast;
  if (m.status !== 'cancelled') return f.inMonth(m.monthsFromNow);
  return m.monthsFromNow === 0 ? f.thisMonth : f.monthsAgo(-m.monthsFromNow);
}

function milestoneLabel(m: TripMilestone): string {
  const f = t.forecast;
  if (m.status === 'breakeven') return f.breakevenLabel;
  return m.status === 'earn' ? f.earnTrip(m.trip) : f.trip(m.trip);
}

function summaryText(result: ForecastResult, monthly: number, name: string): string {
  const f = t.forecast;
  const { next, thenEarn } = result.outlook;
  if (monthly === 0 || !next) return f.zeroSummary;
  if (next.status === 'breakeven' && thenEarn)
    return f.breakeven(next.monthsFromNow, thenEarn.monthsFromNow - next.monthsFromNow, name);
  if (next.status === 'earn')
    return f.nextEarn(next.trip, next.monthsFromNow, name, result.earnedNow ?? 0);
  return f.nextCancel(next.trip, next.monthsFromNow, name, result.cancelledNow ?? 0);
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
  const average = recentMonthlyNet(records, today);
  const [direction, setDirection] = useState<Direction>(() =>
    average.status === 'ok' && average.averageMonthlyCents < 0 ? 'win' : 'loss',
  );
  const [amount, setAmount] = useState(() =>
    average.status === 'ok' && average.averageMonthlyCents !== 0
      ? centsToInput(Math.abs(average.averageMonthlyCents))
      : '',
  );

  const parsed = amount.trim() === '' ? 0 : parseAmountToCents(amount);
  const monthly = parsed === null ? null : direction === 'win' ? -parsed || 0 : parsed;
  const result =
    monthly === null
      ? null
      : forecastFromHistory(records, today, monthly, destination?.budgetCents ?? null);

  let summary = '';
  let shiftText: string | null = null;
  if (result && monthly !== null) {
    summary =
      !destination || result.cancelledNow === null
        ? f.noDestination
        : summaryText(result, monthly, destination.name);
    if (destination && average.status === 'ok' && monthly !== average.averageMonthlyCents) {
      const shift = cancellationShift(
        result.currentCents,
        average.averageMonthlyCents,
        monthly,
        destination.budgetCents,
      );
      if (shift === 'never') shiftText = f.shiftNever;
      else if (shift !== null && shift > 0) shiftText = f.shiftLater(shift);
      else if (shift !== null && shift < 0) shiftText = f.shiftEarlier(-shift);
    }
  }
  const earned = result !== null && result.projectedCents < 0;

  return (
    <section className="card form forecast" aria-label={f.title}>
      <div className="tag">{f.tag}</div>
      <h2 className="section-title" style={{ margin: 0 }}>
        {f.title}
      </h2>
      <fieldset className="segmented" aria-label={f.directionLabel}>
        {(['loss', 'win'] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={direction === d}
            onClick={() => setDirection(d)}
          >
            {f.direction[d]}
          </button>
        ))}
      </fieldset>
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
          onClick={() => {
            setDirection(average.averageMonthlyCents < 0 ? 'win' : 'loss');
            setAmount(centsToInput(Math.abs(average.averageMonthlyCents)));
          }}
        >
          {f.historyButton(
            FORECAST_HISTORY_MONTHS,
            f.direction[average.averageMonthlyCents < 0 ? 'win' : 'loss'],
            formatHKD(Math.abs(average.averageMonthlyCents)),
            average.fromMonth,
            average.toMonth,
          )}
        </button>
      ) : (
        <p className="muted" style={{ margin: 0 }}>
          {f.noHistory(FORECAST_HISTORY_MONTHS)}
        </p>
      )}

      {result && monthly !== null && (
        <>
          <div className="forecast-hero">
            <span className="stat-label">{f.totalLabel(result.months, earned)}</span>
            <span
              className={`forecast-total ${earned ? 'win' : 'loss'}`}
              data-testid="forecast-total"
            >
              {formatHKD(Math.abs(result.projectedCents))}
            </span>
            <span className="forecast-summary" data-testid="forecast-summary">
              {summary}
            </span>
            {shiftText && (
              <span className="muted" data-testid="forecast-shift">
                {shiftText}
              </span>
            )}
          </div>
          <ForecastChart
            history={result.history}
            projectedCents={result.projectedCents}
            monthlyCents={monthly}
            months={result.months}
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
                    <li key={`${m.status}-${m.trip}`}>
                      <span className="trip">{milestoneLabel(m)}</span>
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
