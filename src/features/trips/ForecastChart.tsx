import { MahjongTile } from '../../components/TicketArt';
import { t } from '../../content/zh-HK';
import type { LossPoint, TripMilestone } from '../../domain/calc';
import { formatHKD } from '../../domain/money';
import type { Cents } from '../../domain/types';

/* viewBox 單位；SVG 以 100% 寬度等比例縮放，375–430px 字體約 11–13px。 */
const W = 320;
const H = 200;
const PAD = { left: 4, right: 6, top: 12, bottom: 22 };
const Y_HEADROOM = 1.08;
const MAX_BUDGET_LINES = 8;
const TILE_HEIGHT = 18;
const LABEL_FONT = 11;

interface Props {
  history: LossPoint[];
  /** 推算期末累計淨損失（由 calc 計） */
  projectedLossCents: Cents;
  monthlyNetLossCents: Cents;
  months: number;
  budgetCents: Cents | null;
  milestones: TripMilestone[];
}

/** 過去實際（實線）＋未來推算（虛線）累計淨贊助旅費；橫虛線為每程旅費，麻雀牌標示取消點。 */
export function ForecastChart({
  history,
  projectedLossCents,
  monthlyNetLossCents,
  months,
  budgetCents,
  milestones,
}: Props) {
  const f = t.forecast;
  const current = history.at(-1)?.netLossCents ?? 0;
  const end = projectedLossCents;
  const xMin = history[0]?.monthsFromNow ?? 0;
  const yMax =
    Math.max(1, end, budgetCents ?? 0, ...history.map((p) => p.netLossCents)) * Y_HEADROOM;
  const x = (m: number) => PAD.left + ((m - xMin) / (months - xMin)) * (W - PAD.left - PAD.right);
  const y = (cents: number) => PAD.top + (1 - cents / yMax) * (H - PAD.top - PAD.bottom);

  /** 取消點嘅 x：已取消用窗口內最後一次升穿嘅線段插值；推算用每月金額直接計。 */
  const crossX = (m: TripMilestone, target: number): number => {
    if (m.status === 'projected') return (target - current) / monthlyNetLossCents;
    for (let i = history.length - 1; i > 0; i--) {
      const a = history[i - 1];
      const b = history[i];
      if (a && b && a.netLossCents < target && b.netLossCents >= target) {
        return a.monthsFromNow + (target - a.netLossCents) / (b.netLossCents - a.netLossCents);
      }
    }
    return m.monthsFromNow;
  };
  const marks = budgetCents
    ? milestones.map((m) => {
        const target = m.trip * budgetCents;
        return { ...m, cx: x(crossX(m, target)), cy: y(target) };
      })
    : [];

  const lineCount = budgetCents ? Math.floor(yMax / budgetCents) : 0;
  const lineTrips =
    lineCount <= MAX_BUDGET_LINES
      ? Array.from({ length: lineCount }, (_, i) => i + 1)
      : marks.map((m) => m.trip);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={f.chartLabel}
      className="forecast-chart"
    >
      {budgetCents &&
        lineTrips.map((trip) => {
          const cy = y(trip * budgetCents);
          const mark = marks.find((m) => m.trip === trip);
          // 標籤放喺離取消點較遠嗰邊，避免同線或麻雀牌重疊
          const right = mark ? mark.cx < W / 2 : false;
          return (
            <g key={trip}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={cy}
                y2={cy}
                stroke="var(--tile-edge)"
                strokeDasharray="4 4"
              />
              <text
                x={right ? W - PAD.right - 2 : PAD.left + 2}
                y={cy - 4}
                fontSize={LABEL_FONT}
                fill="var(--text-secondary)"
                textAnchor={right ? 'end' : 'start'}
              >
                {f.budgetLine(trip, formatHKD(trip * budgetCents))}
              </text>
            </g>
          );
        })}
      <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="var(--color-border)" />
      {xMin < 0 && (
        <>
          <line
            x1={x(0)}
            x2={x(0)}
            y1={PAD.top}
            y2={y(0)}
            stroke="var(--text-secondary)"
            opacity={0.35}
          />
          <polyline
            points={history.map((p) => `${x(p.monthsFromNow)},${y(p.netLossCents)}`).join(' ')}
            fill="none"
            stroke="var(--color-felt)"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
        </>
      )}
      <line
        x1={x(0)}
        y1={y(current)}
        x2={x(months)}
        y2={y(end)}
        stroke="var(--color-felt)"
        strokeWidth={2.5}
        strokeDasharray="6 5"
        strokeLinecap="round"
      />
      {marks.map((m) => (
        <g key={m.trip} opacity={m.status === 'projected' ? 0.65 : 1}>
          <MahjongTile
            face="red"
            height={TILE_HEIGHT}
            x={m.cx - (TILE_HEIGHT * 40) / 58 / 2}
            y={m.cy - TILE_HEIGHT / 2}
          />
        </g>
      ))}
      <text x={x(xMin)} y={H - 6} fontSize={LABEL_FONT} fill="var(--text-secondary)">
        {xMin < 0 ? f.axisPast(-xMin) : f.axisNow}
      </text>
      {xMin < 0 && (
        <text
          x={x(0)}
          y={H - 6}
          fontSize={LABEL_FONT}
          fill="var(--text-secondary)"
          textAnchor="middle"
        >
          {f.axisNow}
        </text>
      )}
      <text
        x={x(months)}
        y={H - 6}
        fontSize={LABEL_FONT}
        fill="var(--text-secondary)"
        textAnchor="end"
      >
        {f.axisEnd(months)}
      </text>
    </svg>
  );
}
