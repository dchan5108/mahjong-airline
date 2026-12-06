import type { Destination } from '../domain/types';

export type PresetDestination = Omit<Destination, 'id'>;

/**
 * 登記及新增目的地時的參考選單。只是可修改的示範預算，並非即時市場價格。
 * 不會自動加入使用者的旅行清單。
 */
export const PRESET_DESTINATIONS: readonly PresetDestination[] = [
  { name: '東京', airportCode: 'NRT', days: 6, budgetCents: 800_000 },
  { name: '台北', airportCode: 'TPE', days: 4, budgetCents: 350_000 },
  { name: '曼谷', airportCode: 'BKK', days: 5, budgetCents: 450_000 },
  { name: '首爾', airportCode: 'ICN', days: 5, budgetCents: 600_000 },
  { name: '大阪', airportCode: 'KIX', days: 5, budgetCents: 700_000 },
  { name: '澳門', days: 2, budgetCents: 150_000 },
  { name: '新加坡', airportCode: 'SIN', days: 4, budgetCents: 550_000 },
  { name: '峇里島', airportCode: 'DPS', days: 6, budgetCents: 700_000 },
  { name: '澳洲', airportCode: 'SYD', days: 8, budgetCents: 1_500_000 },
  { name: '歐洲', airportCode: 'CDG', days: 12, budgetCents: 2_500_000 },
  { name: '冰島', airportCode: 'KEF', days: 10, budgetCents: 3_500_000 },
];
