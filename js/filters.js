/**
 * 靜謐藏書閣 (Private Library Archive) - 多維檢索 UI 控制與條件膠囊適配器模組 (Filters UI Adapter)
 * 職責：負責將 DOM 輸入事件轉換為查詢參數物件，調用 CatalogQueryEngine，並更新視角與膠囊標籤。
 */

let searchDebounceTimer = null;
let isSearchComposing = false;
const SEARCH_DEBOUNCE_MS = 180;

const selectedTags = new Set();
let tagFilterMode = 'OR';
let yearBoundsCache = { min: 2024, max: 2026 };
let yearBoundsInitialized = false;

const [
  btnAdvancedFilters, advancedFilterBadge, advancedFilterPanel,
  yearRangeMin, yearRangeMax, yearRangeDisplay, yearRangeTrackFill,
  yearRangeMinTick, yearRangeMaxTick, selectedTagsCount,
  tagModeOrBtn, tagModeAndBtn, btnClearTags, tagFilterList
] = [
  'btnAdvancedFilters', 'advancedFilterBadge', 'advancedFilterPanel',
  'yearRangeMin', 'yearRangeMax', 'yearRangeDisplay', 'yearRangeTrackFill',
  'yearRangeMinTick', 'yearRangeMaxTick', 'selectedTagsCount',
  'tagModeOrBtn', 'tagModeAndBtn', 'btnClearTags', 'tagFilterList'
].map(id => document.getElementById(id));

function isYearRangeNarrowed() {
  return Boolean(yearRangeMin && yearRangeMax && (Number(yearRangeMin.value) > yearBoundsCache.min || Number(yearRangeMax.value) < yearBoundsCache.max));
}

function getActiveAdvancedFilterCount() {
  return (isYearRangeNarrowed() && (!yearFilter || yearFilter.value === 'ALL') ? 1 : 0) + (selectedTags.size > 0 ? 1 : 0);
}

function syncAdvancedFilterBadge() {
  const count = getActiveAdvancedFilterCount();
  if (advancedFilterBadge) {
    advancedFilterBadge.textContent = String(count);
    advancedFilterBadge.classList.toggle('hidden', count === 0);
  }
  if (btnAdvancedFilters) {
    btnAdvancedFilters.classList.toggle('border-[#c5a059]', count > 0);
    btnAdvancedFilters.classList.toggle('text-[#f8d794]', count > 0);
  }
}

function updateYearRangeVisual() {
  if (!yearRangeMin || !yearRangeMax) return;
  const minVal = Number(yearRangeMin.value), maxVal = Number(yearRangeMax.value);
  if (yearRangeDisplay) yearRangeDisplay.textContent = minVal === maxVal ? `${minVal} 年度` : `${minVal} - ${maxVal} 年度`;
  if (yearRangeTrackFill) {
    const span = yearBoundsCache.max - yearBoundsCache.min;
    yearRangeTrackFill.style.left = `${span > 0 ? ((minVal - yearBoundsCache.min) / span) * 100 : 0}%`;
    yearRangeTrackFill.style.width = `${span > 0 ? ((maxVal - minVal) / span) * 100 : 100}%`;
  }
}

function initYearRangeBounds() {
  const repo = window.archiveRepository || window.catalogEngine;
  const bounds = repo && typeof repo.getYearBounds === 'function' ? repo.getYearBounds() : null;
  const min = bounds && Number.isFinite(Number(bounds.min)) ? Number(bounds.min) : 2024;
  const max = bounds && Number.isFinite(Number(bounds.max)) ? Number(bounds.max) : 2026;
  yearBoundsCache = { min, max: Math.max(min, max) };
  if (yearRangeMin && yearRangeMax) {
    [yearRangeMin, yearRangeMax].forEach((el, idx) => {
      el.min = String(yearBoundsCache.min);
      el.max = String(yearBoundsCache.max);
      el.value = String(idx === 0 ? yearBoundsCache.min : yearBoundsCache.max);
    });
  }
  if (yearRangeMinTick) yearRangeMinTick.textContent = String(yearBoundsCache.min);
  if (yearRangeMaxTick) yearRangeMaxTick.textContent = String(yearBoundsCache.max);
  yearBoundsInitialized = true;
  updateYearRangeVisual();
}

