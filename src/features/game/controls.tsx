import { t } from '../../content/zh-HK';

/** 牌局共用控制項：分段選擇及加減器（香港／台灣共用）。 */
export function Segmented<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <button
        type="button"
        className="btn"
        aria-label={`${label}${t.game.decrease}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        className="btn"
        aria-label={`${label}${t.game.increase}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  );
}

/**
 * 番數格：一行四個，一撳即揀（快速計數及食糊表格共用）。
 * capPlus：最後一格顯示「n+」（香港爆棚）。數字多過四行就喺格內捲動。
 */
export function PointsGrid({
  points,
  value,
  onChange,
  capPlus = false,
}: {
  points: readonly number[];
  value: number;
  onChange: (value: number) => void;
  capPlus?: boolean;
}) {
  const last = points[points.length - 1];
  return (
    <div className="pick-grid">
      {points.map((p) => (
        <button
          key={p}
          type="button"
          className="pick-item"
          aria-pressed={value === p || (capPlus && p === last && value > p)}
          onClick={() => onChange(p)}
        >
          {capPlus && p === last ? t.game.sheet.capPlus(p) : String(p)}
        </button>
      ))}
    </div>
  );
}

/** 番數輸入（台灣：番數由 1 到過百，用數字鍵盤輸入，或用計番帶入）。 */
export function PointsInput({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <input
      className="points-input"
      type="number"
      inputMode="numeric"
      min={0}
      max={max}
      aria-label={label}
      value={value}
      onChange={(e) => {
        const n = Number.parseInt(e.target.value, 10);
        onChange(Number.isNaN(n) ? 0 : Math.min(max, Math.max(0, n)));
      }}
    />
  );
}

/** 由 from 到 to（包括兩端）的整數。 */
export function range(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}
