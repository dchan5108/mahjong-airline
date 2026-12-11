import { useState } from 'react';
import { MAHJONG_CURRENCIES, type MahjongCurrency } from '../../config/mahjong/currency';
import { HK_DEFAULTS, HK_STAKES, type HkStakeId } from '../../config/mahjong/hk';
import { TW_BASE_PRESETS, TW_CAP_OPTIONS, TW_DEFAULTS } from '../../config/mahjong/tw';
import { t } from '../../content/zh-HK';
import {
  type HkCustomRole,
  type HkPay,
  type HkRules,
  type HkScale,
  hkMultiplier,
  hkPayout,
  hkPayoutTable,
  hkUnitFromCustom,
} from '../../domain/mahjong/hk';
import { centiUnitsToMinor, formatMinor, parseToMinor } from '../../domain/mahjong/money';
import { type TwRules, twDealerTai, twPayout, twPayoutTable } from '../../domain/mahjong/tw';
import type { Deltas, PayResult } from '../../domain/mahjong/types';
import { href } from '../../route';
import { Segmented, Stepper } from './controls';

type Variant = 'hk' | 'tw';
type StakeChoice = HkStakeId | 'custom';
type Mode = 'discard' | 'self';

const g = t.game;
const TW_TABLE_TAI = [1, 2, 3, 4, 5, 8, 16];

interface Row {
  label: string;
  amount: number;
}

/** 由本局收付組成結果列（座位 0 = 食糊者，1 = 出銃者）。 */
function resultRows(variant: Variant, mode: Mode, d: Deltas, dealerIsOther: boolean): Row[] {
  const rows: Row[] = [{ label: g.result.winner[variant], amount: d[0] }];
  if (mode === 'discard') {
    rows.push({ label: g.result.discarder[variant], amount: d[1] });
    if (d[2] !== 0) rows.push({ label: g.result.othersEach, amount: d[2] });
  } else if (dealerIsOther && d[3] !== d[1]) {
    rows.push({ label: g.result.dealerPays, amount: d[3] });
    rows.push({ label: g.result.nonDealersEach, amount: d[1] });
  } else {
    rows.push({ label: g.result.threeEach, amount: d[1] });
  }
  return rows;
}

