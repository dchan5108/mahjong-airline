import { t } from '../../content/zh-HK';
import type { GameRules } from '../../domain/mahjong/game';
import { minorToInput } from '../../domain/mahjong/money';

const g = t.game;

/** 例如「香港·五一·半辣上·全銃·3–10番·HKD」、「台灣·100/20·TWD」。 */
export function rulesSummary(rules: GameRules): string {
  if (rules.variant === 'hk') {
    const h = rules.hk;
    return [
      g.variantShort.hk,
      g.stakes[rules.stake],
      g.scale[h.scale],
      g.pay[h.pay],
      `${h.minFan}–${h.capFan}${g.unit.hk}`,
      rules.currency,
    ].join('·');
  }
  const fmt = (m: number) => minorToInput(m, rules.currency);
  return [
    g.variantShort.tw,
    `${fmt(rules.tw.baseMinor)}/${fmt(rules.tw.perTaiMinor)}`,
    rules.currency,
  ].join('·');
}

export const windName = (index: number): string => g.winds[index] ?? '';