function updateTagModeUI() {
  [['OR', tagModeOrBtn], ['AND', tagModeAndBtn]].forEach(([mode, btn]) => {
    if (!btn) return;
    const isActive = tagFilterMode === mode;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    btn.classList.toggle('bg-[#c5a059]', isActive);
    btn.classList.toggle('text-[#24160e]', isActive);
    btn.classList.toggle('font-semibold', isActive);
    btn.classList.toggle('text-[#cbb699]', !isActive);
  });
}

function renderTagFilterChips(tagCountsMap = null) {
  const repo = window.archiveRepository || window.catalogEngine;
  const allTags = repo && typeof repo.getAllTags === 'function' ? repo.getAllTags() : [];
  if (tagFilterList) {
    tagFilterList.innerHTML = allTags.map(t => {
      const isSelected = selectedTags.has(t.name);
      const count = tagCountsMap ? (tagCountsMap[t.name] || 0) : t.count;
      const checkSvg = isSelected ? '<svg class="w-3 h-3 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>' : '';
      const cls = isSelected ? 'tag-chip tag-chip-active bg-[#c5a059] text-[#24160e] border-[#e2c282] font-medium' : 'tag-chip bg-[#2a1a10] text-[#dfcfb7] border-[#5d3d24] hover:border-[#c5a059]';
      return `<button type="button" role="checkbox" aria-checked="${isSelected}" data-tag="${escapeHtml(t.name)}" class="${cls} inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-sans-ui border transition-colors">${checkSvg}<span>${escapeHtml(t.name)}</span><span class="opacity-75">(${count})</span></button>`;
    }).join('');
  }
  if (selectedTagsCount) selectedTagsCount.textContent = selectedTags.size > 0 ? `已選 ${selectedTags.size} 項` : '未選取';
  if (btnClearTags) btnClearTags.classList.toggle('hidden', selectedTags.size === 0);
}

function cancelPendingSearchDebounce() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
  }
}

function scheduleSearchFilterUpdate() {
  cancelPendingSearchDebounce();
  searchDebounceTimer = setTimeout(() => {
    searchDebounceTimer = null;
    triggerFilterUpdate();
  }, SEARCH_DEBOUNCE_MS);
}

// 取得目前檢索與篩選條件物件
function getCurrentFilterCriteria() {
  const narrowedYear = isYearRangeNarrowed() && (!yearFilter || yearFilter.value === 'ALL');
  return {
    text: searchInput ? searchInput.value : '',
    year: yearFilter ? yearFilter.value : 'ALL',
    yearMin: narrowedYear ? Number(yearRangeMin.value) : null,
    yearMax: narrowedYear ? Number(yearRangeMax.value) : null,
    category: categoryFilter ? categoryFilter.value : 'ALL',
    series: seriesFilter ? seriesFilter.value : 'ALL',
    status: statusFilter ? statusFilter.value : 'ALL',
    sortBy: sortFilter ? sortFilter.value : 'DEFAULT',
    onlyFavorites: typeof onlyShowFavorites !== 'undefined' ? onlyShowFavorites : false,
    tags: Array.from(selectedTags),
    tagMode: tagFilterMode
  };
}

// 資料篩選與排序轉發適配器 (呼叫 ArchiveRepository / CatalogQueryEngine 深模組)
function getFilteredBooks() {
  const repo = window.archiveRepository;
  const criteria = getCurrentFilterCriteria();

  if (repo) {
    return repo.query(criteria);
  }
  if (window.catalogEngine) {
    return window.catalogEngine.query(criteria);
  }
  return typeof booksDatabase !== 'undefined' ? [...booksDatabase] : [];
}

