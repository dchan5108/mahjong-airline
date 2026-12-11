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
  large = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  large?: boolean;
}) {
  return (
    <div className={large ? 'stepper large' : 'stepper'}>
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
