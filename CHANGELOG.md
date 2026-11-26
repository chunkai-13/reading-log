# 版本變更紀錄（CHANGELOG）

本專案採用語意化版本（SemVer：`MAJOR.MINOR.PATCH`）管理。每次調整完成並驗證通過後，皆須更新本檔案、建立對應的 Git Annotated Tag（`vX.Y.Z`），並同步推送至 GitHub 遠端倉儲 `origin/main`。

---

## [v1.0.1] - 2026-11-26

### 操作與功能 Bug 修復
* **視角四初始化與封面修復（Critical）**：於 `js/views.js` `getSeriesCover()` 將 `repo.getAll()` 修正為 `repo.getAllBooks()`，解決首頁初始化與切換視角四時拋出 `TypeError` 的問題。
* **複製引文與快捷鍵 `C` 修復（Critical）**：於 `js/app.js` `copyCitation()` 將 `repo.getById(numericId)` 修正為 `repo.getBook(numericId)`。
* **移除無效 `PAGES_DESC` 排序（High）**：自 `index.html`、`js/query-engine.js` 與 `js/filters.js` 移除依賴不存在 `pages` 欄位的 `PAGES_DESC` 排序選項與邏輯。
* **系列與年度交集修復（Medium）**：於 `js/filters.js` 移除選取系列時強制重設 `yearFilter.value = 'ALL'` 的邏輯，確保「年度 + 系列」交集篩選一致。
* **視角三與視角四篩選回饋補強（Medium）**：於 `js/filters.js` 統一透過 `triggerFilterUpdate()` 處理篩選與重設事件，於統計年報或系列專題視角操作篩選時自動切回卡片視角並保留行動端聚焦輸入框狀態；同步調整 `js/app.js` 的 `setView()` 與 `btnFavOnly`。
* **彈窗快捷鍵隔離（Medium）**：於 `js/shortcuts.js` 防止 `bookModal` 開啟時按 `?` 或 `Shift+/` 疊加開啟 `shortcutsModal`。
* **剪貼簿寫入降級機制（Medium）**：於 `js/app.js` 抽取共用 `copyTextToClipboard()`，於不支援 `navigator.clipboard.writeText`（如 `file://` 環境）或呼叫拒絕時，降級採用隱藏 `<textarea>` 搭配 `document.execCommand('copy')`。
* **SVG 趨勢圖動態節點與比例修復（Medium）**：於 `js/charts.js` 解除 3 節點上限，改以動態迴圈串接貝茲路徑與動態 `maxVal` / `yTicks`，並移除 `|| 32`、`|| 38`、`|| 22` 硬編碼回退值。
* **空結果匯出防護（Low）**：於 `js/app.js` `btnExportList` 新增 `list.length === 0` 檢查，提早返回並提示「當前篩選結果為 0 冊，無書目可匯出」。
* **事件委派與圖表標籤跳脫（Low）**：於 `js/views.js` 與 `js/filters.js` 消除 Inline `onclick` 字串拼接，改用 `data-action` 事件委派與監聽器；於 `js/charts.js` 補齊 `escapeChartText()` 跳脫處理。

### 驗證結果
* JavaScriptCore 整合測試（83 項斷言）全數通過，所有核心 JS 檔案行數皆符合 ADR-0001（600 行以內）規範。

---

## [v1.0.0] - 2026-11-13

### 基準版本（對應 commit `d9ae76a`）
* 完成單體 HTML 結構拆分與模組化架構（`index.html`、`css/style.css` 與 `js/` 各職責模組）。
* 深化三大核心深模組：`CatalogQueryEngine`（`js/query-engine.js`）、`ArchiveRepository`（`js/archive-repository.js`）與 `SvgChartEngine`（`js/charts.js`）。
* 完成前端深度資安防禦（CSP、Frame Busting、`escapeHtml`、`sanitizeUrl`、LocalStorage ID 校驗）。
