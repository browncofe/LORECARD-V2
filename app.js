'use strict';

const $ = (s) => document.querySelector(s);
const main = $('#main');
const dialog = $('#dialog');
const box = $('#dialogBody');
const dossierDialog = $('#dossierDialog');
const dossierBox = $('#dossierBody');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (k) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[k]));

const paths = {
  plus: 'M12 5v14M5 12h14',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4',
  search: 'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  share: 'M8 12l8-5m-8 6 8 4M7 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6m11-7a3 3 0 1 1 0 6 3 3 0 0 1 0-6m0 14a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
  more: 'M4 12h2m5 0h2m5 0h2',
  close: 'M5 5l14 14M19 5 5 19',
  copy: 'M8 8h12v13H8zM4 16H3V3h12v1',
  back: 'M19 12H5m6-6-6 6 6 6',
  spark: 'M12 3c0 6-3 9-9 9 6 0 9 3 9 9 0-6 3-9 9-9-6 0-9-3-9-9Z',
  file: 'M5 2h10l4 4v16H5zM14 2v5h5M8 13h8m-8 4h6',
  edit: 'm4 16-1 5 5-1L20 8l-4-4z',
  sort: 'M3 5h17M3 11h12M3 17h7',
  check: 'm4 12 5 5L20 6',
  trash: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'
};

const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;

const archiveIcon = () => `<svg class="archive-ico" viewBox="0 0 36 28" aria-hidden="true" fill="currentColor">
  <rect x="2" y="4" width="16" height="3"/><rect x="2" y="9" width="22" height="17" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="24" cy="17" r="7" fill="none" stroke="currentColor" stroke-width="2"/>
  <circle cx="24" cy="17" r="2"/>
  <rect x="6" y="13" width="6" height="2"/><rect x="6" y="17" width="8" height="2"/>
</svg>`;

const waveDivider = () => `<div class="wave-divider" aria-hidden="true">
  <svg viewBox="0 0 520 26" preserveAspectRatio="none" fill="none">
    <circle cx="13" cy="13" r="9" stroke="currentColor" stroke-opacity="0.45" stroke-width="1"/>
    <circle cx="13" cy="13" r="4" fill="currentColor" fill-opacity="0.85"/>
    <path d="M22 13 C 110 2, 220 24, 340 12 C 415 5, 470 16, 520 13" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.1"/>
    <path d="M22 13 C 120 22, 240 4, 360 15 C 430 21, 480 10, 520 13" stroke="currentColor" stroke-opacity="0.28" stroke-width="1"/>
    <path d="M22 13 C 150 10, 260 17, 520 13" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.9"/>
  </svg>
</div>`;

const key = 'lorecard.library.v1';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scrambleMap = new WeakMap();

let cards = [];
let storageFault = false;
let query = '';
let modeFilter = 'all';
let order = 'recent';
let exploreRefId = '';
let exploreQuery = '';
let exploreMode = 'all';
let exploreSort = 'match';
let featuredIndex = 0;
let draft = null;
let dirty = false;
let route = '';
let homeAction = '';
let eqActive = false;
let timer;

let sharedCard = null;
let avatarPending = false;

function notify(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove('on'), 3200);
}

