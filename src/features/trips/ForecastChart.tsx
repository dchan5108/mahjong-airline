import { MahjongTile, type TileFace } from '../../components/TicketArt';
import { t } from '../../content/zh-HK';
import type { BalancePoint, TripMilestone } from '../../domain/calc';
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
  history: BalancePoint[];
  /** 推算期末累計淨贊助（由 calc 計，可為負） */
  projectedCents: Cents;
  monthlyCents: Cents;
  months: number;
  budgetCents: Cents | null;
  milestones: TripMilestone[];
}

/** 里程碑所在嘅累計淨贊助水平 */
function milestoneLevel(m: TripMilestone, budgetCents: Cents): Cents {
  if (m.status === 'breakeven') return 0;
  return (m.status === 'earn' ? -m.trip : m.trip) * budgetCents;
}

const MARK_FACE: Record<TripMilestone['status'], TileFace> = {
  cancelled: 'red',
  projected: 'red',
  breakeven: 'white',
  earn: 'green',
};

/**
 * 過去實際（實線）＋未來推算（虛線）累計淨贊助旅費；零線以上每程旅費為取消點（中），
 * 零線以下為贏錢賺返嘅旅費（發），回本為白板。
 */
export function ForecastChart({
  history,
  projectedCents,
  monthlyCents,
  months,
  budgetCents,
  milestones,
}: Props) {
  const f = t.forecast;
  const current = history.at(-1)?.balanceCents ?? 0;
  const end = projectedCents;
  const xMin = history[0]?.monthsFromNow ?? 0;
  const values = [0, end, ...history.map((p) => p.balanceCents)];
  const rawMax = Math.max(...values, end >= 0 || current > 0 ? (budgetCents ?? 0) : 0);
  const rawMin = Math.min(...values, end < 0 ? -(budgetCents ?? 0) : 0);
  const pad = Math.max(1, rawMax - rawMin) * (Y_HEADROOM - 1);
  const yMax = rawMax + pad;
  const yMin = rawMin < 0 ? rawMin - pad : 0;
  const x = (m: number) => PAD.left + ((m - xMin) / (months - xMin)) * (W - PAD.left - PAD.right);
  const y = (cents: number) =>
    PAD.top + ((yMax - cents) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);

  /** 里程碑嘅 x：已取消用窗口內最後一次升穿嘅線段插值；推算用每月金額直接計。 */
  const crossX = (m: TripMilestone, target: number): number => {
    if (m.status !== 'cancelled') return (target - current) / monthlyCents;
    for (let i = history.length - 1; i > 0; i--) {
      const a = history[i - 1];
      const b = history[i];
      if (a && b && a.balanceCents < target && b.balanceCents >= target) {
        return a.monthsFromNow + (target - a.balanceCents) / (b.balanceCents - a.balanceCents);
      }
    }
    return m.monthsFromNow;
  };
  const marks = budgetCents
    ? milestones.map((m) => {
        const target = milestoneLevel(m, budgetCents);
        return { ...m, cx: x(crossX(m, target)), cy: y(target) };
      })
    : [];

  /** 每程旅費刻度線：正數＝取消第 n 程，負數＝賺第 n 程 */
  const up = budgetCents ? Math.floor(yMax / budgetCents) : 0;
  const down = budgetCents ? Math.floor(-yMin / budgetCents) : 0;
  const levels =
    up + down <= MAX_BUDGET_LINES
      ? [
          ...Array.from({ length: up }, (_, i) => i + 1),
          ...Array.from({ length: down }, (_, i) => -(i + 1)),
        ]
      : marks
          .filter((m) => m.status !== 'breakeven')
          .map((m) => (m.status === 'earn' ? -m.trip : m.trip));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={f.chartLabel}
      className="forecast-chart"
    >
      {budgetCents &&
        levels.map((level) => {
          const cy = y(level * budgetCents);
          const mark = marks.find(
            (m) =>
              m.status !== 'breakeven' && milestoneLevel(m, budgetCents) === level * budgetCents,
          );
          // 標籤放喺離取消點較遠嗰邊，避免同線或麻雀牌重疊
          const right = mark ? mark.cx < W / 2 : false;
          return (
            <g key={level}>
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
                {level > 0
                  ? f.budgetLine(level, formatHKD(level * budgetCents))
                  : f.earnLine(-level, formatHKD(-level * budgetCents))}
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
            y2={y(yMin)}
            stroke="var(--text-secondary)"
            opacity={0.35}
          />
          <polyline
            points={history.map((p) => `${x(p.monthsFromNow)},${y(p.balanceCents)}`).join(' ')}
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
        <g key={`${m.status}-${m.trip}`} opacity={m.status === 'cancelled' ? 1 : 0.65}>
          <MahjongTile
            face={MARK_FACE[m.status]}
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
