import { describe, expect, it } from 'vitest';
import {
  applyPreset,
  DEFAULT_DRAFT,
  draftToRules,
  isPreset,
  RULE_PRESETS,
  switchVariant,
} from './rulesDraft';

describe('rule presets', () => {
  it('default draft is the 五一 半辣上 preset', () => {
    expect(isPreset(DEFAULT_DRAFT, { variant: 'hk', stake: 'five-one', scale: 'half' })).toBe(true);
  });

  it('applies a Hong Kong preset keeping currency and game options', () => {
    const draft = {
      ...DEFAULT_DRAFT,
      currency: 'AUD' as const,
      pay: 'half' as const,
      multiWin: true,
    };
    const next = applyPreset(draft, { variant: 'hk', stake: 'one-two', scale: 'full' });
    expect(next).toMatchObject({
      currency: 'AUD',
      stake: 'one-two',
      scale: 'full',
      pay: 'full',
      minFan: 3,
      capFan: 10,
      multiWin: true,
    });
    expect(draftToRules(next)?.variant).toBe('hk');
  });

  it('switching variant via a preset uses that variant’s default currency', () => {
    const next = applyPreset(DEFAULT_DRAFT, { variant: 'tw', base: 50, perTai: 10 });
    expect(next).toMatchObject({ variant: 'tw', currency: 'TWD', twBase: '50', twPerTai: '10' });
  });

  it('every preset produces valid rules in its default currency', () => {
    for (const p of RULE_PRESETS) {
      const draft = applyPreset(switchVariant(DEFAULT_DRAFT, p.variant), p);
      expect(draftToRules(draft), JSON.stringify(p)).not.toBeNull();
      expect(isPreset(draft, p)).toBe(true);
    }
  });
});
