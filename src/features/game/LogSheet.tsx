import { Fragment, useState } from 'react';
import { SEAT_ANIMALS } from '../../config/mahjong/seats';
import { t } from '../../content/zh-HK';
import {
  circleWind,
  type Game,
  type GameState,
  type Round,
  type RoundLogRow,
  roundLog,
  seatOf,
} from '../../domain/mahjong/game';
import { formatMinor } from '../../domain/mahjong/money';
import { SEATS, type Seat } from '../../domain/mahjong/types';
import { Segmented } from './controls';
import { SheetHead } from './Sheet';
import { rulesSummary, windName } from './summary';
import { useSheet } from './useSheet';

const g = t.game;
const tb = g.board;

type View = 'events' | 'scores' | 'full';
type Order = 'newest' | 'oldest';

/** 紀錄文字；名稱按該局當時的座位。 */
function roundText(round: Round, game: Game, before: GameState): string {
  const name = (s: Seat) => game.players[before.playerAt[s]];
  const unit = g.unit[game.rules.variant];
  if (round.kind === 'draw') return tb.logDraw;
  if (round.kind === 'swap') return tb.logSwap(name(round.a), name(round.b));
  if (round.kind === 'falseWin')
    return g.falseWin.log(name(round.seat), g.falseWin.name[game.rules.variant]);
  if (round.kind === 'multiWin')
    return tb.logMulti(round.winners.map((w) => name(w.seat)).join('、'), name(round.discarder));
  return round.selfDraw || round.discarder === undefined
    ? tb.logSelf(name(round.winner), round.points, unit)
    : tb.logWin(name(round.winner), name(round.discarder), round.points, unit);
}

/** 按圈分段（舊到新）；排序新到舊時，段及段內都倒轉。 */
function groupByCircle(rows: RoundLogRow[], order: Order) {
  const groups: { circle: number; rows: RoundLogRow[] }[] = [];
  for (const row of rows) {
    const circle = circleWind(row.before);
    const last = groups[groups.length - 1];
    if (last && last.circle === circle) last.rows.push(row);
    else groups.push({ circle, rows: [row] });
  }
  if (order === 'newest') {
    groups.reverse();
    for (const group of groups) group.rows.reverse();
  }
  return groups;
}

/** 本場紀錄（由底部快捷列打開）：事件／分數表／完整，可揀排序。 */
export function LogSheet({
  game,
  state,
  onClose,
}: {
  game: Game;
  state: GameState;
  onClose: () => void;
}) {
  const sheet = useSheet(onClose);
  const [view, setView] = useState<View>('scores');
  const [order, setOrder] = useState<Order>('newest');
  const rows = roundLog(game);
  const fmt = (minor: number) =>
    formatMinor(minor, game.rules.currency, { signed: true, symbol: false });
  const tone = (minor: number) => (minor > 0 ? 'win' : minor < 0 ? 'loss' : 'muted');

  return (
    <dialog ref={sheet.ref} className="sheet" aria-label={tb.log} onClose={sheet.onClose}>
      <div className="sheet-body game-ui">
        <SheetHead title={tb.log} onClose={sheet.close} />
        <p className="muted game-detail">{rulesSummary(game.rules)}</p>
        <div className="log-controls">
          <Segmented
            label={tb.logView.label}
            value={view}
            options={[
              { value: 'events', label: tb.logView.events },
              { value: 'scores', label: tb.logView.scores },
              { value: 'full', label: tb.logView.full },
            ]}
            onChange={setView}
          />
          <Segmented
            label={tb.logOrder.label}
            value={order}
            options={[
              { value: 'newest', label: tb.logOrder.newest },
              { value: 'oldest', label: tb.logOrder.oldest },
            ]}
            onChange={setOrder}
          />
        </div>

        {!rows.length ? (
          <p className="muted">{tb.logEmpty}</p>
        ) : view === 'events' ? (
          <ol className="list game-log">
            {(order === 'newest' ? [...rows].reverse() : rows).map((row) => (
              <li key={row.index} className="game-log-row">
                <span>
                  {row.round.kind === 'swap' ? '' : `${tb.round(row.before.roundNo)} `}
                  {roundText(row.round, game, row.before)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="log-scroll">
            <table className="log-table">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">{tb.logTotal}</span>
                  </th>
                  {SEATS.map((p) => (
                    <th key={p} scope="col">
                      <span className="log-animal" aria-hidden="true">
                        {SEAT_ANIMALS[seatOf(state, p)]}
                      </span>
                      <span className="log-name">{game.players[p]}</span>
                      <strong className={tone(state.scores[p])}>{fmt(state.scores[p])}</strong>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groupByCircle(rows, order).map((group) => (
                  <Fragment key={`${group.circle}-${group.rows[0]?.index}`}>
                    <tr className="log-circle">
                      <th scope="rowgroup" colSpan={5}>
                        {g.circle(windName(group.circle))}
                      </th>
                    </tr>
                    {group.rows.map((row) => (
                      <Fragment key={row.index}>
                        {row.byPlayer === null ? (
                          <tr className="log-swap">
                            <td />
                            <td colSpan={4}>{roundText(row.round, game, row.before)}</td>
                          </tr>
                        ) : (
                          <tr>
                            <th scope="row" className="log-round">
                              {tb.round(row.before.roundNo)}
                              {row.before.dealer.streak > 0 && (
                                <small>{tb.streak(row.before.dealer.streak)}</small>
                              )}
                            </th>
                            {row.byPlayer.map((d, p) => (
                              // biome-ignore lint/suspicious/noArrayIndexKey: 固定四位玩家
                              <td key={p} className={tone(d)}>
                                {fmt(d)}
                              </td>
                            ))}
                          </tr>
                        )}
                        {view === 'full' && row.byPlayer !== null && (
                          <tr className="log-event">
                            <td />
                            <td colSpan={4}>{roundText(row.round, game, row.before)}</td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </dialog>
  );
}
