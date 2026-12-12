# 麻雀航空 Mahjong Airlines — Lean MVP 實作計劃

> 狀態：**v1.2.0 完成，待驗收**（未部署）。之後改動見 CHANGELOG.md 及 ARCHITECTURE.md。
> 原則：最少必要程式碼；資料完整性、正確性、可維護性不讓步。MVP 完成即停止，不加 Phase 2 功能。
> **範圍更新（2026-12-11）**：使用者以「麻雀計算機及牌局功能 V1.0」取代之前的 Plan V2.0。Phase 0、1 已確認；**Phase 2 完成，待驗收**（DB v3 games、開局、四方位記分、流局、撤銷、換位、自動儲存、找數、備份 v2；未部署）。設計見 `docs/phase0/v1-design.md`。未經確認的功能不得加入。
> **牌局 UI 簡化（2026-12-11）**：第一批（絨布牌桌、麻雀牌卡、頂部撤銷／換位、底部快捷列、兩欄食糊表格）已上預覽；第二批（預設玩法清單＋自訂、牌桌「開新牌局」視窗：沿用玩家／玩法）亦已上預覽，待驗收。**Phase 3（分 3a／3b／3c）**：3a 寫入飛行紀錄＋過往牌局、3b 計番／計台助手＋參考表、3c 參考表牌型圖（主要牌型及例牌）＋牌桌／找數頁 375–430px 回歸已上預覽，待驗收。**入口集中（2026-12-11）**：牌局工具（快速計數、番數表／台數表一撳直達參考表、過往牌局）集中於未開局工具列及牌桌底部列，掣／sheet 樣式統一；待驗收。**擲骰＋詐糊（2026-12-11）**：規則由使用者確認（見 docs/phase0/v1-design.md §14），已上預覽，待驗收。**牌局 UI 第三批（2026-12-11）**：首頁移除與登機證重複的「航班運作正常」；未開局改為背景四方桌＋開局彈出視窗（關閉 = 用目前設定開局）；食糊表格改為番／台數四格一行、出銃者按座位排（中間自摸）、揀出銃者後先顯示預覽；牌桌頂列撤銷／換位／開新牌局收入「⋯」選單；待驗收。**第四批（2026-12-11）**：首頁及牌桌固定一屏；開新牌局每次彈出開局視窗；快速計數改用番／台數格；座位動物圖案；坎坎糊、十八羅漢牌型圖；待驗收。**本場紀錄分數表（2026-12-12）**：每位玩家一欄、每局一行、按圈分段；事件／分數／完整切換及新到舊／舊到新排序（domain/mahjong/game.ts `roundLog`）；待驗收。**賠付表移位（2026-12-12）**：由開局視窗及快速計數移入番數表／台數表「賠付表」分頁，跟目前規則；待驗收。**台灣改港式番數表（2026-12-12）**：按 twmahjong.com 改為以「番」計（80 項番種、說明、互斥及牌型圖）；詐胡預設 30 番；食糊／快速計數改用番數輸入；「拉」及即時付款未做（要改資料結構）；待驗收。

## 1. 已確定決策

| 項目           | 決定                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Repository     | 本機 Git（未連接 GitHub）；日後由使用者 push 到 GitHub private repo，不建立公開 repo                              |
| 部署           | Cloudflare Pages，MVP 驗收後才部署                                                                                |
| Stack          | Vite + React + TypeScript strict + 原生 CSS tokens                                                                |
| Runtime deps   | react、react-dom、dexie、dexie-react-hooks                                                                        |
| Dev deps       | vite、@vitejs/plugin-react、typescript、vite-plugin-pwa、vitest、fake-indexeddb、@biomejs/biome、@playwright/test |
| Lint/format    | Biome                                                                                                             |
| 首頁參考目的地 | 預設東京；被刪除時自動用預算最低的目的地；無目的地時顯示 empty state                                              |
| 確認對話框     | 原生 `confirm()`，不自製 dialog component                                                                         |
| 路由           | URL hash + `useSyncExternalStore`，不用 router                                                                    |
| 主題           | 只有 Light mode（Dark mode 暫緩）                                                                                 |

## 2. MVP 範圍

**包含**

- 麻雀記帳 CRUD（贏／輸／和，和局金額為 0）
- 首頁：本月／本年／歷史淨輸贏、次數、平均、總輸、總贏、參考目的地換算、下一個里程碑、最近記錄
- **消失的登機證**：首頁 HTML/CSS 登機證（HKG → 目的地、CANCELLED、取消原因：麻雀開支、This flight never departed.、錯過旅行次數、相當旅遊日數、一句幽默文案、「機會成本比較，非真實航班」聲明）
- 旅行頁：目的地新增／修改／刪除（按預算排序），每個顯示預算、日數、相當次數、差額、進度
- 統計：本月／本年／全部；淨輸贏、次數、平均、最大單次輸／贏、總輸 vs 總贏、每月淨輸贏柱狀圖
- 設定：參考目的地、JSON 備份／還原、上次備份日期、資料依附網址說明
- IndexedDB、Offline PWA（更新需使用者確認）

