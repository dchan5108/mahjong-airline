import type { Destination } from '../domain/types';

/**
 * 首次開啟 App 時寫入的示範目的地。
 * 只是可修改的參考預算，並非即時市場價格。之後以 IndexedDB 為準。
 */
export const DEFAULT_REFERENCE_DESTINATION_ID = 'seed-tokyo';

export const SEED_DESTINATIONS: readonly Destination[] = [
  { id: 'seed-macau', name: '澳門', days: 2, budgetCents: 150_000 },
  { id: 'seed-taipei', name: '台北', airportCode: 'TPE', days: 4, budgetCents: 350_000 },
  { id: 'seed-bangkok', name: '曼谷', airportCode: 'BKK', days: 5, budgetCents: 450_000 },
  { id: 'seed-singapore', name: '新加坡', airportCode: 'SIN', days: 4, budgetCents: 550_000 },
  { id: 'seed-seoul', name: '首爾', airportCode: 'ICN', days: 5, budgetCents: 600_000 },
  { id: 'seed-osaka', name: '大阪', airportCode: 'KIX', days: 5, budgetCents: 700_000 },
  { id: 'seed-bali', name: '峇里島', airportCode: 'DPS', days: 6, budgetCents: 700_000 },
  { id: 'seed-tokyo', name: '東京', airportCode: 'NRT', days: 6, budgetCents: 800_000 },
  { id: 'seed-australia', name: '澳洲', airportCode: 'SYD', days: 8, budgetCents: 1_500_000 },
  { id: 'seed-europe', name: '歐洲', airportCode: 'CDG', days: 12, budgetCents: 2_500_000 },
  { id: 'seed-iceland', name: '冰島', airportCode: 'KEF', days: 10, budgetCents: 3_500_000 },
];
