/**
 * 靜謐藏書閣 (Private Library Archive) - 主應用控制器
 * 包含：全域狀態定義、視角導覽狀態機、珍藏與薦讀業務行為、生命週期啟動
 */

// 全域狀態管理 (珍藏狀態全面委託 ArchiveRepository 深模組)
let currentActiveBook = null;
let onlyShowFavorites = false;

// DOM 元素引用快取
const searchInput = document.getElementById('searchInput');
const yearFilter = document.getElementById('yearFilter');
const categoryFilter = document.getElementById('categoryFilter');
const seriesFilter = document.getElementById('seriesFilter');
const statusFilter = document.getElementById('statusFilter');
const sortFilter = document.getElementById('sortFilter');

const btnFavOnly = document.getElementById('btnFavOnly');
const btnResetFilter = document.getElementById('btnResetFilter');
const filteredCount = document.getElementById('filteredCount');
const favCountSpan = document.getElementById('favCount');
const favIcon = document.getElementById('favIcon');
const activeFilterTags = document.getElementById('activeFilterTags');

const cardCatalogView = document.getElementById('cardCatalogView');
const bookshelfView = document.getElementById('bookshelfView');
const statsView = document.getElementById('statsView');
const seriesView = document.getElementById('seriesView');

const viewCardBtn = document.getElementById('viewCardBtn');
const viewShelfBtn = document.getElementById('viewShelfBtn');
const viewStatsBtn = document.getElementById('viewStatsBtn');
const viewSeriesBtn = document.getElementById('viewSeriesBtn');

const bookModal = document.getElementById('bookModal');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const btnRandomPick = document.getElementById('btnRandomPick');
const btnExportList = document.getElementById('btnExportList');
const modalFavBtn = document.getElementById('modalFavBtn');
const modalCopyCitationBtn = document.getElementById('modalCopyCitationBtn');

// 視角切換控制狀態機
function setView(viewName, options = {}) {
  if (cardCatalogView) cardCatalogView.classList.add('hidden');
  if (bookshelfView) bookshelfView.classList.add('hidden');
  if (statsView) statsView.classList.add('hidden');
  if (seriesView) seriesView.classList.add('hidden');

  const inactiveBtnClass = "px-1.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs rounded transition flex items-center gap-1 sm:gap-1.5 text-[#a88d72] hover:text-[#f5ebd7]";
  const activeBtnClass = "px-1.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs rounded transition flex items-center gap-1 sm:gap-1.5 bg-[#4a2e1b] text-[#f5ebd7] font-medium shadow";

  if (viewCardBtn) {
    viewCardBtn.className = inactiveBtnClass;
    viewCardBtn.setAttribute('aria-pressed', 'false');
  }
  if (viewShelfBtn) {
    viewShelfBtn.className = inactiveBtnClass;
    viewShelfBtn.setAttribute('aria-pressed', 'false');
  }
  if (viewStatsBtn) {
    viewStatsBtn.className = inactiveBtnClass;
    viewStatsBtn.setAttribute('aria-pressed', 'false');
  }
  if (viewSeriesBtn) {
    viewSeriesBtn.className = inactiveBtnClass;
    viewSeriesBtn.setAttribute('aria-pressed', 'false');
  }

  if (viewName === 'card') {
    if (cardCatalogView) cardCatalogView.classList.remove('hidden');
    if (viewCardBtn) {
      viewCardBtn.className = activeBtnClass;
      viewCardBtn.setAttribute('aria-pressed', 'true');
    }
    renderCardCatalog();
  } else if (viewName === 'shelf') {
    if (bookshelfView) bookshelfView.classList.remove('hidden');
    if (viewShelfBtn) {
      viewShelfBtn.className = activeBtnClass;
      viewShelfBtn.setAttribute('aria-pressed', 'true');
    }
    renderBookshelves();
  } else if (viewName === 'stats') {
    if (statsView) statsView.classList.remove('hidden');
    if (viewStatsBtn) {
      viewStatsBtn.className = activeBtnClass;
      viewStatsBtn.setAttribute('aria-pressed', 'true');
    }
    renderStats();
  } else if (viewName === 'series') {
    if (seriesView) seriesView.classList.remove('hidden');
    if (viewSeriesBtn) {
      viewSeriesBtn.className = activeBtnClass;
      viewSeriesBtn.setAttribute('aria-pressed', 'true');
    }
    renderSeries();
  }

  // 切換視角時若在行動版，自動收合選單（除非明確保留行動版篩選狀態）
  if (!options.preserveMobileFilter && typeof setMobileFilterState === 'function') {
    setMobileFilterState(false);
  }
}

