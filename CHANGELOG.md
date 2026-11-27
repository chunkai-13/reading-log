# 版本變更紀錄（CHANGELOG）

本專案採用語意化版本（SemVer：`MAJOR.MINOR.PATCH`）管理。每次調整完成並驗證通過後，皆須更新本檔案、建立對應的 Git Annotated Tag（`vX.Y.Z`），並同步推送至 GitHub 遠端倉儲 `origin/main`。

---

## [v1.2.0] - 2026-11-27

### 檢索與篩選維度擴充
* **雙向年度區間滑桿（預留 `publishYear` 支援）**：於 `index.html`、`css/style.css` 與 `js/filters.js` 新增可折疊進階篩選面板 `#advancedFilterPanel` 與雙向區間滑桿（`#yearRangeMin` / `#yearRangeMax`），並與 `#yearFilter`、條件膠囊及進階篩選計數徽章雙向同步；於 `js/query-engine.js` 與 `js/archive-repository.js` 新增 `yearMin` / `yearMax`、`publishYearMin` / `publishYearMax` / `includeUnknownPublishYear` 過濾與 `getYearBounds()` 介面。
* **多標籤勾選面板與聯集 / 交集切換**：於 `js/query-engine.js` 新增 `deriveBookTags()` 自動自既有學科、系列、作者、狀態與摘要衍生 22 項標準化主題標籤（並優先合併顯式 `book.tags`），支援 `tags` 與 `tagMode`（`OR` / `AND`）查詢、`getFacetCounts().byTag` 跨維度盤點、`getAllTags()` 及 `getBookTags()`；於 `js/filters.js` 與 `js/shortcuts.js` 整合多標籤勾選膠囊、「符合任一 (聯集) / 同時具備 (交集)」切換與行動端計數同步。
* **`sync.py` 標籤與出版年解析擴充**：於 `sync.py` 支援解析 Markdown 內聯 `#標籤`（寫入 `tags`）與可選出版年標記（`（出版：YYYY）` / `[出版:YYYY]`，寫入 `publishYear`），並保持既有 92 冊結構向後相容。

### 驗證結果
* Python `sync.py` 單元測試（3/3）、JavaScriptCore 整合測試（92 冊全維度查詢、AND/OR 與 `filters.js` 介面）與瀏覽器 `1280x800` / `375x812` 實測全數通過（Zero Console Errors），所有核心 JS 檔案維持 600 行以內（ADR-0001）。

---

## [v1.1.0] - 2026-11-26

### 體驗、無障礙與效能加強
* **無障礙（a11y）與鍵盤操作補全**：為 `js/bookshelf.js` 書脊與 `js/views.js` 封面、書名點擊區補上 `Enter` / 空白鍵觸發與 `role="button"`、`tabindex="0"`、`aria-label`；為 `index.html` `#bookModal` 與 `#shortcutsModal` 補上 `role="dialog"`、`aria-modal="true"`、`aria-labelledby`；於 `js/shortcuts.js` 實作彈窗 Focus Trap、開啟時鎖定背景捲動與關閉時還原焦點；為 `#filteredCount` 補上 `aria-live="polite"`，並補齊表單與按鈕之 `aria-label`、`aria-pressed`、`aria-expanded`。
* **單冊邊界防呆與珍藏狀態集中管理**：於 `js/views.js` 新增 `updateModalNavButtonsState()`，在篩選結果 `<= 1` 冊時停用 `#modalPrevBtn` 與 `#modalNextBtn` 並視覺降階；於 `js/app.js` 抽出 `setOnlyShowFavorites()` 集中管理 `onlyShowFavorites` 與 `btnFavOnly` 樣式/屬性同步。
* **行動版虛擬鍵盤捲動收合保護**：於 `js/shortcuts.js` 捲動監聽器加入 `document.activeElement` 檢查，避免使用者於 `#filterControlsWrapper` 內輸入關鍵字時誤收合檢索面板。
* **搜尋防抖與 IME 組字處理**：於 `js/filters.js` 為 `#searchInput` 加入 180 ms 防抖（debounce）與 `compositionstart` / `compositionend` 監聽，並於重設與 `Esc` 清空時取消待執行計時器。
* **空狀態引導、動畫偏好與載入評估**：於 `index.html` 與 `js/bookshelf.js` 新增三座書架全空引導卡片 `#bookshelfEmptyState`（「重設所有條件」按鈕）；於 `css/style.css` 新增 `@media (prefers-reduced-motion: reduce)`；於 `index.html` 加入 `gstatic` `preconnect`，並於 `docs/handoff.md` 記錄 ADR-0008 Tailwind CSS 預編譯評估與暫緩決策。

