# Maintenance rules for AI coding agents

先讀 `ARCHITECTURE.md`（結構、規則、schema、migration）；進度見 `IMPLEMENTATION_PLAN.md`。

- 修改前只讀相關檔案；不要掃描整個 repository。
- 修正根本原因；不要用 workaround、刪除測試、放寬 type checking 或刪除功能令問題消失。
- 只改與當前任務有關的地方；不重構、不加未要求功能、不加 Phase 2 功能。
- 個人記帳統計及旅行換算只放 `src/domain/calc.ts`；麻雀賠付、找數、牌局重播只放 `src/domain/mahjong/`；不要在 UI 重複實作。
- 文案只放 `src/content/zh-HK.ts`；常數只放 `src/config/`。
- 改資料結構必須新增 Dexie version + migration + 測試；備份格式另有版本號。
- 不新增 dependency，除非必要並在 ARCHITECTURE.md 記錄理由。
- 不使用真實個人資料作測試或 demo；不提交備份檔。
- 修改後執行 `npm run check`；相關時執行 E2E。
- 文件與程式碼保持一致；正式版本更新 CHANGELOG。
