# Architecture

## 目錄及職責

```
src/
  main.tsx, App.tsx      入口；App 只負責外殼、底部導航及分頁切換
  route.ts               URL hash 路由（useSyncExternalStore，無 router 依賴）；舊 #/records、#/stats → #/log
  features/
    onboarding/          首次登記（未有 settings.onboardedAt 時取代整個 App）
    dashboard/           首頁
    trips/               心儀目的地、destinationForm（與 onboarding 共用驗證）、Forecast
    log/                 飛行紀錄：記帳表單、統計、圖表、列表（同一時間範圍）
    game/                牌局分頁（有進行中牌局即顯示四方桌，否則開局；規則收合成摘要）、快速計數／食糊／換位 bottom sheet、找數；
                         RulesForm／rulesDraft（規則表單、預設玩法 RULE_PRESETS，快速計數及開局共用）、HelperSheet（計番助手＋參考表；資料 config/mahjong/hkFan.ts、twFan.ts（台灣港式番種，來源 twmahjong.com），牌型圖 config/mahjong/tileExamples.ts＋TileRow，合計及互斥 domain/mahjong/helper.ts）、useSheet＋SheetHead（所有 bottom sheet 共用：showModal、只處理自己的 close、標題列）、GameTools（ToolButton＋useGameTools：快速計數、番數表、過往牌局，未開局工具列及牌桌底部列共用）；牌局頁以 .game-ui 統一選項掣外觀、controls（Segmented、Stepper、PointsGrid：香港番數格；PointsInput：台灣番數輸入；快速計數及食糊表格共用）；座位動物 config/mahjong/seats.ts（純顯示，跟固定座位）
    settings/            暱稱、備份還原
  components/            跨頁共用：BoardingPass、TicketArt（麻雀牌、條碼）、icons（全部內嵌 SVG 圖示）、UpdateBanner、useFormGuard
  domain/                純函數業務邏輯，無 React / IndexedDB 依賴
    types.ts             資料型別
    money.ts             金額解析（字串 → 整數仙）及 HKD 格式化
    dates.ts             香港日曆日、日期驗證
    calc.ts              所有統計、旅行換算、參考目的地 fallback、未來預測（唯一來源）
    backup.ts            備份格式、匯入驗證
    mahjong/             麻雀賠付（唯一來源）：hk.ts、tw.ts、common.ts（截糊、莊家輪替、加總為 0 檢查）、money.ts（HKD／AUD／TWD 最小單位）、
                         game.ts（牌局重播、逐局計分、驗證）、settle.ts（找數，最少轉帳）、validate.ts（備份牌局驗證）
  data/
    db.ts                Dexie schema、版本、首次 seed
    repo.ts              所有寫入操作
    hooks.ts             useLiveQuery 即時查詢
    formGuard.ts         未儲存表單登記（防止 PWA 更新遺失輸入）
  config/                常數及參考目的地選單（PRESET_DESTINATIONS，不會自動加入使用者清單）
    mahjong/             香港倍數表、注碼、預設值；台灣底／番選項；牌局貨幣（規則來源見 docs/phase0/v1-design.md）
  content/zh-HK.ts       所有介面文案
  styles/                tokens.css（語義化色彩、字體、間距變數；改色只改呢度）、global.css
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
- 登機證目的地被刪除 → 預算最低的有效目的地 → 都冇則 empty state。
- 未來預測：以「累計淨贊助」（輸為正、贏為負，只用於預測）計算，`forecastFromHistory`
  ＝ 目前累計 + 假設每月淨輸／淨贏 × 推算月數；只在記憶體計算，不儲存、不計入統計，
  首頁仍顯示 max(0, …)。推算月數由 `forecastOutlook` 直接計出下一個里程碑（取消下一程、
  回本、賺到一程）後由 `forecastHorizon` 決定（向上取至 6 個月倍數，12–60 個月）。
  圖表實線 = 最近 6 個月每月月底累計淨贊助（`cumulativeBalanceSeries`），虛線 = 推算；
  里程碑時間表由 `tripMilestones` 計算；`cancellationShift` 比較歷史平均計延遲／提早月數。
  歷史參考 = 最近 6 個完整香港月份（不含今個月）總輸減總贏 ÷ 6（淨贏為負）；
  最早紀錄須不遲於該段第一日，否則視為歷史不足。

## IndexedDB schema（Dexie version 4）

| Table        | Key / index                         | 內容                                                                                                      |
| ------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| records      | `id`, index `date`、`source.gameId` | MahjongRecord；由牌局寫入時有 `source`（gameId、原始貨幣、我的原始淨輸贏）                                |
| destinations | `id`                                | Destination（airportCode、days 選填）                                                                     |
| settings     | `key`（固定 `'app'`）               | referenceDestinationId、lastBackupAt、nickname、onboardedAt、lastGame（上次開局設定，只作預填，不入備份） |
| games        | `id`, index `status`                | 四人牌局：開局規則快照、4 位玩家、起始莊家、rounds[]（每局輸入及收付）；同一時間最多一個 `active`         |

全新安裝只建立空白 settings（不加目的地或紀錄），由 onboarding 引導。

| Version | 變更                                                                       |
| ------- | -------------------------------------------------------------------------- |
| 1       | 初始 schema                                                                |
| 2       | 索引不變；upgrade 為已安裝使用者寫入 `onboardedAt`，避免更新後被迫重新登記 |
| 3       | 新增 `games` table；現有資料不變，無需 upgrade                             |
| 4       | records 新增 `source.gameId` 索引（牌局寫入飛行紀錄防重複）；無需 upgrade  |

牌局狀態（莊家、連莊、圈風、累計）不儲存，由 `domain/mahjong/game.replay` 重播 rounds 得出；
撤銷上一局 = 刪除最後一局。`repo.addRound` 在 transaction 內按最新狀態重新計算並檢查加總為 0。
換位（`kind: 'swap'`，收付全 0、不計局）：交換兩個座位上的玩家（`GameState.playerAt`）。rounds 的收付按座位，
累計按玩家，故輸贏跟人；莊家位、圈風、局數不變；如涉及莊家位，連莊歸 0。`Game.me` 為玩家索引。
詐糊（`kind: 'falseWin'`，`seat` = 詐糊者）：收付由 `hkFalseWinPayout`／`twFalseWinPayout` 計，莊家及局數按 `GameRules.falseWinDealer`
（`config/mahjong/falseWin.ts`）。新欄位（`falseWinDealer`、`TwRules.falseWinTai`）均為選填，舊牌局按預設重播結果不變，
索引無變，所以**唔需要新 Dexie version**；備份格式不變（v2，選填欄位）。
台灣（2026-12-12 起按 twmahjong.com 港式番數表，以「番」計）：儲存欄位沿用 `perTaiMinor`、`capTai`、`falseWinTai` 舊名（意思改為每番／番數），
避免改資料結構；舊牌局每局已存 `deltas`，金額不變。詐胡未設 N 時預設 30 番（有上限就 min(上限, 30)，舊上限 ≤ 24 故舊牌局重播不變）。擲骰（`domain/mahjong/dice.ts`）只顯示，唔儲存。
寫入飛行紀錄（Q7）：`repo.writeGameToLedger` 只接受已結束牌局（或同時結束），以 `source.gameId` 防止同一局寫兩次；
HKD 用淨輸贏，非 HKD 由使用者輸入港幣金額（不做匯率）。「已寫入」由紀錄推算，不另存於 game。
修改該紀錄會保留 `source`；刪除後可再寫入。備份格式不變（`source` 為選填欄位），還原時拒絕同一局重複寫入。

## Migration 策略

需要改結構時：

1. 在 `db.ts` 新增 `this.version(N + 1).stores({...}).upgrade(tx => ...)`，**不可修改舊版本定義**。
2. 更新 `domain/types.ts`。
3. 在 `data/db.test.ts` 加測試：以舊版本建立資料 → 以新版本開啟 → 驗證資料完整。
4. 如備份 JSON 結構需要改變，另行遞增 `BACKUP_FORMAT_VERSION`，並保留舊版本讀取。
5. 記錄於 CHANGELOG。

**備份格式版本與 DB version 分開**：`createBackup` 逐欄輸出，內部 DB 改動不一定影響備份格式。
備份格式 v2 加入 `games`（每局收付會重新計算驗證，不一致即拒絕）；v1 備份（沒有牌局）仍可還原。
nickname 及 days 屬選填欄位；還原後視為已登記。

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