### 驗證結果
* JavaScriptCore 無障礙與互動測試（94 項斷言）全數通過，所有核心 JS 檔案皆維持 600 行以內（ADR-0001）；並於本地瀏覽器實測通過（Zero Console Errors）。

---

## [v1.0.2] - 2026-11-26

### 顯示與 UI / RWD Bug 修復
* **桌面 1280px 導覽列裁切修復（High）**：於 `index.html` 將導覽列並排斷點調整為 `xl:flex-row`，並為 `#filterControlsWrapper` 補齊 `lg:flex lg:min-w-0 xl:flex-1`，避免在 1024px 至 1280px 區間將右側「十大系列專題」分頁擠壓裁切。
* **手機 375px `bookModal` 控制鈕重疊修復（High）**：於 `index.html` 將 `#bookModal` 右上角 `‹`、`›`、`✕` 控制列於行動版改為正常流頂部右對齊（`sm:absolute`），避免遮蓋 `SPECIAL COLLECTION ARCHIVE` 英文副標。
* **手機 375px 導覽列水平溢出修復（High）**：於 `index.html` 與 `js/app.js` 精簡行動版切換按鈕文案為「篩選」並縮小按鈕內距為 `px-1.5 sm:px-3`，外層補上 `flex-wrap`，徹底消除 375px 水平溢出。
* **視角二書架冊數與空架動態同步（Medium）**：於 `index.html` 將三座書架標題冊數改為動態 `<span>`（`#shelfCount2026`、`#shelfCount2025`、`#shelfCount2024`），並於 `js/bookshelf.js` 即時同步篩選後冊數與切換空架高度。
* **下拉選單與頁內統計全面動態化（Medium）**：於 `js/filters.js` 實作跨維度即時盤點更新（包含 `statusFilter` 與「僅看珍藏」條件）及頂部數據牌匾動態化；於 `js/views.js` 動態驅動統計年報總量、年度進度卡片與系列專題摘要。
* **手機 375px 走勢圖 SVG 可讀性改善（Medium）**：於 `index.html` `#readingTrendChartContainer` 加入 `overflow-x-auto`，並於 `js/charts.js` 為趨勢圖 SVG 加上 `min-w-[480px]` 及調整小字級。
* **頂部主標題斷字折行修復（Medium）**：於 `index.html` `<h1>` 補上 `flex-wrap`，並於「靜謐藏書閣」`<span>` 補上 `whitespace-nowrap`。
* **`bookModal` 長書名與底部按鈕列折行保護（Medium）**：於 `index.html` 為 `#modalTitle` 補上 `break-words`，並為底部右側按鈕群組補上 `flex-wrap`。
* **視角一卡片索書號完整呈現（Low）**：於 `js/views.js` 將索書號列容器改為 `flex-wrap` 並將索書號徽章改為 `whitespace-nowrap`。
* **封面降級移除流光動畫（Low）**：於 `js/utils.js` `handleCoverError()` 補上 `container.classList.remove('cover-shimmer')`。

### 驗證結果
* JavaScriptCore 測試通過 65 項 UI / RWD 斷言與 83 項 `v1.0.1` 回歸斷言，所有核心 JS 檔案皆符合 ADR-0001（600 行以內）規範；並於 `1280x800`、`768x1024`、`375x812` 三組瀏覽器斷點實測通過，Zero Console Errors。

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
