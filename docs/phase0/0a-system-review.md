# Phase 0a｜現有系統審查及技術方案

> 對應 Plan V2.0 第 20 節交付項目 1、2、12、13、14、15。
> 審查基準：`main` @ `fdf741f`（v1.6.0）。只審查，未改任何程式碼。
> 規則研究（項目 3–5）及 Wireframes（項目 6–11）屬 Phase 0b。

---

## 1｜現有系統架構審查

| 項目         | 現況                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 類型         | 純前端 SPA + PWA，約 2,300 行 TS/TSX                                                                                                                                                                      |
| Stack        | Vite + React 19 + TypeScript strict，原生 CSS tokens，Biome，Vitest，Playwright                                                                                                                           |
| Runtime 依賴 | 只有 react、react-dom、dexie、dexie-react-hooks                                                                                                                                                           |
| 儲存         | 瀏覽器 IndexedDB（Dexie，DB version 2）：`records`、`destinations`、`settings`                                                                                                                            |
| 部署         | Cloudflare Workers **只用 static assets**（`wrangler.jsonc` 只有 `assets.directory`）                                                                                                                     |
| 後端／API    | **無**。沒有 Worker script、沒有 D1／KV、沒有 API                                                                                                                                                         |
| 登入／權限   | **無**。資料只存在該瀏覽器、該網址（origin）                                                                                                                                                              |
| 路由         | URL hash + `useSyncExternalStore`（`src/route.ts`）                                                                                                                                                       |
| 導覽         | 底部三個分頁：首頁、旅行、飛行紀錄；設定經頁內連結進入                                                                                                                                                    |
| 計算         | 全部純函數，集中於 `src/domain/calc.ts`；統計不儲存，每次由 records 重算                                                                                                                                  |
| 金額         | 整數港幣仙，上限 HK$10,000,000；只有 HKD                                                                                                                                                                  |
| 備份         | JSON，`formatVersion 1`（與 DB version 分開），含 records、destinations、settings                                                                                                                         |
| 離線         | Workbox precache 靜態檔；更新需使用者確認；有未儲存表單時不 reload                                                                                                                                        |
| 品牌 tokens  | `src/styles/tokens.css`：`--color-felt #173e2d`、`--color-jade #1e4d3b`、`--bg-page #f6f4ee`、`--bg-card #fffdf8`、`--color-win #2e7d5b`、`--color-loss #c83e3b`、`--color-focus #b8902f`（可作莊家金色） |

**與 Plan V2.0 假設的落差**

1. Plan 提及「登入機制、API、資料庫、原有登入及權限」——**現時全部不存在**。相關 regression 項目不適用。
2. Plan 提及 HKD 及 AUD——現有紀錄**沒有貨幣欄位**，全部視為 HKD。
3. 「多裝置同步、分享即時賽果、雲端同步」需要**新增後端**，不屬於沿用現有架構。

---

## 2｜現有功能及資料影響分析

| 範疇                   | 影響                                                                                             | 風險                    |
| ---------------------- | ------------------------------------------------------------------------------------------------ | ----------------------- |
| records 資料           | 新增選填欄位 `sourceGameId` 及索引；舊紀錄不需改寫                                               | 低                      |
| destinations／settings | 不變                                                                                             | 無                      |
| Dexie schema           | 新增 version 3：加新 table、為 records 加索引。舊版本定義不動                                    | 低（需 migration 測試） |
| 備份格式               | 要包含牌局資料，需升至 `formatVersion 2`，並保留 v1 還原                                         | 中                      |
| 首頁／登機證／旅行     | 計算來源仍是 records；牌局只在使用者確認寫入後才影響                                             | 低                      |
| 導覽                   | 底部由 3 個增至 4 個分頁（加「牌局」）                                                           | 低                      |
| 路由                   | `ROUTES` 新增 `game/*`；舊網址照常                                                               | 低                      |
| `calc.ts` 規則         | CLAUDE.md 規定「金額計算只放 calc.ts」。牌局計算若全部塞入會令檔案過大，建議修訂（見第 6 節 Q5） | 中                      |
| 文案                   | `zh-HK.ts` 會大幅增長；番種名稱及定義屬規則資料，建議放 `src/config/rules/`                      | 低                      |
| PWA 更新               | 牌局進行中更新可能令狀態丟失 → 牌局狀態要逐局寫入 IndexedDB，並納入 `formGuard`                  | 中                      |
| 資料價值               | 牌局資料只存在單一瀏覽器，清除瀏覽器資料會全部消失；備份提示要更明顯                             | 中                      |

