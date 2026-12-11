import { useState } from 'react';
import { HK_MAX_FAN } from '../../config/mahjong/hk';
import { TW_MAX_TAI } from '../../config/mahjong/tw';
import { t } from '../../content/zh-HK';
import { hkMultiplier, hkPayout } from '../../domain/mahjong/hk';
import { formatMinor } from '../../domain/mahjong/money';
import { twDealerTai, twPayout } from '../../domain/mahjong/tw';
import type { Deltas, PayResult } from '../../domain/mahjong/types';
import { href } from '../../route';
import { Segmented, Stepper } from './controls';
import { PayoutTable, RulesForm } from './RulesForm';
import { DEFAULT_DRAFT, draftToRules, type Variant } from './rulesDraft';

type Mode = 'discard' | 'self';

const g = t.game;

interface Row {
  label: string;
  amount: number;
}

/** 由本局收付組成結果列（座位 0 = 食糊者，1 = 出銃者，3 = 閒家自摸時的莊家）。 */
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
  const [draft, setDraft] = useState(DEFAULT_DRAFT);
  const [mode, setMode] = useState<Mode>('discard');
  const [fan, setFan] = useState(5);
  const [tai, setTai] = useState(3);
  const [winnerDealer, setWinnerDealer] = useState(false);
  const [discarderDealer, setDiscarderDealer] = useState(false);
  const [streak, setStreak] = useState(0);

  const { variant, currency } = draft;
  const rules = draftToRules(draft);
  const fmt = (minor: number, signed = false) => formatMinor(minor, currency, { signed });
  const selfDraw = mode === 'self';

  let result: PayResult | null = null;
  let detail = '';
  let dealerIsOther = false;
  if (rules?.variant === 'hk') {
    // 快速計數不涉及莊家（莊家加番只喺四人牌局使用）。
    const hk = { ...rules.hk, dealerBonusFan: 0 };
    result = hkPayout(hk, { winner: 0, fan, selfDraw, discarder: 1, dealer: 3 });
    const billed = Math.min(fan, hk.capFan);
    detail = g.detailHk(
      g.stakes[rules.stake],
      fmt(hk.unitMinor),
      hkMultiplier(billed, hk.scale),
      !selfDraw && hk.pay === 'full',
      g.scale[hk.scale],
      billed,
      fan > hk.capFan,
    );
  } else if (rules?.variant === 'tw') {
    const dealer = winnerDealer ? 0 : !selfDraw && discarderDealer ? 1 : 3;
    dealerIsOther = dealer === 3;
    result = twPayout(rules.tw, { winner: 0, tai, selfDraw, discarder: 1, dealer, streak });
    const involves = winnerDealer || selfDraw || discarderDealer;
    detail = g.detailTw(
      fmt(rules.tw.baseMinor),
      tai,
      fmt(rules.tw.perTaiMinor),
      involves ? twDealerTai(streak) : 0,
    );
  }

  return (
    <main className="page game-quick">
      <div className="page-header">
        <a className="icon-btn" href={href('game')} aria-label={g.back}>
          ‹
        </a>
        <h1 className="page-title game-title">{g.hub.quick}</h1>
      </div>

      <RulesForm draft={draft} onChange={setDraft} />

      {variant === 'tw' && (
        <div className="game-settings">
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
        </div>
      )}

      <div className="game-input">
        <Stepper
          label={g.unit[variant]}
          value={variant === 'hk' ? fan : tai}
          min={0}
          max={variant === 'hk' ? HK_MAX_FAN : TW_MAX_TAI}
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
                    {fmt(Math.abs(r.amount), r.amount > 0)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="muted game-detail">{detail}</p>
          </>
        ) : (
          <p className="error">
            {result && !result.ok && result.error === 'belowMinFan'
              ? g.result.belowMin(draft.minFan)
              : g.result.invalid}
          </p>
        )}
      </section>

      {rules && (
        <details className="game-paytable">
          <summary>{g.table.title}</summary>
          <PayoutTable rules={rules} />
        </details>
      )}
    </main>
  );
}