export function QuickCalcPage() {
  const [variant, setVariant] = useState<Variant>('hk');
  const [currency, setCurrency] = useState<MahjongCurrency>('HKD');
  const [mode, setMode] = useState<Mode>('discard');
  const [fan, setFan] = useState(5);
  const [tai, setTai] = useState(3);

  // 香港
  const [stake, setStake] = useState<StakeChoice>(HK_DEFAULTS.stake);
  const [scale, setScale] = useState<HkScale>(HK_DEFAULTS.scale);
  const [pay, setPay] = useState<HkPay>(HK_DEFAULTS.pay);
  const [minFan, setMinFan] = useState(HK_DEFAULTS.minFan);
  const [capFan, setCapFan] = useState(HK_DEFAULTS.capFan);
  const [customAmount, setCustomAmount] = useState('');
  const [customFan, setCustomFan] = useState(3);
  const [customRole, setCustomRole] = useState<HkCustomRole>('selfDrawEach');

  // 台灣
  const [twBase, setTwBase] = useState(String(TW_DEFAULTS.base));
  const [twPerTai, setTwPerTai] = useState(String(TW_DEFAULTS.perTai));
  const [twCap, setTwCap] = useState<number>(TW_DEFAULTS.capTai);
  const [winnerDealer, setWinnerDealer] = useState(false);
  const [discarderDealer, setDiscarderDealer] = useState(false);
  const [streak, setStreak] = useState(0);

  const switchVariant = (v: Variant) => {
    setVariant(v);
    setCurrency(v === 'tw' ? 'TWD' : 'HKD');
  };

  const fmt = (minor: number, signed = false) => formatMinor(minor, currency, { signed });

  let result: PayResult | null = null;
  let detail = '';
  let unitMinor: number | null = null;
  let table: React.JSX.Element | null = null;
  let dealerIsOther = false;

  if (variant === 'hk') {
    const base = { scale, pay, capFan };
    if (stake === 'custom') {
      const amount = parseToMinor(customAmount, currency);
      unitMinor =
        amount === null
          ? null
          : hkUnitFromCustom(base, { amountMinor: amount, fan: customFan, role: customRole });
    } else {
      const preset = HK_STAKES.find((s) => s.id === stake);
      unitMinor = preset ? centiUnitsToMinor(preset.centiUnits, currency) : null;
    }
    if (unitMinor !== null) {
      const rules: HkRules = { ...HK_DEFAULTS, ...base, unitMinor, minFan, capFan };
      result = hkPayout(rules, {
        winner: 0,
        fan,
        selfDraw: mode === 'self',
        discarder: 1,
        dealer: 3,
      });
      const billed = Math.min(fan, capFan);
      detail = g.detailHk(
        g.stakes[stake],
        fmt(unitMinor),
        hkMultiplier(billed, scale),
        mode === 'discard' && pay === 'full',
        g.scale[scale],
        billed,
        fan > capFan,
      );
      table = (
        <table className="game-table">
          <thead>
            <tr>
              <th scope="col">{g.table.fan}</th>
              <th scope="col">{g.table.selfDrawEach}</th>
              <th scope="col">{g.table.discarder}</th>
              {pay === 'half' && <th scope="col">{g.table.othersEach}</th>}
            </tr>
          </thead>
          <tbody>
            {hkPayoutTable(rules).map((r) => (
              <tr key={r.fan}>
                <th scope="row">{r.fan}</th>
                <td>{fmt(r.selfDrawEach)}</td>
                <td>{fmt(r.discarder)}</td>
                {r.othersEach !== null && <td>{fmt(r.othersEach)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
  } else {
    const baseMinor = parseToMinor(twBase, currency);
    const perTaiMinor = parseToMinor(twPerTai, currency);
    if (baseMinor !== null && perTaiMinor !== null) {
      const rules: TwRules = { baseMinor, perTaiMinor, capTai: twCap };
      const selfDraw = mode === 'self';
      const dealer = winnerDealer ? 0 : !selfDraw && discarderDealer ? 1 : 3;
      dealerIsOther = dealer === 3;
      result = twPayout(rules, { winner: 0, tai, selfDraw, discarder: 1, dealer, streak });
      const involves = winnerDealer || selfDraw || discarderDealer;
      detail = g.detailTw(
        fmt(baseMinor),
        tai,
        fmt(perTaiMinor),
        involves ? twDealerTai(streak) : 0,
      );
      table = (
        <table className="game-table">
          <thead>
            <tr>
              <th scope="col">{g.table.tai}</th>
              <th scope="col">{g.table.nonDealer}</th>
            </tr>
          </thead>
          <tbody>
            {twPayoutTable(rules, TW_TABLE_TAI).map((r) => (
              <tr key={r.tai}>
                <th scope="row">{r.tai}</th>
                <td>{fmt(r.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
  }

  const unit = g.unit[variant];
  const hkStakeOptions: StakeChoice[] = [...HK_STAKES.map((s) => s.id), 'custom'];

  return (
    <main className="page game-quick">
      <div className="page-header">
        <a className="icon-btn" href={href('game')} aria-label={g.back}>
          ‹
        </a>
        <h1 className="page-title game-title">{g.hub.quick}</h1>
        <Segmented
          label={g.variantLabel}
          value={variant}
          options={(['hk', 'tw'] as const).map((v) => ({ value: v, label: g.variantShort[v] }))}
          onChange={switchVariant}
        />
      </div>

      <div className="game-settings">
        <Segmented
          label={g.currency}
          value={currency}
          options={MAHJONG_CURRENCIES.map((c) => ({ value: c, label: c }))}
          onChange={setCurrency}
        />
        {variant === 'hk' ? (
          <>
            <fieldset className="chips game-fieldset">
              <legend className="sr-only">{g.stake}</legend>
              {hkStakeOptions.map((id) => {
                const preset = HK_STAKES.find((s) => s.id === id);
                const unavailable =
                  !!preset && centiUnitsToMinor(preset.centiUnits, currency) === null;
                return (
                  <button
                    key={id}
                    type="button"
                    className="chip"
                    aria-pressed={stake === id}
                    disabled={unavailable}
                    title={unavailable ? g.stakeUnavailable : undefined}
                    onClick={() => setStake(id)}
                  >
                    {g.stakes[id]}
                  </button>
                );
              })}
            </fieldset>
            {stake === 'custom' && (
              <div className="game-custom">
                <label className="field">
                  {g.custom.amount(currency)}
                  <input
                    inputMode="decimal"
                    autoComplete="off"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                  />
                </label>
                <Stepper
                  label={g.custom.fan}
                  value={customFan}
                  min={0}
                  max={capFan}
                  onChange={setCustomFan}
                />
                <Segmented
                  label={g.custom.role}
                  value={customRole}
                  options={(['discarder', 'selfDrawEach'] as const).map((r) => ({
                    value: r,
                    label: g.custom.roles[r],
                  }))}
                  onChange={setCustomRole}
                />
                {customAmount && (
                  <p className={unitMinor === null ? 'error' : 'muted'}>
                    {unitMinor === null ? g.custom.invalid : g.custom.derived(fmt(unitMinor))}
                  </p>
                )}
              </div>
            )}
            <div className="game-row">
              <Segmented
                label={g.scale.label}
                value={scale}
                options={(['half', 'full'] as const).map((v) => ({ value: v, label: g.scale[v] }))}
                onChange={setScale}
              />
              <Segmented
                label={g.pay.label}
                value={pay}
                options={(['full', 'half'] as const).map((v) => ({ value: v, label: g.pay[v] }))}
                onChange={setPay}
              />
            </div>
            <div className="game-row">
              <Stepper label={g.minFan} value={minFan} min={0} max={capFan} onChange={setMinFan} />
              <Stepper label={g.capFan} value={capFan} min={minFan} max={13} onChange={setCapFan} />
            </div>
          </>
        ) : (
          <>
            <fieldset className="chips game-fieldset">
              <legend className="sr-only">{g.twBase}</legend>
              {TW_BASE_PRESETS.map((p) => (
                <button
                  key={p.base}
                  type="button"
                  className="chip"
                  aria-pressed={twBase === String(p.base) && twPerTai === String(p.perTai)}
                  onClick={() => {
                    setTwBase(String(p.base));
                    setTwPerTai(String(p.perTai));
                  }}
                >
                  {p.base}/{p.perTai}
                </button>
              ))}
            </fieldset>
            <div className="game-row">
              <label className="field">
                {g.twCustomBase}
                <input
                  inputMode="decimal"
                  value={twBase}
                  onChange={(e) => setTwBase(e.target.value)}
                />
              </label>
              <label className="field">
                {g.twCustomPerTai}
                <input
                  inputMode="decimal"
                  value={twPerTai}
                  onChange={(e) => setTwPerTai(e.target.value)}
                />
              </label>
            </div>
            <Segmented
              label={g.twCap}
              value={twCap}
              options={TW_CAP_OPTIONS.map((c) => ({
                value: c,
                label: c ? String(c) : g.twCapNone,
              }))}
              onChange={setTwCap}
            />
            <div className="chips">
              <button
                type="button"
                className="chip"
                aria-pressed={winnerDealer}
                onClick={() => {
                  setWinnerDealer(!winnerDealer);
                  setDiscarderDealer(false);
                }}
              >
                {g.twWinnerDealer}
              </button>
              {mode === 'discard' && !winnerDealer && (
                <button
                  type="button"
                  className="chip"
                  aria-pressed={discarderDealer}
                  onClick={() => setDiscarderDealer(!discarderDealer)}
                >
                  {g.twDiscarderDealer}
                </button>
              )}
            </div>
            <Stepper label={g.twStreak} value={streak} min={0} max={20} onChange={setStreak} />
          </>
        )}
      </div>

      <div className="game-input">
        <Stepper
          label={unit}
          value={variant === 'hk' ? fan : tai}
          min={0}
          max={variant === 'hk' ? 13 : 64}
          onChange={variant === 'hk' ? setFan : setTai}
          large
        />
        <Segmented
          label={g.modeLabel}
          value={mode}
          options={[
            { value: 'discard', label: g.mode.discard[variant] },
            { value: 'self', label: g.mode.self },
          ]}
          onChange={setMode}
        />
      </div>

      <section className="game-result" aria-live="polite">
        {result?.ok ? (
          <>
            <dl>
              {resultRows(variant, mode, result.deltas, dealerIsOther).map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd className={r.amount > 0 ? 'win' : r.amount < 0 ? 'loss' : 'muted'}>
                    {fmt(r.amount < 0 ? -r.amount : r.amount, r.amount > 0)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="muted game-detail">{detail}</p>
          </>
        ) : (
          <p className="error">
            {result && !result.ok && result.error === 'belowMinFan'
              ? g.result.belowMin(minFan)
              : g.result.invalid}
          </p>
        )}
      </section>

      {table && (
        <details className="game-paytable">
          <summary>{g.table.title}</summary>
          {table}
          {variant === 'tw' && <p className="muted game-detail">{g.table.twNote}</p>}
        </details>
      )}
    </main>
  );
}
