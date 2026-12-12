import { useState } from 'react';
import { MAHJONG_CURRENCIES } from '../../config/mahjong/currency';
import { FALSE_WIN_DEALER_OPTIONS } from '../../config/mahjong/falseWin';
import { HK_DEALER_BONUS_FAN, HK_MAX_FAN, HK_STAKES } from '../../config/mahjong/hk';
import { TW_BASE_PRESETS, TW_CAP_OPTIONS, TW_MAX_TAI } from '../../config/mahjong/tw';
import { t } from '../../content/zh-HK';
import type { GameRules } from '../../domain/mahjong/game';
import { hkPayoutTable } from '../../domain/mahjong/hk';
import { centiUnitsToMinor, formatMinor, minorToInput } from '../../domain/mahjong/money';
import { twPayoutTable } from '../../domain/mahjong/tw';
import { Segmented, Stepper } from './controls';
import {
  applyPreset,
  draftToRules,
  draftUnitMinor,
  isPreset,
  RULE_PRESETS,
  type RulesDraft,
  type RulesPreset,
  type StakeChoice,
  switchVariant,
} from './rulesDraft';
import { rulesSummary } from './summary';

const g = t.game;
const TW_TABLE_TAI = [1, 2, 3, 4, 5, 8, 16];

/**
 * 香港／台灣共用的規則表單。gameOptions = 開局才需要的選項（多人食糊、流局、莊家加番、詐糊）。
 */
