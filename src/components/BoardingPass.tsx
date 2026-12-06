import { ORIGIN_AIRPORT } from '../config/app';
import { t } from '../content/zh-HK';
import { convertToTrips } from '../domain/calc';
import { formatHKD } from '../domain/money';
import type { Cents, Destination } from '../domain/types';
import { href } from '../route';
import './BoardingPass.css';

interface Props {
  destination: Destination | null;
  netLossCents: Cents;
}

/** 「消失的登機證」：視覺化機會成本，不代表真實航班。 */
export function BoardingPass({ destination, netLossCents }: Props) {
  const conversion = destination ? convertToTrips(netLossCents, destination.budgetCents) : null;

  if (!destination || !conversion) {
    return (
      <section className="pass" aria-label={t.appNameEn}>
        <div className="pass-head">{t.appNameEn}</div>
        <div className="pass-body">
          <p className="muted" style={{ margin: 0 }}>
            {t.pass.noDestination}
          </p>
          <a className="btn" href={href('trips')}>
            {t.dashboard.addDestination}
          </a>
        </div>
      </section>
    );
  }

  const { fullTrips, progress } = conversion;
  const status = fullTrips >= 1 ? 'cancelled' : netLossCents > 0 ? 'delayed' : 'onTime';
  const jokes = t.pass.jokes;
  const joke =
    status === 'cancelled'
      ? (jokes[(fullTrips - 1) % jokes.length] ?? jokes[0])(fullTrips, destination.name)
      : status === 'delayed'
        ? t.pass.delayedLine(Math.floor(progress * 100), destination.name)
        : t.pass.onTimeLine;

  return (
    <section className="pass" aria-label={t.appNameEn}>
      <div className="pass-head">
        <span>{t.appNameEn}</span>
        <span className={`pass-status ${status}`} data-testid="pass-status">
          {t.pass.status[status]}
        </span>
      </div>
      <div className="pass-body">
        <div className="pass-route">
          <div>
            <div className="code">{ORIGIN_AIRPORT}</div>
            <div className="city">{t.pass.from}</div>
          </div>
          <div className="plane" aria-hidden="true">
            ✈
          </div>
          <div className="to">
            <div className="code">{destination.airportCode ?? '—'}</div>
            <div className="city">{destination.name}</div>
          </div>
        </div>
        <div>
          <div className="stat-label">{t.pass.lostFare}</div>
          <div
            className={`stat-value big ${netLossCents > 0 ? 'loss' : ''}`}
            data-testid="pass-amount"
          >
            {formatHKD(netLossCents)}
          </div>
        </div>
        <div className="pass-row">
          <div>
            <div className="stat-label">{t.pass.missedTrips}</div>
            <div className="stat-value" data-testid="pass-trips">
              {t.pass.times(fullTrips)}
            </div>
          </div>
          {destination.days && (
            <div>
              <div className="stat-label">{t.pass.tripDays}</div>
              <div className="stat-value">{t.pass.days(fullTrips * destination.days)}</div>
            </div>
          )}
        </div>
        {netLossCents > 0 && (
          <div>
            <div className="pass-progress muted">
              <span>{t.pass.nextTrip(fullTrips + 1, destination.name)}</span>
              <span>{t.pass.used(Math.floor(progress * 100))}</span>
            </div>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      <div className="pass-tear" />
      <div className="pass-foot">
        <p className="pass-joke">{joke}</p>
        {status === 'cancelled' && (
          <>
            <span>
              {t.pass.gate} · {t.pass.reason}
            </span>
            <span className="never">{t.pass.neverDeparted}</span>
          </>
        )}
        <span className="muted">{t.pass.disclaimer}</span>
      </div>
    </section>
  );
}
