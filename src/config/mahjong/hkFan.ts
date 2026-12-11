import type { HelperItem } from '../../domain/mahjong/helper';

/**
 * 香港番種（計番助手及番數表）。來源 [W]，見 docs/phase0/v1-design.md §3.3。
 * 互斥只收錄資料寫明或按定義必然的組合；其他由使用者手動修正。名稱見 content。
 */
export const HK_FAN_GROUPS = ['way', 'hand', 'limit', 'honor', 'flower'] as const;

export const HK_FAN_ITEMS = [
  // 食糊方式
  { id: 'selfDraw', points: 1, group: 'way' },
  { id: 'concealed', points: 1, group: 'way' },
  { id: 'robKong', points: 1, group: 'way' },
  { id: 'lastTile', points: 1, group: 'way' },
  { id: 'kongBloom', points: 2, group: 'way', excludes: ['selfDraw'] }, // 已含自摸
  { id: 'doubleKong', points: 8, group: 'way', excludes: ['selfDraw', 'kongBloom'] }, // 已含自摸
  { id: 'heavenly', points: 13, group: 'way', excludes: ['earthly'] },
  { id: 'earthly', points: 13, group: 'way' },
  // 牌型
  { id: 'chicken', points: 1, group: 'hand', excludes: ['allPungs'] }, // 平糊
  { id: 'allPungs', points: 3, group: 'hand' },
  { id: 'mixedSuit', points: 3, group: 'hand', excludes: ['pureSuit'] },
  { id: 'pureSuit', points: 7, group: 'hand' },
  { id: 'mixedTerminals', points: 1, group: 'hand' },
  { id: 'smallDragons', points: 5, group: 'hand', excludes: ['bigDragons'] },
  { id: 'bigDragons', points: 8, group: 'hand' },
  { id: 'smallWinds', points: 6, group: 'hand', excludes: ['bigWinds'] },
  { id: 'sevenPairs', points: 4, group: 'hand', warn: true },
  // 例牌：不加風、三元、花番
  { id: 'allHonors', points: 10, group: 'limit', blocksGroups: ['honor', 'flower'] },
  { id: 'allConcealedPungs', points: 10, group: 'limit', blocksGroups: ['honor', 'flower'] },
  { id: 'orphans', points: 10, group: 'limit', blocksGroups: ['honor', 'flower'] },
  { id: 'nineGates', points: 10, group: 'limit', blocksGroups: ['honor', 'flower'] },
  { id: 'bigWinds', points: 13, group: 'limit', blocksGroups: ['honor', 'flower'] },
  { id: 'allKongs', points: 13, group: 'limit', blocksGroups: ['honor', 'flower'] },
  { id: 'thirteenOrphans', points: 13, group: 'limit', blocksGroups: ['honor', 'flower'] },
  // 風／三元（雙風 = 門風 + 圈風）
  { id: 'seatWind', points: 1, group: 'honor' },
  { id: 'roundWind', points: 1, group: 'honor' },
  { id: 'red', points: 1, group: 'honor' },
  { id: 'green', points: 1, group: 'honor' },
  { id: 'white', points: 1, group: 'honor' },
  // 花（兩組花各自計）
  { id: 'noFlower', points: 1, group: 'flower', excludes: ['seatFlower', 'flowerSet'] },
  { id: 'seatFlower', points: 1, group: 'flower', max: 2 },
  { id: 'flowerSet', points: 2, group: 'flower', max: 2, warn: true },
] as const satisfies readonly HelperItem[];

export type HkFanId = (typeof HK_FAN_ITEMS)[number]['id'];
export type HkFanGroup = (typeof HK_FAN_GROUPS)[number];