export function RulesForm({
  draft,
  onChange,
  gameOptions = false,
  showVariant = true,
}: {
  draft: RulesDraft;
  onChange: (draft: RulesDraft) => void;
  gameOptions?: boolean;
  /** RulesPanel 已有玩法分頁時隱藏。 */
  showVariant?: boolean;
}) {
  const set =
    <K extends keyof RulesDraft>(key: K) =>
    (value: RulesDraft[K]) =>
      onChange({ ...draft, [key]: value });
  const stakes: StakeChoice[] = [...HK_STAKES.map((s) => s.id), 'custom'];
  const unit = draft.variant === 'hk' && draft.stake === 'custom' ? draftUnitMinor(draft) : null;

  return (
    <div className="game-settings">
      {showVariant && <VariantTabs draft={draft} onChange={onChange} />}
      <Segmented
        label={g.currency}
        value={draft.currency}
        options={MAHJONG_CURRENCIES.map((c) => ({ value: c, label: c }))}
        onChange={set('currency')}
      />
      {draft.variant === 'hk' ? (
        <>
          <fieldset className="chips game-fieldset">
            <legend className="sr-only">{g.stake}</legend>
            {stakes.map((id) => {
              const preset = HK_STAKES.find((s) => s.id === id);
              const unavailable =
                !!preset && centiUnitsToMinor(preset.centiUnits, draft.currency) === null;
              return (
                <button
                  key={id}
                  type="button"
                  className="chip"
                  aria-pressed={draft.stake === id}
                  disabled={unavailable}
                  title={unavailable ? g.stakeUnavailable : undefined}
                  onClick={() => set('stake')(id)}
                >
                  {g.stakes[id]}
                </button>
              );
            })}
          </fieldset>
          {draft.stake === 'custom' && (
            <div className="game-custom">
              <label className="field">
                {g.custom.amount(draft.currency)}
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  value={draft.customAmount}
                  onChange={(e) => set('customAmount')(e.target.value)}
                />
              </label>
              <Stepper
                label={g.custom.fan}
                value={draft.customFan}
                min={0}
                max={draft.capFan}
                onChange={set('customFan')}
              />
              <Segmented
                label={g.custom.role}
                value={draft.customRole}
                options={(['discarder', 'selfDrawEach'] as const).map((r) => ({
                  value: r,
                  label: g.custom.roles[r],
                }))}
                onChange={set('customRole')}
              />
              {draft.customAmount && (
                <p className={unit === null ? 'error' : 'muted'}>
                  {unit === null
                    ? g.custom.invalid
                    : g.custom.derived(formatMinor(unit, draft.currency))}
                </p>
              )}
            </div>
          )}
          <div className="game-row">
            <Segmented
              label={g.scale.label}
              value={draft.scale}
              options={(['half', 'full'] as const).map((v) => ({ value: v, label: g.scale[v] }))}
              onChange={set('scale')}
            />
            <Segmented
              label={g.pay.label}
              value={draft.pay}
              options={(['full', 'half'] as const).map((v) => ({ value: v, label: g.pay[v] }))}
              onChange={set('pay')}
            />
          </div>
          <div className="game-row">
            <Stepper
              label={g.minFan}
              value={draft.minFan}
              min={0}
              max={draft.capFan}
              onChange={set('minFan')}
            />
            <Stepper
              label={g.capFan}
              value={draft.capFan}
              min={draft.minFan}
              max={HK_MAX_FAN}
              onChange={set('capFan')}
            />
          </div>
          {gameOptions && (
            <>
              <div className="game-option">
                <span className="stepper-label">{g.multiWin.label}</span>
                <fieldset className="segmented">
                  <legend className="sr-only">{g.multiWin.label}</legend>
                  <button
                    type="button"
                    aria-pressed={draft.pay === 'half' || !draft.multiWin}
                    onClick={() => set('multiWin')(false)}
                  >
                    {g.multiWin.cut}
                  </button>
                  <button
                    type="button"
                    aria-pressed={draft.pay === 'full' && draft.multiWin}
                    disabled={draft.pay === 'half'}
                    onClick={() => set('multiWin')(true)}
                  >
                    {g.multiWin.multi}
                  </button>
                </fieldset>
                <p className="muted game-detail">
                  {draft.pay === 'half'
                    ? g.multiWin.halfNote
                    : draft.multiWin
                      ? g.multiWin.multiNote
                      : g.multiWin.cutNote}
                </p>
              </div>
              <div className="game-row">
                <div className="game-option">
                  <span className="stepper-label">{g.drawKeep.label}</span>
                  <Segmented
                    label={g.drawKeep.label}
                    value={draft.drawKeepsDealer}
                    options={[
                      { value: true, label: g.drawKeep.keep },
                      { value: false, label: g.drawKeep.pass },
                    ]}
                    onChange={set('drawKeepsDealer')}
                  />
                </div>
                <div className="game-option">
                  <span className="stepper-label">{g.dealerBonus.label}</span>
                  <Segmented
                    label={g.dealerBonus.label}
                    value={draft.dealerBonus}
                    options={[
                      { value: false, label: g.dealerBonus.off },
                      { value: true, label: g.dealerBonus.on },
                    ]}
                    onChange={set('dealerBonus')}
                  />
                </div>
              </div>
              {draft.dealerBonus && (
                <p className="muted game-detail">{g.dealerBonus.note(HK_DEALER_BONUS_FAN)}</p>
              )}
            </>
          )}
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
                aria-pressed={
                  draft.twBase === String(p.base) && draft.twPerTai === String(p.perTai)
                }
                onClick={() =>
                  onChange({ ...draft, twBase: String(p.base), twPerTai: String(p.perTai) })
                }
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
                value={draft.twBase}
                onChange={(e) => set('twBase')(e.target.value)}
              />
            </label>
            <label className="field">
              {g.twCustomPerTai}
              <input
                inputMode="decimal"
                value={draft.twPerTai}
                onChange={(e) => set('twPerTai')(e.target.value)}
              />
            </label>
          </div>
          <div className="game-option">
            <span className="stepper-label">{g.twCap}</span>
            <Segmented
              label={g.twCap}
              value={draft.twCap}
              options={TW_CAP_OPTIONS.map((c) => ({
                value: c as number,
                label: c ? String(c) : g.twCapNone,
              }))}
              onChange={set('twCap')}
            />
          </div>
          {gameOptions && <p className="muted game-detail">{g.twDealerNote}</p>}
        </>
      )}
      {gameOptions && <FalseWinOptions draft={draft} onChange={onChange} />}
    </div>
  );
}

/** 詐糊（使用者確認嘅規則，2026-12-11）：莊家點計；台灣另設詐胡台數 N（預設跟上限）。 */
function FalseWinOptions({
  draft,
  onChange,
}: {
  draft: RulesDraft;
  onChange: (draft: RulesDraft) => void;
}) {
  const f = g.falseWin;
  const v = draft.variant;
  const tai = draft.twFalseWinTai ?? draft.twCap;
  return (
    <fieldset className="game-fieldset game-settings">
      <legend className="stepper-label">{f.section[v]}</legend>
      <p className="muted game-detail">{v === 'hk' ? f.hkRule(draft.capFan) : f.twRule}</p>
      {v === 'tw' && (
        <>
          <Stepper
            label={f.twTai}
            value={draft.twCap > 0 ? Math.min(tai, draft.twCap) : tai}
            min={0}
            max={draft.twCap > 0 ? draft.twCap : TW_MAX_TAI}
            onChange={(n) => onChange({ ...draft, twFalseWinTai: n })}
          />
          {draft.twFalseWinTai === null && (
            <p className="muted game-detail">
              {draft.twCap > 0 ? f.twFollowCap(draft.twCap) : f.twUnset}
            </p>
          )}
        </>
      )}
      <div className="game-option">
        <span className="stepper-label">{f.dealerLabel}</span>
        <Segmented
          label={f.dealerLabel}
          value={draft.falseWinDealer}
          options={FALSE_WIN_DEALER_OPTIONS.map((o) => ({ value: o, label: f.dealer[o] }))}
          onChange={(falseWinDealer) => onChange({ ...draft, falseWinDealer })}
        />
      </div>
      <p className="muted game-detail">{f.dealerNote[draft.falseWinDealer]}</p>
    </fieldset>
  );
}