// 動態渲染已生效條件膠囊標籤
function renderActiveFilterPills() {
  if (!activeFilterTags) return;

  const pills = [];

  // 1. 搜尋關鍵字
  const query = searchInput ? searchInput.value.trim() : '';
  if (query) {
    const displayQuery = query.length > 14 ? query.slice(0, 14) + '…' : query;
    pills.push({
      label: `檢索: 「${escapeHtml(displayQuery)}」`,
      onClear: () => {
        if (searchInput) searchInput.value = '';
        triggerFilterUpdate();
      }
    });
  }

  // 2. 閱讀年度
  if (yearFilter && yearFilter.value !== 'ALL') {
    pills.push({
      label: `${escapeHtml(yearFilter.value)} 年度`,
      onClear: () => {
        yearFilter.value = 'ALL';
        if (yearRangeMin && yearRangeMax) {
          yearRangeMin.value = String(yearBoundsCache.min);
          yearRangeMax.value = String(yearBoundsCache.max);
          updateYearRangeVisual();
        }
        triggerFilterUpdate();
      }
    });
  } else if (isYearRangeNarrowed()) {
    const minVal = Number(yearRangeMin.value);
    const maxVal = Number(yearRangeMax.value);
    pills.push({
      label: `年度區間: ${minVal} - ${maxVal}`,
      onClear: () => {
        yearRangeMin.value = String(yearBoundsCache.min);
        yearRangeMax.value = String(yearBoundsCache.max);
        updateYearRangeVisual();
        triggerFilterUpdate();
      }
    });
  }

  // 3. 學科分類
  if (categoryFilter && categoryFilter.value !== 'ALL') {
    pills.push({
      label: escapeHtml(categoryFilter.value),
      onClear: () => {
        categoryFilter.value = 'ALL';
        triggerFilterUpdate();
      }
    });
  }

  // 4. 系列叢書
  if (seriesFilter && seriesFilter.value !== 'ALL') {
    pills.push({
      label: `系列: ${escapeHtml(seriesFilter.value)}`,
      onClear: () => {
        seriesFilter.value = 'ALL';
        triggerFilterUpdate();
      }
    });
  }

  // 5. 流通狀態
  if (statusFilter && statusFilter.value !== 'ALL') {
    const statusText = statusFilter.value === 'reading' ? '現正借閱中' : '已完讀歸架';
    pills.push({
      label: statusText,
      onClear: () => {
        statusFilter.value = 'ALL';
        triggerFilterUpdate();
      }
    });
  }

  // 6. 排序維度標記 (若非預設)
  if (sortFilter && sortFilter.value !== 'DEFAULT') {
    const sortLabels = {
      'YEAR_DESC': '排序: 年度新至舊',
      'YEAR_ASC': '排序: 年度舊至新',
      'TITLE_ASC': '排序: 書名筆劃 A-Z'
    };
    pills.push({
      label: sortLabels[sortFilter.value] || '自訂排序',
      onClear: () => {
        sortFilter.value = 'DEFAULT';
        triggerFilterUpdate();
      }
    });
  }

  // 7. 珍藏書目
  if (typeof onlyShowFavorites !== 'undefined' && onlyShowFavorites) {
    pills.push({
      label: '僅看珍藏',
      onClear: () => {
        if (btnFavOnly) btnFavOnly.click();
      }
    });
  }

  // 8. 多標籤篩選
  if (selectedTags.size > 0) {
    const modeLabel = tagFilterMode === 'AND' ? '交集' : '聯集';
    selectedTags.forEach(tag => {
      pills.push({
        label: `標籤(${modeLabel}): ${escapeHtml(tag)}`,
        onClear: () => {
          selectedTags.delete(tag);
          triggerFilterUpdate();
        }
      });
    });
  }

  if (pills.length === 0) {
    activeFilterTags.innerHTML = '';
    return;
  }

  activeFilterTags.innerHTML = `
    <div class="flex items-center gap-1.5 flex-wrap font-sans-ui text-xs">
      <span class="text-[#8c6b4b] text-[11px] font-medium mr-1 flex items-center gap-1">
        <svg class="w-3 h-3 text-[#c5a059]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"></path></svg>
        <span>已套用條件：</span>
      </span>
      ${pills.map((p, idx) => `
        <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#311f14] text-[#f2e6cf] border border-[#6b472a] shadow-sm text-[11px] animate-fadeIn">
          <span>${p.label}</span>
          <button type="button" data-pill-idx="${idx}" class="pill-remove-btn text-[#a88a6d] hover:text-[#f8d794] transition-colors ml-0.5" aria-label="移除此條件">
            <svg class="w-3 h-3 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </span>
      `).join('')}
      <button type="button" class="pill-reset-all-btn text-[11px] text-[#c5a059] hover:text-[#f3e3ba] hover:underline ml-1">
        全部清空
      </button>
    </div>
  `;

  // 綁定個別撤除事件
  activeFilterTags.querySelectorAll('.pill-remove-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.getAttribute('data-pill-idx'));
      if (pills[idx] && typeof pills[idx].onClear === 'function') {
        pills[idx].onClear();
      }
    });
  });

  const resetAllPillBtn = activeFilterTags.querySelector('.pill-reset-all-btn');
  if (resetAllPillBtn) {
    resetAllPillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      resetAllFilters();
    });
  }
}

