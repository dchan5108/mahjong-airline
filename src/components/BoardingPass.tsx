import { ORIGIN_AIRPORT } from '../config/app';
import { t } from '../content/zh-HK';
import { convertToTrips } from '../domain/calc';
import { formatHKD } from '../domain/money';
import type { Cents, Destination } from '../domain/types';
import { href } from '../route';
import { PlaneIcon } from './icons';
import { Barcode, MahjongTile } from './TicketArt';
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
  const losing = netLossCents > 0;
  const status = fullTrips >= 1 ? 'cancelled' : losing ? 'delayed' : 'onTime';
  const percent = Math.floor(progress * 100);
  const jokes = t.pass.jokes;
  const joke =
    status === 'cancelled'
      ? (jokes[(fullTrips - 1) % jokes.length] ?? jokes[0])(fullTrips, destination.name)
      : status === 'delayed'
        ? t.pass.delayedLine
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
          <div className="plane">
            <PlaneIcon />
          </div>
          <div className="to">
            <div className="code">{destination.airportCode ?? '—'}</div>
            <div className="city">{destination.name}</div>
          </div>
        </div>
        <div className="pass-fare">
          <div className="pass-fare-main">
            <div className="stat-label">{t.pass.lostFare}</div>
            <div className={`stat-value big ${losing ? 'loss' : ''}`} data-testid="pass-amount">
              {formatHKD(netLossCents)}
            </div>
            {/* 只喺 DELAYED 顯示：CANCELLED 時 progress 只係下一程餘數，會誤導。 */}
            {status === 'delayed' && (
              <>
                <div className="pass-progress">
                  <div className="progress" aria-hidden="true">
                    <span style={{ width: `${progress * 100}%` }} />
                  </div>
                  <span className="pass-percent">{percent}%</span>
                </div>
                <div className="pass-used" data-testid="pass-used">
                  {t.pass.budgetUsed(percent, destination.name)}
                </div>
              </>
            )}
          </div>
          <div className="pass-art">
            <MahjongTile face={losing ? 'red' : 'green'} />
            <Barcode />
          </div>
        </div>
        <dl className="pass-info">
          <div>
            <dt>{t.pass.seat}</dt>
            <dd>{t.pass.seatWind(fullTrips)}</dd>
          </div>
          <div>
            <dt>{t.pass.gateLabel}</dt>
            <dd>{t.pass.gate}</dd>
          </div>
          <div>
            <dt>{t.pass.classLabel}</dt>
            <dd>{t.pass.cabinClass}</dd>
          </div>
        </dl>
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
      </div>
      <div className="pass-tear" aria-hidden="true" />
      <div className="pass-foot">
        <p className="pass-joke">{joke}</p>
        {status === 'cancelled' && (
          <>
            <span>{t.pass.reason}</span>
            <span className="never">{t.pass.neverDeparted}</span>
          </>
        )}
        <span className="muted">{t.pass.disclaimer}</span>
      </div>
    </section>
  );
}