if (viewCardBtn) viewCardBtn.addEventListener('click', () => setView('card'));
if (viewShelfBtn) viewShelfBtn.addEventListener('click', () => setView('shelf'));
if (viewStatsBtn) viewStatsBtn.addEventListener('click', () => setView('stats'));
if (viewSeriesBtn) viewSeriesBtn.addEventListener('click', () => setView('series'));

// 收藏書目邏輯 (透過 ArchiveRepository 深模組持久化)
function toggleFavorite(bookId) {
  const numericId = Number(bookId);
  if (!Number.isInteger(numericId) || numericId <= 0) return;

  const repo = window.archiveRepository;
  const book = repo ? repo.getBook(numericId) : (typeof booksDatabase !== 'undefined' ? booksDatabase.find(b => b.id === numericId) : null);
  const bookTitle = book ? `《${book.title}》` : '此書目';

  if (repo) {
    const res = repo.toggleFavorite(numericId);
    if (res.isFavorite) {
      showToast(`已將 ${bookTitle} 收入珍藏典藏`, 'success');
    } else {
      showToast(`已將 ${bookTitle} 自珍藏名單移除`, 'info');
    }
    if (favCountSpan) favCountSpan.textContent = res.count;
  }

  renderCardCatalog();
  if (bookshelfView && !bookshelfView.classList.contains('hidden')) renderBookshelves();
  if (currentActiveBook && currentActiveBook.id === numericId) {
    updateModalFavBtnState();
    if (typeof updateModalNavButtonsState === 'function') updateModalNavButtonsState();
  }
}

if (modalFavBtn) {
  modalFavBtn.addEventListener('click', () => {
    if (currentActiveBook) toggleFavorite(currentActiveBook.id);
  });
}

// 集中式僅顯示珍藏狀態控制
function setOnlyShowFavorites(nextState, options = {}) {
  onlyShowFavorites = Boolean(nextState);
  if (btnFavOnly) {
    btnFavOnly.setAttribute('aria-pressed', onlyShowFavorites ? 'true' : 'false');
    btnFavOnly.className = onlyShowFavorites
      ? "px-2.5 py-1.5 bg-[#6b4528] text-[#fbf6ed] border border-[#a87449] rounded text-xs font-sans-ui flex items-center gap-1.5 shadow"
      : "px-2.5 py-1.5 bg-[#170e08] hover:bg-[#311f14] border border-[#5a3a24] text-[#f2e6cf] rounded text-xs font-sans-ui flex items-center gap-1.5 shadow-sm";
  }
  if (favIcon) {
    favIcon.className = onlyShowFavorites
      ? "w-3.5 h-3.5 text-[#ffd17d] fill-current"
      : "w-3.5 h-3.5 text-[#8a6f52]";
  }
  if (!options.silentToast && onlyShowFavorites && typeof showToast === 'function') {
    showToast('已切換為僅顯示珍藏書目', 'info');
  }
  if (!options.skipUpdate) {
    if (typeof triggerFilterUpdate === 'function') {
      triggerFilterUpdate({ silentSwitchToast: onlyShowFavorites && !options.silentToast });
    } else {
      renderCardCatalog();
      if (bookshelfView && !bookshelfView.classList.contains('hidden')) renderBookshelves();
      if (typeof updateMobileFilterBadge === 'function') updateMobileFilterBadge();
    }
  }
}