// 重設所有檢索與排序條件
function resetAllFilters() {
  cancelPendingSearchDebounce();
  if (searchInput) searchInput.value = '';
  if (yearFilter) yearFilter.value = 'ALL';
  if (categoryFilter) categoryFilter.value = 'ALL';
  if (seriesFilter) seriesFilter.value = 'ALL';
  if (statusFilter) statusFilter.value = 'ALL';
  if (sortFilter) sortFilter.value = 'DEFAULT';
  if (yearRangeMin && yearRangeMax) {
    yearRangeMin.value = String(yearBoundsCache.min);
    yearRangeMax.value = String(yearBoundsCache.max);
    updateYearRangeVisual();
  }
  selectedTags.clear();
  tagFilterMode = 'OR';
  updateTagModeUI();
  syncAdvancedFilterBadge();
  if (typeof setOnlyShowFavorites === 'function') {
    setOnlyShowFavorites(false, { silentToast: true, skipUpdate: true });
  } else if (typeof onlyShowFavorites !== 'undefined') {
    onlyShowFavorites = false;
  }
  triggerFilterUpdate({ silentSwitchToast: true });
  showToast('已重設所有檢索與排序條件', 'info');
}

// 統一觸發篩選與視角重繪函式
function triggerFilterUpdate(options = {}) {
  const isStatsActive = typeof statsView !== 'undefined' && statsView && !statsView.classList.contains('hidden');
  const isSeriesActive = typeof seriesView !== 'undefined' && seriesView && !seriesView.classList.contains('hidden');

  if (isStatsActive || isSeriesActive) {
    const filterWrapper = document.getElementById('filterControlsWrapper');
    const keepMobileOpen = Boolean(filterWrapper && document.activeElement && filterWrapper.contains(document.activeElement));
    if (typeof setView === 'function') setView('card', { preserveMobileFilter: keepMobileOpen });
    if (!options.silentSwitchToast && typeof showToast === 'function') {
      showToast('已套用檢索條件並切換至索書卡目錄', 'info');
    }
  } else {
    renderCardCatalog();
    if (bookshelfView && !bookshelfView.classList.contains('hidden')) renderBookshelves();
  }
  if (typeof updateMobileFilterBadge === 'function') updateMobileFilterBadge();
  updateFilterCounts();
}

// 篩選與排序變更事件綁定
if (btnResetFilter) btnResetFilter.addEventListener('click', resetAllFilters);