function VariantTabs({
  draft,
  onChange,
}: {
  draft: RulesDraft;
  onChange: (draft: RulesDraft) => void;
}) {
  return (
    <Segmented
      label={g.variantLabel}
      value={draft.variant}
      options={(['hk', 'tw'] as const).map((v) => ({ value: v, label: g.variant[v] }))}
      onChange={(v) => onChange(switchVariant(draft, v))}
    />
  );
}

/** 預設玩法清單一行：標題 + 起糊／爆棚出銃金額（台灣：底／每台）。 */
function presetText(preset: RulesPreset, draft: RulesDraft): [string, string] | null {
  const rules = draftToRules(applyPreset(draft, preset));
  if (!rules) return null; // 例如二五雞不能以 TWD 表示
  const fmt = (minor: number) => formatMinor(minor, rules.currency);
  if (rules.variant === 'tw')
    return [
      `${minorToInput(rules.tw.baseMinor, rules.currency)}/${minorToInput(rules.tw.perTaiMinor, rules.currency)}`,
      g.presets.twSub(fmt(rules.tw.baseMinor), fmt(rules.tw.perTaiMinor)),
    ];
  const rows = hkPayoutTable(rules.hk);
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!first || !last) return null;
  return [
    `${g.stakes[rules.stake]} ${g.scale[rules.hk.scale]}`,
    g.presets.hkSub(first.fan, fmt(first.discarder), last.fan, fmt(last.discarder)),
  ];
}

/**
 * 規則收合成一行摘要；展開後先揀預設玩法（撳一下套用並收合），「自訂」先顯示詳細表單。
 */
export function RulesPanel({
  draft,
  onChange,
  gameOptions = false,
}: {
  draft: RulesDraft;
  onChange: (draft: RulesDraft) => void;
  gameOptions?: boolean;
}) {
  const rules = draftToRules(draft);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(() => !RULE_PRESETS.some((p) => isPreset(draft, p)));
  const presets = RULE_PRESETS.filter((p) => p.variant === draft.variant);
  return (
    <details className="game-rules" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span className={rules ? undefined : 'error'}>
          {rules ? rulesSummary(rules) : g.rulesInvalid}
        </span>
        <span className="game-rules-edit">{g.rulesEdit}</span>
      </summary>
      <div className="game-settings">
        <VariantTabs draft={draft} onChange={onChange} />
        <ul className="list card preset-list">
          {presets.map((preset) => {
            const text = presetText(preset, draft);
            if (!text) return null;
            return (
              <li key={text[0]}>
                <button
                  type="button"
                  className="preset-row"
                  aria-pressed={isPreset(draft, preset)}
                  onClick={() => {
                    onChange(applyPreset(draft, preset));
                    setOpen(false);
                  }}
                >
                  <strong>{text[0]}</strong>
                  <span className="muted">{text[1]}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="btn"
          aria-expanded={custom}
          onClick={() => setCustom(!custom)}
        >
          {g.presets.custom}
        </button>
        {custom && (
          <RulesForm
            draft={draft}
            onChange={onChange}
            gameOptions={gameOptions}
            showVariant={false}
          />
        )}
      </div>
    </details>
  );
}

/** 賠付表（喺番數表／台數表入面顯示）。 */
export function PayoutTable({ rules }: { rules: GameRules }) {
  const fmt = (minor: number) => formatMinor(minor, rules.currency);
  if (rules.variant === 'tw')
    return (
      <>
        <table className="game-table">
          <thead>
            <tr>
              <th scope="col">{g.table.tai}</th>
              <th scope="col">{g.table.nonDealer}</th>
            </tr>
          </thead>
          <tbody>
            {twPayoutTable(rules.tw, TW_TABLE_TAI).map((r) => (
              <tr key={r.tai}>
                <th scope="row">{r.tai}</th>
                <td>{fmt(r.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted game-detail">{g.table.twNote}</p>
      </>
    );
  const half = rules.hk.pay === 'half';
  return (
    <table className="game-table">
      <thead>
        <tr>
          <th scope="col">{g.table.fan}</th>
          <th scope="col">{g.table.selfDrawEach}</th>
          <th scope="col">{g.table.discarder}</th>
          {half && <th scope="col">{g.table.othersEach}</th>}
        </tr>
      </thead>
      <tbody>
        {hkPayoutTable(rules.hk).map((r) => (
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
