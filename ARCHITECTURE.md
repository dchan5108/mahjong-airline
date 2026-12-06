# Architecture

## 目錄及職責

```
src/
  main.tsx, App.tsx      入口；App 只負責外殼、底部導航及分頁切換
  route.ts               URL hash 路由（useSyncExternalStore，無 router 依賴）
  features/<page>/       每頁一個主檔；只負責顯示及收集輸入
  components/            跨頁共用：BoardingPass、UpdateBanner、useFormGuard
  domain/                純函數業務邏輯，無 React / IndexedDB 依賴
    types.ts             資料型別
    money.ts             金額解析（字串 → 整數仙）及 HKD 格式化
    dates.ts             香港日曆日、日期驗證
    calc.ts              所有統計、旅行換算、里程碑、參考目的地 fallback（唯一來源）
    backup.ts            備份格式、匯入驗證
  data/
    db.ts                Dexie schema、版本、首次 seed
    repo.ts              所有寫入操作
    hooks.ts             useLiveQuery 即時查詢
    formGuard.ts         未儲存表單登記（防止 PWA 更新遺失輸入）
  config/                常數及示範目的地
  content/zh-HK.ts       所有介面文案
  styles/                tokens.css（設計變數）、global.css
e2e/                     Playwright
```

## 資料流

```
使用者輸入 → feature 表單驗證（domain）→ repo 寫入 IndexedDB
IndexedDB → hooks.useLiveQuery → feature 頁面 → domain/calc 計算 → 顯示
```

統計不儲存，每次由原始 records 計算，因此修改／刪除後所有頁面自動一致。

## 業務規則

- 金額：整數港幣仙；上限 `MAX_AMOUNT_CENTS`（HK$10,000,000）。
- 結果：`win` / `loss` / `draw`；`draw` 金額必須為 0。
- 淨輸贏 = 總贏 − 總輸；淨損失 = max(0, 總輸 − 總贏)。
- 旅行換算 = 淨損失 ÷ 預算；各目的地獨立，不可加總；預算無效回傳 `null`。
- 日期：`'YYYY-MM-DD'` 香港日曆日字串；「今日」以 `Asia/Hong_Kong` 計算。
- 參考目的地被刪除 → 預算最低的有效目的地 → 都冇則 empty state。

## IndexedDB schema（Dexie version 1）

| Table        | Key / index           | 內容                                 |
| ------------ | --------------------- | ------------------------------------ |
| records      | `id`, index `date`    | MahjongRecord                        |
| destinations | `id`                  | Destination（airportCode 選填）      |
| settings     | `key`（固定 `'app'`） | referenceDestinationId、lastBackupAt |

首次建立 DB 時（`populate`）寫入示範目的地及東京為參考目的地；之後不會再 seed。

## Migration 策略

需要改結構時：

1. 在 `db.ts` 新增 `this.version(N + 1).stores({...}).upgrade(tx => ...)`，**不可修改舊版本定義**。
2. 更新 `domain/types.ts`。
3. 在 `data/db.test.ts` 加測試：以舊版本建立資料 → 以新版本開啟 → 驗證資料完整。
4. 如備份 JSON 結構需要改變，另行遞增 `BACKUP_FORMAT_VERSION`，並保留舊版本讀取。
5. 記錄於 CHANGELOG。

**備份格式版本與 DB version 分開**：`createBackup` 逐欄輸出，內部 DB 改動不一定影響備份格式。

## PWA 及 cache

- `vite-plugin-pwa`（Workbox），`registerType: 'prompt'`。
- Service Worker 只 precache build 出來的靜態檔（js/css/html/svg/png），不碰 IndexedDB。
- 新版本 → `UpdateBanner` 提示；有未儲存表單（`formGuard`）時不 reload。
- 啟動時 `navigator.storage.persist()`（盡力而為）。

## 主要技術決策

| 決策                                                 | 原因                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| Vite + React + TS strict                             | 成熟、資料多，日後易維護                                         |
| Dexie + dexie-react-hooks                            | schema 版本及 migration 內建；live query 免手寫 `useEffect` 同步 |
| 無 router / 狀態管理 / UI kit / chart / date library | 需求簡單，原生即可                                               |
| 自寫 SVG 柱狀圖                                      | 只得一個圖表                                                     |
| 手寫驗證（無 zod）                                   | 資料結構細                                                       |
| 原生 `confirm()`                                     | 刪除及還原確認足夠，免自製 dialog                                |
| 只有 Light mode                                      | Dark mode 屬 Phase 2                                             |
| Biome                                                | lint + format 一個依賴                                           |
| E2E 兩個 project                                     | WebKit 最接近 iPhone；Chromium 作無法安裝 WebKit 時的後備        |

新增 dependency 前，須在此表記錄理由。
