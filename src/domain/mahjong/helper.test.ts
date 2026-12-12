import { describe, expect, it } from 'vitest';
import { HK_FAN_GROUPS, HK_FAN_ITEMS } from '../../config/mahjong/hkFan';
import { TW_FAN_GROUPS, TW_FAN_ITEMS } from '../../config/mahjong/twFan';
import { blockedItems, blockReason, type HelperItem, helperTotal } from './helper';

describe('香港計番', () => {
  it('adds selected fan', () => {
    // 自摸 1 + 門前清 1 + 混一色 3 + 中 1
    expect(helperTotal(HK_FAN_ITEMS, { selfDraw: 1, concealed: 1, mixedSuit: 1, red: 1 })).toBe(6);
    // 正花兩組各 1
    expect(helperTotal(HK_FAN_ITEMS, { seatFlower: 2 })).toBe(2);
  });

  it('槓上開花已含自摸；例牌不加風、三元、花番', () => {
    const b1 = blockedItems(HK_FAN_ITEMS, { kongBloom: 1 });
    expect(b1.get('selfDraw')).toBe('kongBloom');
    const b2 = blockedItems(HK_FAN_ITEMS, { allHonors: 1 });
    for (const id of ['seatWind', 'roundWind', 'red', 'noFlower', 'seatFlower'])
      expect(b2.get(id), id).toBe('allHonors');
    expect(b2.has('selfDraw')).toBe(false);
    // 已揀風番時，例牌不可選（雙向）
    expect(blockedItems(HK_FAN_ITEMS, { red: 1 }).get('allHonors')).toBe('red');
  });

  it('混一色與清一色、無花與正花互斥', () => {
    expect(blockedItems(HK_FAN_ITEMS, { pureSuit: 1 }).get('mixedSuit')).toBe('pureSuit');
    expect(blockedItems(HK_FAN_ITEMS, { seatFlower: 1 }).get('noFlower')).toBe('seatFlower');
  });
});

describe('台灣計番（港式）', () => {
  it('門清自摸已含門清及自摸；全求人與自摸互斥', () => {
    const b = blockedItems(TW_FAN_ITEMS, { menqingZimo: 1 });
    expect(b.get('menqing')).toBe('menqingZimo');
    expect(b.get('zimo')).toBe('menqingZimo');
    expect(blockedItems(TW_FAN_ITEMS, { zimo: 1 }).get('quanqiu')).toBe('zimo');
  });

  it('缺一門不能計無字；大三元、暗刻、大四喜不重複計', () => {
    expect(blockedItems(TW_FAN_ITEMS, { queyimen: 1 }).get('wuzi')).toBe('queyimen');
    expect(blockedItems(TW_FAN_ITEMS, { daSanyuan: 1 }).get('sanyuanke')).toBe('daSanyuan');
    expect(blockedItems(TW_FAN_ITEMS, { siAnke: 1 }).get('sanAnke')).toBe('siAnke');
    expect(blockedItems(TW_FAN_ITEMS, { daSixi: 1 }).get('zhengfeng')).toBe('daSixi');
  });

  it('雞胡、兩台花唔同其他番種同計', () => {
    const b = blockedItems(TW_FAN_ITEMS, { jihu: 1 });
    expect(b.size).toBe(TW_FAN_ITEMS.length - 1);
    expect(blockedItems(TW_FAN_ITEMS, { ting: 1 }).get('jihu')).toBe('ting');
    expect(blockedItems(TW_FAN_ITEMS, { liangtaihua: 1 }).get('pinghu')).toBe('liangtaihua');
    expect(blockReason(TW_FAN_ITEMS, 'pinghu', 'liangtaihua')).toBe('exclusive');
  });

  it('counts repeatable items（中發白刻子每副 2 番）', () => {
    expect(helperTotal(TW_FAN_ITEMS, { sanyuanke: 2, pengpeng: 1, zimo: 1 })).toBe(35);
  });
});

describe('helper data', () => {
  it('has unique ids, known groups and valid exclusions', () => {
    for (const [items, groups] of [
      [HK_FAN_ITEMS, HK_FAN_GROUPS],
      [TW_FAN_ITEMS, TW_FAN_GROUPS],
    ] as const) {
      const ids = new Set(items.map((i) => i.id));
      expect(ids.size).toBe(items.length);
      for (const item of items as readonly HelperItem[]) {
        expect(groups as readonly string[]).toContain(item.group);
        for (const x of [...(item.excludes ?? []), ...(item.includes ?? [])])
          expect(ids).toContain(x);
      }
    }
  });
});

describe('blockReason', () => {
  it('已包含 → included；互斥或反方向 → exclusive', () => {
    expect(blockReason(HK_FAN_ITEMS, 'selfDraw', 'kongBloom')).toBe('included');
    expect(blockReason(HK_FAN_ITEMS, 'kongBloom', 'selfDraw')).toBe('exclusive');
    expect(blockReason(HK_FAN_ITEMS, 'chicken', 'allPungs')).toBe('exclusive');
    expect(blockReason(HK_FAN_ITEMS, 'red', 'allHonors')).toBe('included');
    expect(blockReason(HK_FAN_ITEMS, 'allHonors', 'red')).toBe('exclusive');
    expect(blockReason(TW_FAN_ITEMS, 'zimo', 'menqingZimo')).toBe('included');
    expect(blockReason(TW_FAN_ITEMS, 'quanqiu', 'banqiu')).toBe('exclusive');
  });
});
