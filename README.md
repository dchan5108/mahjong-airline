# 麻雀航空 Mahjong Airlines

> 摸少一隻牌，睇多一個世界。

一個帶香港式幽默的個人麻雀開支記錄 PWA：將累計淨輸掉的金錢，換算成由香港出發的旅行，並以「消失的登機證」呈現。
**不是**麻雀遊戲、賭博或博彩策略工具。

- Local-first：無帳戶、無後端、無廣告、無追蹤，資料只存在你部裝置的 IndexedDB。
- 首次成功載入後可離線使用，可加入 iPhone 主畫面。

## 開發

需要 Node 22+。

```bash
npm install
npm run dev        # 本機開發 http://localhost:5173
```

## 測試及檢查

```bash
npm run check      # typecheck + lint + unit tests + production build（每次重要修改後必跑）
npm run test       # 只跑 unit tests
npm run format     # Biome 自動格式化

npx playwright install webkit     # 首次執行 E2E 前
npm run e2e -- --project=iphone-webkit
# 未能安裝 WebKit 時，可用本機 Chrome：
PW_CHROMIUM_PATH=/path/to/chrome npm run e2e -- --project=mobile-chromium
```

## Build 及部署（Cloudflare Workers）

```bash
npm run build      # 輸出至 dist/
```

GitHub repo 已連接 Cloudflare Workers Builds，每次 push 到 `main` 會自動部署。設定（`wrangler.jsonc`）：

- Build command：`npm run build`
- Deploy command：`npx wrangler deploy`
- Build variable：`NODE_VERSION` = `22`

⚠️ **資料依附網址（origin）。** IndexedDB 資料與網址綁定。更換網域或子網域後，新網址會是一個全新、無資料的 App，舊資料不會自動轉移。正式部署後請盡量維持同一網址；如需轉網址，先在舊網址匯出備份，再到新網址還原。

## 更新

1. 修改程式碼 → `npm run check` → commit
2. 更新 `package.json` version 及 `CHANGELOG.md`
3. 重新部署

使用者開啟 App 時會見到「有新版本」提示，按「更新」才會重新載入；有未儲存表單時不會更新。更新不會清除 IndexedDB 資料。

## 備份及還原

- **匯出：** 設定 → 匯出 JSON 備份（iPhone 會開啟分享選單，可存到「檔案」）
- **還原：** 設定 → 從 JSON 還原。檔案會先完整驗證；驗證失敗不會改動現有資料。覆蓋前會提示先匯出現有資料。
- 瀏覽器本機儲存**不保證永久**，請定期備份。備份檔含個人紀錄，切勿提交到 Git。