**不會改動**：現有計算公式、登機證、旅行換算、手動「＋記一筆」。

---

## 12｜資料庫 Schema 草案（Dexie version 3）

原則：沿用「狀態由原始紀錄重算、不儲存衍生數據」。莊家、風位、累計輸贏、找數方案全部由 `rounds` **重播**計出，所以撤銷及修改歷史局只需改 `rounds`，再重算即可。

| Table    | Key / index                      | 內容                                                                                                                       |
| -------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| records  | `id`, `date`, **`sourceGameId`** | 現有 + 選填 `sourceGameId`、`sourceGameNetCents`（寫入時快照，用作偵測牌局其後被修改）                                     |
| players  | `id`                             | `{ id, name, avatar, isSelf?, createdAt }`                                                                                 |
| ruleSets | `id`, `variant`                  | 使用者「我的枱規」：`{ id, variant, name, version, config, createdAt, updatedAt }`；修改即遞增 version                     |
| games    | `id`, `status`, `startedAt`      | `{ id, variant, currency, ruleSnapshot, stake, initialSeats, seatEvents[], status, startedAt, endedAt?, transfersDone[] }` |
| rounds   | `id`, `[gameId+seq]`             | `{ id, gameId, seq, kind: 'win'                                                                                            | 'draw' | 'adjust', winners[], payerId?, selfDraw, fan, patterns?, hand?, deltas: {playerId: cents}, createdAt, editedAt? }` |

**與 Plan 第 15 節概念模型的對應**

| Plan table                                                          | 本草案處理                                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| rule_versions                                                       | 併入 `ruleSets.version` + 每場 `games.ruleSnapshot`（完整快照）                |
| scoring_patterns、pattern_constraints、stake_presets、payout_tables | 內建規則屬**程式碼內的版本化常數**（`src/config/rules/`），附單元測試；不入 DB |
| session_players、seat_history                                       | `games.initialSeats` + `games.seatEvents[]`                                    |
| round_hands、round_patterns、round_transactions                     | `rounds.hand`、`rounds.patterns`、`rounds.deltas`                              |
| settlements                                                         | 不儲存，由 deltas 重算；只儲存「已找數」標記                                   |
| ledger_links                                                        | `records.sourceGameId`（index 保證同一牌局不會寫入兩次）                       |
| change_log                                                          | `rounds.editedAt`；完整修改歷史留待 Phase 4                                    |

**金額**：全部整數最小單位（仙）。`rounds.deltas` 四家加總必須 = 0，由 domain 驗證，寫入前檢查。

**備份**：`formatVersion 2` 加入 players、ruleSets、games、rounds；v1 備份照常可還原。

---

## 13｜技術方案及免費額度評估

| 決定       | 建議                                                                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 儲存       | Phase 1–3 **只用 IndexedDB**，與現有一致，離線天然可用，零成本                                                                                  |
| 後端       | Phase 1–4 **不需要**；只有 Phase 5 多裝置／共享才考慮 Workers + D1                                                                              |
| 新依賴     | 預計**不需要**：計算、手牌分析用自寫純函數；分享圖片用 Canvas；擲骰用 `crypto.getRandomValues`                                                  |
| 程式結構   | `src/domain/mahjong/`：`rules/`（各地區）、`payout.ts`、`settle.ts`（找數）、`game.ts`（重播）、`hand/`（Phase 3）；`src/features/game/` 放頁面 |
| 找數演算法 | 4 人最多 3 次轉帳；人數少，可窮舉求最少轉帳次數，結果確定                                                                                       |
| 手牌分析   | 確定性回溯搜尋所有拆牌，不使用 AI                                                                                                               |

**免費額度**（以下為 Cloudflare 公開免費方案的一般數字，**使用前須再查官方頁面核實**）

| 服務                  | 免費額度（約）                                       | 是否需要            |
| --------------------- | ---------------------------------------------------- | ------------------- |
| Workers static assets | 靜態檔請求不收費                                     | 現已使用            |
| Workers 請求          | 每日 100,000 次                                      | 只在加 API 時才需要 |
| D1                    | 5 GB 儲存；每日 500 萬 rows read、10 萬 rows written | Phase 5 才可能需要  |

結論：Phase 1–4 維持零營運成本。

---

## 14｜開發階段及測試方案

