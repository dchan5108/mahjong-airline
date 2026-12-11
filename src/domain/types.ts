import type { MahjongCurrency } from '../config/mahjong/currency';
import type { GameRules, Players } from './mahjong/game';
import type { Seat } from './mahjong/types';

/** 香港日曆日，格式 'YYYY-MM-DD'。不含時區，避免裝置時區造成偏移。 */
export type ISODate = string;
/** 整數港幣仙。 */
export type Cents = number;

export type ResultType = 'win' | 'loss' | 'draw';

export interface MahjongRecord {
  id: string;
  date: ISODate;
  result: ResultType;
  /** draw 必須為 0；win / loss 必須 > 0。方向由 result 表示。 */
  amountCents: Cents;
  note?: string;
  /** 由四人牌局寫入時才有；用來防止同一局重複寫入。 */
  source?: RecordSource;
  createdAt: number;
  updatedAt: number;
}

/** 牌局來源：原始貨幣及「我」的原始淨輸贏（最小單位，正 = 贏）。 */
export interface RecordSource {
  gameId: string;
  currency: MahjongCurrency;
  netMinor: number;
}

export interface Destination {
  id: string;
  name: string;
  /** 選填；例如澳門可不搭飛機。 */
  airportCode?: string;
  /** 選填。 */
  days?: number;
  budgetCents: Cents;
}

export interface Settings {
  key: 'app';
  referenceDestinationId?: string;
  lastBackupAt?: number;
  nickname?: string;
  /** 完成或跳過首次登記的時間；未有即顯示 onboarding。 */
  onboardedAt?: number;
  /** 上次開局的設定，用作下次開局預填（不包括在備份）。 */
  lastGame?: { rules: GameRules; players: Players; me?: Seat };
}
