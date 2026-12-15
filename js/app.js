/* ══════════════════════════════════════════════════════════════════════
   SAKICHAN · The Marvel Vault — app.js
   ──────────────────────────────────────────────────────────────────────
   No frameworks, no build step. Everything below is plain DOM + CSS.

   The vault works in three layers of graceful fallback:
     1. Posters  — try the files in assets/posters/, and if none exist
                   a typographic poster is rendered from the metadata.
     2. Movies   — before a card is even clicked the app sends a tiny HEAD
                   request to find the real file. A card with no file is
                   gently badged, and clicking it opens a designed error
                   state listing every path that was checked.
     3. Playback — if a file exists but the browser can't decode it, the
                   error state explains why and what to do about it.

   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── 01. Small helpers ─────────────────────────────────────────────── */
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const $ = (id) => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function icon(symbolId, extraClass) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ic' + (extraClass ? ' ' + extraClass : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function normalize(str) {
    return String(str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function uniq(list) {
    return list.filter((item, index) => item && list.indexOf(item) === index);
  }

  /* URL-encode each path segment, leaving slashes and any ?query/#hash intact.
     Absolute URLs (e.g. a movieDir pointing at another host) are supported. */
  function encodePath(path) {
    const str = String(path);
    const suffixAt = str.search(/[?#]/);
    const base = suffixAt === -1 ? str : str.slice(0, suffixAt);
    const suffix = suffixAt === -1 ? '' : str.slice(suffixAt);
    const originMatch = /^([a-z][a-z0-9+.\-]*:\/\/[^/]*)(\/[^]*)?$/i.exec(base);
    if (originMatch) {
      const rest = originMatch[2] || '';
      return originMatch[1] + rest.split('/').map((seg) => encodeURIComponent(seg)).join('/') + suffix;
    }
    return base.split('/').map((seg) => encodeURIComponent(seg)).join('/') + suffix;
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  }

  /* ── 02. Config & data normalisation ───────────────────────────────── */
  const RAW_CFG = window.SAKICHAN_CONFIG || {};
  const CFG = {
    movieDir: RAW_CFG.movieDir || 'assets/movies/',
    posterDir: RAW_CFG.posterDir || 'assets/posters/',
    extraDir: RAW_CFG.extraDir !== undefined ? String(RAW_CFG.extraDir || '') : 'assets/',
    movieExts: Array.isArray(RAW_CFG.movieExts) && RAW_CFG.movieExts.length ? RAW_CFG.movieExts.slice() : ['mkv', 'MKV', 'mp4', 'webm'],
    posterExts: Array.isArray(RAW_CFG.posterExts) && RAW_CFG.posterExts.length ? RAW_CFG.posterExts.slice() : ['png', 'PNG', 'jpg', 'jpeg', 'webp'],
    featured: Array.isArray(RAW_CFG.featured) ? RAW_CFG.featured.slice() : [],
  };

  const SAGAS = (Array.isArray(window.SAKICHAN_SAGAS) ? window.SAKICHAN_SAGAS : []).map((s, i) => ({
    id: String(s && s.id ? s.id : 'saga-' + i),
    index: (s && s.index) || String(i + 1).padStart(2, '0'),
    title: (s && s.title) || 'Collection',
    short: (s && s.short) || (s && s.title) || 'Collection',
    range: (s && s.range) || '',
  }));
  if (!SAGAS.length) {
    SAGAS.push({ id: 'vault', index: '01', title: 'The Collection', short: 'All', range: '' });
  }
  const SAGA_IDS = SAGAS.map((s) => s.id);
  const sagaMap = new Map(SAGAS.map((s) => [s.id, s]));

  const RAW_MOVIES = Array.isArray(window.SAKICHAN_MOVIES) ? window.SAKICHAN_MOVIES : [];
  const MOVIES = RAW_MOVIES.map((raw, i) => {
    const title = String((raw && raw.title) || 'Untitled').trim();
    const id = String((raw && raw.id) || title).trim().replace(/^\/+|\/+$/g, '');
    return {
      order: i,
      id,
      title,
      year: raw && raw.year ? String(raw.year) : '',
      type: raw && raw.type === 'series' ? 'series' : 'movie',
      saga: raw && SAGA_IDS.indexOf(raw.saga) !== -1 ? raw.saga : SAGAS[0].id,
      c1: (raw && raw.c1) || '#ff7a3d',
      c2: (raw && raw.c2) || '#5b21b6',
      cardEl: null,
      posterSlots: [],
      posterPromise: null,
      posterUrl: null,
    };
  });
  const movieById = new Map(MOVIES.map((m) => [m.id, m]));

  function sagaOf(movie) { return sagaMap.get(movie.saga) || SAGAS[0]; }
  function sagaTitle(movie) { return sagaOf(movie).title; }
  function typeLabel(movie) { return movie.type === 'series' ? 'Series' : 'Film'; }

  /* ── 03. File-path candidates ──────────────────────────────────────── */
  function joinPath(dir, name) {
    const d = String(dir || '').replace(/\/+$/, '');
    return d ? d + '/' + name : name;
  }

  function movieDirs() {
    return uniq([CFG.movieDir, CFG.extraDir].filter(Boolean));
  }

  function movieCandidates(movie) {
    const dirs = movieDirs();            // [movieDir, extraDir]
    const out = [];
    // 1) slug in each folder, preferred extension first (8 candidates max)
    CFG.movieExts.forEach((ext) => {
      dirs.forEach((dir) => out.push(joinPath(dir, movie.id + '.' + ext)));
    });
    // 2) exact title in each folder ("Iron Man.mkv")
    if (movie.title !== movie.id) {
      CFG.movieExts.forEach((ext) => {
        dirs.forEach((dir) => out.push(joinPath(dir, movie.title + '.' + ext)));
      });
    }
    // Primary slug is always the first entry.
    return uniq([joinPath(CFG.movieDir, movie.id + '.' + (CFG.movieExts[0] || 'mkv'))].concat(out));
  }

  function posterCandidates(movie) {
    const out = [];
    const dirs = uniq([CFG.posterDir, CFG.extraDir].filter(Boolean));
    dirs.forEach((dir) => {
      CFG.posterExts.forEach((ext) => out.push(joinPath(dir, movie.id + '.' + ext)));
      ['png', 'PNG', 'jpg'].forEach((ext) => out.push(joinPath(dir, movie.title + '.' + ext)));
    });
    return uniq(out);
  }

  function primaryMoviePath(movie) {
    return movieCandidates(movie)[0];
  }

  function mimeForPath(path) {
    const ext = String(path).split('.').pop().toLowerCase();
    const map = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif',
      mkv: 'video/x-matroska', mp4: 'video/mp4', webm: 'video/webm', m4v: 'video/mp4',
    };
    return map[ext] || '';
  }

  /* ── 04. Toast & clipboard ─────────────────────────────────────────── */
  const toastEl = $('toast');
  let toastTimer = 0;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-show'), 2600);
  }

  function copyText(text, successMessage) {
    const fallback = () => {
      let ok = false;
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (e) { ok = false; }
      toast(ok ? successMessage : 'Couldn’t copy automatically — copy it manually: ' + text);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => toast(successMessage),
        () => fallback()
      );
    } else {
      fallback();
    }
  }

  /* ── 05. Poster loading (with typographic fallback) ────────────────── */
  function loadFirstImage(urls) {
    return new Promise((resolve) => {
      if (!urls.length) { resolve(null); return; }
      let index = 0;
      const img = new Image();
      img.decoding = 'async';

      const next = () => {
        if (index >= urls.length) { resolve(null); return; }
        img.src = encodePath(urls[index]);
      };
      img.onload = () => resolve({ url: urls[index], img });
      img.onerror = () => { index += 1; next(); };
      next();
    });
  }

  function registerPosterSlot(movie, slot) {
    movie.posterSlots.push(slot);
    if (movie.posterUrl) applyPosterToSlot(movie, slot);
  }

  function applyPosterToSlot(movie, slot) {
    const reveal = () => slot.container.classList.add('has-image');
    const hide = () => slot.container.classList.remove('has-image');
    slot.img.addEventListener('load', reveal, { once: true });
    slot.img.addEventListener('error', hide, { once: true });
    slot.img.src = encodePath(movie.posterUrl);
    if (slot.img.complete && slot.img.naturalWidth > 0) reveal();
  }

  function ensurePoster(movie) {
    if (movie.posterPromise) return movie.posterPromise;
    movie.posterPromise = loadFirstImage(posterCandidates(movie)).then((found) => {
      if (!found) return null;
      movie.posterUrl = found.url;
      movie.posterSlots.forEach((slot) => applyPosterToSlot(movie, slot));
      return found;
    });
    return movie.posterPromise;
  }

  /* ── 06. Movie probing (HEAD requests, with fallbacks) ─────────────── */
  const HEAD_TIMEOUT_MS = 9000;
  const PROBE_LIMIT = 8; // lazy card badges only try the first 8 paths; the player tries them all
  const probeCache = new Map();

  function canProbe() {
    return typeof fetch === 'function' && (location.protocol === 'http:' || location.protocol === 'https:');
  }

  function headCheck(src) {
    const url = encodePath(src);
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const kill = controller ? window.setTimeout(() => controller.abort(), HEAD_TIMEOUT_MS) : 0;
    const opts = { method: 'HEAD', cache: 'no-store' };
    if (controller) opts.signal = controller.signal;

    return fetch(url, opts).then((res) => {
      if (res.status === 405 || res.status === 501) {
        // Some static hosts dislike HEAD — try a one-byte ranged GET instead.
        const getOpts = { method: 'GET', headers: { Range: 'bytes=0-0' }, cache: 'no-store' };
        if (controller) getOpts.signal = controller.signal;
        return fetch(url, getOpts).then((res2) => {
          try { if (res2.body && res2.body.cancel) res2.body.cancel(); } catch (e) { /* ignore */ }
          if (res2.ok || res2.status === 206) return { ok: true, status: res2.status };
          return { ok: false, status: res2.status };
        });
      }
      if (res.ok) {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('text/html') !== -1) return { ok: false, status: res.status, html: true };
        return { ok: true, status: res.status };
      }
      return { ok: false, status: res.status };
    }).catch(() => ({ ok: false, status: 0, netError: true }))
      .then((result) => {
        if (kill) window.clearTimeout(kill);
        return result;
      });
  }

  function probeMovie(movie, options) {
    const force = !!(options && options.force);
    const full = !!(options && options.full);
    const cached = probeCache.get(movie.id);
    if (!force && cached) {
      if (!full || cached.full) return cached.promise;
      return cached.promise.then((res) => {
        if (res.found === true) return res;
        return startProbe(movie, true);
      });
    }
    return startProbe(movie, full);
  }

  function startProbe(movie, full) {
    const all = movieCandidates(movie);
    const list = full ? all : all.slice(0, PROBE_LIMIT);
    const promise = runProbe(movie, list);
    probeCache.set(movie.id, { full, promise });
    return promise;
  }

  function runProbe(movie, candidates) {
    if (!canProbe()) {
      return Promise.resolve({
        found: null,
        url: null,
        attempts: candidates.map((src) => ({ src, state: 'unknown', status: 0 })),
      });
    }

    const attempts = [];
    let index = 0;

    const step = () => {
      if (index >= candidates.length) return Promise.resolve({ found: false, url: null, attempts });
      const src = candidates[index++];
      return headCheck(src).then((res) => {
        if (res.ok) {
          attempts.push({ src, state: 'found', status: res.status });
          return { found: true, url: src, attempts };
        }
        if (res.netError) {
          attempts.push({ src, state: 'unknown', status: 0, note: 'no response' });
          // The network is unreachable or fetch was blocked — stop probing and
          // let the player try loading the candidates directly.
          return { found: null, url: null, attempts };
        }
        attempts.push({ src, state: 'missing', status: res.status, note: res.html ? 'not a media file' : '' });
        return step();
      });
    };

    return step();
  }

  /* ── 07. Marquee, header, back-to-top ──────────────────────────────── */
  function initChrome() {
    const track = $('marqueeTrack');
    if (track) {
      const group = track.querySelector('.marquee-group');
      if (group) {
        const clone = group.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      }
    }

    const head = $('siteHead');
    const toTop = $('toTop');
    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      if (head) head.classList.toggle('is-scrolled', y > 8);
      if (toTop) toTop.classList.toggle('is-visible', y > 720);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (toTop) {
      toTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      });
    }
  }

  /* ── 08. Typographic poster builder ────────────────────────────────── */
  function titleLengthClass(title) {
    const n = title.length;
    if (n <= 9) return 's';
    if (n <= 16) return 'm';
    if (n <= 30) return 'l';
    return 'xl';
  }

  function buildTypoPoster(movie) {
    const wrap = el('span', 'typo-poster len-' + titleLengthClass(movie.title) + ' typo--' + movie.saga + ' typo--' + movie.type);
    wrap.setAttribute('aria-hidden', 'true');

    wrap.appendChild(el('span', 'tp-ring'));

    const motif = el('span', 'tp-motif');
    motif.appendChild(document.createElement('i'));
    motif.appendChild(document.createElement('i'));
    motif.appendChild(document.createElement('i'));

    const top = el('span', 'tp-top');
    top.appendChild(el('span', '', 'Marvel Vault'));
    top.appendChild(el('span', 'tp-index', String(movie.order + 1).padStart(2, '0')));

    const title = el('span', 'tp-title', movie.title);

    const bottom = el('span', 'tp-bottom');
    bottom.appendChild(el('span', 'tp-pill', typeLabel(movie)));
    const saga = el('span', 'tp-saga');
    saga.appendChild(el('i', 'tp-dot'));
    saga.appendChild(document.createTextNode(sagaTitle(movie)));
    bottom.appendChild(saga);

    wrap.appendChild(motif);
    wrap.appendChild(top);
    wrap.appendChild(title);
    wrap.appendChild(bottom);
    return wrap;
  }

  /* ── 09. Library rendering ─────────────────────────────────────────── */
  const filterState = { q: '', saga: 'all', type: 'all' };
  const groupEls = [];
  const resultsEl = $('results');
  const emptyEl = $('emptyState');
  const emptyTextEl = $('emptyText');
  const countEl = $('resultCount');
  const sagaChipsEl = $('sagaChips');
  const typeToggleEl = $('typeToggle');
  const searchInput = $('searchInput');
  const searchClear = $('searchClear');
  const searchBox = searchInput ? searchInput.closest('.search-box') : null;

  function sagaColor(sagaId) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--saga-' + sagaId).trim();
      return v || '#ff7a3d';
    } catch (e) {
      return '#ff7a3d';
    }
  }

  function buildCard(movie) {
    const card = el('article', 'card');
    card.dataset.id = movie.id;
    card.style.setProperty('--c1', movie.c1);
    card.style.setProperty('--c2', movie.c2);
    card.style.setProperty('--stagger', String(Math.min(movie.order % 12, 11)));

    const btn = el('button', 'card-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Play ' + movie.title + (movie.year ? ' (' + movie.year + ')' : ''));

    const poster = el('span', 'card-poster');
    poster.appendChild(buildTypoPoster(movie));

    const img = document.createElement('img');
    img.className = 'card-poster-img';
    img.alt = '';
    img.decoding = 'async';
    img.width = 400;
    img.height = 600;
    poster.appendChild(img);

    poster.appendChild(el('span', 'card-shade'));

    const badge = el('span', 'card-badge');
    badge.appendChild(icon('i-alert'));
    badge.appendChild(el('span', '', 'No movie file'));
    poster.appendChild(badge);

    const play = el('span', 'card-play');
    play.setAttribute('aria-hidden', 'true');
    play.appendChild(icon('i-play'));
    poster.appendChild(play);

    const meta = el('span', 'card-meta');
    meta.appendChild(el('span', 'card-title', movie.title));
    const sub = el('span', 'card-sub');
    if (movie.year) sub.appendChild(el('span', '', movie.year));
    if (movie.year) sub.appendChild(document.createElement('i'));
    sub.appendChild(el('span', 'sub-type', typeLabel(movie)));
    meta.appendChild(sub);

    btn.appendChild(poster);
    btn.appendChild(meta);
    btn.addEventListener('click', () => openMovie(movie));

    const copy = el('button', 'card-copy');
    copy.type = 'button';
    copy.title = 'Copy movie file path';
    copy.setAttribute('aria-label', 'Copy the movie file path for ' + movie.title);
    copy.appendChild(icon('i-copy'));
    copy.addEventListener('click', (event) => {
      event.stopPropagation();
      const p = primaryMoviePath(movie);
      copyText(p, 'Copied ' + p);
    });

    card.appendChild(btn);
    card.appendChild(copy);

    movie.cardEl = card;
    registerPosterSlot(movie, { img, container: poster });
    return card;
  }

  function renderLibrary() {
    if (!resultsEl) return;
    const frag = document.createDocumentFragment();

    SAGAS.forEach((saga) => {
      const movies = MOVIES.filter((m) => m.saga === saga.id);
      if (!movies.length) return;

      const group = el('section', 'saga-group');
      group.dataset.saga = saga.id;
      group.style.setProperty('--accent', sagaColor(saga.id));

      const head = el('header', 'saga-head');
      head.appendChild(el('span', 'saga-index', saga.index));
      head.appendChild(el('h3', 'saga-title', saga.title));
      if (saga.range) head.appendChild(el('span', 'saga-range', saga.range));

      const grid = el('div', 'grid');
      movies.forEach((movie, i) => {
        const card = buildCard(movie);
        card.style.setProperty('--stagger', String(Math.min(i, 11)));
        grid.appendChild(card);
      });

      group.appendChild(head);
      group.appendChild(grid);
      frag.appendChild(group);
      groupEls.push(group);
    });

    resultsEl.appendChild(frag);
    resultsEl.classList.add('is-fresh');
    window.setTimeout(() => resultsEl.classList.remove('is-fresh'), 1400);
  }

  function renderChips() {
    if (!sagaChipsEl) return;
    const makeChip = (id, label, color, count) => {
      const btn = el('button', 'chip' + (id === 'all' ? ' is-active' : ''));
      btn.type = 'button';
      btn.dataset.saga = id;
      btn.setAttribute('aria-pressed', id === 'all' ? 'true' : 'false');
      if (color) {
        const dot = el('span', 'chip-dot');
        dot.style.setProperty('--dot', color);
        btn.appendChild(dot);
      }
      btn.appendChild(document.createTextNode(label));
      btn.appendChild(el('b', '', String(count)));
      btn.addEventListener('click', () => setSaga(id));
      return btn;
    };

    sagaChipsEl.textContent = '';
    sagaChipsEl.appendChild(makeChip('all', 'All', null, MOVIES.length));
    SAGAS.forEach((saga) => {
      const count = MOVIES.filter((m) => m.saga === saga.id).length;
      if (!count) return;
      sagaChipsEl.appendChild(makeChip(saga.id, saga.short, sagaColor(saga.id), count));
    });
  }

  function setSaga(id) {
    filterState.saga = id;
    if (sagaChipsEl) {
      sagaChipsEl.querySelectorAll('.chip').forEach((chip) => {
        const on = chip.dataset.saga === id;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
      });
    }
    applyFilters();
  }

  function setType(type) {
    filterState.type = type;
    if (typeToggleEl) {
      typeToggleEl.querySelectorAll('button').forEach((btn) => {
        const on = btn.dataset.type === type;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    }
    applyFilters();
  }

  function haystack(movie) {
    if (!movie._hay) {
      movie._hay = normalize([
        movie.title, movie.year, sagaTitle(movie), typeLabel(movie),
        movie.type === 'series' ? 'series show tv episodes' : 'movie film',
      ].join(' '));
    }
    return movie._hay;
  }

  function applyFilters() {
    const terms = normalize(filterState.q).split(/\s+/).filter(Boolean);
    let visible = 0;
    const perGroup = new Map();

    MOVIES.forEach((movie) => {
      let ok = true;
      if (filterState.saga !== 'all' && movie.saga !== filterState.saga) ok = false;
      if (ok && filterState.type !== 'all' && movie.type !== filterState.type) ok = false;
      if (ok && terms.length) {
        const hay = haystack(movie);
        ok = terms.every((t) => hay.indexOf(t) !== -1);
      }
      if (movie.cardEl) movie.cardEl.hidden = !ok;
      if (ok) {
        visible += 1;
        perGroup.set(movie.saga, (perGroup.get(movie.saga) || 0) + 1);
      }
    });

    groupEls.forEach((group) => {
      group.hidden = !(perGroup.get(group.dataset.saga) > 0);
    });

    if (emptyEl) emptyEl.hidden = visible > 0;
    if (emptyTextEl && visible === 0) {
      emptyTextEl.textContent = terms.length
        ? 'No title in the vault matches “' + filterState.q.trim() + '”. Try a shorter word — or clear the search and filters.'
        : 'No titles match these filters. Try another combination.';
    }

    if (countEl) {
      const filtering = terms.length > 0 || filterState.saga !== 'all' || filterState.type !== 'all';
      countEl.textContent = filtering
        ? 'Showing ' + visible + ' of ' + MOVIES.length + ' titles'
        : 'All ' + MOVIES.length + ' titles';
    }
  }

  function syncSearchUi() {
    const has = !!(searchInput && searchInput.value.length);
    if (searchBox) searchBox.classList.toggle('has-value', has);
    if (searchClear) searchClear.hidden = !has;
  }

  function resetEverything() {
    if (searchInput) searchInput.value = '';
    filterState.q = '';
    syncSearchUi();
    filterState.type = 'all';
    filterState.saga = 'all';
    if (typeToggleEl) {
      typeToggleEl.querySelectorAll('button').forEach((btn) => {
        const on = btn.dataset.type === 'all';
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    }
    if (sagaChipsEl) {
      sagaChipsEl.querySelectorAll('.chip').forEach((chip) => {
        const on = chip.dataset.saga === 'all';
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
      });
    }
    applyFilters();
    if (searchInput) searchInput.focus();
  }

  function initLibraryControls() {
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        filterState.q = searchInput.value;
        syncSearchUi();
        applyFilters();
      });
      searchInput.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && searchInput.value) {
          event.preventDefault();
          searchInput.value = '';
          filterState.q = '';
          syncSearchUi();
          applyFilters();
        }
      });
    }
    if (searchClear) {
      searchClear.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          filterState.q = '';
          syncSearchUi();
          applyFilters();
          searchInput.focus();
        }
      });
    }
    if (typeToggleEl) {
      typeToggleEl.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => setType(btn.dataset.type || 'all'));
      });
    }
    const emptyClear = $('emptyClear');
    if (emptyClear) emptyClear.addEventListener('click', resetEverything);

    const navSearch = $('navSearch');
    if (navSearch && searchInput) {
      navSearch.addEventListener('click', () => {
        searchInput.focus();
        searchInput.select();
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const t = event.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      const dialog = $('player');
      if (event.key === '/' && !typing && !(dialog && dialog.open)) {
        if (searchInput) {
          event.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      }
    });
  }

  /* ── 10. Counters, hero stack, slug list ───────────────────────────── */
  function renderCounts() {
    const values = {
      titles: MOVIES.length,
      films: MOVIES.filter((m) => m.type === 'movie').length,
      series: MOVIES.filter((m) => m.type === 'series').length,
      sagas: SAGAS.length,
    };
    document.querySelectorAll('[data-count]').forEach((node) => {
      const key = node.getAttribute('data-count');
      if (Object.prototype.hasOwnProperty.call(values, key)) node.textContent = String(values[key]);
    });
  }

  function renderHero() {
    const stack = $('heroStack');
    if (!stack) return;

    const picks = [];
    CFG.featured.forEach((id) => {
      const m = movieById.get(id);
      if (m && picks.indexOf(m) === -1) picks.push(m);
    });
    MOVIES.forEach((m) => {
      if (picks.length < 3 && picks.indexOf(m) === -1) picks.push(m);
    });
    if (!picks.length) { stack.hidden = true; return; }

    const center = picks[1] || picks[0];
    const left = picks[0];
    const right = picks[2] || picks[0];
    const slots = [
      { cls: 'hp--center', movie: center, show: true },
      { cls: 'hp--left', movie: left, show: left !== center || picks.length === 1 },
      { cls: 'hp--right', movie: right, show: right !== center && right !== left },
    ];

    stack.textContent = '';
    slots.forEach((slot) => {
      if (!slot.show) return;
      const movie = slot.movie;
      const btn = el('button', 'hp ' + slot.cls);
      btn.type = 'button';
      btn.dataset.id = movie.id;
      btn.setAttribute('aria-label', 'Play ' + movie.title);

      const inner = el('span', 'hp-inner');
      inner.appendChild(buildTypoPoster(movie));

      const img = document.createElement('img');
      img.className = 'hp-img';
      img.alt = '';
      img.decoding = 'async';
      img.width = 400;
      img.height = 600;
      inner.appendChild(img);

      const play = el('span', 'hp-play');
      play.setAttribute('aria-hidden', 'true');
      play.appendChild(icon('i-play'));
      inner.appendChild(play);

      const label = el('span', 'hp-label', movie.title);
      btn.appendChild(inner);
      btn.appendChild(label);
      btn.addEventListener('click', () => openMovie(movie));

      stack.appendChild(btn);
      registerPosterSlot(movie, { img, container: inner });
      ensurePoster(movie);
    });
  }

  function renderSlugList() {
    const list = $('slugList');
    if (!list) return;
    list.textContent = '';
    MOVIES.forEach((movie) => {
      const li = document.createElement('li');
      const btn = el('button', 'slug-item');
      btn.type = 'button';
      btn.title = 'Copy “' + movie.id + '”';
      btn.appendChild(el('code', '', movie.id));
      btn.appendChild(icon('i-copy'));
      btn.addEventListener('click', () => {
        copyText(movie.id, 'Copied “' + movie.id + '” — use ' + movie.id + '.mkv and ' + movie.id + '.png');
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  /* ── 11. Lazy probing & poster loading for cards ───────────────────── */
  function markAvailability(movie, found) {
    if (!movie.cardEl) return;
    movie.cardEl.classList.toggle('is-missing', found === false);
    const badge = movie.cardEl.querySelector('.card-badge');
    if (badge) {
      badge.title = found === false ? 'No movie file found — expected ' + primaryMoviePath(movie) : '';
    }
  }

  function observeCards() {
    const activate = (movie) => {
      ensurePoster(movie);
      probeMovie(movie).then((result) => markAvailability(movie, result.found));
    };

    if (typeof IntersectionObserver !== 'function') {
      MOVIES.forEach(activate);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const movie = movieById.get(entry.target.dataset.id);
        if (movie) activate(movie);
      });
    }, { rootMargin: '360px 0px' });

    MOVIES.forEach((movie) => { if (movie.cardEl) observer.observe(movie.cardEl); });
  }

  /* ── 12. Player ────────────────────────────────────────────────────── */
  const LOAD_TIMEOUT_MS = 22000;
  const SEQUENTIAL_TIMEOUT_MS = 7000;

  const dialog = $('player');
  const video = $('video');
  const stageLoading = $('stageLoading');
  const stageError = $('stageError');
  const loadingTextEl = document.querySelector('.stage-loading-text');
  const playerTitleEl = $('playerTitle');
  const playerMetaEl = $('playerMeta');
  const playerFileEl = $('playerFile');
  const playerCopyPathBtn = $('playerCopyPath');
  const playerOpenFile = $('playerOpenFile');
  const playerClose = $('playerClose');
  const errorCodeEl = $('errorCode');
  const errorTitleEl = $('errorTitle');
  const errorTextEl = $('errorText');
  const errorPathEl = $('errorPath');
  const errorRetryBtn = $('errorRetry');
  const errorCopyBtn = $('errorCopy');
  const errorOpenEl = $('errorOpen');
  const errorDetailsEl = $('errorDetails');
  const errorChecksEl = $('errorChecks');

  let state = null;
  let sessionCounter = 0;

  function setStage(name) {
    if (stageLoading) stageLoading.hidden = name !== 'loading';
    if (stageError) stageError.hidden = name !== 'error';
    if (video) video.hidden = name !== 'video';
  }

  function clearVideo() {
    if (!video) return;
    try { video.pause(); } catch (e) { /* ignore */ }
    video.removeAttribute('src');
    video.removeAttribute('poster');
    try { video.load(); } catch (e) { /* ignore */ }
  }

  function updateFileDisplay(url, ok) {
    if (!playerFileEl || !state) return;
    const path = url || primaryMoviePath(state.movie);
    playerFileEl.textContent = path;
    playerFileEl.classList.toggle('is-missing', ok === false);
  }

  function setOpenLinks(url, errorPanel) {
    const href = url ? encodePath(url) : '';
    const targets = [];
    if (playerOpenFile) targets.push(playerOpenFile);
    if (errorOpenEl && errorPanel) targets.push(errorOpenEl);
    targets.forEach((a) => {
      if (href) {
        a.href = href;
        a.hidden = false;
      } else {
        a.hidden = true;
        a.removeAttribute('href');
      }
    });
    if (errorPanel && !href && errorOpenEl) {
      errorOpenEl.hidden = true;
      errorOpenEl.removeAttribute('href');
    }
  }

  function armTimeout(ms) {
    if (!state) return;
    window.clearTimeout(state.timer);
    state.timer = window.setTimeout(onTimeout, ms);
  }

  function begin(movie, force) {
    if (!dialog || !video) return;
    const session = ++sessionCounter;
    const previous = state;
    if (previous) {
      window.clearTimeout(previous.timer);
      previous.stage = 'gone';
    }
    clearVideo();
    state = {
      session, movie,
      mode: null, url: null, resolvedUrl: null,
      candidates: [], cursor: 0, attempts: [],
      timer: 0, stage: 'loading', sequentialTimeouts: 0,
    };

    if (playerTitleEl) playerTitleEl.textContent = movie.title;
    if (playerMetaEl) {
      playerMetaEl.textContent = [movie.year, typeLabel(movie), sagaTitle(movie)].filter(Boolean).join(' · ');
    }
    if (errorDetailsEl) errorDetailsEl.open = false;
    if (loadingTextEl) loadingTextEl.textContent = 'Looking for the movie file…';
    setOpenLinks(null, true);
    updateFileDisplay(null, null);
    setStage('loading');

    probeMovie(movie, { force: !!force, full: true }).then((result) => {
      if (!state || state.session !== session) return;
      markAvailability(movie, result.found);

      if (result.found === true) {
        beginResolved(result.url, result.attempts);
      } else if (result.found === false) {
        fail('NOT_FOUND', result.attempts || []);
      } else {
        beginSequential(result.attempts || []);
      }
    });
  }

  function beginResolved(url, attempts) {
    if (!state) return;
    state.mode = 'resolved';
    state.url = url;
    state.resolvedUrl = url;
    state.attempts = attempts ? attempts.slice() : [];
    if (state.movie.posterUrl && video) video.poster = encodePath(state.movie.posterUrl);
    if (loadingTextEl) loadingTextEl.textContent = 'Cueing up the opening frames…';
    updateFileDisplay(url, true);
    setOpenLinks(url, false);
    setStage('loading');
    armTimeout(LOAD_TIMEOUT_MS);
    video.src = encodePath(url);
    video.load();
  }

  function beginSequential(attempts) {
    if (!state) return;
    state.mode = 'sequential';
    state.candidates = movieCandidates(state.movie);
    state.cursor = 0;
    state.attempts = attempts ? attempts.slice() : [];
    state.sequentialTimeouts = 0;
    if (loadingTextEl) loadingTextEl.textContent = 'Opening the movie file…';
    tryNextSequential();
  }

  function tryNextSequential() {
    if (!state) return;
    if (state.cursor >= state.candidates.length) {
      fail('NOT_FOUND', state.attempts, { unverified: true });
      return;
    }
    const src = state.candidates[state.cursor];
    state.cursor += 1;
    state.url = src;
    state.resolvedUrl = src;
    if (state.movie.posterUrl) video.poster = encodePath(state.movie.posterUrl);
    updateFileDisplay(src, null);
    setOpenLinks(src, false);
    setStage('loading');
    armTimeout(SEQUENTIAL_TIMEOUT_MS);
    video.src = encodePath(src);
    video.load();
  }

  function onTimeout() {
    if (!state || state.stage !== 'loading') return;
    if (state.mode === 'sequential') {
      state.attempts.push({ src: state.url, state: 'unknown', status: 0, note: 'timed out' });
      state.sequentialTimeouts += 1;
      if (state.sequentialTimeouts >= 2) {
        fail('TIMEOUT', state.attempts);
        return;
      }
      tryNextSequential();
      return;
    }
    fail('TIMEOUT', state.attempts);
  }

  function setMediaSession() {
    try {
      if (!('mediaSession' in navigator) || !state || typeof window.MediaMetadata !== 'function') return;
      const movie = state.movie;
      const artwork = [];
      if (movie.posterUrl) {
        artwork.push({ src: encodePath(movie.posterUrl), type: mimeForPath(movie.posterUrl) });
      }
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: movie.title,
        artist: 'Sakichan · The Marvel Vault',
        album: sagaTitle(movie),
        artwork,
      });
    } catch (e) { /* progressive enhancement only */ }
  }

  function describeError(kind, movie) {
    const folder = CFG.movieDir;
    switch (kind) {
      case 'NOT_FOUND':
        return {
          code: 'FILE NOT FOUND',
          title: 'This one isn’t in the vault yet',
          text: 'I looked for “' + movie.title + '” in ' + folder + ', but no matching movie file turned up. Drop the film into that folder — the exact path is below — then hit Try again. The page picks it up without any other changes.',
        };
      case 'UNSUPPORTED':
        return {
          code: 'FORMAT NOT SUPPORTED',
          title: 'This browser can’t decode that file',
          text: 'The file was found, but this browser refused to play it. Chrome and Edge handle .mkv with H.264/H.265 video and AAC or Opus audio. If you’re in Safari — or the file carries AC-3 / DTS surround sound — re-encode it to an MP4 (H.264 + AAC), or open the original in VLC.',
        };
      case 'BROKEN':
        return {
          code: 'BROKEN FILE',
          title: 'That file wouldn’t decode',
          text: 'The movie for “' + movie.title + '” is there, but the browser choked while reading it. The file may be incomplete or damaged — re-copy it into ' + folder + ' and try again.',
        };
      case 'TIMEOUT':
        return {
          code: 'TIMED OUT',
          title: 'That took longer than expected',
          text: 'The browser found “' + movie.title + '” but never received enough of it to start playing. The connection may be slow or the file might be very large. Try again — and if you host it yourself, check that the server supports byte-range requests.',
        };
      case 'NETWORK':
        return {
          code: 'COULDN’T LOAD',
          title: 'The file didn’t finish loading',
          text: 'Something interrupted the request for “' + movie.title + '”. Check your connection, then press Try again.',
        };
      default:
        return {
          code: 'COULDN’T PLAY',
          title: 'Something went wrong',
          text: 'The player couldn’t open “' + movie.title + '”. Press Try again.',
        };
    }
  }

  function renderChecks(attempts, kind, opts) {
    if (!errorChecksEl) return;
    errorChecksEl.textContent = '';

    const addRow = (cls, mark, text) => {
      const li = el('li', 'check-item ' + cls);
      li.appendChild(el('span', 'check-mark', mark));
      li.appendChild(el('span', '', text));
      errorChecksEl.appendChild(li);
    };

    (attempts || []).forEach((a) => {
      if (a.state === 'found') {
        addRow('check-ok', '✓', a.src + (a.status ? '  ·  HTTP ' + a.status : ''));
      } else if (a.state === 'missing') {
        addRow('check-bad', '✗', a.src + (a.status ? '  ·  HTTP ' + a.status : '') + (a.note ? ' (' + a.note + ')' : ''));
      } else {
        addRow('check-note', '•', a.src + (a.note ? '  ·  ' + a.note : ''));
      }
    });

    if (kind === 'NOT_FOUND') {
      addRow('check-note', '•', opts && opts.unverified
        ? 'The browser could not load any of the paths above. The file may be missing, or its format may not be supported here.'
        : 'None of the expected files exist yet. Add one and press Try again.');
    } else if (kind === 'UNSUPPORTED') {
      addRow('check-note', '•', 'The file exists — the browser refused to decode its container or codec.');
    } else if (kind === 'BROKEN') {
      addRow('check-note', '•', 'The file exists — decoding failed partway through, which usually means a damaged file.');
    } else if (kind === 'TIMEOUT') {
      addRow('check-note', '•', 'The file exists — loading it took too long.');
    }
  }

  function fail(kind, attempts, opts) {
    if (!state) return;
    window.clearTimeout(state.timer);
    state.stage = 'error';
    state.attempts = (attempts || []).slice();
    clearVideo();

    const movie = state.movie;
    const spec = describeError(kind, movie);
    if (errorCodeEl) errorCodeEl.textContent = spec.code;
    if (errorTitleEl) errorTitleEl.textContent = spec.title;
    if (errorTextEl) errorTextEl.textContent = spec.text;
    if (errorPathEl) errorPathEl.textContent = primaryMoviePath(movie);
    renderChecks(state.attempts, kind, opts);

    const playable = state.resolvedUrl && kind !== 'NOT_FOUND';
    if (playable) {
      setOpenLinks(state.resolvedUrl, true);
      updateFileDisplay(state.resolvedUrl, true);
    } else {
      setOpenLinks(null, true);
      updateFileDisplay(null, false);
    }

    if (errorDetailsEl) errorDetailsEl.open = false;
    setStage('error');
    if (errorRetryBtn) {
      try { errorRetryBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  function resetErrorUi() {
    if (errorCodeEl) errorCodeEl.textContent = '';
    if (errorTitleEl) errorTitleEl.textContent = '';
    if (errorTextEl) errorTextEl.textContent = '';
    if (errorPathEl) errorPathEl.textContent = '';
    if (errorChecksEl) errorChecksEl.textContent = '';
  }

  function openMovie(movie) {
    if (!movie || !dialog) return;
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') {
        try { dialog.showModal(); } catch (e) { dialog.setAttribute('open', ''); }
      } else {
        dialog.setAttribute('open', '');
        dialog.classList.add('is-fallback');
      }
    }
    document.body.classList.add('is-locked');
    resetErrorUi();
    begin(movie, false);
  }

  function closePlayer() {
    if (!dialog) return;
    if (dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      handleDialogClosed();
    }
  }

  function handleDialogClosed() {
    sessionCounter += 1;
    if (state) {
      window.clearTimeout(state.timer);
      state.stage = 'gone';
    }
    state = null;
    clearVideo();
    document.body.classList.remove('is-locked');
    dialog.classList.remove('is-fallback');
    if (errorDetailsEl) errorDetailsEl.open = false;
  }

  function initPlayer() {
    if (!dialog || !video) return;

    video.addEventListener('loadedmetadata', () => {
      if (!state || state.stage !== 'loading') return;
      window.clearTimeout(state.timer);
      state.stage = 'video';
      setStage('video');
      updateFileDisplay(state.url, true);
      setOpenLinks(state.url, false);
      setMediaSession();
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* user can press play */ });
    });

    video.addEventListener('error', () => {
      if (!state || state.stage !== 'loading') return;
      const err = video.error;
      const code = err ? err.code : 0;
      window.clearTimeout(state.timer);

      if (state.mode === 'sequential') {
        state.attempts.push({ src: state.url, state: 'missing', status: 0, note: 'could not be opened' });
        tryNextSequential();
        return;
      }
      if (code === 1) return; // aborted — most likely our own reset
      if (code === 2) fail('NETWORK', state.attempts);
      else if (code === 3) fail('BROKEN', state.attempts);
      else fail('UNSUPPORTED', state.attempts);
    });

    if (playerClose) playerClose.addEventListener('click', closePlayer);

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closePlayer();
    });

    dialog.addEventListener('close', handleDialogClosed);

    dialog.addEventListener('cancel', () => {
      // Native Esc handling closes the dialog and fires 'close' → cleanup happens there.
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && dialog.open && dialog.classList.contains('is-fallback')) {
        closePlayer();
      }
    });

    if (errorRetryBtn) {
      errorRetryBtn.addEventListener('click', () => {
        if (!state) return;
        const movie = state.movie;
        resetErrorUi();
        begin(movie, true);
      });
    }

    if (errorCopyBtn) {
      errorCopyBtn.addEventListener('click', () => {
        if (!state) return;
        const p = primaryMoviePath(state.movie);
        copyText(p, 'Copied ' + p);
      });
    }

    if (playerCopyPathBtn) {
      playerCopyPathBtn.addEventListener('click', () => {
        if (!state) return;
        const p = state.resolvedUrl || primaryMoviePath(state.movie);
        copyText(p, 'Copied ' + p);
      });
    }
  }

  /* ── 13. File checker ("Check my files") ───────────────────────────── */
  const checkFilesBtn = $('checkFiles');
  const checkFilesOut = $('checkFilesOut');

  function probeImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = encodePath(url);
    });
  }

  function checkAllFiles() {
    if (!checkFilesBtn || !checkFilesOut || checkFilesBtn.disabled) return;
    if (!canProbe()) {
      checkFilesOut.hidden = false;
      checkFilesOut.textContent = 'The file check needs the site to be served over http(s) — open it through GitHub Pages (or a local server) and try again.';
      return;
    }

    checkFilesBtn.disabled = true;
    const label = checkFilesBtn.querySelector('.btn-label');
    const labelText = label ? label.textContent : 'Check my files';
    if (label) label.textContent = 'Checking…';
    checkFilesOut.hidden = true;
    checkFilesOut.textContent = '';

    const render = () => {
      if (!checkFilesOut) return;
      checkFilesOut.textContent = '';
      let movies = 0, posters = 0;
      MOVIES.forEach((m) => {
        if (m._checkMovie) movies += 1;
        if (m._checkPoster) posters += 1;
      });
      const missing = MOVIES.filter((m) => !m._checkMovie);
      const summary = el('p', 'check-summary');
      summary.appendChild(el('strong', '', String(movies) + ' / ' + MOVIES.length));
      summary.appendChild(document.createTextNode(' movie files found · '));
      summary.appendChild(el('strong', '', String(posters) + ' / ' + MOVIES.length));
      summary.appendChild(document.createTextNode(' posters found'));
      checkFilesOut.appendChild(summary);
      if (missing.length) {
        const hint = el('p', 'check-hint', 'Missing movies: ' + missing.map((m) => m.id).join(', '));
        checkFilesOut.appendChild(hint);
      }
      checkFilesOut.hidden = false;
    };

    const tasks = [];
    MOVIES.forEach((movie) => {
      // movie file
      tasks.push((probeCache.get(movie.id) && probeCache.get(movie.id).full
        ? probeCache.get(movie.id).promise
        : probeMovie(movie, { full: true })).then((res) => {
        movie._checkMovie = res.found === true ? res.url : null;
        markAvailability(movie, res.found === true ? true : res.found === false ? false : null);
        return res;
      }));
      // poster
      tasks.push(loadFirstImage(posterCandidates(movie)).then((found) => {
        movie._checkPoster = found ? found.url : null;
        if (found) {
          movie.posterSlots.forEach((slot) => {
            if (!slot.container.classList.contains('has-image')) applyPosterToSlot(movie, slot);
          });
        }
      }));
    });

    // Run with a small concurrency window so we don't fire hundreds of requests at once.
    let cursor = 0;
    const CONCURRENCY = 6;
    const worker = () => {
      if (cursor >= tasks.length) return Promise.resolve();
      const task = tasks[cursor++];
      return task.then(() => worker(), () => worker());
    };
    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) workers.push(worker());
    Promise.all(workers).then(() => {
      render();
      checkFilesBtn.disabled = false;
      if (label) label.textContent = labelText;
    });
  }

  function initChecker() {
    if (checkFilesBtn) checkFilesBtn.addEventListener('click', checkAllFiles);
  }

  /* ── 14. Boot ──────────────────────────────────────────────────────── */
  function init() {
    renderCounts();
    renderHero();
    renderChips();
    renderLibrary();
    renderSlugList();
    initLibraryControls();
    initChrome();
    initPlayer();
    initChecker();
    applyFilters();
    observeCards();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
