import { describe, expect, it } from 'vitest';
import { t } from '../../content/zh-HK';
import { HK_FAN_ITEMS } from './hkFan';
import { HK_TILE_EXAMPLES, TW_TILE_EXAMPLES } from './tileExamples';
import { TW_TAI_ITEMS } from './twTai';

/** 展開記法 → 每隻牌（例 m123 → m1 m2 m3；EEE → E E E）。 */
function tiles(example: string): string[] {
  return example.split(' ').flatMap((g) => {
    const suit = g[0] ?? '';
    return 'mps'.includes(suit) ? [...g.slice(1)].map((d) => suit + d) : [...g];
  });
}

describe('tile examples', () => {
  for (const [name, examples, items, size] of [
    ['香港', HK_TILE_EXAMPLES, HK_FAN_ITEMS, 14],
    ['台灣', TW_TILE_EXAMPLES, TW_TAI_ITEMS, 17],
  ] as const) {
    it(`${name}: valid notation, ${size} tiles (+1 per kong), at most 4 of each, known items`, () => {
      const ids = new Set<string>(items.map((i) => i.id));
      for (const [id, example] of Object.entries(examples)) {
        expect(ids, id).toContain(id);
        const all = tiles(example);
        const kongs = example
          .split(' ')
          .filter((g) => tiles(g).length === 4 && new Set(tiles(g)).size === 1).length;
        expect(all, id).toHaveLength(size + kongs);
        for (const tile of all) expect(tile, id).toMatch(/^([mps][1-9]|[ESWNCFP])$/);
        const counts = new Map<string, number>();
        for (const tile of all) counts.set(tile, (counts.get(tile) ?? 0) + 1);
        expect(Math.max(...counts.values()), id).toBeLessThanOrEqual(4);
      }
    });
  }

  it('清一色只有一門；字一色只有字牌', () => {
    expect(new Set(tiles(HK_TILE_EXAMPLES.pureSuit ?? '').map((x) => x[0])).size).toBe(1);
    expect(tiles(HK_TILE_EXAMPLES.allHonors ?? '').every((x) => 'ESWNCFP'.includes(x))).toBe(true);
  });
});

it('十八羅漢：四組槓 + 一對', () => {
  expect(HK_TILE_EXAMPLES.allKongs?.split(' ').map((g) => tiles(g).length)).toEqual([
    4, 4, 4, 4, 2,
  ]);
});

it('每個番種／台種都有註解', () => {
  for (const item of HK_FAN_ITEMS) expect(t.game.helper.notes.hk[item.id], item.id).toBeTruthy();
  for (const item of TW_TAI_ITEMS) expect(t.game.helper.notes.tw[item.id], item.id).toBeTruthy();
});
