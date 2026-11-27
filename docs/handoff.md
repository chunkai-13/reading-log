# 專案交接與架構決策手冊（Project Handoff & Architecture Decisions）

最後更新時間：2026-11-27

---

## 一、 專案概述

本專案為「靜謐藏書閣（Private Library Archive）」，旨在將 Obsidian 筆記庫中的閱讀記錄庫（[`Notes/Reading log.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/Reading%20log.md)）自動轉化為具備古典圖書館原木質感、多維檢索、物理書架渲染與成套系列專題的可視化數位圖書館，並支援發布至 GitHub Pages。

專案現已完成單體結構拆分、全面資安防禦部署、專案目錄獨立封裝與中文維護手冊編撰。

---

## 二、 核心架構決策（Architecture Decision Records）

### 1. 模組化職責分離與程式碼長度管控規則
* **背景與問題**：
  原專案將所有 HTML、內嵌 CSS 與千行 JavaScript 集中於單一檔案（超過 2,700 行）。當 AI 協作或開發者進行微調時，極易引發上下文溢出（Context Overflow）與注意力稀釋（Attention Dilution）。
* **決策方案**：
  落實嚴格的程式碼長度監控機制（所有核心邏輯檔案行數嚴格控制於 600 行以內）。當單一檔案膨脹時，主動依功能邊界拆分獨立模組：
  1. 結構層：[`reading-log/index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html)（544 行）
  2. 樣式層：[`reading-log/css/style.css`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/css/style.css)（235 行）
  3. 資料層：[`reading-log/js/books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js)（1,336 行）
  4. 工具層：[`reading-log/js/utils.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/utils.js)（188 行，資安跳脫、Toast 與封面降級）
  5. 書架層：[`reading-log/js/bookshelf.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/bookshelf.js)（120 行，物理排架與抽出動態）
  6. 視角層：[`reading-log/js/views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js)（391 行，索書卡、年報、系列與彈窗）
  7. 控制層：[`reading-log/js/app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js)（600 行，狀態、多維篩選、快捷鍵與初始化）
* **成效**：
  AI 與開發者在每次維護時僅讀取特定單一功能模組，徹底解決上下文膨脹與注意力稀釋問題。

### 2. 資料注入策略：全域物件替代非同步 Fetch
* **背景與問題**：
  若將資料層獨立為 `books-data.json` 並於前端使用 `fetch('books-data.json')` 載入，當使用者在本地端直接透過瀏覽器雙擊或於 Obsidian 內以 `file://` 協議瀏覽時，會觸發瀏覽器的同源政策（CORS）阻擋，導致本地預覽失效。
* **決策方案**：
  使用 JavaScript 檔案 [`reading-log/js/books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js)，透過全域常數宣告 `window.BOOKS_DATABASE` 與 `window.CATEGORIES_DEF` 進行資料載入。
* **成效**：
  達成雙環境無縫相容：既支援 GitHub Pages 靜態託管，亦能直接在本地離線雙擊開啟。

### 3. 來源筆記保留於根目錄與動態向上定位
* **背景與問題**：
  若將 [`Reading log.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/Reading%20log.md) 移入子目錄，會破壞 Obsidian 筆記庫內部其他筆記對此檔案的雙向反向連結（Backlinks）。
* **決策方案**：
  主來源筆記保留於 Obsidian 根目錄。子專案同步工具 [`reading-log/sync.py`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/sync.py) 採用動態相對路徑解析：
  ```python
  SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
  VAULT_ROOT = os.path.dirname(SCRIPT_DIR)
  MARKDOWN_FILE = os.path.join(VAULT_ROOT, "Reading log.md")
  OUTPUT_DATA_JS = os.path.join(SCRIPT_DIR, "js", "books-data.js")
  ```
* **成效**：
  維持筆記知識圖譜完整性，達成資料來源與前端呈現專案解耦。

### 4. 前端深度資安防禦體系
* **內容安全政策（CSP）**：
  於 `index.html` 配置 `<meta http-equiv="Content-Security-Policy">`，鎖定 `default-src 'none'`、`script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://fonts.googleapis.com`、`style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`、`object-src 'none'`。
* **防點擊劫持（Anti-Clickjacking / Frame Busting）**：
  內聯防禦腳本強制檢測 `if (window.top !== window.self) { window.top.location = window.self.location; }`，杜絕惡意網站使用 iframe 嵌套。
* **嚴格 XSS 轉義（HTML Sanitization）**：
  自建 `escapeHtml` 函式處理所有插入 DOM 之文字，全面消毒 `&`, `<`, `>`, `"`, `'` 字元。
* **安全通訊協定白名單（URL Sanitization）**：
  封面圖與外部書籍連結經 `sanitizeUrl` 檢驗，僅允許 `http:`、`https:` 與合法 Data URI，嚴禁 `javascript:` 偽協議執行。
* **本地儲存格式檢驗（LocalStorage Validation）**：
  收藏清單字串強制以正規表達式 `^[a-zA-Z0-9_-]+$` 驗證 ID 合法性，防止透過本地儲存進行二次注入。

### 5. 專案獨立封裝與根目錄淨化
* **決策方案**：
  建立 `Notes/reading-log/` 子目錄，將所有代碼、樣式、資料庫、圖片與同步腳本收整於其中，並以獨立 Git 倉儲進行版本控制。
* **成效**：
  徹底清理 Obsidian 根目錄之散落檔案，避免不同專案資源互相干擾。

### 6. 檢索與排序演算深化為 CatalogQueryEngine 深模組（ADR-0004）
* **背景與問題**：
  原 `filters.js` 模組將「多維檢索比對」、「多維排序演算法」、「多面體維度盤點（Facet Counts）」與「DOM 輸入監聽、下拉選單數量更新、膠囊列渲染」高度偶合，缺少隔離的純運算接縫（Seam）。演算法直接自全域 DOM 選擇器讀取狀態，使得邏輯無法脫離瀏覽器環境單獨進行單元測試，且容易在 UI 微調時引發滲漏。
* **決策方案**：
  提煉純邏輯深模組 [`reading-log/js/query-engine.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/query-engine.js)，以工廠模式 `createCatalogQueryEngine(booksDatabase)` 封裝字串正規化索引、複合交集搜尋、排序矩陣與多面體盤點演算。原 [`reading-log/js/filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js) 退化為純粹的 UI 篩選適配器（Adapter），僅負責轉換 DOM 事件與條件膠囊渲染。
* **成效**：
  1. 達成 100% 脫離 DOM 之單元測試能力，涵蓋所有關鍵字、多條件與排序分支。
  2. 縮減全域介面依賴，過濾規則與統計演算集中收斂於單一模組（Locality）。
  3. 各檔案行數維持在 165 行與 303 行，符合單檔不宜過長之嚴格規範。

### 7. 封裝書目資料與持久化為 ArchiveRepository 深模組（ADR-0005）
* **背景與問題**：
  書目母體資料陣列 `booksDatabase` 與珍藏狀態 `favoriteBookIds` 暴露於全域命名空間，使得 `app.js`、`views.js` 與 `utils.js` 隨意進行線性查詢（`find()`）與手動 LocalStorage 序列化操作，資料層缺乏接縫與安全屏障。
* **決策方案**：
  構建深模組 [`reading-log/js/archive-repository.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/archive-repository.js)，作為全館書目與系列專題的單一真實來源（Single Source of Truth）。內部封裝 O(1) 雜湊查找索引、LocalStorage 珍藏狀態安全過濾防禦，並對外提供窄化介面（`getBook`, `toggleFavorite`, `isFavorite`, `query`, `getFacetCounts`）。
* **成效**：
  1. 拔除散落各處的全域集合修改與儲存讀寫，集中資料防禦與驗證局部性（Locality）。
  2. 呼叫端統一對接單一資料門戶，消除跨模組狀態滲漏。
  3. 檔案行數控制於 209 行，各模組職責邊界清晰。

### 8. 圖表模組解耦為純幾何 SvgChartEngine 深模組（ADR-0006）
* **背景與問題**：
  原 `charts.js` 模組將「書目資料統計聚合（遍歷計算各年度/分類冊數）」與「SVG 幾何路徑運算」混合，直接依賴全域 `booksDatabase` 與 `categoriesDef`。一旦資料架構或全域常數稍有變動即引發未捕獲例外，中斷圖表生成。
* **決策方案**：
  重構 [`reading-log/js/charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js) 為三層深模組：
  1. 底層：純幾何字串生成函式（`generateTrendChartSvg`, `generateDonutChartSvg`），100% 脫離 DOM 與全域資料模型。
  2. 中層：DOM 掛載與互動事件適配器（`mountTrendChart`, `mountDonutChart`）。
  3. 頂層：藏書閣業務視覺適配器（`renderReadingTrendChart`, `renderCategoryDonutChart`），向後相容對接 `ArchiveRepository`。
* **成效**：
  1. 幾何座標與三角函數演算法具備獨立單元測試性，不依賴任何外部資料庫。
  2. 圖表模組純化為純粹視覺適配器，徹底杜絕資料結構異常導致的繪圖崩潰。
  3. 檔案行數維持於 330 行，符合單檔精簡約束。

#### ADR-0007: Code Review 瑕疵收斂與向後相容性修復
* **背景與問題**：
  經由雙軸程式碼審查（Standards 與 Spec），發現以下結構與相容性缺陷：
  1. `ArchiveRepository` 預設 LocalStorage 鍵名變更為 `'favoriteBookIds'`，與原系統規範 `'lib_reading_favs'` 不符，導致既有珍藏遺失。
  2. `views.js` 與 `app.js` 仍殘留對全域 `booksDatabase` 的直接遍歷與線性搜尋，違背單一真實來源原則。
  3. `views.js` 與 `charts.js` 出現學門清單容錯重複邏輯；`query-engine.js` 包含冗餘之 `getById` 與 `getAllBooks`（Speculative Generality）。
  4. 多關鍵字檢索註解誤植為「聯集比對」，但程式碼實為交集比對（AND）。
* **決策**：
  1. 將 `ArchiveRepository` 預設鍵名修正為 `'lib_reading_favs'`，並內建平滑遷移回退機制，相容讀取舊鍵並無縫轉存。
  2. 於 `utils.js` 封裝共用輔助函式 `getActiveCategories()`，並讓 `getSafeFavoriteIds()` 優先委託 `ArchiveRepository`。
  3. 全面收斂 `views.js` 與 `app.js`，將學門統計、系列查找與引文複製改由 `archiveRepository.getFacetCounts()`、`archiveRepository.getAll()` 與 `archiveRepository.getById()` 取得。
  4. 移除 `queryEngine` 冗餘的 `byIdIndex` 與實體提取介面，純化為純運算引擎；修正多詞交集比對註解。
* **成效**：
  1. 解決珍藏書目讀取相容性中斷問題，舊資料 100% 完整保留並自動遷移。
  2. 徹底消滅全域集合直讀，嚴格貫徹單一真實來源。
  3. 消滅重複邏輯與過度設計，全數通過 WebKit JavaScriptCore 單元測試。

#### ADR-0008: Tailwind CSS 預編譯評估與暫緩決策
* **背景與問題**：
  [`reading-log/index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L30) 目前於執行期載入 `tailwindcss.min.js`，需評估是否改採本地預編譯靜態 CSS 以提升首屏載入效能。
* **評估結果**：
  經查本地開發環境未安裝 Node.js、`npm`、`tailwindcss`、`bun` 或 `deno`，且專案無 `package.json`；本專案定位為零建置工具鏈之雙環境（GitHub Pages 與本地 `file://` 離線開啟）應用，若以手工複製 CSS 替代極易引發樣式漂移。
* **決策**：
  1. 立即於 `index.html` `<head>` 加入 `<link rel="preconnect" href="https://www.gstatic.com" crossorigin>` 以縮短預連線延遲。
  2. 現階段暫緩手動預編譯，維持零建置工具鏈之離線相容性；待後續實作第七節 GitHub Actions 工作流（`.github/workflows/deploy.yml`）時，統一於 CI 管線產出精簡 `css/tailwind.min.css` 並同步收緊 CSP。

---

## 三、 已完成模組清單

| 模組名稱 | 檔案路徑 | 行數 | 核心職責與實現細節 |
| :--- | :--- | :--- | :--- |
| **頁面骨架層** | [`reading-log/index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html) | 668 | 1. 部署嚴格 CSP 與 Frame Busting 防禦腳本。<br>2. 語意化容器：抽屜卡台、原木書架、系列展架、數據牌匾、條件膠囊、Toast 通知、SVG 走勢圖、甜甜圈圖與快捷指南。<br>3. 典藏書目借閱憑證彈窗（支援連貫翻閱按鈕）與無障礙宣告。 |
| **樣式質感層** | [`reading-log/css/style.css`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/css/style.css) | 277 | 1. 古典圖書館視覺樣式、胡桃木紋材質、羊皮紙底色與黃銅金屬銘牌。<br>2. 物理書架演算樣式：抽出懸停微互動（`translateY(-24px) scale(1.03) rotate(-1deg)`）、原木層板倒角與深層縱深陰影。<br>3. 封面流光骨架屏（Shimmer）、典藏精裝燙金封面降級樣式與純 SVG 圖表微互動樣式（`.donut-segment`、`.trend-line`）。 |
| **靜態資料層** | [`reading-log/js/books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js) | 1,336 | 1. 包含由同步工具自 Markdown 解析導出的完整書籍資料陣列 `booksDatabase`（共 92 冊）。<br>2. 定義成套系列叢書資料結構 `seriesDatabase`。 |
| **工具資安層** | [`reading-log/js/utils.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/utils.js) | 202 | 1. 定義館藏十大學科分類標準常數（`categoriesDef`）與書脊色彩對照表。<br>2. 嚴格 XSS 轉義（`escapeHtml`）與 URL 協定消毒（`sanitizeUrl`）。<br>3. LocalStorage 安全讀寫與格式驗證。<br>4. 全域浮動通知控制器（`showToast`）。<br>5. 典藏精裝燙金封面佔位符動態生成器（`generateCoverFallbackHtml`）與破圖降級處理（`handleCoverError`）。 |
| **檢索引擎層** | [`reading-log/js/query-engine.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/query-engine.js) | 165 | 1. 純邏輯深模組（`createCatalogQueryEngine`），徹底脫離 DOM 依賴。<br>2. 內部建置 O(1) 索引與正規化檢索語料快取，支援多詞空白切分交集搜尋。<br>3. 封裝複合維度篩選（年度、學門、系列、狀態、珍藏）與多維度排序矩陣。<br>4. 提供 `getFacetCounts()` 結構化盤點演算。 |
| **典藏儲存庫** | [`reading-log/js/archive-repository.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/archive-repository.js) | 209 | 1. 全館書目與系列專題單一真實來源深模組（`createArchiveRepository`）。<br>2. 封裝 O(1) 雜湊查找索引（`getBook`, `getBookByCallNo`）。<br>3. 封裝珍藏狀態 LocalStorage 安全序列化與防禦（`toggleFavorite`, `isFavorite`）。<br>4. 統一資料查詢門戶，委託檢索引擎執行查詢。 |
| **篩選適配層** | [`reading-log/js/filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js) | 303 | 1. DOM 篩選適配器：將輸入事件轉發至 `ArchiveRepository`（`getFilteredBooks`）。<br>2. 動態生效條件膠囊生成與個別撤銷（`renderActiveFilterPills`）。<br>3. 下拉選單冊數即時盤點與條件重設（`resetAllFilters`、`updateFilterCounts`）。 |
| **書架排架層** | [`reading-log/js/bookshelf.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/bookshelf.js) | 120 | 1. 原木書架年度層板渲染（`renderBookshelves`）。<br>2. 書脊學科色彩映射、系列齊高（`seriesHeights`）、漫畫低矮與繪本輕薄厚度計算。 |
| **視覺圖表層** | [`reading-log/js/charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js) | 331 | 1. 純幾何 SVG 渲染深模組（`SvgChartEngine`），無 DOM 依賴。<br>2. 封裝三次貝茲曲線平滑化、高對比琥珀流動漸層與無遮蔽座標分層（`generateTrendChartSvg`）。<br>3. 封裝三角函數極座標扇面弧線與防塌陷樣式（`generateDonutChartSvg`）。<br>4. 頂層向後相容業務適配器（`renderReadingTrendChart`, `renderCategoryDonutChart`）。 |
| **視角渲染層** | [`reading-log/js/views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js) | 417 | 1. 索書卡目錄渲染（`renderCardCatalog`），整合流光載入與優雅降級。<br>2. 統計年報分析渲染（`renderStats`，調用趨勢圖、甜甜圈圖與分類長條清單）。<br>3. 成套系列專題展架渲染（`renderSeries`）。<br>4. 書目借閱憑證彈窗控制（`openBookModal`、`closeModal`、`updateModalFavBtnState`）。 |
| **快捷導覽層** | [`reading-log/js/shortcuts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/shortcuts.js) | 210 | 1. 全域鍵盤監聽（`/` 檢索、`Esc` 關閉、`1~4` 切換視角、`?` 說明面板）。<br>2. 借閱憑證連貫翻閱控制器（`←/→`、`J/K` 翻閱、`F` 珍藏、`C` 引文）。<br>3. 行動端篩選面板折疊與捲動自動收合控制。 |
| **核心控制層** | [`reading-log/js/app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js) | 201 | 1. 全域狀態管理與 DOM 元素快取。<br>2. 視角切換狀態機（`setView`）。<br>3. 珍藏標記切換（`toggleFavorite`）、館員隨機薦讀、清單匯出。<br>4. 生命週期啟動與各視角預渲染熱機。 |
| **領域術語表** | [`reading-log/GLOSSARY.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/GLOSSARY.md) | 80 | 記錄典藏書目、檢索條件矩陣、多面體盤點、典藏儲存庫、檢索引擎與純幾何圖表引擎之領域語境。 |
| **自動同步器** | [`reading-log/sync.py`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/sync.py) | 369 | 1. 正則解析 [`Notes/Reading log.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/Reading%20log.md) 之清單語法與 Frontmatter。<br>2. 欄位正規化並自動覆蓋寫入 `js/books-data.js`。<br>3. 整合 Git 變更偵測與自動提交命令。 |
| **中文說明書** | [`reading-log/README.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/README.md) | 144 | 完整繁體中文專案手冊，涵蓋系統架構、視覺規範、安全指南、維護流程與檔案結構。 |

---

## 四、 檔案變更歷程與清單

### 1. 新增與重構檔案
* [`reading-log/index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html)：新增排序選單、快捷鍵徽章、彈窗翻閱群、快捷指南彈窗，以及純 SVG 趨勢圖與甜甜圈圖容器。
* [`reading-log/css/style.css`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/css/style.css)：新增書脊抽取動態、原木層板深度、Shimmer、精裝佔位符與純 SVG 圖表微互動樣式。
* [`reading-log/js/charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js)：獨立純 SVG 視覺化圖表模組，封裝年度趨勢走勢圖與十大學門甜甜圈環形圖演算法。
* [`reading-log/js/utils.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/utils.js)：拆分通用資安與提示模組，封裝精裝封面生成器與圖片錯誤優雅降級。
* [`reading-log/js/bookshelf.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/bookshelf.js)：拆分原木書架排架運算與動態標籤生成。
* [`reading-log/js/views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js)：拆分三大視角（卡片、統計、系列）與彈窗控制，調用 SVG 圖表。
* [`reading-log/js/filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js)：獨立多維檢索、條件過濾、排序演算法與生效膠囊控制器。
* [`reading-log/js/shortcuts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/shortcuts.js)：獨立全域鍵盤快捷鍵、彈窗連貫翻閱與行動端面板控制。
* [`reading-log/js/app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js)：收斂為主控制器，精簡至 194 行。
* [`reading-log/js/books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js)：純資料陣列，由同步腳本自動維護。
* [`reading-log/js/books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js)：純資料陣列，由同步腳本自動維護。
* [`reading-log/js/books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js)：純資料陣列，由同步腳本自動維護。
* [`reading-log/sync.py`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/sync.py)：修改來源檔案讀取路徑指向 `../Reading log.md`，輸出路徑指向 `./js/books-data.js`。
* [`reading-log/README.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/README.md)：新建完整專案繁體中文說明文件。
* [`reading-log/favicon.svg`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/favicon.svg) 與 [`reading-log/favicon.ico`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/favicon.ico)：圖示收整於專案內部。

### 2. 根目錄清除項目
為維持 Obsidian 筆記庫純淨，已自 `Notes/` 根目錄安全移除以下散落檔案：
* `Notes/reading_log_library.html`（舊單體 HTML）
* `Notes/index.html`（舊單體入口）
* `Notes/favicon.svg`（移入 `reading-log/`）
* `Notes/css/` 目錄（移入 `reading-log/css/`）
* `Notes/js/` 目錄（移入 `reading-log/js/`）

### 3. 重要故障排查與修復記錄
* **問題回報一**：館藏十大學科分類典藏佔比與分析內容沒有顯示出來。
  * **狀態（Status）**：已徹底排查並修復，學科佔比甜甜圈圖、環心資訊與細項長條清單已全數正常渲染。
  * **原因（Root Cause）**：在 `renderStats()` 函式執行時，子模組 `renderCategoryDonutChart` 與清單長條渲染直接讀取常數 `categoriesDef`。然而該變數未在資料庫或工具層中宣告，引發瀏覽器拋出 `ReferenceError: categoriesDef is not defined`，造成整段 JavaScript 呼叫鏈中斷，致使 SVG 甜甜圈圖與右側長條清單皆無法生成。
  * **解法（Suggested Fix）**：
    1. 於 [`reading-log/js/utils.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/utils.js) 定義館藏十大學科分類標準陣列 `categoriesDef`。
    2. 於 [`reading-log/js/charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js) 與 [`reading-log/js/views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js) 導入防禦性回退機制（`activeCategories`），優先使用 `categoriesDef`，若未定義則自動自 `categorySpineColors` 鍵值即時映射，確保永不拋出例外中斷執行。
    3. 於 `renderStats()` 同步更新 `statsCategoryTotalBadge` 總量動態標籤。

* **問題回報二**：歷年閱讀走勢曲線未顯示、文字不需顯示「(純 SVG 原生繪製)」、學科佔比仍未見圖表。
  * **狀態（Status）**：已徹底排查並修復，標題冗餘文字已移除，走勢曲線、歷史巔峰徽章、甜甜圈圖與環心文字已無延遲完整呈現。
  * **原因（Root Cause）**：
    1. `index.html` 走勢圖標題帶有未精簡之括號備註字樣。
    2. 走勢圖的「歷史巔峰」徽章與「38 冊」數值文字在同一垂直高度座標產生層疊遮蔽；且曲線線條與漸層使用極淺金色，在米白底羊皮紙背景上對比度過低。
    3. SVG 容器未設定固定或最小尺寸（`min-height` 與 `aspect-ratio`），在 WebKit / Safari 核心的 Flexbox 排版中易發生高度塌陷為 0px 的問題；且原本甜甜圈包含的 `<feDropShadow>` 濾鏡在特定版本核心中導致圖元隱形。
    4. 統計年報視角原本僅在點擊切換時才延遲渲染，初次載入未預熱 DOM。
  * **解法（Suggested Fix）**：
    1. 移除 `index.html` 中的「 (純 SVG 原生繪製)」字串。
    2. 調整 `charts.js` 中 `renderReadingTrendChart` 垂直排版座標，將「歷史巔峰」紅色膠囊標籤移至最頂端（`p.y - 37`），數值置於其下（`p.y - 10`），走勢曲線提高對比至深琥珀金（`#8a5726`）與半透明漸層。
    3. 於 `donutChartSvgContainer` 與 `readingTrendChartContainer` 加入明確最小高度與 `aspect-ratio: 1/1` 防塌陷宣告；移除脆弱的 SVG 陰影濾鏡改以標準描邊呈現。
    4. 於 [`reading-log/js/app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js) 初始化階段預先執行 `renderStats()` 與 `renderSeries()`，達成 0 延遲即時呈現。

---

## 五、 維護作業流程（Runbook）

### 1. 更新筆記書籍資料
1. 開啟 Obsidian 編輯 [`Notes/Reading log.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/Reading%20log.md)，依標準格式新增或調整書籍清單。
2. 開啟終端機進入專案目錄：
   ```bash
   cd "/Users/ckchang/Library/Mobile Documents/iCloud~md~obsidian/Documents/Notes/reading-log"
   ```
3. 執行同步腳本進行 Markdown 解析與資料更新：
   ```bash
   python3 sync.py
   ```
4. 驗證終端機輸出解析書籍數量（確認無解析錯誤）。

### 2. 部署至 GitHub Pages（每次調整強制同步、版本紀錄與雙重驗證規範）
1. 推送前本地驗證：執行自動化單元／整合測試（`jsc` / Python），並啟動本地伺服器進行瀏覽器實地操作與跨斷點排版驗證。
2. 更新版本紀錄與交接文件：於 [`reading-log/CHANGELOG.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/CHANGELOG.md) 新增對應版本條目與變更摘要，並於本文件更新「最後更新時間」與待辦勾選狀態。
3. 依語意化版本（SemVer：`vX.Y.Z`）遞增版本號：
   * Bug 修復或微調：遞增 `PATCH`（例如 `v1.0.1`）。
   * 新增相容功能：遞增 `MINOR`（例如 `v1.1.0`）。
   * 重大架構或破壞性變更：遞增 `MAJOR`（例如 `v2.0.0`）。
4. 提交變更、建立 Annotated Tag 並推播至遠端倉儲：
   ```bash
   git status
   git add .
   git commit -m "<type>(<scope>): <summary>"
   git tag -a vX.Y.Z -m "vX.Y.Z: <版本摘要>"
   git push origin main vX.Y.Z
   ```
5. 部署後線上實測（強制）：推送至 `origin/main` 後，必須實地以瀏覽器開啟線上網頁 `https://chunkai-13.github.io/reading-log/`，確認 HTTP 200、Console 零錯誤、跨裝置排版正常，且本次版本所有新增與修復功能皆已完整上線運作。

### 3. 版本歷程摘要
完整變更細節請參閱 [`reading-log/CHANGELOG.md`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/CHANGELOG.md)：
* **`v1.2.0`（2026-11-27）**：完成檢索與篩選維度擴充（新增雙向年度區間滑桿並預留 `publishYear` 支援、`CatalogQueryEngine` 衍生 22 項標準化主題標籤與多標籤聯集 `OR` / 交集 `AND` 切換、`#advancedFilterPanel` 可折疊進階篩選面板、跨維度 `byTag` 盤點與 `sync.py` `#標籤`／出版年解析支援）。
* **`v1.1.0`（2026-11-26）**：完成 5 項體驗、無障礙與效能加強（補齊 ARIA 語意、`role="dialog"`、Focus Trap 與背景捲動鎖定、書脊與卡片鍵盤 `Enter`/空白鍵操作、單冊導覽停用與珍藏狀態集中管理、行動版虛擬鍵盤捲動收合保護、180 ms 搜尋防抖與 IME 組字處理、書架全空引導 CTA、`prefers-reduced-motion` 支援、`preconnect` 預連線及 ADR-0008 評估）。
* **`v1.0.2`（2026-11-26）**：修復 10 項顯示與 UI / RWD Bug（含 1280px 與 375px 導覽列排版、375px `bookModal` 控制鈕不遮蓋英文副標、主標題不折行、書架冊數動態同步、跨維度下拉與看板統計動態化、手機端趨勢圖 `min-w-[480px]` 可捲動、卡片索書號完整呈現與破圖降級移除 `.cover-shimmer`）。
* **`v1.0.1`（2026-11-26）**：修復 10 項操作與功能 Bug（含視角四與引文複製 `ArchiveRepository` 介面錯誤、`PAGES_DESC` 移除、系列年度交集、視角切換回饋、`bookModal` 快捷鍵隔離、剪貼簿降級、SVG 趨勢圖動態節點、0 冊匯出防護、事件委派與圖表 XSS 跳脫）。
* **`v1.0.0`（2026-11-13）**：基準版本（`d9ae76a`），完成模組化拆分、三大深模組架構重構與前端資安防禦部署。

---

## 六、 待辦事項與未來功能規劃（Backlog）

### 1. 操作與功能 Bug 修復（2026-11-26 全站查驗）
* [x] **[Critical] 修復 `repo.getAll()` 方法不存在導致視角四空白並中斷初始化**：[`views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js#L222) 第 222 行 `getSeriesCover()` 誤呼叫 `repo.getAll()`，導致首頁啟動（[`app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js#L199-L202)）及切換視角四時拋出 `TypeError` 且中斷 `updateMobileFilterBadge()`；應改為呼叫 [`archive-repository.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/archive-repository.js#L91-L205) 匯出之 `repo.getAllBooks()`。
* [x] **[Critical] 修復 `repo.getById()` 方法不存在導致「複製引文」與快捷鍵 `C` 失效**：[`app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js#L152) 第 152 行 `copyCitation()` 誤呼叫 `repo.getById(numericId)`，導致按鈕與快捷鍵 `C` 拋出 `TypeError`；應改為呼叫 [`archive-repository.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/archive-repository.js#L76-L205) 匯出之 `repo.getBook(numericId)`。
* [x] **[High] 修復 `PAGES_DESC` 排序依賴不存在的 `pages` 欄位**：[`books-data.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/books-data.js) 全數 92 冊均無 `pages` 欄位，致使 [`query-engine.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/query-engine.js#L77-L81) 退化為預設排序且 [`views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js#L121) 頁數標籤不顯示；應補齊 `pages` 數值，或移除 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L195) 與 `query-engine.js` 之 `PAGES_DESC` 選項。
* [x] **[Medium] 修復選取系列時靜默清除年度條件的不對稱行為**：移除 [`filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js#L204-L212) 第 206 至 208 行於 `seriesFilter` 變更時強制重設 `yearFilter.value = 'ALL'` 之邏輯，使「年度 + 系列」交集行為一致。
* [x] **[Medium] 補強停留在視角三或視角四時操作頂部篩選與重設之回饋**：於 [`filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js#L157-L218) 統一由 `triggerFilterUpdate()` 處理各篩選與重設事件，並於處於 `#statsView` 或 `#seriesView` 時自動切回卡片視角或顯示引導提示。
* [x] **[Medium] 防止 `bookModal` 開啟時按 `?` 疊加開啟 `shortcutsModal`**：於 [`shortcuts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/shortcuts.js#L76-L108) 之 `isBookModalOpen` 區塊攔截 `?` 鍵，或於開啟指南彈窗前確認無其他彈窗開啟。
* [x] **[Medium] 補齊剪貼簿寫入環境檢查與降級機制**：抽取 [`app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js#L155-L176) 共用複製函式，於不支援 `navigator.clipboard.writeText`（如 `file://` 環境）時降級採用隱藏 `<textarea>` 搭配 `document.execCommand('copy')`。
* [x] **[Medium] 移除 SVG 趨勢圖 3 節點上限與空年度硬編碼回退**：修改 [`charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js#L49-L62) 依點陣列長度動態串接貝茲路徑，並移除第 261 至 263 行之 `|| 32`、`|| 38`、`|| 22` 硬編碼預設數字。
* [x] **[Low] 空結果狀態（0 冊）禁止執行無效匯出**：於 [`app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js#L169-L182) 檢查 `list.length === 0`，提早返回並提示「當前篩選結果為 0 冊，無書目可匯出」。
* [x] **[Low] 消除 Inline `onclick` 字串拼接與未跳脫圖表標籤**：將 [`views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js#L196-L308) 改用 `data-*` 屬性搭配事件委派，並對 [`charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js#L171-L235) 之標籤補上 `escapeHtml()`。

### 2. 顯示與 UI / RWD Bug 修復（2026-11-26 全站查驗）
* [x] **[High] 修復桌面 1280px 導覽列右側「十大系列專題」分頁裁切**：於 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L103-L137) 為 `#filterControlsWrapper` 補上 `lg:flex min-w-0`，或改為 `xl:flex-row` 才單列並排，避免在 1024px 至 1280px 區間與視角切換器互相擠壓溢出。
* [x] **[High] 修復手機 375px `bookModal` 控制鈕遮蓋英文副標**：於 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L476-L493) 為行動版標題容器補上 `pt-10 sm:pt-0`，或將右上角 `‹`、`›`、`✕` 改為正常流頂部右對齊列，避免覆蓋 `SPECIAL COLLECTION ARCHIVE`。
* [x] **[High] 修復手機 375px 導覽列 `#mainNav` 首列並排水平溢出**：於 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L106-L134) 精簡行動版「檢索與篩選」文案或縮小按鈕內距 `px-1.5`，並為外層補上 `flex-wrap` 消除水平捲軸。
* [x] **[Medium] 同步視角二篩選後三座書架標題「共 XX 冊」並處理空架**：將 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L269-L300) 書架標題冊數改為動態 `<span>`，並於 [`bookshelf.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/bookshelf.js#L117-L119) 即時更新篩選後冊數。
* [x] **[Medium] 聯動下拉選單括號冊數與動態化頁內硬編碼統計**：由 `ArchiveRepository.getFacetCounts()` 統一驅動 [`filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js#L234-L303)、`statusFilter`（[`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L184-L188)）以及頂部牌匾、視角三、視角四靜態數字（[`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L74-L96)）。
* [x] **[Medium] 改善手機 375px 歷年走勢圖 SVG 縮放字級過小問題**：為 [`charts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/charts.js#L20-L21) 外層容器加上 `overflow-x-auto` 與 `min-w-[480px]`，或針對窄螢幕放大字級與調整 `viewBox`。
* [x] **[Medium] 修復頂部匾額主標題「靜謐藏書閣」在 375px 與 768px 斷字折行**：於 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L44-L47) 之 `<h1>` 補上 `flex-wrap`，並於主標 `<span>` 補上 `whitespace-nowrap`。
* [x] **[Medium] 補強 `bookModal` 375px 底部按鈕列折行與長書名斷行保護**：於 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L523-L557) 第 557 行按鈕群組容器補上 `flex-wrap`，第 523 行 `#modalTitle` 補上 `break-words`。
* [x] **[Low] 修正視角一卡片索書號於窄寬度遭截斷**：將 [`views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js#L73-L77) 索書號容器改為 `flex-wrap` 以完整呈現索書號。
* [x] **[Low] 封面破圖降級後移除流光骨架動畫類別 `.cover-shimmer`**：於 [`utils.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/utils.js#L209-L213) `if (container)` 內補上 `container.classList.remove('cover-shimmer')`。

### 3. 體驗、無障礙與效能加強項目（2026-11-26 全站查驗）
* [x] **無障礙（a11y）與鍵盤操作補全**：為 [`bookshelf.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/bookshelf.js#L84-L90) 書脊與 [`views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js#L48-L91) 封面、書名點擊區補上 `Enter` 與空白鍵觸發及語意屬性；為 [`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L472-L574) `#bookModal` 與 `#shortcutsModal` 補上 `role="dialog"`、`aria-modal="true"`、Focus Trap 及開啟時鎖定背景捲動；為 `#filteredCount`（[`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L228)）補上 `aria-live="polite"`，並補齊表單與純圖示按鈕之 `aria-label`、`aria-pressed`。
* [x] **單冊邊界防呆與珍藏按鈕狀態集中管理**：於 [`views.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/views.js#L326-L404) 在篩選僅剩 1 冊或 0 冊時停用 `#modalPrevBtn` 與 `#modalNextBtn` 並給予視覺降階；統一封裝 `onlyShowFavorites`（[`app.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/app.js#L8)）與 `btnFavOnly` 樣式切換邏輯。
* [x] **行動版虛擬鍵盤捲動收合保護**：於 [`shortcuts.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/shortcuts.js#L194-L200) 捲動自動收合檢索面板前，檢查 `document.activeElement` 是否位於 `#filterControlsWrapper` 內，避免輸入關鍵字時誤收合面板。
* [x] **搜尋防抖與輸入法（IME）組字處理**：於 [`filters.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/filters.js#L186-L191) 為 `searchInput` 加入 150 至 250 ms 防抖（debounce）並監聽 `compositionstart` 與 `compositionend`。
* [x] **空狀態引導、載入效能與動畫偏好**：於 [`bookshelf.js`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/js/bookshelf.js#L7-L23) 三座書架皆無符合書目時提供「重設所有條件」按鈕；於 [`css/style.css`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/css/style.css#L185-L194) 支援 `@media (prefers-reduced-motion: reduce)`；評估預編譯 Tailwind CSS 取代執行期 CDN JIT 腳本（[`index.html`](file:///Users/ckchang/Library/Mobile%20Documents/iCloud~md~obsidian/Documents/Notes/reading-log/index.html#L29)）。

### 4. 檢索與篩選維度擴充
* [x] **出版年份區間滑桿**：支援依據書籍出版年代區間進行雙向範圍篩選（已實作雙向年度區間滑桿並於引擎預留 `publishYear` 欄位與 `sync.py` 解析支援）。
* [x] **標籤多選聯集/交集切換**：提供多標籤勾選面板，支援「同時具備」或「符合任一」標籤之條件篩選（自動衍生標準化主題標籤並支援 `sync.py` 顯式 `#標籤` 擴充）。

### 5. 閱讀數據視覺化圖表
* [ ] **年度閱讀趨勢儀表板**：整合輕量化圖表庫（如 Chart.js 或純 SVG 折線圖），呈現各月份完讀冊數。
* [ ] **學門分佈甜甜圈圖**：以圖形化視覺呈現十大分類佔比，強化藏書分析趣味性。

### 6. 主題視覺客製化
* [ ] **典藏館配色切換**：支援「深色胡桃木（現行預設）」、「晨曦羊皮紙（明亮模式）」與「深夜檔案室」三種古典館藏主題風格。

### 7. 自動化發布管線
* [ ] **GitHub Actions 工作流**：建立 `.github/workflows/deploy.yml`，於偵測到筆記庫更新時自動觸發建置與部署。