// 只看已收藏切換
if (btnFavOnly) {
  btnFavOnly.addEventListener('click', () => {
    setOnlyShowFavorites(!onlyShowFavorites);
  });
}

// 館員隨機薦讀
if (btnRandomPick) {
  btnRandomPick.addEventListener('click', () => {
    const candidates = getFilteredBooks();
    if (candidates.length === 0) {
      showToast('當前篩選條件下無符合之書目可推薦', 'info');
      return;
    }
    const randomBook = candidates[Math.floor(Math.random() * candidates.length)];
    openBookModal(randomBook.id);
    showToast(`館員為您薦讀：《${randomBook.title}》`, 'info');
  });
}

// 剪貼簿複製共用輔助函式 (支援 navigator.clipboard 與 file:// 環境降級方案)
function fallbackCopyTextToClipboard(text) {
  return new Promise((resolve, reject) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.readOnly = true;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    try {
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const copied = document.execCommand('copy');
      if (copied) {
        resolve();
      } else {
        reject(new Error('execCommand copy failed'));
      }
    } catch (err) {
      reject(err);
    } finally {
      if (textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      } else if (document.body && typeof document.body.removeChild === 'function') {
        document.body.removeChild(textarea);
      }
    }
  });
}

function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopyTextToClipboard(text));
  }
  return fallbackCopyTextToClipboard(text);
}

// 引文複製功能 (型別安全，依循單一真實來源)
function copyCitation(bookId) {
  const numericId = Number(bookId);
  const repo = window.archiveRepository;
  const book = repo ? repo.getBook(numericId) : (typeof booksDatabase !== 'undefined' ? booksDatabase.find(b => b.id === numericId) : null);
  if (!book) return;
  const citation = `《${book.title}》（${book.author}）—— ${book.desc} [${book.category}，${book.year} 年度讀物]`;
  copyTextToClipboard(citation).then(() => {
    showToast(`已複製《${book.title}》引文至剪貼簿！`, 'success');
  }).catch(() => {
    showToast('複製失敗，請手動複製文字。', 'info');
  });
}

if (modalCopyCitationBtn) {
  modalCopyCitationBtn.addEventListener('click', () => {
    if (currentActiveBook) copyCitation(currentActiveBook.id);
  });
}

// 匯出全部篩選書目清單
if (btnExportList) {
  btnExportList.addEventListener('click', () => {
    const list = getFilteredBooks();
    if (list.length === 0) {
      showToast('當前篩選結果為 0 冊，無書目可匯出', 'info');
      return;
    }
    let text = `# 私人藏書閣：書目匯出清單 (共 ${list.length} 冊)\n\n`;
    list.forEach((b, i) => {
      text += `${i+1}. 《${b.title}》（${b.author}）- ${b.category} (${b.year}年，狀態：${b.status === 'reading' ? '閱覽中' : '已完讀'})\n   提要：${b.desc}\n\n`;
    });
    copyTextToClipboard(text).then(() => {
      showToast(`已成功匯出當前篩選之 ${list.length} 冊書目清單至剪貼簿！`, 'success');
    }).catch(() => {
      showToast('匯出失敗，請手動複製文字。', 'info');
    });
  });
}

// 彈窗關閉綁定
if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
if (bookModal) {
  bookModal.addEventListener('click', (e) => {
    if (e.target === bookModal) closeModal();
  });
}

// 應用程式初始化 (預先渲染各視角內容，杜絕延遲與未定義狀態)
if (favCountSpan && window.archiveRepository) {
  favCountSpan.textContent = window.archiveRepository.getFavoriteCount();
}
updateFilterCounts();
renderCardCatalog();
if (typeof renderStats === 'function') renderStats();
if (typeof renderSeries === 'function') renderSeries();
if (typeof updateMobileFilterBadge === 'function') {
  updateMobileFilterBadge();
}
