import type { HelperItem } from '../../domain/mahjong/helper';

/**
 * 台灣麻將（港式）番種（計番助手及番數表）。來源：twmahjong.com〈香港人的台灣麻雀番數表（港式）〉，2014-04-17 版；
 * 見 docs/phase0/v1-design.md §3.4。莊家及連莊番不在此表（由賠付計算自動加入）。
 * 來源只講「不能重複計算類似番數」，includes／excludes 按呢條原則整理。
 */
export const TW_FAN_GROUPS = [
  'flower',
  'honor',
  'wait',
  'basic',
  'way',
  'kong',
  'pung',
  'seq',
  'suit',
  'bigHonor',
  'terminal',
  'special',
  'heaven',
] as const;

const ITEMS = [
  {
    id: 'wuhua',
    points: 1,
    group: 'flower',
    excludes: ['zhenghua', 'lanhua', 'yitaihua', 'liangtaihua'],
  },
  { id: 'zhenghua', points: 2, group: 'flower', max: 2 },
  { id: 'lanhua', points: 1, group: 'flower', max: 6 },
  { id: 'yitaihua', points: 10, group: 'flower' },
  { id: 'liangtaihua', points: 30, group: 'flower', includes: ['zhenghua', 'lanhua', 'yitaihua'] },
  { id: 'zhengfeng', points: 2, group: 'honor' },
  { id: 'feifeng', points: 1, group: 'honor', max: 3 },
  { id: 'sanyuanke', points: 2, group: 'honor', max: 3 },
  { id: 'ting', points: 5, group: 'wait' },
  { id: 'duipeng', points: 1, group: 'wait', excludes: ['jiadu', 'dudu'] },
  { id: 'jiadu', points: 1, group: 'wait', excludes: ['dudu'] },
  { id: 'dudu', points: 2, group: 'wait' },
  { id: 'jihu', points: 10, group: 'basic' },
  { id: 'pinghu', points: 3, group: 'basic', excludes: ['pengpeng'] },
  { id: 'jiangyan', points: 1, group: 'basic' },
  { id: 'wuzi', points: 1, group: 'basic', excludes: ['queyimen'] },
  { id: 'wuzihua', points: 5, group: 'basic', includes: ['wuzi', 'wuhua'] },
  { id: 'dapinghu', points: 10, group: 'basic', includes: ['pinghu', 'wuzi', 'wuzihua', 'wuhua'] },
  { id: 'menqing', points: 3, group: 'way' },
  { id: 'zimo', points: 1, group: 'way' },
  { id: 'menqingZimo', points: 5, group: 'way', includes: ['menqing', 'zimo'] },
  { id: 'haidi', points: 20, group: 'way' },
  { id: 'huashang', points: 1, group: 'way' },
  { id: 'gangshang', points: 1, group: 'way' },
  { id: 'gangshangGang', points: 30, group: 'way', includes: ['gangshang'] },
  {
    id: 'qianggang',
    points: 1,
    group: 'way',
    excludes: ['zimo', 'menqingZimo', 'haidi', 'huashang', 'gangshang', 'gangshangGang'],
  },
  { id: 'qianggangShangGang', points: 30, group: 'way', includes: ['qianggang'] },
  {
    id: 'quanqiu',
    points: 15,
    group: 'way',
    excludes: ['menqing', 'zimo', 'menqingZimo', 'banqiu'],
  },
  {
    id: 'banqiu',
    points: 8,
    group: 'way',
    excludes: ['menqing', 'menqingZimo'],
    includes: ['zimo'],
  },
  { id: 'qiZhinei', points: 20, group: 'way', excludes: ['shiZhinei'] },
  { id: 'shiZhinei', points: 10, group: 'way' },
  { id: 'minggang', points: 1, group: 'kong', max: 5 },
  { id: 'angang', points: 2, group: 'kong', max: 5 },
  { id: 'erAnke', points: 3, group: 'pung' },
  { id: 'sanAnke', points: 10, group: 'pung', includes: ['erAnke'] },
  { id: 'siAnke', points: 30, group: 'pung', includes: ['erAnke', 'sanAnke'] },
  { id: 'wuAnke', points: 80, group: 'pung', includes: ['erAnke', 'sanAnke', 'siAnke'] },
  { id: 'pengpeng', points: 30, group: 'pung' },
  {
    id: 'jianjian',
    points: 100,
    group: 'pung',
    includes: [
      'pengpeng',
      'menqing',
      'zimo',
      'menqingZimo',
      'erAnke',
      'sanAnke',
      'siAnke',
      'wuAnke',
    ],
  },
  { id: 'erXiongdi', points: 3, group: 'pung' },
  { id: 'xiaoSanXiongdi', points: 10, group: 'pung', includes: ['erXiongdi'] },
  { id: 'daSanXiongdi', points: 15, group: 'pung', includes: ['erXiongdi', 'xiaoSanXiongdi'] },
  { id: 'xiaoSanJiemei', points: 8, group: 'pung' },
  { id: 'daSanJiemei', points: 15, group: 'pung', includes: ['xiaoSanJiemei'] },
  { id: 'yibangao', points: 3, group: 'seq' },
  { id: 'sanbangao', points: 15, group: 'seq', includes: ['yibangao'] },
  {
    id: 'sibangao',
    points: 30,
    group: 'seq',
    excludes: ['siTongshun'],
    includes: ['yibangao', 'sanbangao'],
  },
  { id: 'erXiangfeng', points: 2, group: 'seq' },
  { id: 'sanXiangfeng', points: 10, group: 'seq', includes: ['erXiangfeng'] },
  {
    id: 'siTongshun',
    points: 20,
    group: 'seq',
    includes: ['yibangao', 'sanbangao', 'erXiangfeng', 'sanXiangfeng'],
  },
  {
    id: 'wuTongshun',
    points: 40,
    group: 'seq',
    includes: ['yibangao', 'sanbangao', 'sibangao', 'erXiangfeng', 'sanXiangfeng', 'siTongshun'],
  },
  { id: 'laoshao', points: 2, group: 'seq', max: 2 },
  { id: 'siGuiyi', points: 5, group: 'seq', max: 2 },
  { id: 'siGuier', points: 10, group: 'seq', max: 2 },
  { id: 'siGuisi', points: 20, group: 'seq', max: 2 },
  { id: 'minglong', points: 10, group: 'seq', excludes: ['anlong', 'mingZalong', 'anZalong'] },
  { id: 'anlong', points: 20, group: 'seq', excludes: ['mingZalong', 'anZalong'] },
  { id: 'mingZalong', points: 8, group: 'seq', excludes: ['anZalong'] },
  { id: 'anZalong', points: 15, group: 'seq' },
  {
    id: 'wumenqi',
    points: 10,
    group: 'suit',
    excludes: ['queyimen', 'hunyise', 'qingyise', 'wuzi', 'wuzihua', 'dapinghu'],
  },
  { id: 'queyimen', points: 5, group: 'suit', excludes: ['wuzihua', 'dapinghu'] },
  {
    id: 'hunyise',
    points: 30,
    group: 'suit',
    excludes: ['qingyise', 'wuzi', 'wuzihua', 'dapinghu'],
    includes: ['queyimen'],
  },
  { id: 'qingyise', points: 80, group: 'suit', includes: ['queyimen', 'wuzi'] },
  { id: 'xiaoSanyuan', points: 20, group: 'bigHonor', includes: ['sanyuanke'] },
  { id: 'daSanyuan', points: 40, group: 'bigHonor', includes: ['sanyuanke', 'xiaoSanyuan'] },
  { id: 'xiaoSanfeng', points: 15, group: 'bigHonor', includes: ['zhengfeng', 'feifeng'] },
  {
    id: 'daSanfeng',
    points: 30,
    group: 'bigHonor',
    includes: ['zhengfeng', 'feifeng', 'xiaoSanfeng'],
  },
  {
    id: 'xiaoSixi',
    points: 60,
    group: 'bigHonor',
    includes: ['zhengfeng', 'feifeng', 'xiaoSanfeng', 'daSanfeng'],
  },
  {
    id: 'daSixi',
    points: 80,
    group: 'bigHonor',
    includes: ['zhengfeng', 'feifeng', 'xiaoSanfeng', 'daSanfeng', 'xiaoSixi'],
  },
  {
    id: 'duanyao',
    points: 5,
    group: 'terminal',
    excludes: ['hunyise', 'laoshao'],
    includes: ['wuzi'],
  },
  { id: 'quanDaiHunyao', points: 10, group: 'terminal', excludes: ['duanyao', 'quanDaiyao'] },
  { id: 'quanDaiyao', points: 15, group: 'terminal', excludes: ['duanyao'] },
  {
    id: 'hunyao',
    points: 30,
    group: 'terminal',
    excludes: ['duanyao', 'quanDaiyao', 'qingyao'],
    includes: ['quanDaiHunyao'],
  },
  {
    id: 'qingyao',
    points: 80,
    group: 'terminal',
    excludes: ['duanyao'],
    includes: ['quanDaiyao', 'quanDaiHunyao', 'wuzi'],
  },
  { id: 'shisanyao', points: 80, group: 'special' },
  { id: 'shiliuBuda', points: 40, group: 'special' },
  { id: 'liguli', points: 40, group: 'special', excludes: ['pinghu', 'pengpeng'] },
  { id: 'tianhu', points: 100, group: 'heaven', excludes: ['dihu', 'renhu'] },
  { id: 'dihu', points: 80, group: 'heaven', excludes: ['renhu'] },
  { id: 'renhu', points: 80, group: 'heaven' },
] as const satisfies readonly HelperItem[];

type TwFanId = (typeof ITEMS)[number]['id'];
type TwFanGroup = (typeof TW_FAN_GROUPS)[number];

const ids = ITEMS.map((i) => i.id);
const FLOWER_IDS: readonly TwFanId[] = ['wuhua', 'zhenghua', 'lanhua', 'yitaihua', 'liangtaihua'];

/**
 * 雞胡（全手只得一番時改計 10 番）同兩台花（花胡，唔計手牌）唔可以同其他番種同計；
 * 用 excludes（顯示「不能同計」），唔用 blocksGroups（會顯示「已計入」）。
 */
export const TW_FAN_ITEMS: readonly (HelperItem & { id: TwFanId; group: TwFanGroup })[] = [
  ...ITEMS,
].map((item) =>
  item.id === 'jihu'
    ? { ...item, excludes: ids.filter((id) => id !== 'jihu') }
    : item.id === 'liangtaihua'
      ? { ...item, excludes: ids.filter((id) => !FLOWER_IDS.includes(id)).concat('wuhua') }
      : item,
);
