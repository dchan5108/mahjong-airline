/** 規則表單狀態 ↔ 牌局規則（快速計數及開局共用）。 */
import type { MahjongCurrency } from '../../config/mahjong/currency';
import {
  HK_DEALER_BONUS_FAN,
  HK_DEFAULTS,
  HK_STAKES,
  type HkStakeId,
} from '../../config/mahjong/hk';
import { TW_DEFAULTS } from '../../config/mahjong/tw';
import type { GameRules } from '../../domain/mahjong/game';
import {
  type HkCustomRole,
  type HkPay,
  type HkScale,
  hkMultiplier,
  hkUnitFromCustom,
} from '../../domain/mahjong/hk';
import { centiUnitsToMinor, minorToInput, parseToMinor } from '../../domain/mahjong/money';

export type Variant = 'hk' | 'tw';
export type StakeChoice = HkStakeId | 'custom';

export interface RulesDraft {
  variant: Variant;
  currency: MahjongCurrency;
  stake: StakeChoice;
  customAmount: string;
  customFan: number;
  customRole: HkCustomRole;
  scale: HkScale;
  pay: HkPay;
  minFan: number;
  capFan: number;
  multiWin: boolean;
  drawKeepsDealer: boolean;
  dealerBonus: boolean;
  twBase: string;
  twPerTai: string;
  twCap: number;
}

export const DEFAULT_DRAFT: RulesDraft = {
  variant: 'hk',
  currency: 'HKD',
  stake: HK_DEFAULTS.stake,
  customAmount: '',
  customFan: HK_DEFAULTS.minFan,
  customRole: 'selfDrawEach',
  scale: HK_DEFAULTS.scale,
  pay: HK_DEFAULTS.pay,
  minFan: HK_DEFAULTS.minFan,
  capFan: HK_DEFAULTS.capFan,
  multiWin: HK_DEFAULTS.multiWin,
  drawKeepsDealer: HK_DEFAULTS.drawKeepsDealer,
  dealerBonus: HK_DEFAULTS.dealerBonusFan > 0,
  twBase: String(TW_DEFAULTS.base),
  twPerTai: String(TW_DEFAULTS.perTai),
  twCap: TW_DEFAULTS.capTai,
};

/** 切換玩法時，貨幣跟隨常用預設（香港 HKD、台灣 TWD）；其他設定保留。 */
export function switchVariant(draft: RulesDraft, variant: Variant): RulesDraft {
  return { ...draft, variant, currency: variant === 'tw' ? 'TWD' : 'HKD' };
}

/** 香港注碼單位 u；自訂金額除不盡或注碼不支援此貨幣時為 null。 */
export function draftUnitMinor(d: RulesDraft): number | null {
  if (d.stake === 'custom') {
    const amount = parseToMinor(d.customAmount, d.currency);
    if (amount === null) return null;
    return hkUnitFromCustom(d, { amountMinor: amount, fan: d.customFan, role: d.customRole });
  }
  const preset = HK_STAKES.find((s) => s.id === d.stake);
  return preset ? centiUnitsToMinor(preset.centiUnits, d.currency) : null;
}

export function draftToRules(d: RulesDraft): GameRules | null {
  if (d.variant === 'hk') {
    const unitMinor = draftUnitMinor(d);
    if (unitMinor === null) return null;
    return {
      variant: 'hk',
      currency: d.currency,
      stake: d.stake,
      hk: {
        unitMinor,
        minFan: d.minFan,
        capFan: d.capFan,
        scale: d.scale,
        pay: d.pay,
        // 半銃制只支援截糊（Q8）。
        multiWin: d.pay === 'full' && d.multiWin,
        drawKeepsDealer: d.drawKeepsDealer,
        dealerBonusFan: d.dealerBonus ? HK_DEALER_BONUS_FAN : 0,
      },
    };
  }
  const baseMinor = parseToMinor(d.twBase, d.currency);
  const perTaiMinor = parseToMinor(d.twPerTai, d.currency);
  if (baseMinor === null || perTaiMinor === null || perTaiMinor === 0) return null;
  return { variant: 'tw', currency: d.currency, tw: { baseMinor, perTaiMinor, capTai: d.twCap } };
}

/** 上次開局設定 → 表單（自訂注碼以「起糊番數、自摸每家」金額還原）。 */
export function draftFromRules(rules: GameRules): RulesDraft {
  if (rules.variant === 'tw')
    return {
      ...DEFAULT_DRAFT,
      variant: 'tw',
      currency: rules.currency,
      twBase: minorToInput(rules.tw.baseMinor, rules.currency),
      twPerTai: minorToInput(rules.tw.perTaiMinor, rules.currency),
      twCap: rules.tw.capTai,
    };
  const h = rules.hk;
  return {
    ...DEFAULT_DRAFT,
    variant: 'hk',
    currency: rules.currency,
    stake: rules.stake,
    customAmount:
      rules.stake === 'custom'
        ? minorToInput(h.unitMinor * hkMultiplier(h.minFan, h.scale), rules.currency)
        : '',
    customFan: h.minFan,
    customRole: 'selfDrawEach',
    scale: h.scale,
    pay: h.pay,
    minFan: h.minFan,
    capFan: h.capFan,
    multiWin: h.multiWin,
    drawKeepsDealer: h.drawKeepsDealer,
    dealerBonus: h.dealerBonusFan > 0,
  };
}