if (searchInput) {
  searchInput.addEventListener('compositionstart', () => { isSearchComposing = true; });
  searchInput.addEventListener('compositionend', () => { isSearchComposing = false; cancelPendingSearchDebounce(); triggerFilterUpdate(); });
  searchInput.addEventListener('input', () => { if (!isSearchComposing) scheduleSearchFilterUpdate(); });
}
if (yearFilter) {
  yearFilter.addEventListener('change', () => {
    if (yearRangeMin && yearRangeMax) {
      const val = yearFilter.value;
      yearRangeMin.value = val !== 'ALL' ? val : String(yearBoundsCache.min);
      yearRangeMax.value = val !== 'ALL' ? val : String(yearBoundsCache.max);
      updateYearRangeVisual();
    }
    triggerFilterUpdate();
  });
}
function handleYearSliderInput(isMin) {
  if (!yearRangeMin || !yearRangeMax) return;
  if (isMin && Number(yearRangeMin.value) > Number(yearRangeMax.value)) yearRangeMin.value = yearRangeMax.value;
  else if (!isMin && Number(yearRangeMax.value) < Number(yearRangeMin.value)) yearRangeMax.value = yearRangeMin.value;
  const minVal = Number(yearRangeMin.value), maxVal = Number(yearRangeMax.value);
  if (yearFilter) {
    const hasMatch = minVal === maxVal && Array.from(yearFilter.options).some(opt => opt.value === String(minVal));
    yearFilter.value = hasMatch ? String(minVal) : 'ALL';
  }
  updateYearRangeVisual();
  triggerFilterUpdate();
}
if (yearRangeMin) yearRangeMin.addEventListener('input', () => handleYearSliderInput(true));
if (yearRangeMax) yearRangeMax.addEventListener('input', () => handleYearSliderInput(false));
if (btnAdvancedFilters && advancedFilterPanel) {
  btnAdvancedFilters.addEventListener('click', () => {
    const isHidden = advancedFilterPanel.classList.toggle('hidden');
    btnAdvancedFilters.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
  });
}
if (tagFilterList) {
  tagFilterList.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-tag]');
    const tag = chip ? chip.getAttribute('data-tag') : null;
    if (!tag) return;
    if (selectedTags.has(tag)) selectedTags.delete(tag); else selectedTags.add(tag);
    triggerFilterUpdate();
  });
}
[['OR', tagModeOrBtn], ['AND', tagModeAndBtn]].forEach(([mode, btn]) => {
  if (btn) btn.addEventListener('click', () => {
    tagFilterMode = mode;
    updateTagModeUI();
    if (selectedTags.size > 0) triggerFilterUpdate();
  });
});
if (btnClearTags) btnClearTags.addEventListener('click', () => { selectedTags.clear(); triggerFilterUpdate(); });
[categoryFilter, seriesFilter, statusFilter].forEach(el => {
  if (el) el.addEventListener('change', () => triggerFilterUpdate());
});
if (sortFilter) {
  sortFilter.addEventListener('change', () => {
    triggerFilterUpdate({ silentSwitchToast: true });
    const sortLabels = {
      'DEFAULT': '已恢復預設登錄排序',
      'YEAR_DESC': '已依閱讀年度 (新至舊) 排序',
      'YEAR_ASC': '已依閱讀年度 (舊至新) 排序',
      'TITLE_ASC': '已依書名筆劃順序排序'
    };
    showToast(sortLabels[sortFilter.value] || '排序已更新', 'info');
  });
}