**建議修訂分期**（理由：Plan 原 Phase 1 同時做三種麻雀，範圍過大）

| 階段 | 內容                                                                                |
| ---- | ----------------------------------------------------------------------------------- |
| 1a   | 香港麻雀：注碼／賠付表、快速計數（Mode A）、「牌局」分頁                            |
| 1b   | 香港麻雀四人即時記分：座位、莊家、流局、撤銷、找數、寫入飛行紀錄、自動儲存、備份 v2 |
| 1c   | 台灣麻將（底台制、莊家、連莊）+ 自訂規則                                            |
| 1d   | 港式台牌                                                                            |
| 2–5  | 同 Plan（計番／計台助手、手牌分析、進階、未來選配）                                 |

每個子階段各自可交付，獨立驗收。

**測試**

| 類別         | 內容                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit：payout | 每種規則 × 番數 × 自摸／出銃／包牌：四家加總 = 0；封頂、起糊；以 0b 核實的賠付表做 fixture                                                             |
| Unit：settle | 找數後所有人淨額歸零；轉帳次數 ≤ 3；四人窮舉驗證最少                                                                                                   |
| Unit：game   | 重播：莊家輪轉、連莊、圈風推進；撤銷後狀態等於少一局重播；換位不影響累計                                                                               |
| Unit：db     | v2 → v3 migration：舊 records、destinations、settings 完整，`onboardedAt` 保留                                                                         |
| Unit：backup | v1 備份仍可還原；v2 往返；重複 ID、deltas 不平衡、無效規則快照會被拒絕                                                                                 |
| Unit：ledger | 同一牌局第二次寫入被拒；牌局修改後偵測到與紀錄不一致                                                                                                   |
| E2E          | 現有 `app.spec.ts` 全部保留（regression）；新增：快速計數、完整一場牌局 → 找數 → 寫入紀錄 → 首頁更新；牌局中途 reload 後恢復；手機 viewport 無橫向溢出 |
| 每次改動     | `npm run check`；相關時執行 E2E                                                                                                                        |

---

## 15｜已知風險、未決定事項及問題

**風險**

1. **規則未核實**：「二五雞」「五一」等注碼及番數表各地、各枱都有差異。須在 0b 找出處，並把每張表做成測試案例；沒有出處的只能列為「自訂」。
2. **範圍**：Plan 全部內容約為現有程式碼的 5–10 倍。不分子階段交付，容易拖延而且難以驗收。
3. **資料只在單一瀏覽器**：牌局資料比個人紀錄更多、更有價值；使用者清除瀏覽器資料或更換網址就會遺失。
4. **私隱分隔**：沒有登入，「其他玩家使用計算機」時只能靠介面分隔（快速計數不讀取、亦不顯示個人紀錄），不能做到真正的權限控制。
5. **截圖參考**：四方位排列屬通用設計，可以參考；但不複製該 app 的視覺、圖示或文案。
6. **Mode C 手牌分析**：複雜度最高，錯誤成本亦高；須有大量已知答案的測試手牌才可推出。

**決定（2026-12-11 使用者確認：Q1–Q8 全部照建議；不需要登入）**

**問題及建議**

| #   | 問題                                                                                                         | 我的建議                                 |
| --- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Q1  | 接受修訂分期（1a → 1b → 1c → 1d）？                                                                          | 接受                                     |
| Q2  | Phase 1–4 只用本機 IndexedDB，不加後端、不加登入？                                                           | 接受                                     |
| Q3  | 貨幣：Phase 1 只支援 HKD；其他貨幣的牌局可以記分，但不可寫入飛行紀錄（直至加入匯率設計）？                   | 接受                                     |
| Q4  | 底部導覽改為 4 個分頁：首頁、旅行、牌局、飛行紀錄？                                                          | 接受                                     |
| Q5  | 修訂 CLAUDE.md：「個人記帳統計只放 `domain/calc.ts`；麻雀賠付、找數只放 `domain/mahjong/`；UI 不重複實作」？ | 接受                                     |
| Q6  | 牌局資料納入備份（formatVersion 2）？                                                                        | 接受                                     |
| Q7  | 一炮多響預設採用「截糊」（只計按次序最接近出銃者的一位）抑或「多響」？                                       | 做成枱規選項；預設待 0b 核實             |
| Q8  | 正式開發前，先更新 `IMPLEMENTATION_PLAN.md`，把 V2.0 列為新範圍？                                            | 接受，否則違反 repo 現有「不加功能」規則 |
