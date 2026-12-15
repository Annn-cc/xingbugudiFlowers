/* =========================================================
   星布谷地 · 花种收集册
   Data source: window.FLOWER_DATA (data.js)
   ========================================================= */

(function () {
  'use strict';

  const DATA = window.FLOWER_DATA;
  if (!DATA || !Array.isArray(DATA.flowers) || !DATA.flowers.length) {
    const main = document.getElementById('regionsRoot');
    if (main) {
      main.innerHTML = '<div class="empty-state"><h3>花册数据没有加载成功</h3><p>请确认 data.js 与 index.html 位于同一个文件夹。</p></div>';
    }
    return;
  }

  const flowers = DATA.flowers;
  const speciesList = DATA.species;
  const regions = DATA.regions;
  const meta = DATA.meta || {};
  const flowerByName = new Map(flowers.map(f => [f.name, f]));
  const speciesById = new Map(speciesList.map(s => [s.id, s]));
  const regionById = new Map(regions.map(r => [r.id, r]));
  const total = flowers.length;

  const STORAGE_KEY = 'xbgd.flowerbook.v1';
  const SHARE_PREFIX = 'v1.';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 52;

  const COLOR_HEX = {
    '白色': '#f1ece0',
    '黄色': '#e6c24d',
    '粉色': '#e59ab6',
    '蓝色': '#5f88d3',
    '橙色': '#dc8a42',
    '紫色': '#9970c8',
    '青色': '#55b9b7',
    '红色': '#ce5b5a',
    '绿色': '#70ae74',
    '黑色': '#3b3640'
  };

  const REGION_DOT = {
    all: '#c39a55',
    hexia: '#7da18a',
    taffa: '#c79370',
    starsea: '#8f97ca',
    everywhere: '#c39a55'
  };

  const ICON_PLUS = '<svg class="icon icon-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const ICON_CHECK = '<svg class="icon icon-check" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';

  const els = {
    regionsRoot: document.getElementById('regionsRoot'),
    regionTabs: document.getElementById('regionTabs'),
    searchInput: document.getElementById('searchInput'),
    hideCollectedBtn: document.getElementById('hideCollectedBtn'),
    resetBtn: document.getElementById('resetBtn'),
    emptyState: document.getElementById('emptyState'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDesc: document.getElementById('emptyDesc'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    listEyebrow: document.getElementById('listEyebrow'),
    listTitle: document.getElementById('listTitle'),
    listSummary: document.getElementById('listSummary'),
    hero: document.querySelector('.hero'),
    heroProgress: document.getElementById('heroProgress'),
    heroProgressLabel: document.getElementById('heroProgressLabel'),
    heroCount: document.getElementById('heroCount'),
    heroPercent: document.getElementById('heroPercent'),
    heroProgressNote: document.getElementById('heroProgressNote'),
    heroHintText: document.getElementById('heroHintText'),
    ringFill: document.getElementById('ringFill'),
    sharedBanner: document.getElementById('sharedBanner'),
    sharedBannerText: document.getElementById('sharedBannerText'),
    mergeSharedBtn: document.getElementById('mergeSharedBtn'),
    leaveSharedBtn: document.getElementById('leaveSharedBtn'),
    topShareBtn: document.getElementById('topShareBtn'),
    heroShareBtn: document.getElementById('heroShareBtn'),
    fabShareBtn: document.getElementById('fabShareBtn'),
    shareDialog: document.getElementById('shareDialog'),
    shareMode: document.getElementById('shareMode'),
    shareModeHint: document.getElementById('shareModeHint'),
    sharePreview: document.getElementById('sharePreview'),
    shareFieldLabel: document.getElementById('shareFieldLabel'),
    shareNote: document.getElementById('shareNote'),
    previewShareLabel: document.getElementById('previewShareLabel'),
    shareCount: document.getElementById('shareCount'),
    shareProgressText: document.getElementById('shareProgressText'),
    shareLinkInput: document.getElementById('shareLinkInput'),
    copyLinkBtn: document.getElementById('copyLinkBtn'),
    copyTextBtn: document.getElementById('copyTextBtn'),
    systemShareBtn: document.getElementById('systemShareBtn'),
    previewShareLink: document.getElementById('previewShareLink'),
    shareLocalWarning: document.getElementById('shareLocalWarning'),
    resetDialog: document.getElementById('resetDialog'),
    resetDialogText: document.getElementById('resetDialogText'),
    confirmResetBtn: document.getElementById('confirmResetBtn'),
    toast: document.getElementById('toast'),
    dataDate: document.getElementById('dataDate')
  };

  const state = {
    region: 'all',
    query: '',
    hideCollected: false,
    own: new Set(),
    shared: null,
    viewingShared: false,
    sharedToken: null,
    shareMode: 'progress',
    toastTimer: null
  };

  let copyLinkTimer = null;

  /* ---------- Small helpers ---------- */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function colorHex(label) {
    return COLOR_HEX[label] || '#c9c5bb';
  }

  function qualityClass(quality) {
    if (quality === '蓝色') return 'blue';
    if (quality === '紫色') return 'purple';
    if (quality === '金色') return 'gold';
    return 'base';
  }

  function qualityBadge(flower) {
    if (flower.isBase) {
      return '<span class="badge badge--base">基础</span>';
    }
    if (flower.recipe) {
      return '<span class="badge badge--' + qualityClass(flower.recipe.quality) + '">' + esc(flower.recipe.quality) + '品质</span>';
    }
    return '<span class="badge badge--unknown">杂交</span>';
  }

  function swatch(label, extraClass) {
    const className = 'swatch' + (label === '白色' ? ' swatch--light' : '') + (extraClass ? ' ' + extraClass : '');
    return '<span class="' + className + '" style="--swatch:' + colorHex(label) + ';" aria-hidden="true"></span>';
  }

  function getActiveSet() {
    return state.viewingShared && state.shared ? state.shared : state.own;
  }

  function readOwn() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      const names = Array.isArray(parsed)
        ? parsed
        : (parsed && Array.isArray(parsed.names) ? parsed.names : []);
      return new Set(names.filter(name => flowerByName.has(name)));
    } catch (error) {
      return new Set();
    }
  }

  function writeOwn() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(state.own)));
      return true;
    } catch (error) {
      return false;
    }
  }

  function showToast(message, duration) {
    if (!els.toast) return;
    window.clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    state.toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, typeof duration === 'number' ? duration : 2300);
  }

  /* ---------- Share token: 96 flowers = 12 bytes = 16 URL-safe chars ---------- */

  function encodeShare(set) {
    const bytes = new Uint8Array(Math.ceil(flowers.length / 8));
    flowers.forEach(function (flower, index) {
      if (set.has(flower.name)) {
        bytes[index >> 3] |= (1 << (index & 7));
      }
    });
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return SHARE_PREFIX + window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function decodeShare(token) {
    if (!token || token.indexOf(SHARE_PREFIX) !== 0) return null;
    const raw = token.slice(SHARE_PREFIX.length);
    if (!/^[A-Za-z0-9_-]+$/.test(raw)) return null;
    const padded = raw.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (raw.length % 4)) % 4);
    let binary;
    try {
      binary = window.atob(padded);
    } catch (error) {
      return null;
    }
    if (binary.length !== Math.ceil(flowers.length / 8)) return null;
    const set = new Set();
    flowers.forEach(function (flower, index) {
      const byte = binary.charCodeAt(index >> 3);
      if (byte & (1 << (index & 7))) set.add(flower.name);
    });
    return set;
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.hash = '';
    url.search = '';
    url.searchParams.set('share', encodeShare(getActiveSet()));
    return url.toString();
  }

  function baseSiteUrl() {
    const url = new URL(window.location.href);
    url.hash = '';
    url.search = '';
    return url.toString();
  }

  function currentShareLink() {
    return state.shareMode === 'invite' ? baseSiteUrl() : buildShareUrl();
  }

  function currentShareText(includeLink) {
    const link = els.shareLinkInput.value || currentShareLink();
    let text;
    if (state.shareMode === 'invite') {
      text = '我在《星布谷地》发现了一本花种收集册：' + speciesList.length + ' 个花系、' + total + ' 种花色，能记录自己的收集进度，快来看看：';
    } else {
      text = '我在《星布谷地》的花种收集册里收集了 ' + getActiveSet().size + ' / ' + total + ' 种花色，快来看看你的花册：';
    }
    return includeLink === false ? text : text + '\n' + link;
  }

  function clearShareParam() {
    const url = new URL(window.location.href);
    if (url.searchParams.has('share')) {
      url.searchParams.delete('share');
      try {
        window.history.replaceState(null, '', url.toString());
      } catch (error) {
        // file:// pages in some browsers do not allow history.replaceState.
        try {
          window.history.replaceState(null, '', window.location.pathname + url.search + window.location.hash);
        } catch (innerError) { /* no-op */ }
      }
    }
  }

  /* ---------- Rendering ---------- */

  function renderTabs() {
    let html = '<button class="region-tab is-active" type="button" data-region="all" aria-pressed="true" style="--dot:' + REGION_DOT.all + '">'
      + '<span class="region-tab__dot" aria-hidden="true"></span>'
      + '<span>全部</span>'
      + '<span class="region-tab__count"><span data-tab-count>0</span>/' + total + '</span>'
      + '</button>';

    html += regions.map(function (region) {
      const regionTotal = flowers.filter(f => f.regionId === region.id).length;
      return '<button class="region-tab" type="button" data-region="' + esc(region.id) + '" aria-pressed="false" style="--dot:' + (REGION_DOT[region.id] || '#c39a55') + '">'
        + '<span class="region-tab__dot" aria-hidden="true"></span>'
        + '<span>' + esc(region.name) + '</span>'
        + '<span class="region-tab__count"><span data-tab-count>0</span>/' + regionTotal + '</span>'
        + '</button>';
    }).join('');

    els.regionTabs.innerHTML = html;
  }

  function recipeHtml(flower) {
    if (flower.isBase) {
      return '<div class="flower-fact flower-fact--base">'
        + '<span class="flower-fact__label">基础色</span>'
        + '<span class="flower-fact__body">可直接采集</span>'
        + '</div>';
    }

    if (flower.recipe) {
      const parents = flower.recipe.parents.map(function (parentName) {
        const parent = flowerByName.get(parentName);
        if (!parent) return '<span class="recipe-parent">' + esc(parentName) + '</span>';
        return '<span class="recipe-parent">' + swatch(parent.colors[0], 'swatch--sm') + esc(parent.short) + '</span>';
      }).join('<span class="recipe-op" aria-hidden="true">+</span>');

      return '<div class="flower-fact flower-fact--recipe" title="' + (flower.recipe.self ? '同色自交' : '异色杂交') + '">'
        + '<span class="flower-fact__label">' + (flower.recipe.self ? '自交' : '杂交') + '</span>'
        + '<span class="flower-fact__body">'
        + parents
        + '<span class="recipe-op recipe-op--arrow" aria-hidden="true">→</span>'
        + '<span class="recipe-result">' + esc(flower.short) + '</span>'
        + '</span>'
        + '</div>';
    }

    return '<div class="flower-fact flower-fact--unknown" title="' + esc(meta.note || 'Wiki 暂未收录该花色的杂交配方') + '">'
      + '<span class="flower-fact__label">杂交</span>'
      + '<span class="flower-fact__body">配方待考证</span>'
      + '</div>';
  }

  function cardHtml(flower, isCollected, isSharedView) {
    const image = flower.detail || flower.icon;
    const imageClass = flower.detail ? '' : ' is-thumb';
    const colors = flower.colors.map(function (color) {
      return '<span class="color-chip">' + swatch(color, 'swatch--sm') + esc(color) + '</span>';
    }).join('');
    const special = flower.special
      ? '<span class="badge badge--special" title="' + esc(flower.acquisition) + '">可采集</span>'
      : '';
    const disabledAttr = isSharedView ? ' disabled title="好友分享的花册仅供查看"' : '';
    const label = isCollected ? '已收集' : '标记已收集';

    return '<article class="flower-card' + (isCollected ? ' is-collected' : '') + '" data-name="' + esc(flower.name) + '" style="--i:' + flower.order + ';">'
      + '<div class="flower-card__flags">' + qualityBadge(flower) + special + '</div>'
      + '<div class="flower-art">'
      + '<img class="' + imageClass.trim() + '" src="' + esc(image) + '" alt="" width="80" height="80" loading="lazy" decoding="async" draggable="false">'
      + '</div>'
      + '<div class="flower-card__body">'
      + '<h4>' + esc(flower.name) + '</h4>'
      + '<div class="flower-colors">' + colors + '</div>'
      + recipeHtml(flower)
      + '</div>'
      + '<button class="collect-btn" type="button" data-collect="' + esc(flower.name) + '" aria-pressed="' + (isCollected ? 'true' : 'false') + '"' + disabledAttr + '>'
      + '<span class="collect-icon" aria-hidden="true">' + ICON_PLUS + ICON_CHECK + '</span>'
      + '<span class="collect-label">' + label + '</span>'
      + '</button>'
      + '</article>';
  }

  function regionHtml(region, collectedSet, isSharedView) {
    const regionSpecies = speciesList.filter(s => s.regionId === region.id);
    const regionFlowers = flowers.filter(f => f.regionId === region.id);
    const regionTotal = regionFlowers.length;

    const speciesHtml = regionSpecies.map(function (species) {
      const members = species.flowerNames.map(name => flowerByName.get(name)).filter(Boolean);
      const cards = members.map(function (flower) {
        return cardHtml(flower, collectedSet.has(flower.name), isSharedView);
      }).join('');
      const originClass = species.limited ? ' origin-chip--limited' : '';

      return '<article class="species-group" data-species="' + esc(species.id) + '" data-region="' + esc(region.id) + '" aria-labelledby="species-title-' + esc(species.id) + '">'
        + '<header class="species-head">'
        + '<div class="species-emblem"><img src="' + esc(species.image) + '" alt="" width="96" height="96" loading="lazy" decoding="async"></div>'
        + '<div class="species-info">'
        + '<p class="species-kicker">' + esc(species.en) + '</p>'
        + '<h3 id="species-title-' + esc(species.id) + '">' + esc(species.name) + ' <span class="species-count"><span data-species-count>0</span><em>/' + members.length + '</em></span></h3>'
        + '<p class="species-desc">' + esc(species.description) + '</p>'
        + '</div>'
        + '<span class="origin-chip' + originClass + '">' + esc(species.origin) + '</span>'
        + '</header>'
        + '<div class="species-progress" aria-hidden="true"><span data-species-bar></span></div>'
        + '<div class="flower-grid">' + cards + '</div>'
        + '</article>';
    }).join('');

    return '<section class="region-section" id="region-' + esc(region.id) + '" data-region="' + esc(region.id) + '" aria-labelledby="region-title-' + esc(region.id) + '">'
      + '<header class="region-head">'
      + '<div class="region-head__main">'
      + '<span class="region-index" aria-hidden="true">' + esc(region.index) + '</span>'
      + '<div>'
      + '<p class="region-kicker">' + esc(region.en) + '<span>· ' + esc(region.tagline) + '</span></p>'
      + '<h2 id="region-title-' + esc(region.id) + '"' + (region.note ? ' title="' + esc(region.note) + '"' : '') + '>' + esc(region.name) + '</h2>'
      + '<p class="region-desc">' + esc(region.description) + '</p>'
      + '</div>'
      + '</div>'
      + '<div class="region-progress">'
      + '<div class="region-progress__top"><span>收集进度</span><strong><span data-region-count>0</span><em>/ ' + regionTotal + '</em></strong></div>'
      + '<div class="bar"><span data-region-bar></span></div>'
      + '</div>'
      + '</header>'
      + '<div class="species-list">' + speciesHtml + '</div>'
      + '</section>';
  }

  function renderRegions() {
    const collectedSet = getActiveSet();
    els.regionsRoot.innerHTML = regions.map(function (region) {
      return regionHtml(region, collectedSet, state.viewingShared);
    }).join('');
  }

  function updateTabStates() {
    els.regionTabs.querySelectorAll('.region-tab').forEach(function (btn) {
      const active = btn.dataset.region === state.region;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function updateSummary() {
    const set = getActiveSet();
    const count = set.size;
    const percent = Math.round((count / total) * 100);
    const complete = count === total;

    els.heroCount.textContent = String(count);
    els.heroPercent.textContent = percent + '%';
    els.ringFill.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    els.ringFill.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - count / total));
    els.heroProgress.classList.toggle('is-complete', complete);
    els.hero.classList.toggle('is-complete', complete);
    els.heroProgress.setAttribute('aria-label', '已收集 ' + percent + '%，' + count + ' / ' + total);

    if (count === 0) {
      els.heroProgressNote.textContent = '第一朵花正等你点亮';
    } else if (complete) {
      els.heroProgressNote.textContent = '花册圆满，星海生香';
    } else {
      els.heroProgressNote.textContent = '还差 ' + (total - count) + ' 种，就集齐整本花册';
    }

    els.regionTabs.querySelectorAll('.region-tab').forEach(function (btn) {
      const regionId = btn.dataset.region;
      const collected = regionId === 'all'
        ? count
        : flowers.filter(f => f.regionId === regionId && set.has(f.name)).length;
      const countEl = btn.querySelector('[data-tab-count]');
      if (countEl) countEl.textContent = String(collected);
    });

    els.regionsRoot.querySelectorAll('.region-section').forEach(function (section) {
      const regionId = section.dataset.region;
      const regionFlowers = flowers.filter(f => f.regionId === regionId);
      const collected = regionFlowers.filter(f => set.has(f.name)).length;
      const countEl = section.querySelector('[data-region-count]');
      const barEl = section.querySelector('[data-region-bar]');
      if (countEl) countEl.textContent = String(collected);
      if (barEl) barEl.style.width = (regionFlowers.length ? (collected / regionFlowers.length) * 100 : 0) + '%';
    });

    els.regionsRoot.querySelectorAll('.species-group').forEach(function (group) {
      const species = speciesById.get(group.dataset.species);
      if (!species) return;
      const members = species.flowerNames.map(name => flowerByName.get(name)).filter(Boolean);
      const collected = members.filter(f => set.has(f.name)).length;
      const countEl = group.querySelector('[data-species-count]');
      const barEl = group.querySelector('[data-species-bar]');
      if (countEl) countEl.textContent = String(collected);
      if (barEl) barEl.style.width = (members.length ? (collected / members.length) * 100 : 0) + '%';
    });

    if (state.viewingShared && els.sharedBannerText) {
      els.sharedBannerText.textContent = '这份花册已收集 ' + count + ' / ' + total + ' 种花色。合并不会删除你已经收集的花。';
    }

    if (els.resetBtn) els.resetBtn.disabled = count === 0;
  }

  function updateListHeader() {
    const region = state.region === 'all' ? null : regionById.get(state.region);
    els.listTitle.textContent = region ? region.name + '花种' : '全部花种';
    els.listEyebrow.textContent = region ? region.en + ' · FLOWERS' : 'ALL FLOWERS';
  }

  function applyFilters() {
    const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const set = getActiveSet();
    let visibleTotal = 0;
    let visibleCollected = 0;

    els.regionsRoot.querySelectorAll('.species-group').forEach(function (group) {
      let groupVisible = 0;
      group.querySelectorAll('.flower-card').forEach(function (card) {
        const flower = flowerByName.get(card.dataset.name);
        if (!flower) {
          card.hidden = true;
          return;
        }
        const regionMatch = state.region === 'all' || flower.regionId === state.region;
        const queryMatch = !tokens.length || tokens.every(token => flower.search.indexOf(token) !== -1);
        const hideMatch = !state.hideCollected || !set.has(flower.name);
        const visible = regionMatch && queryMatch && hideMatch;
        card.hidden = !visible;
        if (visible) {
          groupVisible += 1;
          visibleTotal += 1;
          if (set.has(flower.name)) visibleCollected += 1;
        }
      });
      group.hidden = groupVisible === 0;
    });

    els.regionsRoot.querySelectorAll('.region-section').forEach(function (section) {
      section.hidden = section.querySelectorAll('.species-group:not([hidden])').length === 0;
    });

    const hasQuery = tokens.length > 0;
    const isFiltered = hasQuery || state.hideCollected;
    updateListHeader();
    els.listSummary.textContent = (isFiltered ? '筛选到 ' : '共 ') + visibleTotal + ' 种花色 · 已收集 ' + visibleCollected + ' 种';

    if (visibleTotal === 0) {
      els.emptyState.hidden = false;
      if (hasQuery && state.hideCollected) {
        els.emptyTitle.textContent = '没有同时满足条件的未收集花种';
        els.emptyDesc.textContent = '换个关键词，或者关掉「只看未收集」试试。';
      } else if (hasQuery) {
        els.emptyTitle.textContent = '没有找到这朵花';
        els.emptyDesc.textContent = '没有与「' + state.query.trim() + '」匹配的花色，换个名字或花色试试。';
      } else if (state.hideCollected) {
        const allDone = set.size === total;
        els.emptyTitle.textContent = allDone ? '整本花册已经点亮' : '这一片的花都收齐啦';
        els.emptyDesc.textContent = allDone ? '关闭「只看未收集」，就能看到已经点亮的所有花。' : '关闭「只看未收集」，就能看到已经收集的花。';
      } else {
        els.emptyTitle.textContent = '这一页暂时没有花种';
        els.emptyDesc.textContent = '换个地区或清除筛选条件再看看。';
      }
    } else {
      els.emptyState.hidden = true;
    }

    if (els.hideCollectedBtn) {
      els.hideCollectedBtn.setAttribute('aria-pressed', state.hideCollected ? 'true' : 'false');
    }
  }

  function rerenderCollection() {
    renderRegions();
    updateSummary();
    applyFilters();
  }

  /* ---------- Collection actions ---------- */

  function burstPetals(x, y, amount) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#efb7c7', '#f1d18c', '#cbb8e6', '#a8d1be', '#f4e2b8'];
    for (let i = 0; i < amount; i += 1) {
      const petal = document.createElement('span');
      petal.className = 'petal';
      petal.setAttribute('aria-hidden', 'true');
      petal.style.left = x + 'px';
      petal.style.top = y + 'px';
      petal.style.setProperty('--petal', colors[i % colors.length]);
      petal.style.setProperty('--dx', (Math.random() * 150 - 75).toFixed(0) + 'px');
      petal.style.setProperty('--dy', (-35 - Math.random() * 110).toFixed(0) + 'px');
      petal.style.setProperty('--rot', (Math.random() * 420 - 210).toFixed(0) + 'deg');
      petal.style.animationDelay = (Math.random() * 0.06).toFixed(2) + 's';
      document.body.appendChild(petal);
      window.setTimeout(function () { petal.remove(); }, 1100);
    }
  }

  function celebrate(message) {
    burstPetals(window.innerWidth / 2, Math.max(150, window.innerHeight * 0.36), 38);
    if (message) showToast(message, 3800);
  }

  function toggleFlower(name) {
    if (state.viewingShared) return;
    const flower = flowerByName.get(name);
    if (!flower) return;
    const card = els.regionsRoot.querySelector('.flower-card[data-name="' + name + '"]');
    if (!card) return;
    const button = card.querySelector('.collect-btn');
    if (!button) return;

    const wasCollected = state.own.has(name);
    const before = state.own.size;
    if (wasCollected) state.own.delete(name);
    else state.own.add(name);
    const nowCollected = !wasCollected;
    const saved = writeOwn();

    card.classList.toggle('is-collected', nowCollected);
    button.setAttribute('aria-pressed', nowCollected ? 'true' : 'false');
    const label = button.querySelector('.collect-label');
    if (label) label.textContent = nowCollected ? '已收集' : '标记已收集';

    if (nowCollected) {
      card.classList.add('is-just-collected');
      window.setTimeout(function () { card.classList.remove('is-just-collected'); }, 650);
      const rect = button.getBoundingClientRect();
      burstPetals(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
    }

    updateSummary();
    applyFilters();

    if (nowCollected) {
      if (state.own.size === total && before < total) {
        celebrate('全部 ' + total + ' 种花色已收集完成，花册圆满！');
      } else if (!saved) {
        showToast(flower.name + ' 已标记，但浏览器未允许保存进度');
      } else {
        showToast(flower.name + ' 已收进花册');
      }
    } else {
      showToast(flower.name + ' 已取消收集');
    }
  }

  function openResetDialog() {
    if (state.viewingShared) return;
    els.resetDialogText.textContent = state.own.size
      ? '这会移除你记录的全部 ' + state.own.size + ' 种花色，此操作无法撤销。'
      : '你还没有记录任何花色。';
    openDialog(els.resetDialog);
  }

  function confirmReset() {
    state.own.clear();
    writeOwn();
    closeDialog(els.resetDialog);
    rerenderCollection();
    showToast('花册已清空，可以重新开始收集了');
  }

  function resetFilters() {
    state.region = 'all';
    state.query = '';
    state.hideCollected = false;
    els.searchInput.value = '';
    updateTabStates();
    applyFilters();
  }

  /* ---------- Share / import ---------- */

  function syncModeUI() {
    document.body.classList.toggle('is-shared', state.viewingShared);
    els.sharedBanner.hidden = !state.viewingShared;
    els.heroProgressLabel.textContent = state.viewingShared ? '好友的收集进度' : '我的收集进度';
    els.heroHintText.textContent = state.viewingShared
      ? '你在查看一份分享进度；合并后才会写入你的花册'
      : '进度只保存在你的浏览器里，不上传服务器';
    document.title = (state.viewingShared ? '好友的花册' : '星布谷地') + ' · 花种收集册';
    if (state.viewingShared && els.sharedBannerText) {
      const count = getActiveSet().size;
      els.sharedBannerText.textContent = '这份花册已收集 ' + count + ' / ' + total + ' 种花色。合并不会删除你已经收集的花。';
    }
  }

  function isLocalOnlyHost() {
    if (window.location.protocol === 'file:') return 'file';
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' || hostname === '::1' || hostname === '[::1]') {
      return 'localhost';
    }
    return '';
  }

  function updateShareWarning() {
    const localMode = isLocalOnlyHost();
    els.shareLocalWarning.hidden = !localMode;
    if (localMode) {
      const warningText = els.shareLocalWarning.querySelector('span');
      if (warningText) {
        warningText.textContent = localMode === 'file'
          ? '当前是本地文件模式，这条链接只能在这台电脑上打开。把整个文件夹发布到静态网站后，好友才能通过链接访问。'
          : '当前是本机地址（localhost / 127.0.0.1），好友的电脑无法访问。把整个文件夹发布到静态网站后，好友才能通过链接访问。';
      }
    }
  }

  function updateShareModeUI() {
    const invite = state.shareMode === 'invite';
    const link = currentShareLink();

    els.shareLinkInput.value = link;
    els.shareLinkInput.setAttribute('aria-label', invite ? '好友花册链接' : '我的进度链接');
    els.previewShareLink.href = link;
    els.sharePreview.hidden = invite;
    els.shareFieldLabel.textContent = invite ? '好友花册链接' : '我的进度链接';
    els.shareModeHint.textContent = invite
      ? '好友打开后，会进入自己的花册；收集进度只保存在好友的浏览器里。'
      : '好友会看到你此刻的收集进度，并可以一键合并进自己的花册。';
    els.shareNote.textContent = invite
      ? '这条链接不会带上你的进度；好友的收集只保存在好友自己的浏览器里。'
      : '更新收集进度后，请重新打开分享窗口生成新链接。';
    els.previewShareLabel.textContent = invite ? '预览好友自己的花册' : '预览好友视角';

    els.shareMode.querySelectorAll('.share-mode__tab').forEach(function (button) {
      const active = button.dataset.shareMode === state.shareMode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function openShareDialog() {
    const set = getActiveSet();
    const count = set.size;

    state.shareMode = 'progress';
    els.shareCount.textContent = String(count);
    els.shareProgressText.textContent = count === 0
      ? '花册还是空的，先从第一朵开始吧。'
      : (count === total ? '整本花册已经点亮，花香满溢。' : '还差 ' + (total - count) + ' 种，就集齐整本花册。');
    els.systemShareBtn.hidden = typeof navigator.share !== 'function';
    updateShareWarning();
    updateShareModeUI();
    openDialog(els.shareDialog);
    window.setTimeout(function () {
      els.shareLinkInput.focus();
      els.shareLinkInput.select();
    }, 80);
  }

  function mergeShared() {
    if (!state.viewingShared || !state.shared) return;
    const before = state.own.size;
    const shared = state.shared;
    state.own = new Set(Array.from(state.own).concat(Array.from(shared)));
    const added = state.own.size - before;
    writeOwn();

    state.viewingShared = false;
    state.shared = null;
    state.sharedToken = null;
    clearShareParam();
    syncModeUI();
    rerenderCollection();

    if (state.own.size === total && before < total) {
      celebrate('全部 ' + total + ' 种花色已收集完成，花册圆满！');
    } else if (added > 0) {
      showToast(before === 0
        ? '已把 ' + added + ' 种花色收进你的花册'
        : '已合并 ' + added + ' 种新花色到你的花册');
    } else {
      showToast('这份花册里的花都已经在你的花册里了');
    }
  }

  function leaveShared() {
    state.viewingShared = false;
    state.shared = null;
    state.sharedToken = null;
    clearShareParam();
    syncModeUI();
    rerenderCollection();
    showToast('已回到你的花册');
  }

  /* ---------- Clipboard / native share ---------- */

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) { /* use fallback */ }
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-1000px';
      textarea.style.left = '-1000px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch (error) {
      return false;
    }
  }

  function flashCopyLinkButton() {
    const original = '复制链接';
    window.clearTimeout(copyLinkTimer);
    els.copyLinkBtn.textContent = '已复制';
    copyLinkTimer = window.setTimeout(function () {
      els.copyLinkBtn.textContent = original;
    }, 1700);
  }

  async function handleCopyLink() {
    const ok = await copyText(els.shareLinkInput.value);
    if (ok) {
      flashCopyLinkButton();
      showToast('分享链接已复制');
    } else {
      els.shareLinkInput.focus();
      els.shareLinkInput.select();
      showToast('自动复制失败，请按 Ctrl+C 复制已选中的链接', 3600);
    }
  }

  async function handleCopyShareText() {
    const ok = await copyText(currentShareText());
    if (ok) {
      showToast('分享文案已复制');
    } else {
      showToast('自动复制失败，请直接复制链接', 3200);
    }
  }

  async function handleSystemShare() {
    if (typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: '星布谷地 · 花种收集册',
        text: currentShareText(false),
        url: els.shareLinkInput.value
      });
    } catch (error) {
      if (!error || error.name !== 'AbortError') {
        showToast('系统分享没有成功，可以复制链接发给好友');
      }
    }
  }

  /* ---------- Dialogs ---------- */

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    document.body.classList.add('has-modal');
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  function bindDialogBehavior() {
    document.querySelectorAll('dialog.modal').forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeDialog(dialog);
      });
      dialog.addEventListener('close', function () {
        if (!document.querySelector('dialog.modal[open]')) {
          document.body.classList.remove('has-modal');
        }
      });
    });

    document.querySelectorAll('[data-close-dialog]').forEach(function (button) {
      button.addEventListener('click', function () {
        const dialog = button.closest('dialog');
        if (dialog) closeDialog(dialog);
      });
    });
  }

  /* ---------- Events ---------- */

  function bindEvents() {
    els.regionTabs.addEventListener('click', function (event) {
      const button = event.target.closest('.region-tab');
      if (!button) return;
      state.region = button.dataset.region;
      updateTabStates();
      applyFilters();
    });

    els.regionsRoot.addEventListener('click', function (event) {
      const button = event.target.closest('.collect-btn');
      if (!button) return;
      if (state.viewingShared) return;
      toggleFlower(button.dataset.collect);
    });

    els.searchInput.addEventListener('input', function () {
      state.query = els.searchInput.value;
      applyFilters();
    });

    els.hideCollectedBtn.addEventListener('click', function () {
      state.hideCollected = !state.hideCollected;
      els.hideCollectedBtn.setAttribute('aria-pressed', state.hideCollected ? 'true' : 'false');
      applyFilters();
    });

    els.resetBtn.addEventListener('click', openResetDialog);
    els.confirmResetBtn.addEventListener('click', confirmReset);
    els.emptyResetBtn.addEventListener('click', resetFilters);

    els.topShareBtn.addEventListener('click', openShareDialog);
    els.heroShareBtn.addEventListener('click', openShareDialog);
    els.fabShareBtn.addEventListener('click', openShareDialog);

    els.mergeSharedBtn.addEventListener('click', mergeShared);
    els.leaveSharedBtn.addEventListener('click', leaveShared);

    els.shareMode.addEventListener('click', function (event) {
      const button = event.target.closest('.share-mode__tab');
      if (!button) return;
      state.shareMode = button.dataset.shareMode;
      window.clearTimeout(copyLinkTimer);
      els.copyLinkBtn.textContent = '复制链接';
      updateShareModeUI();
    });

    els.copyLinkBtn.addEventListener('click', handleCopyLink);
    els.copyTextBtn.addEventListener('click', handleCopyShareText);
    els.systemShareBtn.addEventListener('click', handleSystemShare);

    bindDialogBehavior();

    window.addEventListener('storage', function (event) {
      if (event.key !== STORAGE_KEY) return;
      state.own = readOwn();
      if (!state.viewingShared) {
        rerenderCollection();
      } else {
        updateSummary();
      }
    });
  }

  /* ---------- Boot ---------- */

  function init() {
    let invalidShare = false;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('share');
    if (token) {
      const decoded = decodeShare(token);
      if (decoded) {
        state.shared = decoded;
        state.sharedToken = token;
        state.viewingShared = true;
      } else {
        invalidShare = true;
      }
    }

    state.own = readOwn();

    renderTabs();
    renderRegions();
    updateSummary();
    syncModeUI();
    bindEvents();
    applyFilters();
    updateTabStates();
    if (typeof navigator.share !== 'function') els.systemShareBtn.hidden = true;

    if (els.dataDate && meta.compiledAt) els.dataDate.textContent = meta.compiledAt;

    if (invalidShare) {
      clearShareParam();
      window.setTimeout(function () {
        showToast('这份分享链接无效或已损坏，已显示你的花册', 3200);
      }, 450);
    }
  }

  init();
})();