// 動態更新下拉選單數量與看板數據 (自 ArchiveRepository / CatalogQueryEngine 提取標準盤點結果)
function updateFilterCounts() {
  const repo = window.archiveRepository || window.catalogEngine;
  if (!repo) return;
  if (!yearBoundsInitialized) initYearRangeBounds();

  const totalSummary = repo.getFacetCounts();

  const statTotal = document.getElementById('statTotal');
  const statCompleted = document.getElementById('statCompleted');
  const statReading = document.getElementById('statReading');
  const statYearRange = document.getElementById('statYearRange');
  const statCompletionRate = document.getElementById('statCompletionRate');
  const statCategoryCount = document.getElementById('statCategoryCount');
  const statSeriesCount = document.getElementById('statSeriesCount');
  const statSeriesBooksSub = document.getElementById('statSeriesBooksSub');

  if (statTotal) statTotal.textContent = `${totalSummary.total} 冊`;
  if (statCompleted) statCompleted.textContent = `${totalSummary.completed} 冊`;
  if (statReading) statReading.textContent = `${totalSummary.reading} 冊`;

  if (statYearRange) {
    const years = Object.keys(totalSummary.byYear || {}).map(Number).filter(Boolean).sort((a, b) => a - b);
    if (years.length >= 2) {
      statYearRange.textContent = `${years[0]} - ${years[years.length - 1]}`;
    } else if (years.length === 1) {
      statYearRange.textContent = `${years[0]}`;
    }
  }

  if (statCompletionRate) {
    const rate = totalSummary.total > 0 ? ((totalSummary.completed / totalSummary.total) * 100).toFixed(1) : '0.0';
    statCompletionRate.textContent = `${rate}% 完讀率`;
  }

  const catCount = typeof getActiveCategories === 'function'
    ? getActiveCategories().length
    : Object.keys(totalSummary.byCategory || {}).length;
  if (statCategoryCount) statCategoryCount.textContent = `${catCount} 大領域`;

  const allSeries = repo.getAllSeries
    ? repo.getAllSeries()
    : (typeof seriesDatabase !== 'undefined' ? seriesDatabase : []);
  const validSeries = allSeries.filter(s => s && s.name && !s.name.includes('【註】') && !s.name.includes('艾西莫夫全集總覽') && s.count > 1);
  const seriesCount = validSeries.length;
  const seriesBooksTotal = validSeries.reduce((sum, s) => sum + (Number(s.count) || 0), 0);
  if (statSeriesCount) statSeriesCount.textContent = `${seriesCount} 大系列`;
  if (statSeriesBooksSub) statSeriesBooksSub.textContent = `共 ${seriesBooksTotal} 冊傳承脈絡`;

  const baseCriteria = getCurrentFilterCriteria();
  if (baseCriteria.onlyFavorites) {
    baseCriteria.favoriteIds = repo.getFavoriteIds ? repo.getFavoriteIds() : new Set();
  }

  if (yearFilter) {
    const yearSummary = repo.getFacetCounts({ ...baseCriteria, year: 'ALL' });
    Array.from(yearFilter.options).forEach(opt => {
      if (opt.value === 'ALL') {
        opt.textContent = `全部年度 (${yearSummary.total} 冊)`;
      } else {
        opt.textContent = `${opt.value} 年度 (${yearSummary.byYear[opt.value] || 0} 冊)`;
      }
    });
  }

  if (categoryFilter) {
    const catSummary = repo.getFacetCounts({ ...baseCriteria, category: 'ALL' });
    const categoryLabels = {
      "科幻與奇幻小說": "科幻與奇幻小說",
      "哲學思辨、宗教與歷史社會": "哲學思辨、宗教與社會",
      "漫畫": "漫畫",
      "商業理財、自我成長與生活哲學": "商業理財與自我成長",
      "心理學、認知與決策思維": "心理學與思維認知",
      "海洋文學、鯨豚與自然生態": "海洋文學與生態自然",
      "繪本與圖文創作": "繪本與圖文創作",
      "世界文學、小說與傳記": "世界文學與傳記",
      "科普、物理天文與生命科學": "科普與物理天文",
      "親職教育與育兒家庭": "親職教育與家庭"
    };
    Array.from(categoryFilter.options).forEach(opt => {
      if (opt.value === 'ALL') {
        opt.textContent = `全部學科領域 (${catCount} 大類)`;
      } else {
        const label = categoryLabels[opt.value] || opt.value;
        opt.textContent = `${label} (${catSummary.byCategory[opt.value] || 0} 冊)`;
      }
    });
  }

  if (seriesFilter) {
    const seriesSummary = repo.getFacetCounts({ ...baseCriteria, series: 'ALL' });
    const seriesLabels = {
      "艾西莫夫：基地系列": "艾西莫夫：基地系列",
      "艾西莫夫：機器人系列": "艾西莫夫：機器人系列",
      "艾西莫夫：銀河帝國三部曲": "艾西莫夫：銀河帝國三部曲",
      "三體三部曲": "三體三部曲",
      "沙丘系列": "沙丘系列",
      "《地。-關於地球的運動-》": "《地。-關於地球的運動-》",
      "monpoké 皮卡丘幼兒繪本": "monpoké 皮卡丘繪本",
      "40堂公開課系列": "40堂公開課系列",
      "艾西莫夫科普教室": "艾西莫夫科普教室",
      "廖鴻基海洋尋鯨文學": "廖鴻基海洋尋鯨文學"
    };
    Array.from(seriesFilter.options).forEach(opt => {
      if (opt.value === 'ALL') {
        opt.textContent = `全部叢書系列 (${seriesCount} 大系列)`;
      } else {
        const label = seriesLabels[opt.value] || opt.value;
        opt.textContent = `${label} (${seriesSummary.bySeries[opt.value] || 0} 冊)`;
      }
    });
  }

  if (statusFilter) {
    const statusSummary = repo.getFacetCounts({ ...baseCriteria, status: 'ALL' });
    Array.from(statusFilter.options).forEach(opt => {
      if (opt.value === 'ALL') {
        opt.textContent = `全部流通狀態 (${statusSummary.total} 冊)`;
      } else if (opt.value === 'completed') {
        opt.textContent = `已完讀歸架 (${statusSummary.completed} 冊)`;
      } else if (opt.value === 'reading') {
        opt.textContent = `正在借閱中 (${statusSummary.reading} 冊)`;
      }
    });
  }

  const tagCriteria = tagFilterMode === 'AND' ? baseCriteria : { ...baseCriteria, tags: [] };
  const tagSummary = repo.getFacetCounts(tagCriteria);
  renderTagFilterChips(tagSummary.byTag || {});
  syncAdvancedFilterBadge();
}
