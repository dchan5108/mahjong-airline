import { t } from '../../content/zh-HK';
import type { MonthPoint } from '../../domain/calc';
import { formatHKD } from '../../domain/money';

const BAR_AREA_HEIGHT = 120;
const LABEL_HEIGHT = 32;
const MIN_BAR_WIDTH = 28;

/** 每月淨輸贏柱狀圖：零線以上為贏，以下為輸。 */
export function MonthlyChart({ points }: { points: MonthPoint[] }) {
  const maxAbs = Math.max(1, ...points.map((p) => Math.abs(p.netCents)));
  const width = Math.max(points.length * MIN_BAR_WIDTH, 280);
  const slot = width / points.length;
  const half = BAR_AREA_HEIGHT / 2;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        width={width}
        height={BAR_AREA_HEIGHT + LABEL_HEIGHT}
        role="img"
        aria-label={t.log.monthly}
      >
        <line x1={0} x2={width} y1={half} y2={half} stroke="var(--color-border)" />
        {points.map((p, i) => {
          const h = (Math.abs(p.netCents) / maxAbs) * (half - 4);
          const x = i * slot + slot * 0.2;
          return (
            <g key={p.month}>
              <title>{`${p.month}：${formatHKD(p.netCents, { signed: true })}`}</title>
              <rect
                x={x}
                width={slot * 0.6}
                y={p.netCents >= 0 ? half - h : half}
                height={h}
                rx={2}
                fill={p.netCents >= 0 ? 'var(--color-win)' : 'var(--color-loss)'}
              />
              <text
                x={i * slot + slot / 2}
                y={BAR_AREA_HEIGHT + 12}
                textAnchor="middle"
                fontSize="11"
                fill="var(--text-secondary)"
              >
                {Number(p.month.slice(5))}月
              </text>
              <text
                x={i * slot + slot / 2}
                y={BAR_AREA_HEIGHT + 26}
                textAnchor="middle"
                fontSize="10"
                fill="var(--text-secondary)"
              >
                {t.log.monthlyCount(p.count)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