function readLibrary() {
  const raw = localStorage.getItem(key);
  if (raw === null) {
    const t = Date.now();
    const initial = Lore.examples.map((c, i) => Lore.normalize({ ...c, sample: true, updated: t - i }));
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  const values = JSON.parse(raw);
  if (!Array.isArray(values)) throw Error();
  return values.map((c) => Lore.normalize(c));
}

function setStorageFault(failed) {
  storageFault = failed;
  $('#localStatus span').textContent = failed ? '無法儲存' : '本機儲存';
  $('#localStatus').classList.toggle('error', failed);
  $('#storageWarning').hidden = !failed;
}

function refreshLibrary() {
  try {
    cards = readLibrary();
    setStorageFault(false);
  } catch {
    setStorageFault(true);
  }
}

refreshLibrary();

function changeLibrary(fn) {
  try {
    const next = fn(readLibrary());
    localStorage.setItem(key, JSON.stringify(next));
    cards = next;
    setStorageFault(false);
    return true;
  } catch (e) {
    if (e.message === 'missing') notify('這張角色卡已從另一個分頁移除。');
    else {
      setStorageFault(true);
      notify('儲存失敗。請從「預覽提示詞」匯出 JSON 備份。');
    }
    return false;
  }
}

window.addEventListener('storage', (e) => {
  if (e.key !== key && e.key !== null) return;
  refreshLibrary();
  if (route === '#home') drawHome();
  if (route === '#explore') drawExplore();
});

const tags = (c) => c.tags.split(/[,，、\n]+/).map((t) => t.trim()).filter(Boolean);

function portrait(c) {
  if (c.image || c.portrait) return `<img alt="" src="${esc(c.image || 'assets/' + c.portrait + '.webp')}">`;
  return `<div class="initial">${esc((c.name || 'L').slice(0, 1))}</div>`;
}

function cardCode(c, idx = 0) {
  const num = String(idx + 1).padStart(2, '0');
  const code = (c.alias || 'UNKN').toUpperCase().slice(0, 10);
  return `LC-${num} // ${code}`;
}

function bloomFor(c) {
  const tones = {
    surveyor: 'rgba(158, 216, 230, 0.13)',
    mechanic: 'rgba(217, 195, 158, 0.14)',
    radio: 'rgba(164, 196, 188, 0.14)'
  };
  if (c?.portrait && tones[c.portrait]) return tones[c.portrait];
  if (c?.mode === 'big') return 'rgba(217, 195, 158, 0.12)';
  return 'rgba(158, 216, 230, 0.11)';
}

function setBloom(c) {
  const el = $('#bgBloom');
  if (el) el.style.setProperty('--bloom-color', bloomFor(c));
}

function setTelemetry(c) {
  const el = $('#telemetryText');
  if (!el) return;
  if (!c) {
    el.textContent = 'STANDBY // LOCAL ARCHIVE';
    el.dataset.id = '';
    return;
  }
  const label = `${(c.alias || 'DOSSIER').toUpperCase()} · ${c.name || 'UNNAMED'}`;
  el.dataset.id = c.id || '';
  scrambleText(el, label);
}

/* MSR-style cipher scramble reveal */
function scrambleText(el, target) {
  if (!el) return;
  const prev = scrambleMap.get(el);
  if (prev) cancelAnimationFrame(prev);
  if (reducedMotion.matches || !target) {
    el.textContent = target;
    return;
  }
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/:-';
  const len = target.length;
  let frame = 0;
  const total = 14;
  const step = () => {
    frame++;
    const locked = Math.floor((frame / total) * len);
    let out = '';
    for (let i = 0; i < len; i++) {
      if (i < locked || target[i] === ' ') out += target[i];
      else out += glyphs[(frame * 7 + i * 13) % glyphs.length];
    }
    el.textContent = out;
    if (frame < total) {
      scrambleMap.set(el, requestAnimationFrame(step));
    } else {
      el.textContent = target;
      scrambleMap.delete(el);
    }
  };
  scrambleMap.set(el, requestAnimationFrame(step));
}

/* Live 5-Axis Psyche Radar SVG (supports optional reference overlay) */
function psycheRadar(c, compareWith = null) {
  const values = Array.isArray(c?.big) && c.big.length === 5 ? c.big : [50, 50, 50, 50, 50];
  const labels = Lore.dimensions.map(([label]) => label);
  const cx = 130;
  const cy = 102;
  const maxR = 68;
  const pt = (i, r) => {
    const a = (-Math.PI / 2) + (i * Math.PI * 2) / 5;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const rings = [0.33, 0.66, 1].map((scale) => {
    const pts = labels.map((_, i) => pt(i, maxR * scale).map((n) => n.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.11)" stroke-width="1"/>`;
  }).join('');
  const axes = labels.map((lbl, i) => {
    const [x, y] = pt(i, maxR);
    const [lx, ly] = pt(i, maxR + 23);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#bcc1c8" font-family="JetBrains Mono, Consolas, monospace" font-size="12">${lbl}</text>`;
  }).join('');
  const toPoly = (arr) => arr.map((v, i) => pt(i, (v / 100) * maxR));
  const dataPts = toPoly(values);
  const poly = dataPts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
  const dots = dataPts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#9ed8e6"/>`).join('');

  let refLayer = '';
  if (compareWith && Array.isArray(compareWith.big) && compareWith.big.length === 5) {
    const refPts = toPoly(compareWith.big).map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
    refLayer = `<polygon points="${refPts}" fill="rgba(217, 195, 158, 0.08)" stroke="#d9c39e" stroke-width="1.3" stroke-dasharray="4 3"/>`;
  }

  return `<svg class="radar-svg" viewBox="0 0 260 202" aria-label="人格五維雷達圖">
    ${rings}${axes}${refLayer}
    <polygon points="${poly}" fill="rgba(158, 216, 230, 0.16)" stroke="#9ed8e6" stroke-width="1.5"/>
    ${dots}
  </svg>`;
}

/* MSR Top Header Equalizer Canvas */
function initHudEqualizer() {
  const canvas = $('#hudEq');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const bars = 42;
  let phase = 0;

  const draw = () => {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const active = eqActive || dossierDialog.open;
    const step = w / bars;

    for (let i = 0; i < bars; i++) {
      const taper = 1 - (i / bars) * 0.72;
      const wave = active
        ? (0.35 + 0.65 * Math.abs(Math.sin(phase * 0.11 + i * 0.42) * Math.cos(phase * 0.06 + i * 0.19)))
        : 0.12;
      const barH = active ? Math.max(2, wave * (h - 4) * taper) : 2;
      const x = i * step + 1;
      const y = (h - barH) / 2;

      if (active) {
        ctx.fillStyle = i < 14 ? 'rgba(158, 216, 230, 0.92)' : 'rgba(212, 216, 221, 0.65)';
      } else {
        ctx.fillStyle = 'rgba(212, 216, 221, 0.42)';
      }
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, 2, barH, 1);
      else ctx.rect(x, y, 2, barH);
      ctx.fill();
    }

    if (!reducedMotion.matches) {
      phase++;
      requestAnimationFrame(draw);
    }
  };
  draw();
}
function modal(title, body) {
  box.innerHTML = `<header class="modalhead"><h2 id="modalTitle">${esc(title)}</h2><button class="square" data-act="close" aria-label="關閉">${icon('close')}</button></header>${body}`;
  dialog.setAttribute('aria-labelledby', 'modalTitle');
  if (!dialog.open) dialog.showModal();
}

function openDossier(id, opts = {}) {
  const idx = cards.findIndex((x) => x.id === id);
  const c = opts.card || cards[idx];
  if (!c) return;
  const compareWith = opts.compareWith || null;
  const res = compareWith ? Lore.resonance(compareWith, c) : null;
  const isExplore = Boolean(opts.card);

  homeAction = c.id;
  setBloom(c);
  setTelemetry(c);

  const specRows = [
    ['英文代號 // ALIAS', c.alias || '—'],
    ['職業定位 // ROLE', c.role || '—'],
    ['角色身分 // IDENTITY', c.identity || '—'],
    ['年齡與種族 // BIO', [c.age ? `${c.age} 歲` : '', c.species].filter(Boolean).join(' · ') || '—'],
    ['所屬世界 // WORLD', c.world || '—'],
    ['人格模式 // PSYCHE', c.mode === 'big' ? 'BIG FIVE 大五人格' : `MBTI · ${c.mbti}`]
  ];

  dossierBox.innerHTML = `
    <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
    <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
    <div class="dossier-shell">
      <div class="dossier-topbar">
        <span class="dossier-id">${isExplore ? `RESONANCE ${res ? res.score + '%' : ''} // LOCAL` : `${esc(cardCode(c, Math.max(0, idx)))} // ARCHIVE DOSSIER`}</span>
        <button class="square" data-act="closeDossier" aria-label="關閉檔案檢視">${icon('close')}</button>
      </div>
      <div class="dossier-layout">
        <div class="dossier-art-wrap">
          <div class="dossier-art">
            ${portrait(c)}
            <span class="type">${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
            ${c.sample ? '<small class="sample">範例</small>' : ''}
          </div>
          <div class="dossier-stats-box">
            <div class="dossier-stats-head"><span>${compareWith ? 'DUAL PSYCHE OVERLAY' : 'PSYCHE MATRIX'}</span><span>${c.mode === 'big' ? 'BIG FIVE' : esc(c.mbti)}</span></div>
            ${psycheRadar(c, compareWith)}
            ${compareWith ? `
              <div class="explore-legend" style="justify-content:center;margin-top:6px">
                <span class="legend-dot"><i></i>${esc(c.name)}</span>
                <span class="legend-dot ref"><i></i>${esc(compareWith.name)}</span>
              </div>
              <p class="resonance-sub" style="text-align:center;margin-top:8px">五維 ${res.bigScore}% · MBTI ${res.mbtiScore}% · 標籤 ${res.tagScore}%</p>
            ` : ''}
          </div>
        </div>
        <div>
          <div class="dossier-title-row">
            <h2 class="dossier-title" id="dossierTitle">${esc(c.name)}</h2>
            <span class="alias">${esc(c.alias || 'PERSONA')}</span>
          </div>
          <p class="dossier-subtitle">${esc(c.role || '未設定職業')} · ${esc(c.world || '未知象限')}</p>
          ${waveDivider()}
          <div class="dossier-specs">
            ${specRows.map(([k, v]) => `<div class="spec-item"><span>${esc(k)}</span>${esc(v)}</div>`).join('')}
          </div>
          ${c.example ? `<blockquote class="dossier-quote">「${esc(c.example)}」</blockquote>` : ''}
          ${c.background ? `<div class="dossier-block"><h4>_BACKGROUND // 角色背景</h4><p>${esc(c.background)}</p></div>` : ''}
          ${c.relations ? `<div class="dossier-block"><h4>_RELATIONS // 社會關係</h4><p>${esc(c.relations)}</p></div>` : ''}
          ${c.goal ? `<div class="dossier-block"><h4>_GOAL // 目標與矛盾</h4><p>${esc(c.goal)}</p></div>` : ''}
          ${c.traits ? `<div class="dossier-block"><h4>_TRAITS // 行為特質</h4><p>${esc(c.traits)}</p></div>` : ''}
          ${c.voice ? `<div class="dossier-block"><h4>_VOICE // 說話方式</h4><p>${esc(c.voice)}</p></div>` : ''}
          ${tags(c).length ? `<div class="tags">${tags(c).map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          <div class="dossier-actions">
            ${isExplore
              ? `<button type="button" class="btn primary" data-act="cloneExplore" data-id="${esc(c.id)}">${icon('copy')}複製為創作參考</button>
                 <button type="button" class="btn" data-act="shareExplore" data-id="${esc(c.id)}">${icon('share')}查看提示詞 / 匯出</button>`
              : `<a class="btn primary" href="#edit/${encodeURIComponent(c.id)}" data-act="closeDossier">${icon('edit')}編輯檔案</a>
                 <button class="btn" data-act="shareFromDossier" data-id="${esc(c.id)}">${icon('share')}分享與匯出</button>`
            }
            <button class="btn ghost" data-act="closeDossier">返回列表</button>
          </div>
        </div>
      </div>
    </div>
  `;

  dossierDialog.setAttribute('aria-labelledby', 'dossierTitle');
  if (!dossierDialog.open) dossierDialog.showModal();
  scrambleText($('#dossierTitle'), c.name);
}

function featuredCard() {
  if (!cards.length) return null;
  if (featuredIndex >= cards.length) featuredIndex = 0;
  return cards[featuredIndex];
}

function renderHeroMonitor() {
  const c = featuredCard();
  if (!c) {
    return `<div class="hero-monitor">
      <div class="hero-backdrop-text" aria-hidden="true">PERSONA ARCHIVE</div>
      <div class="monitor-card corner-frame">
        <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
        <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
        <div class="monitor-media"><div class="initial">LC</div></div>
        <div class="monitor-info">
          <div class="monitor-meta"><span class="monitor-code">LC-00 // EMPTY</span><span>ARCHIVE</span></div>
          <h3 class="monitor-name">等待建檔</h3>
          <p class="monitor-role">建立第一份角色檔案或匯入 JSON</p>
          <div class="slash-rule"></div>
        </div>
      </div>
    </div>`;
  }

  return `<div class="hero-monitor">
    <div class="hero-backdrop-text" aria-hidden="true">${esc((c.alias || 'PERSONA').toUpperCase())} // ARCHIVE</div>
    <div class="monitor-card corner-frame" data-act="inspect" data-id="${esc(c.id)}" role="button" tabindex="0" aria-label="檢視精選角色 ${esc(c.name)}">
      <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
      <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
      <div class="monitor-media">${portrait(c)}</div>
      <div class="monitor-info">
        <div>
          <div class="monitor-meta">
            <span class="monitor-code">${esc(cardCode(c, featuredIndex))}</span>
            <span>${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
          </div>
          <h3 class="monitor-name" id="heroMonitorName">${esc(c.name)}</h3>
          <p class="monitor-role">${esc(c.role || '未設定職業')}</p>
          <p class="monitor-quote">${esc(c.example ? `「${c.example}」` : c.background || '點擊開啟完整角色檔案與人格矩陣。')}</p>
        </div>
        <div class="monitor-foot">
          <div class="monitor-dots" aria-label="切換焦點檔案">
            ${cards.slice(0, 6).map((item, i) => `<button type="button" data-focus="${i}" class="${i === featuredIndex ? 'active' : ''}" aria-label="焦點檔案 ${esc(item.name)}"></button>`).join('')}
          </div>
          <span class="alias">INSPECT &gt;&gt;&gt;</span>
        </div>
      </div>
    </div>
  </div>`;
}

function drawHome() {
  const fc = featuredCard();
  setBloom(fc);
  setTelemetry(fc);

  main.innerHTML = `
    <section class="hero">
      <div class="hero-in">
        <div class="hero-copy">
          <p class="hero-kicker">WELCOME TO // TACTICAL PERSONA TERMINAL</p>
          <div class="hero-lockup">
            <svg class="hero-stencil" viewBox="0 0 84 32" aria-hidden="true">
              <polygon points="4,28 13,4 22,4 13,28" fill="#d4d8dd"/>
              <polygon points="18,28 24,13 33,13 27,28" fill="#d4d8dd" opacity="0.86"/>
              <polygon points="35,28 44,4 58,4 55,11 49,11 45,21 53,21 50,28" fill="#d4d8dd"/>
              <polygon points="56,28 63,11 78,11 75,18 68,18 66,22 74,22 71,28" fill="#d4d8dd" opacity="0.7"/>
            </svg>
            <span class="hero-wordmark">LORECARD</span>
          </div>
          <h1 class="hero-title">角色檔案庫</h1>
          <p class="hero-sub">手寫或套用模板，將角色帶進 AI 對話。</p>

          <label class="pill-search hero-search">
            <input id="heroSearch" type="search" value="${esc(query)}" placeholder="搜尋名稱、代號或標籤" aria-label="搜尋角色檔案">
            ${icon('search')}
          </label>

          <div class="actions">
            <a href="#new" class="btn msr-play"><span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>建立新檔案</a>
            <button type="button" class="btn ghost" data-act="import">${icon('upload')}匯入 JSON</button>
          </div>
        </div>

        <div id="heroMonitorSlot">${renderHeroMonitor()}</div>

        <div class="hero-chrome">
          <span class="hero-watermark">A R C H I V E &nbsp; O F &nbsp; U N T O L D &nbsp; P E R S O N A S</span>
          <a href="#collectionSection" class="scroll-cue">瀏覽角色 ↓</a>
        </div>
      </div>
    </section>

    <section class="collection" id="collectionSection">
      <div class="librarybar">
        <div class="titleline">
          ${archiveIcon()}
          <h2>檔案陳列</h2>
          <span class="count" id="archiveCount">${String(cards.length).padStart(2, '0')} FILES</span>
        </div>
        <div class="controls">
          <div class="mode-tabs" role="group" aria-label="人格模式篩選">
            <button type="button" data-filter="all" aria-pressed="${modeFilter === 'all'}">ALL</button>
            <button type="button" data-filter="mbti" aria-pressed="${modeFilter === 'mbti'}">MBTI</button>
            <button type="button" data-filter="big" aria-pressed="${modeFilter === 'big'}">BIG FIVE</button>
          </div>
          <label class="pill-search">
            <input id="search" type="search" value="${esc(query)}" placeholder="搜尋檔案..." aria-label="搜尋角色或標籤">
            ${icon('search')}
          </label>
          <label class="sort">
            ${icon('sort')}
            <select id="order" aria-label="角色排序">
              <option value="recent">最近編輯</option>
              <option value="name">依名稱</option>
            </select>
          </label>
        </div>
      </div>
      <div class="slash-rule collection-rule" aria-hidden="true"></div>
      <div id="grid" class="grid"></div>
    </section>
  `;

  $('#order').value = order;
  renderGrid();
  if (fc) scrambleText($('#heroMonitorName'), fc.name);
}

function renderGrid() {
  const q = query.trim().toLowerCase();
  const filtered = cards
    .filter((c) => modeFilter === 'all' || c.mode === modeFilter)
    .filter((c) => !q || [c.name, c.role, c.alias, c.tags, c.world].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (order === 'name' ? a.name.localeCompare(b.name, 'zh-Hant') : b.updated - a.updated));

  const countEl = $('#archiveCount');
  if (countEl) countEl.textContent = `${String(filtered.length).padStart(2, '0')} FILES`;

  $('#grid').innerHTML = filtered.map((c, idx) => `
    <article class="card" data-id="${esc(c.id)}">
      <button type="button" class="visual" data-act="inspect" data-id="${esc(c.id)}" aria-label="檢視 ${esc(c.name)} 的完整檔案">
        ${portrait(c)}
        <span class="visual-code">${esc(cardCode(c, idx))}</span>
        <span class="type">${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
        ${c.sample ? '<small class="sample">範例</small>' : ''}
      </button>
      <div class="cardbody">
        <span class="card-kicker">_WORLD : ${esc(c.world || 'UNSPECIFIED')}</span>
        <div class="namerow">
          <button type="button" class="cardname" data-act="inspect" data-id="${esc(c.id)}">${esc(c.name)}</button>
          <span class="alias" lang="en">${esc(c.alias || 'NO-ALIAS')}</span>
        </div>
        <p class="role">${esc(c.role || '未設定職業')}</p>
        <div class="tags">${tags(c).slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
      </div>
      <div class="cardfoot">
        <div class="cardfoot-actions">
          <a href="#edit/${encodeURIComponent(c.id)}">${icon('edit')}編輯</a>
          <button type="button" data-act="share">${icon('share')}分享</button>
        </div>
        <button type="button" class="square" data-act="menu" aria-label="${esc(c.name)} 的更多操作">${icon('more')}</button>
      </div>
    </article>
  `).join('') || `
    <div class="empty">
      <h3>${storageFault ? '無法讀取此瀏覽器的角色庫' : (query || modeFilter !== 'all') ? '找不到符合條件的檔案' : '角色檔案庫尚無資料'}</h3>
      <p>${storageFault ? '請確認瀏覽器允許本機儲存。' : (query || modeFilter !== 'all') ? '試著清除搜尋關鍵字或切換模式篩選。' : '從一個角色構想開始，或匯入現有的 Lorecard JSON 檔案。'}</p>
      ${!query && modeFilter === 'all' && !storageFault ? '<a href="#new" class="btn primary">建立第一份角色檔案</a>' : ''}
    </div>
  `;
}

function getExploreRefCard() {
  if (!cards.length) return Lore.normalize({ ...Lore.examples[0], id: 'default-ref' });
  const found = cards.find((c) => c.id === exploreRefId);
  if (found) return found;
  exploreRefId = cards[0].id;
  return cards[0];
}

function renderExploreRefBar() {
  const ref = getExploreRefCard();
  const bar = $('#exploreRefBar');
  if (!bar) return;
  if (!cards.length) { bar.textContent = '目前沒有可比對的角色。'; return; }
  bar.innerHTML = `
    <div class="explore-ref-thumb">${portrait(ref)}</div>
    <div class="explore-ref-info">
      <div class="explore-ref-label">REFERENCE PERSONA // 選擇用來比對的基準角色</div>
      <div class="explore-ref-select-row">
        <select id="exploreRef" class="explore-ref-select" aria-label="選擇比對基準角色">
          ${cards.map((c) => `<option value="${esc(c.id)}" ${c.id === ref.id ? 'selected' : ''}>${esc(c.name)}（${c.mode === 'big' ? 'Big Five' : esc(c.mbti)}）</option>`).join('')}
        </select>
        <span class="alias">${esc(ref.role || 'UNSPECIFIED')}</span>
      </div>
    </div>
    <div class="explore-legend">
      <span class="legend-dot"><i></i>比對角色</span>
      <span class="legend-dot ref"><i></i>基準角色（${esc(ref.name)}）</span>
    </div>
  `;
}

function renderExploreGrid() {
  const grid = $('#exploreGrid');
  if (!grid) return;
  const ref = getExploreRefCard();
  const q = exploreQuery.trim().toLowerCase();

  const items = cards
    .filter((c) => c.id !== ref.id && !(c.sample && ref.alias && c.alias === ref.alias && c.name === ref.name))
    .filter((c) => exploreMode === 'all' || c.mode === exploreMode)
    .filter((c) => !q || [c.name, c.role, c.alias, c.tags, c.world].join(' ').toLowerCase().includes(q))
    .map((c) => ({ card: c, res: Lore.resonance(ref, c) }))
    .sort((a, b) => (exploreSort === 'match' ? b.res.score - a.res.score : b.card.updated - a.card.updated));

  const countEl = $('#exploreCount');
  if (countEl) countEl.textContent = `${String(items.length).padStart(2, '0')} SIGNALS`;


  grid.innerHTML = items.map(({ card: c, res }, idx) => `
    <article class="card" data-id="${esc(c.id)}">
      <button type="button" class="visual" data-act="inspectExplore" data-id="${esc(c.id)}" aria-label="檢視比對角色 ${esc(c.name)}">
        ${portrait(c)}
        <span class="visual-code">${esc(cardCode(c, idx))}</span>
        <span class="resonance-badge">${res.score}% MATCH</span>
        <span class="type">${c.mode === 'mbti' ? esc(c.mbti) : 'BIG FIVE'}</span>
      </button>
      <div class="cardbody">
        <span class="card-kicker">LOCAL // 本機檔案</span>
        <div class="namerow">
          <button type="button" class="cardname" data-act="inspectExplore" data-id="${esc(c.id)}">${esc(c.name)}</button>
          <span class="alias" lang="en">${esc(c.alias || 'PERSONA')}</span>
        </div>
        <p class="role">${esc(c.role || '未設定職業')}</p>
        <div class="resonance-meter">
          <div class="resonance-track"><div class="resonance-fill" style="width:${res.score}%"></div></div>
          <div class="resonance-sub">五維 ${res.bigScore}% · MBTI ${res.mbtiScore}% · 標籤 ${res.tagScore}%</div>
        </div>
        <div class="tags">${tags(c).slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
      </div>
      <div class="cardfoot">
        <div class="cardfoot-actions">
          <button type="button" data-act="inspectExplore" data-id="${esc(c.id)}">${icon('eye')}對比分析</button>
          <button type="button" data-act="cloneExplore" data-id="${esc(c.id)}">${icon('copy')}複製參考</button>
        </div>
      </div>
    </article>
  `).join('') || `
    <div class="empty">
      <h3>尚無符合條件的比對角色</h3>
      <p>請新增或匯入其他角色，或調整搜尋與篩選條件。</p>
      <a href="#new" class="btn primary">建立新檔案</a>
    </div>
  `;
}

function drawExplore() {
  const ref = getExploreRefCard();
  setBloom(ref);
  setTelemetry(ref);

  main.innerHTML = `
    <section class="explore">
      <div class="explore-head">
        <div>
          <p class="explore-kicker">RESONANCE EXPLORER // 相似角色探索系統</p>
          <h1>人格共振探索</h1>
          <p class="hint">選擇一張基準卡，與本機其他角色比對。分數依大五人格、MBTI 與標籤估算，僅供創作參考。</p>
        </div>
        <div class="actions">
          <a href="#new" class="btn primary">${icon('plus')}建立新檔案</a>
        </div>
      </div>

      <div class="explore-ref-bar" id="exploreRefBar"></div>

      <div class="librarybar">
        <div class="titleline">
          ${archiveIcon()}
          <h2>本機角色比對</h2>
          <span class="count" id="exploreCount">00 SIGNALS</span>
        </div>
        <div class="controls">
          <div class="mode-tabs" role="group" aria-label="探索模式篩選">
            <button type="button" data-ex-filter="all" aria-pressed="${exploreMode === 'all'}">ALL</button>
            <button type="button" data-ex-filter="mbti" aria-pressed="${exploreMode === 'mbti'}">MBTI</button>
            <button type="button" data-ex-filter="big" aria-pressed="${exploreMode === 'big'}">BIG FIVE</button>
          </div>
          <label class="pill-search">
            <input id="exploreSearch" type="search" value="${esc(exploreQuery)}" placeholder="搜尋比對角色、代號或標籤" aria-label="搜尋比對角色">
            ${icon('search')}
          </label>
          <label class="sort">
            ${icon('sort')}
            <select id="exploreSort" aria-label="探索排序">
              <option value="match">相似度最高</option>
              <option value="recent">最近編輯</option>
            </select>
          </label>
        </div>
      </div>
      <div class="slash-rule collection-rule" aria-hidden="true"></div>
      <div id="exploreGrid" class="grid"></div>
    </section>
  `;

  $('#exploreSort').value = exploreSort;
  renderExploreRefBar();
  renderExploreGrid();
}


function field(k, wide = false, multiline = false) {
  const placeholders = {
    name: '例如：岑霧',
    alias: '例如：MIST / ROOK',
    role: '例如：遺址測繪員',
    identity: '例如：舊港測繪隊前成員',
    age: '例如：27',
    species: '例如：人類',
    world: '時代、地點與世界規則',
    background: '例如：每逢退潮就回到舊港，尋找失蹤隊友留下的線索。',
    relations: '與其他人物或組織的關係',
    goal: '核心目標與內在矛盾',
    voice: '例如：習慣用短句，說話前會先停一下。',
    example: '一句能代表此人聲線的台詞',
    tags: '例如：冷靜、細心、舊港',
    traits: '例如：做決定前會先核對記錄'
  };
  return `<label class="field ${wide ? 'wide' : ''}">
    <span>${Lore.fields[k]}${k === 'name' ? '<em>必填</em>' : ''}</span>
    ${multiline
      ? `<textarea name="${k}" maxlength="6000" rows="3" placeholder="${esc(placeholders[k] || '')}">${esc(draft[k])}</textarea>`
      : `<input name="${k}" maxlength="${k === 'name' ? 100 : 6000}" value="${esc(draft[k])}" ${k === 'name' ? 'required aria-describedby="nameError"' : ''} placeholder="${esc(placeholders[k] || '')}">`
    }
    ${k === 'name' ? '<small class="error" id="nameError" role="alert"></small>' : ''}
  </label>`;
}

function persona() {
  const advanced = draft.mode === 'big';
  return `
    <div class="switcher" role="group" aria-label="人格模式">
      <button type="button" data-mode="mbti" aria-pressed="${!advanced}">基本 · MBTI</button>
      <button type="button" data-mode="big" aria-pressed="${advanced}">進階 · 大五人格</button>
    </div>
    <p class="hint">${advanced ? "拖曳滑桿設定傾向，左低右高。" : "每列選一項，組成角色的四個人格偏好。"}兩種模式會連動調整，提示詞只使用目前選擇的模式。</p>
    ${advanced
      ? Lore.dimensions.map(([l, low, high], i) => `
          <label class="slider">
            <span>${l}<output>${draft.big[i]}</output></span>
            <input type="range" aria-label="${l}" data-slider="${i}" value="${draft.big[i]}" min="0" max="100">
            <small><span>低 · ${low}</span><span>高 · ${high}</span></small>
          </label>
        `).join('')
      : Lore.pairs.map((pair, i) => `
          <div class="pref">
            <span>${['注意力傾向', '訊息獲取', '決策傾向', '生活態度'][i]}</span>
            <div>
              ${pair.map((v) => `<button type="button" data-pref="${v[0]}" data-index="${i}" aria-pressed="${draft.mbti[i] === v[0]}">${v[0]}　${v[1]}<small>${v[2]}</small></button>`).join('')}
            </div>
          </div>
        `).join('')
    }
  `;
}

function preview() {
  const p = $('#preview');
  if (!p || !draft) return;
  setBloom(draft);
  setTelemetry(draft);

  p.innerHTML = `
    <span class="corner-anchor tl"></span><span class="corner-anchor tr"></span>
    <span class="corner-anchor bl"></span><span class="corner-anchor br"></span>
    <div class="miniart">
      ${portrait(draft)}
      <span class="type">${draft.mode === 'big' ? 'BIG FIVE' : esc(draft.mbti)}</span>
    </div>
    <div class="previewbody">
      <span class="alias">${esc(draft.alias || 'LORECARD')}</span>
      <h3>${esc(draft.name || '未命名角色')}</h3>
      <p>${esc(draft.role || '角色預覽終端')}</p>
      <div class="tags">
        <span>${draft.mode === 'big' ? 'Big Five' : esc(draft.mbti)}</span>
        ${tags(draft).slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}
      </div>
      <div class="radar-wrap">
        <div class="radar-label"><span>大五人格參考圖</span><span>${draft.mode === 'big' ? 'BIG FIVE' : esc(draft.mbti)}</span></div>
        ${psycheRadar(draft)}
      </div>
      <button type="button" class="btn full" data-act="preview">${icon('file')}預覽提示詞</button>
    </div>
  `;
}


function templatePanel() {
  return `<section class="templates">
    <h2><span class="sec-code">START</span>從模板開始<span class="optional">選填</span></h2>
    <div class="template-list">
      ${Lore.examples.map((t, i) => `<article>
        <button type="button" class="template-look" data-look="${i}" aria-label="預覽${t.role}模板">
          ${portrait(t)}
          <span><strong>${t.role}</strong><small>${t.name} · ${t.mode === 'big' ? '大五人格' : t.mbti}</small></span>
        </button>
        <div><button type="button" data-look="${i}">預覽</button><button type="button" data-use="${i}">套用模板</button></div>
      </article>`).join('')}
    </div>
    <p class="hint">套用後可自由改寫。想從空白開始，直接填寫下方欄位即可。</p>
  </section>`;
}

function lookTemplate(i) {
  const t = Lore.examples[i];
  modal('模板預覽 ／ ' + t.role, `<div class="template-detail">
    ${portrait(t)}
    <h3>${t.name} <span class="alias">${t.alias}</span></h3>
    <p>${t.background}</p>
    <p class="hint">${t.mode === 'big' ? '大五人格' : t.mbti} · ${t.tags}</p>
    <blockquote>「${t.example}」</blockquote>
    <div class="modalactions">
      <button type="button" class="btn primary" data-use="${i}">套用模板</button>
      <button type="button" class="btn" data-act="close">返回</button>
    </div>
  </div>`);
}

function drawEditor() {
  const isNew = route === '#new';
  main.innerHTML = `
    <div class="editor">
      <a class="back" href="#home">${icon('back')}返回檔案庫</a>
      <div class="edithead">
        <div>
          <p class="edithead-kicker">${isNew ? 'NEW DOSSIER' : 'EDIT DOSSIER'} // LOCAL ARCHIVE</p>
          <h1>${isNew ? '建立角色檔案' : '編輯角色檔案'}</h1>
        </div>
        <button type="button" class="btn primary" data-act="save">${icon('check')}儲存檔案</button>
      </div>
      <div class="editgrid">
        <div class="sections">
          ${isNew ? templatePanel() : ''}
          <section id="basic">
            <h2><span class="sec-code">01</span>基本資料</h2>
            <div class="formgrid">
              ${field('name')}${field('role')}
              ${field('background', true, true)}
              ${field('traits')}${field('tags')}
            </div>
          </section>
          <section>
            <h2><span class="sec-code">02</span>角色人格</h2>
            <div id="persona">${persona()}</div>
          </section>
          <details class="extras">
            <summary>進階設定 <small>頭像、世界觀、動機與說話方式</small></summary>
            <div class="formgrid">
              <label class="field wide">
                <span>角色頭像（JPG、PNG 或 WebP，最多 10 MB）</span>
                <input type="file" id="avatar" accept="image/png,image/jpeg,image/webp">
              </label>
              <button type="button" class="btn" data-act="clearAvatar" ${draft.image || draft.portrait ? '' : 'hidden'}>移除頭像</button>
              ${['alias','identity','age','species'].map(k => field(k)).join('')}
              ${field('world',true)}
              ${['relations','goal','voice','example'].map(k => field(k,true,true)).join('')}
            </div>
          </details>
          <div class="actions savebottom">
            <button type="button" class="btn primary" data-act="save">${icon('check')}儲存檔案</button>
            <button type="button" class="btn ghost" data-act="preview">${icon('file')}預覽提示詞</button>
          </div>
          <p class="hint">只需填寫角色名稱即可儲存。檔案留在此瀏覽器，可從「分享」匯出 JSON 備份。</p>
        </div>
        <aside><div id="preview" class="corner-frame"></div></aside>
      </div>
    </div>`;
  preview();
}

function validateDraft() {
  const name = $('input[name=name]');
  if (!draft || !name) return false;
  draft.name = name.value;
  if (draft.name.trim()) return true;
  $('#nameError').textContent = '請填寫角色名稱，例如「岑霧」。';
  name.setAttribute('aria-invalid', 'true');
  name.focus({preventScroll:true});
  name.scrollIntoView({block:'center'});
  return false;
}


// Handle direct links, back/forward, and repeated clicks through the same path.
function navigate(next = location.hash || '#home', incoming = null, replace = false) {
  let existing = null;
  if (next.startsWith('#edit/')) {
    existing = cards.find(c => encodeURIComponent(c.id) === next.slice(6));
    if (!existing) {
      next = '#home';
      replace = true;
      notify('找不到這份角色檔案，已返回檔案庫。');
    }
  } else if (!['#new','#home','#explore'].includes(next)) {
    next = '#home';
  }
  const inEditor = next === '#new' || existing;
  const sameView = next === route && !incoming &&
    (inEditor ? draft && $('#basic') : next === '#home' ? $('#grid') : $('#exploreGrid'));
  if (!sameView && dirty && !confirm(incoming ? '要以新內容取代尚未儲存的草稿嗎？' : '放棄尚未儲存的修改？')) {
    if (location.hash !== route) history.replaceState(null, '', route);
    return false;
  }
  if (dialog.open) dialog.close();
  if (dossierDialog.open) dossierDialog.close();
  if (location.hash !== next && (location.hash || next !== '#home')) {
    if (replace) history.replaceState(null, '', next);
    else history.pushState(null, '', next);
  }
  if (!sameView) {
    const nextDraft = incoming || (existing ? Lore.normalize(existing) : next === '#new' ? Lore.empty() : null);
    draft = nextDraft;
    dirty = !!incoming;
    avatarPending = false;
    route = next;
    if (draft) drawEditor();
    else if (next === '#explore') drawExplore();
    else drawHome();
  }
  const active = next === '#home' ? 'homeNav' : next === '#explore' ? 'exploreNav' : 'newNav';
  for (const link of document.querySelectorAll('.hud-nav a')) {
    link.classList.toggle('active', link.id === active);
    if (link.id === active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = (next === '#home' ? '檔案陳列' : next === '#explore' ? '探索共振' : next === '#new' ? '建立檔案' : '編輯檔案') + '｜LORECARD';
  scrollTo({top:0, behavior:'instant'});
  main.focus({preventScroll:true});
  return true;
}

function share(c, previewOnly = false) {
  sharedCard = c;
  modal(
    previewOnly ? '提示詞預覽' : `分享角色 ／ ${c.name}`,
    `<ol class="guide">
      <li>複製下方完整提示詞。</li>
      <li>開啟 <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT ↗</a> 或其他 AI 對話，貼上並送出。</li>
      <li>輸入第一句話，例如「今天過得怎麼樣？」</li>
    </ol>
    <textarea id="prompt" readonly rows="8" aria-label="結構化角色提示詞">${esc(Lore.prompt(c))}</textarea>
    <div class="modalactions">
      <button type="button" class="btn primary" data-act="copy">${icon('copy')}複製提示詞</button>
      <button type="button" class="btn ghost" data-act="export">${icon('file')}匯出 JSON</button>
    </div>
    <p class="hint" role="status" id="copyStatus">想轉移或備份角色，請匯出 JSON，再從另一台裝置的「匯入」載入。</p>`
  );
}
function openImport() {
  modal(
    'IMPORT DOSSIER // 匯入角色',
    `<p class="help">選取 Lorecard 匯出的 JSON 檔，或直接貼上內容。載入後可先預覽編輯再儲存。</p>
    <label class="field"><span>_FILE // 角色 JSON 檔</span><input type="file" accept=".json,application/json" id="jsonfile"></label>
    <label class="field"><span>_PAYLOAD // JSON 內容</span><textarea id="jsontext" rows="7" placeholder='{ "format": "lorecard", "version": 1, ... }'></textarea></label>
    <p class="error" role="alert" id="importerr"></p>
    <div class="modalactions"><button type="button" class="btn primary" data-act="read">載入檔案</button></div>`
  );
}

function syncPersonality(mode) {
  if (mode === draft.mode) return;
  draft.mode = mode;
  dirty = true;
  $('#persona').innerHTML = persona();
  preview();
}

function syncPref(i, v) {
  if (draft.mbti[i] === v) return;
  draft.mbti = draft.mbti.slice(0, i) + v + draft.mbti.slice(i + 1);
  const idx = [2, 0, 3, 1][i];
  const higher = 'ENFJ'.includes(v);
  draft.big[idx] = higher ? Math.max(65, draft.big[idx]) : Math.min(35, draft.big[idx]);
  dirty = true;
  $('#persona').innerHTML = persona();
  preview();
  document.querySelector(`[data-pref="${v}"]`)?.focus();
}


async function copyPrompt() {
  const area = $('#prompt');
  const status = $('#copyStatus');
  let copied = false;
  try {
    await navigator.clipboard.writeText(area.value);
    copied = true;
  } catch {
    area.focus();
    area.select();
    try { copied = document.execCommand('copy'); } catch {}
  }
  status.textContent = copied ? '已複製！請貼入 AI 對話並送出。' : '已選取文字，請用複製指令或長按複製。';
  if (copied && area.isConnected) box.querySelector('[data-act=copy]').innerHTML = icon('check') + '已複製提示詞';
}

function resetFilters() {
  query = '';
  modeFilter = 'all';
  order = 'recent';
  featuredIndex = 0;
}

function save() {
  if (!validateDraft()) return;
  if (avatarPending) return notify('正在處理頭像，請稍候再儲存。');
  let card;
  try {
    card = Lore.normalize({...draft, sample:false, updated:Date.now()});
  } catch (err) {
    notify(err.message);
    return;
  }
  if (changeLibrary(all => {
    if (route !== '#new' && !all.some(c => c.id === card.id)) throw Error('missing');
    return [card, ...all.filter(c => c.id !== card.id)];
  })) {
    dirty = false;
    resetFilters();
    navigate('#home', null, true);
    notify(`已將「${card.name}」儲存至此瀏覽器。`);
  }
}


/* Hover feedback for MSR bloom & header equalizer */
document.addEventListener('pointerover', (e) => {
  const cardEl = e.target.closest('.card, .monitor-card');
  if (cardEl) {
    eqActive = true;
    const id = cardEl.dataset.id;
    const c = cards.find((x) => x.id === id);
    if (c) {
      setBloom(c);
      setTelemetry(c);
    }
  }
});

document.addEventListener('pointerout', (e) => {
  const cardEl = e.target.closest('.card, .monitor-card');
  if (cardEl && !cardEl.contains(e.relatedTarget)) {
    eqActive = false;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'heroSearch') {
    e.preventDefault();
    $('#collectionSection')?.scrollIntoView({ behavior: 'smooth' });
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.monitor-card')) {
    e.preventDefault();
    openDossier(e.target.dataset.id);
  }
});

document.addEventListener('click', async (e) => {
  const focusBtn = e.target.closest('[data-focus]');
  if (focusBtn) {
    e.stopPropagation();
    featuredIndex = Number(focusBtn.dataset.focus);
    const slot = $('#heroMonitorSlot');
    if (slot) {
      slot.innerHTML = renderHeroMonitor();
      const fc = featuredCard();
      setBloom(fc);
      setTelemetry(fc);
      if (fc) scrambleText($('#heroMonitorName'), fc.name);
    }
    return;
  }

  const filterBtn = e.target.closest('[data-filter]');
  if (filterBtn) {
    modeFilter = filterBtn.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.filter === modeFilter));
    });
    renderGrid();
    return;
  }

  const exFilterBtn = e.target.closest('[data-ex-filter]');
  if (exFilterBtn) {
    exploreMode = exFilterBtn.dataset.exFilter;
    document.querySelectorAll('[data-ex-filter]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.exFilter === exploreMode));
    });
    renderExploreGrid();
    return;
  }

  const inspectTarget = e.target.closest('[data-act="inspect"]');
  if (inspectTarget) {
    openDossier(inspectTarget.dataset.id);
    return;
  }

  const telBtn = e.target.closest('#hudTelemetry');
  if (telBtn) {
    if (draft) {
      if (validateDraft()) share(draft, true);
      return;
    }
    const id = $('#telemetryText')?.dataset.id;
    if (id && cards.some((x) => x.id === id)) openDossier(id);
    else if (cards.length) openDossier(cards[0].id);
    return;
  }

  const b = e.target.closest('button, a');
  if (!b) return;

  if (b.matches('a[href^="#"]') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    if (b.hash === '#main') { main.focus(); return; }
    if (b.hash === '#collectionSection') { $('#collectionSection')?.scrollIntoView(); return; }
    navigate(b.hash);
    return;
  }
  if (b.dataset.look !== undefined) return lookTemplate(Number(b.dataset.look));
  if (b.dataset.use !== undefined) {
    const t = Lore.examples[Number(b.dataset.use)];
    if (navigate('#new', Lore.normalize(t, {transfer:true}))) {
      $('#basic').scrollIntoView({block:'start'});
      $('input[name=name]').focus({preventScroll:true});
      notify('已套用模板，修改後可另存為新角色。');
    }
    return;
  }

  if (b.dataset.act === 'closeDossier') {
    dossierDialog.close();
    return;
  }

  if (b.dataset.mode) {
    syncPersonality(b.dataset.mode);
    document.querySelector(`[data-mode="${b.dataset.mode}"]`)?.focus();
    return;
  }
  if (b.dataset.pref) {
    syncPref(Number(b.dataset.index), b.dataset.pref);
    return;
  }

  const action = b.dataset.act;
  if (!action) return;

  const id = b.dataset.id || b.closest('[data-id]')?.dataset.id || homeAction;
  const c = cards.find((x) => x.id === id);

  if (action === 'close') { dialog.close(); return; }

  if (action === 'storage') {
    modal('本機儲存與備份', `<p class="help">角色只會儲存在目前裝置的這個瀏覽器。更換網址、瀏覽器或清除網站資料後，可能無法再讀取。</p>
    <p class="help">在角色卡點「分享」→「匯出 JSON」即可備份。換裝置時點「匯入」，載入檔案後再按「儲存檔案」。</p>
    <button type="button" class="btn primary" data-act="close">知道了</button>`);
    return;
  }
  if (action === 'clearAvatar') {
    draft.image = draft.portrait = '';
    b.hidden = true;
    dirty = true;
    preview();
    return;
  }
  if (action === 'inspectExplore' && c) return openDossier(id, {card:c, compareWith:getExploreRefCard()});
  if (action === 'cloneExplore' && c) {
    navigate('#new', Lore.normalize({...c, name:c.name.slice(0,92)+'（參考）'}, {transfer:true}));
    return;
  }
  if (action === 'save') return save();
  if (action === 'import') return openImport();
  if (action === 'read') {
    let imported;
    try { imported = Lore.imported($('#jsontext').value); }
    catch (err) { $('#importerr').textContent = err.message; return; }
    if (navigate('#new', imported)) notify('角色已載入，可編輯後儲存。');
    return;
  }
  if (action === 'copy') return copyPrompt();
  if (action === 'preview') {
    if (validateDraft()) share(draft, true);
    return;
  }
  if (action === 'export') {
    const source = sharedCard;
    if (!source) return;
    if (!source.name.trim()) { notify('請先填寫角色名稱。'); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(Lore.record(source), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (source.name.replace(/[^\p{L}\p{N}_-]/gu, '_') || 'lorecard') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (!c) return;
  if (action === 'shareFromDossier' || action === 'shareExplore') {
    dossierDialog.close();
    share(c);
    return;
  }
  if (action === 'share') { share(c); return; }
  if (action === 'menu') {
    homeAction = c.id;
    modal(
      `${c.name} // OPERATIONS`,
      `<div class="menulist">
        <button type="button" data-act="inspectFromMenu">${icon('eye')}檢視角色檔案</button>
        <a href="#edit/${encodeURIComponent(c.id)}">${icon('edit')}編輯角色</a>
        <button type="button" data-act="duplicate">${icon('copy')}複製角色卡</button>
        <button type="button" data-act="delete" class="danger">${icon('trash')}刪除角色</button>
      </div>`
    );
    return;
  }
  if (action === 'inspectFromMenu') {
    dialog.close();
    openDossier(c.id);
    return;
  }
  if (action === 'duplicate') {
    const d = Lore.normalize({...c, name:c.name.slice(0,95)+'（副本）'}, {transfer:true});
    if (changeLibrary(all => [d, ...all])) {
      resetFilters();
      dialog.close();
      drawHome();
      notify('已建立獨立副本');
    }
    return;
  }
  if (action === 'delete') {
    modal(
      `DELETE // 「${c.name}」`,
      `<p class="help">這張角色卡會從此瀏覽器移除。建議先透過分享視窗匯出 JSON 備份。</p>
      <div class="modalactions">
        <button type="button" class="btn ghost" data-act="close" autofocus>保留檔案</button>
        <button type="button" class="btn destructive" data-act="confirmdelete">確認刪除</button>
      </div>`
    );
    return;
  }
  if (action === 'confirmdelete' && changeLibrary((all) => all.filter((x) => x.id !== id))) {
    dialog.close();
    featuredIndex = 0;
    drawHome();
    notify('角色檔案已刪除');
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'exploreSearch') { exploreQuery = el.value; renderExploreGrid(); return; }
  if (el.id === 'search' || el.id === 'heroSearch') {
    query = el.value;
    if (el.id === 'search' && $('#heroSearch')) $('#heroSearch').value = query;
    if (el.id === 'heroSearch' && $('#search')) $('#search').value = query;
    renderGrid();
    return;
  }
  if (el.name && Object.prototype.hasOwnProperty.call(Lore.fields, el.name) && draft) {
    draft[el.name] = el.value;
    if (el.name === 'name' && el.value.trim()) {
      el.removeAttribute('aria-invalid');
      $('#nameError').textContent = '';
    }
    dirty = true;
    preview();
    return;
  }
  if (el.hasAttribute('data-slider')) {
    const i = Number(el.dataset.slider);
    const v = Number(el.value);
    draft.big[i] = v;
    el.parentElement.querySelector('output').value = v;
    if (i < 4 && v !== 50) {
      const idx = [1, 3, 0, 2][i];
      const letter = v > 50 ? 'NJEF'[i] : 'SPIT'[i];
      draft.mbti = draft.mbti.slice(0, idx) + letter + draft.mbti.slice(idx + 1);
    }
    dirty = true;
    preview();
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'exploreRef') {
    exploreRefId = el.value;
    renderExploreRefBar();
    renderExploreGrid();
    return;
  }
  if (el.id === 'exploreSort') {
    exploreSort = el.value;
    renderExploreGrid();
    return;
  }
  if (el.id === 'order') {
    order = el.value;
    renderGrid();
    return;
  }
  const file = el.files?.[0];
  if (!file) return;
  if (el.id === 'jsonfile') {
    try {
      if (file.size > 1000000) throw Error('角色檔超過 1 MB。');
      const raw = await file.text();
      if (!el.isConnected) return;
      $('#jsontext').value = raw;
      $('#importerr').textContent = '';
    } catch (err) {
      if (el.isConnected) $('#importerr').textContent = err.message;
    }
    return;
  }
  if (el.id === 'avatar') {
    const target = draft;
    avatarPending = true;
    el.disabled = true;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw Error('請選擇 10 MB 以下的 JPG、PNG 或 WebP。');
      }
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 420;
      const size = Math.min(bmp.width, bmp.height);
      canvas.getContext('2d').drawImage(bmp, (bmp.width - size) / 2, (bmp.height - size) / 2, size, size, 0, 0, 420, 420);
      bmp.close();
      if (draft === target) {
        $('[data-act=clearAvatar]').hidden = false;
        draft.image = canvas.toDataURL('image/jpeg', 0.8);
        dirty = true;
        preview();
      }
    } catch (err) {
      notify(err.message);
    }
    if (target === draft) avatarPending = false;
    el.disabled = false;
    el.value = '';
  }
});

/* Click backdrop to close dialogs cleanly */
[dialog, dossierDialog].forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
});

window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('hashchange', () => navigate());
navigate();
initHudEqualizer();
