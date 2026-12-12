import type { HelperItem } from '../../domain/mahjong/helper';

/**
 * 台灣台種（計台助手及台數表）。來源 [B]，見 docs/phase0/v1-design.md §3.4。
 * 莊家及連莊台不在此表（由賠付計算自動加入，Q4）。分組按台數，與來源一致。
 */
export const TW_TAI_GROUPS = ['t1', 't2', 't3', 't4', 't5', 't8', 't16', 't32'] as const;

export const TW_TAI_ITEMS = [
  { id: 'menqing', points: 1, group: 't1', excludes: ['quanqiu'] },
  { id: 'duting', points: 1, group: 't1' },
  { id: 'quanfeng', points: 1, group: 't1' },
  { id: 'menfeng', points: 1, group: 't1' },
  { id: 'zhenghua', points: 1, group: 't1', max: 2 },
  { id: 'sanyuan', points: 1, group: 't1', max: 3 },
  { id: 'zimo', points: 1, group: 't1' },
  { id: 'hedi', points: 1, group: 't1' },
  { id: 'haidi', points: 1, group: 't1' },
  { id: 'gangshang', points: 1, group: 't1' },
  { id: 'qianggang', points: 1, group: 't1' },
  { id: 'quanqiu', points: 2, group: 't2' },
  { id: 'huagang', points: 2, group: 't2' },
  { id: 'pinghu', points: 2, group: 't2', warn: true },
  { id: 'sanAnke', points: 2, group: 't2' },
  // 不求取代門清＋自摸
  { id: 'buqiu', points: 3, group: 't3', includes: ['menqing', 'zimo'], excludes: ['quanqiu'] },
  { id: 'hunyise', points: 4, group: 't4', excludes: ['qingyise'] },
  { id: 'pengpeng', points: 4, group: 't4' },
  // 小三元、大三元不再計三元牌
  { id: 'xiaoSanyuan', points: 4, group: 't4', includes: ['sanyuan'], excludes: ['daSanyuan'] },
  // 四暗刻、五暗刻不疊加較低暗刻
  { id: 'siAnke', points: 5, group: 't5', includes: ['sanAnke'], excludes: ['wuAnke'] },
  { id: 'qingyise', points: 8, group: 't8' },
  { id: 'sigang', points: 8, group: 't8' },
  { id: 'wuAnke', points: 8, group: 't8', includes: ['sanAnke'] },
  { id: 'daSanyuan', points: 8, group: 't8', includes: ['sanyuan'] },
  { id: 'xiaoSixi', points: 8, group: 't8', excludes: ['daSixi'] },
  { id: 'diting', points: 8, group: 't8', excludes: ['tianting'] },
  { id: 'qiqiangyi', points: 8, group: 't8' },
  { id: 'bahua', points: 8, group: 't8' },
  // 大四喜不計風牌台
  { id: 'daSixi', points: 16, group: 't16', includes: ['quanfeng', 'menfeng'] },
  { id: 'tianting', points: 16, group: 't16' },
  { id: 'dihu', points: 16, group: 't16', excludes: ['tianhu'] },
  { id: 'tianhu', points: 32, group: 't32' },
] as const satisfies readonly HelperItem[];

export type TwTaiId = (typeof TW_TAI_ITEMS)[number]['id'];
export type TwTaiGroup = (typeof TW_TAI_GROUPS)[number];
