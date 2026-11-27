/**
 * 靜謐藏書閣 (Private Library Archive) - 館藏檢索引擎深模組 (Catalog Query Engine)
 * 職責：封裝書目複合過濾、多維度排序演算、標籤推導與多面體維度統計，提供純粹之無 DOM 依賴介面。
 */

/**
 * 依據書目既有欄位推導去重後之主題與結構標籤陣列
 * @param {Object} book
 * @returns {string[]}
 */
function deriveBookTags(book) {
  if (!book || typeof book !== 'object') return [];

  const tagSet = new Set();
  const addTag = tag => {
    const clean = String(tag || '').trim().replace(/^#+/, '');
    if (clean) tagSet.add(clean);
  };

  // 1. 優先納入書目顯式標記之 tags
  if (Array.isArray(book.tags)) {
    book.tags.forEach(addTag);
  }

  const category = String(book.category || '').trim();
  const title = String(book.title || '');
  const desc = String(book.desc || '');
  const author = String(book.author || '');
  const series = String(book.series || '');
  const titleDesc = `${title} ${desc}`;

  // 2. 依據館藏分類推導細粒度主題標籤
  if (category === '科幻與奇幻小說') {
    addTag('科幻');
    if (/奇幻|獵魔士|FINAL FANTASY/i.test(titleDesc)) {
      addTag('奇幻');
    }
  } else if (category === '哲學思辨、宗教與歷史社會') {
    let matched = false;
    if (/哲學|思辨|尼采|武士道/.test(titleDesc)) {
      addTag('哲學');
      matched = true;
    }
    if (/宗教|信仰/.test(titleDesc)) {
      addTag('宗教');
      matched = true;
    }
    if (/歷史|臺灣史|政治|文明|猶太/.test(titleDesc)) {
      addTag('歷史社會');
      matched = true;
    }
    if (!matched) addTag('哲學歷史');
  } else if (category === '漫畫') {
    addTag('漫畫');
  } else if (category === '商業理財、自我成長與生活哲學') {
    let matched = false;
    if (/買進|致富|投資|財富|那瓦爾|原則/.test(titleDesc)) {
      addTag('商業理財');
      matched = true;
    }
    if (/簡單生活|斷捨離|慢下來|大人|第二座山|原則|那瓦爾/.test(titleDesc)) {
      addTag('自我成長');
      matched = true;
    }
    if (!matched) addTag('商業成長');
  } else if (category === '心理學、認知與決策思維') {
    addTag('心理思維');
  } else if (category === '海洋文學、鯨豚與自然生態') {
    addTag('海洋生態');
    if (/鯨|抹香鯨|座頭鯨/.test(titleDesc)) {
      addTag('鯨豚');
    }
  } else if (category === '繪本與圖文創作') {
    addTag('繪本');
  } else if (category === '世界文學、小說與傳記') {
    addTag('文學小說');
    if (/Judge|Kershaw|傳奇|長跑|強風吹拂/i.test(titleDesc)) {
      addTag('傳記運動');
    }
  } else if (category === '科普、物理天文與生命科學') {
    addTag('科普物理');
  } else if (category === '親職教育與育兒家庭') {
    addTag('親職育兒');
  }

  // 3. 跨分類結構與主題標籤
  if (series.trim()) {
    addTag('成套系列');
  } else {
    addTag('單行本');
  }

  if (/艾西莫夫|Asimov/i.test(`${author} ${series} ${title}`)) {
    addTag('艾西莫夫宇宙');
  }
  if (/基地|銀河帝國|三體|沙丘|太空漫遊|宇宙/.test(`${title} ${series} ${desc}`)) {
    addTag('太空史詩');
  }
  if (/機器人|\bAI\b/i.test(`${title} ${series} ${desc}`)) {
    addTag('AI與機器人');
  }
  if (book.status === 'reading') {
    addTag('閱覽中');
  }

  return Array.from(tagSet);
}

function isFiniteYearValue(val) {
  return val !== undefined && val !== null && val !== '' && Number.isFinite(Number(val));
}

function createCatalogQueryEngine(books = []) {
  // 防禦性拷貝並預先建立搜尋字串、標籤與年代邊界快取
  const sourceBooks = Array.isArray(books) ? [...books] : [];
  const searchCorpus = [];
  const bookTagsById = new Map();
  const allTagCounts = new Map();

  let minYear = Infinity;
  let maxYear = -Infinity;
  let minPubYear = Infinity;
  let maxPubYear = -Infinity;
  let hasPubData = false;

  sourceBooks.forEach(book => {
    const tags = deriveBookTags(book);
    const tagsSet = new Set(tags);

    if (book && typeof book.id !== 'undefined') {
      bookTagsById.set(Number(book.id), tags);
    }

    tags.forEach(tag => {
      allTagCounts.set(tag, (allTagCounts.get(tag) || 0) + 1);
    });

    if (book && isFiniteYearValue(book.year)) {
      const y = Number(book.year);
      if (y < minYear) minYear = y;
      if (y > maxYear) maxYear = y;
    }

    if (book && isFiniteYearValue(book.publishYear)) {
      const py = Number(book.publishYear);
      hasPubData = true;
      if (py < minPubYear) minPubYear = py;
      if (py > maxPubYear) maxPubYear = py;
    }

    // 預先拼接正規化檢索文字（含標籤），大幅提升模糊比對效能
    const corpusStr = [
      book.title || '',
      book.author || '',
      book.desc || '',
      book.callNo || '',
      book.series || '',
      book.category || '',
      tags.join(' ')
    ].join(' ').toLowerCase();

    searchCorpus.push({ book, corpusStr, tags, tagsSet });
  });

  const yearBounds = {
    min: Number.isFinite(minYear) ? minYear : null,
    max: Number.isFinite(maxYear) ? maxYear : null,
    publishYear: {
      min: hasPubData && Number.isFinite(minPubYear) ? minPubYear : null,
      max: hasPubData && Number.isFinite(maxPubYear) ? maxPubYear : null,
      hasData: hasPubData
    }
  };

  /**
   * 複合多維檢索與排序核心介面
   * @param {Object} criteria - 查詢條件封裝物件
   * @returns {Array} 符合條件且排序完成之書目陣列
   */
  function query(criteria = {}) {
    // 1. 條件防禦性正規化
    const q = String(criteria.text || '').trim().toLowerCase();
    const yr = criteria.year !== undefined ? String(criteria.year) : 'ALL';
    const cat = criteria.category || 'ALL';
    const ser = criteria.series || 'ALL';
    const st = criteria.status || 'ALL';
    const sortBy = criteria.sortBy || 'DEFAULT';
    const onlyFav = Boolean(criteria.onlyFavorites);

    const hasYearMin = isFiniteYearValue(criteria.yearMin);
    const yearMin = hasYearMin ? Number(criteria.yearMin) : null;
    const hasYearMax = isFiniteYearValue(criteria.yearMax);
    const yearMax = hasYearMax ? Number(criteria.yearMax) : null;

    const hasPubMin = isFiniteYearValue(criteria.publishYearMin);
    const pubMin = hasPubMin ? Number(criteria.publishYearMin) : null;
    const hasPubMax = isFiniteYearValue(criteria.publishYearMax);
    const pubMax = hasPubMax ? Number(criteria.publishYearMax) : null;
    const includeUnknownPubYear = Boolean(criteria.includeUnknownPublishYear);

    const normalizedTags = Array.isArray(criteria.tags)
      ? criteria.tags.map(t => String(t).trim()).filter(Boolean)
      : [];
    const tagMode = String(criteria.tagMode || 'OR').toUpperCase() === 'AND' ? 'AND' : 'OR';

    let favSet;
    if (criteria.favoriteIds instanceof Set) {
      favSet = criteria.favoriteIds;
    } else if (Array.isArray(criteria.favoriteIds)) {
      favSet = new Set(criteria.favoriteIds.map(Number));
    } else {
      favSet = new Set();
    }

    // 2. 第一階段：多維複合條件過濾
    const filtered = searchCorpus.filter(({ book, corpusStr, tagsSet }) => {
      if (onlyFav && !favSet.has(Number(book.id))) return false;
      if (yr !== 'ALL' && String(book.year) !== yr) return false;
      if (cat !== 'ALL' && book.category !== cat) return false;
      if (ser !== 'ALL' && book.series !== ser) return false;
      if (st !== 'ALL' && book.status !== st) return false;

      if (hasYearMin && (!isFiniteYearValue(book.year) || Number(book.year) < yearMin)) return false;
      if (hasYearMax && (!isFiniteYearValue(book.year) || Number(book.year) > yearMax)) return false;

      if (hasPubMin || hasPubMax) {
        if (!isFiniteYearValue(book.publishYear)) {
          if (!includeUnknownPubYear) return false;
        } else {
          const py = Number(book.publishYear);
          if (hasPubMin && py < pubMin) return false;
          if (hasPubMax && py > pubMax) return false;
        }
      }

      if (normalizedTags.length > 0) {
        const tagMatch = tagMode === 'AND'
          ? normalizedTags.every(t => tagsSet.has(t))
          : normalizedTags.some(t => tagsSet.has(t));
        if (!tagMatch) return false;
      }

      if (q) {
        // 支援多關鍵字以空白切分之交集比對（AND 邏輯，所有關鍵字皆須吻合）
        const terms = q.split(/\s+/).filter(Boolean);
        const matchAll = terms.every(term => corpusStr.includes(term));
        if (!matchAll) return false;
      }

      return true;
    }).map(item => item.book);

    // 3. 第二階段：多維度排序演算
    return filtered.sort((a, b) => {
      if (sortBy === 'YEAR_DESC') {
        const yearDiff = Number(b.year) - Number(a.year);
        return yearDiff !== 0 ? yearDiff : Number(b.id) - Number(a.id);
      }
      if (sortBy === 'YEAR_ASC') {
        const yearDiff = Number(a.year) - Number(b.year);
        return yearDiff !== 0 ? yearDiff : Number(a.id) - Number(b.id);
      }
      if (sortBy === 'TITLE_ASC') {
        return (a.title || '').localeCompare(b.title || '', 'zh-Hant');
      }
      // DEFAULT：維持典藏庫登錄順序
      return Number(a.id) - Number(b.id);
    });
  }

  /**
   * 取得維度聚合盤點數據 (Facet Counts)
   * @param {Object} [filterCriteria] - 若傳入則基於該條件進行篩選盤點，若無則統計母體
   * @returns {Object} 結構化之聚合統計結果
   */
  function getFacetCounts(filterCriteria = null) {
    const targetSet = filterCriteria ? query(filterCriteria) : sourceBooks;

    const summary = {
      total: targetSet.length,
      completed: 0,
      reading: 0,
      byYear: {},
      byCategory: {},
      bySeries: {},
      byTag: {}
    };

    targetSet.forEach(book => {
      if (book.status === 'completed') summary.completed++;
      if (book.status === 'reading') summary.reading++;

      if (book.year) {
        const yStr = String(book.year);
        summary.byYear[yStr] = (summary.byYear[yStr] || 0) + 1;
      }

      if (book.category) {
        summary.byCategory[book.category] = (summary.byCategory[book.category] || 0) + 1;
      }

      if (book.series) {
        summary.bySeries[book.series] = (summary.bySeries[book.series] || 0) + 1;
      }

      const tags = (book && typeof book.id !== 'undefined' && bookTagsById.has(Number(book.id)))
        ? bookTagsById.get(Number(book.id))
        : deriveBookTags(book);
      tags.forEach(tag => {
        summary.byTag[tag] = (summary.byTag[tag] || 0) + 1;
      });
    });

    return summary;
  }

  function getYearBounds() {
    return {
      min: yearBounds.min,
      max: yearBounds.max,
      publishYear: { ...yearBounds.publishYear }
    };
  }

  function getAllTags() {
    return Array.from(allTagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name, 'zh-Hant'));
  }

  function getBookTags(bookId) {
    const tags = bookTagsById.get(Number(bookId));
    return tags ? [...tags] : [];
  }

  return {
    query,
    getFacetCounts,
    getYearBounds,
    getAllTags,
    getBookTags,
    size: sourceBooks.length
  };
}

// 支援瀏覽器環境與模組化匯出
if (typeof window !== 'undefined') {
  window.deriveBookTags = deriveBookTags;
  window.createCatalogQueryEngine = createCatalogQueryEngine;
  // 若 booksDatabase 已先行載入，自動初始化全域預設實例
  if (typeof booksDatabase !== 'undefined' && Array.isArray(booksDatabase)) {
    window.catalogEngine = createCatalogQueryEngine(booksDatabase);
  }
}