**暫緩（Phase 2）**：Dark mode、CSV 匯出、目的地手動排序、自訂日期範圍、累計折線圖、儲蓄目標、年度 Wrapped、登機證圖片匯出、幽默模式開關。

## 3. 資料模型

**IndexedDB（Dexie DB version 1）**

```ts
MahjongRecord { id; date: 'YYYY-MM-DD'(HKT); result: 'win'|'loss'|'draw';
                amountCents: int (draw = 0, 其他 > 0); note?; createdAt; updatedAt }
Destination   { id; name; airportCode?: 'XXX'; days: int; budgetCents: int > 0 }
Settings      { key: 'app'; referenceDestinationId?; lastBackupAt? }
```

- 「X日Y夜」由 `days` 衍生（Y = days − 1）。
- 不儲存任何統計，全部由 records 計算。

**備份格式（formatVersion 1，與 DB version 分開）**

```json
{ "app": "mahjong-airlines", "formatVersion": 1, "exportedAt": "ISO",
  "records": [...], "destinations": [...], "settings": { "referenceDestinationId": "..." } }
```

- 匯出／匯入經明確欄位對應，內部 DB 改動不影響備份兼容。
- 匯入驗證：app 標記、formatVersion、重複 ID、無效／不存在日期（如 2026-02-30）、金額為 safe integer 且 ≤ 上限、和局金額必須為 0、機場代碼格式、檔案大小上限。
- 還原：驗證全部通過 → 詢問先匯出 → 確認覆蓋 → 單一 transaction 寫入（失敗 rollback）。

**金額**：字串直接解析為整數仙（最多 2 位小數）；上限 HK$10,000,000（`config/app.ts`）。

## 4. 計算規則（`src/domain/calc.ts`）

- 淨輸贏 = 總贏 − 總輸；淨損失 = max(0, 總輸 − 總贏)
- 換算次數 = 淨損失 ÷ 預算；完整次數 = floor；差額 = 預算 − (淨損失 mod 預算)
- 預算無效 → `null`
- 下一個里程碑：預算由低至高，第一個 > 淨損失者；狀態 `none`（無目的地）／`allReached`（已超過全部）／`next`
- 日期範圍以香港日曆日字串比較

## 5. 目錄

```
src/
  main.tsx, App.tsx
  features/{dashboard,records,trips,stats,settings}/   每頁一個主檔
  components/BoardingPass.tsx, UpdateBanner.tsx
  domain/{types,money,dates,calc,backup}.ts (+ *.test.ts)
  data/{db,repo,hooks,formGuard}.ts (+ *.test.ts)
  config/{app,destinations}.ts
  content/zh-HK.ts
  styles/{tokens,global}.css
e2e/
```

## 6. 測試

- Unit：calc（只輸、只贏、混合、淨零、無記錄、小數、修改／刪除後重算、跨月跨年、預算修改、零／無效預算、參考目的地 fallback、里程碑 empty state）；money（解析、上限、safe integer）；dates（HKT 邊界、無效日期）；backup（往返、無效檔案、重複 ID、超大金額）；db（v1 建立及 seed、重開 DB 後資料保留）
- E2E（Playwright, iPhone viewport）：① 新增 → 修改 → 刪除記錄，首頁同步更新；② 離線後新增記錄，reload 後仍在
- 不為未存在的 schema v2 寫 migration；ARCHITECTURE.md 記錄日後 migration 步驟

## 7. PWA

- `vite-plugin-pwa`，`registerType: 'prompt'`；SW 只 precache App assets
- 有新版本 → 顯示更新提示；如有未儲存表單（`formGuard`），提示先儲存，不 reload
- 啟動時 `navigator.storage.persist()`；設定頁提醒定期備份
- README 說明資料依附網址（origin），更換網址不會轉移資料

## 8. 進度

- [x] S1 骨架：Vite、TS、Biome、Vitest、`npm run check`、tokens、導航
- [x] S2 Domain + unit tests
- [x] S3 資料層 + tests
- [x] S4 頁面：記帳、首頁 + 登機證、旅行、統計、設定
- [x] S5 PWA + E2E
- [x] S6 文件：README、ARCHITECTURE、CLAUDE.md、CHANGELOG
- [x] 最終驗證：check、build、離線、資料保留 → 停止

## 9. 已知限制

- 此環境未能下載 Playwright WebKit；E2E 已在 Chromium（iPhone viewport）通過，WebKit 需在你的電腦執行一次。
- 未在真實 iPhone 測試「加入主畫面」及分享選單匯出。
- `npm audit` 有 4 個 moderate 警告，全部屬 build 工具（workbox → glob/minimatch），runtime 依賴 0 個。
- 未來日期的紀錄會計入總數，但不計入每月圖表。
