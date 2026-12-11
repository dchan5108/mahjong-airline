/**
 * 牌型圖例（只畫主要牌型及例牌）：按番種定義砌出的一手例子，並非唯一組合。
 * 記法：每組以空格分隔；m／p／s + 數字 = 萬／筒／索（例 m123 = 一二三萬）；
 * 字牌 E S W N = 東南西北，C F P = 中發白。香港 14 隻、台灣 17 隻；每組槓（4 隻相同）多計 1 隻。
 */
export const HK_TILE_EXAMPLES: Readonly<Record<string, string>> = {
  chicken: 'm123 m456 p234 s567 p88',
  allPungs: 'm111 p555 s999 EEE CC',
  mixedSuit: 'm123 m456 m789 EEE CC',
  pureSuit: 'p111 p234 p567 p789 p99',
  mixedTerminals: 'm111 p999 EEE CCC s11',
  smallDragons: 'CCC FFF PP m123 s456',
  bigDragons: 'CCC FFF PPP m123 s55',
  smallWinds: 'EEE SSS WWW NN m123',
  sevenPairs: 'm11 m99 p22 p55 s33 EE CC',
  allHonors: 'EEE SSS CCC FFF PP',
  orphans: 'm111 m999 p111 s999 p99',
  nineGates: 'm111 m2345678 m999 m5',
  bigWinds: 'EEE SSS WWW NNN p55',
  allConcealedPungs: 'm222 p444 s777 NNN FF',
  allKongs: 'm1111 p5555 s9999 EEEE CC',
  thirteenOrphans: 'm19 p19 s19 ESWN CFP m1',
};

export const TW_TILE_EXAMPLES: Readonly<Record<string, string>> = {
  pinghu: 'm123 m456 p234 p678 s345 s99',
  sanAnke: 'm111 p444 s777 m234 p678 CC',
  siAnke: 'm111 p444 s777 EEE m234 CC',
  wuAnke: 'm111 p444 s777 EEE CCC FF',
  sigang: 'm1111 p5555 s9999 EEEE m234 CC',
  pengpeng: 'm111 p555 s999 EEE FFF CC',
  hunyise: 'm123 m456 m789 m234 EEE CC',
  qingyise: 'p111 p234 p456 p678 p789 p99',
  xiaoSanyuan: 'CCC FFF PP m123 s456 p789',
  daSanyuan: 'CCC FFF PPP m123 s456 p55',
  xiaoSixi: 'EEE SSS WWW NN m123 p456',
  daSixi: 'EEE SSS WWW NNN m123 p55',
};
