import {
  RARITY_CONFIG,
  loadGiftsDatabase,
  getGifts,
  getStarterCases,
  getGiftById,
  getGiftByName,
  rollCaseItem,
  getItemChance,
  getModelsForGift,
  getTotalModelsCount,
  CASE_THEMES,
  CASE_ACCENTS,
  CASE_PATTERNS,
  CASE_EMBLEMS,
  CASE_BADGES,
  calcSmartCaseWeights,
  calcAutoCasePrice,
  clampCaseWeight,
  hydrateCustomCase,
  encodeCaseShareToken,
  decodeCaseShareToken,
  loadCommunityCases,
  publishCommunityCaseToServer,
  deleteCommunityCaseFromServer,
} from './data.js?v=40';
import { sound } from './sound.js?v=40';
import { icon } from './icons.js?v=40';

const STORAGE_KEY = 'tngifts_state_v1';
const CUSTOM_CASES_KEY = 'tngifts_custom_cases_v1';
const FAKE_NAMES = [
  '@ton_whale',
  '@durov_fan',
  '@pepe_hunter',
  '@crypto_kira',
  '@star_collector',
  '@tg_lucky',
  '@nft_bro',
  '@alex_ton',
];

const CARD_WIDTH = 136;
const CARD_GAP = 12;
const STEP = CARD_WIDTH + CARD_GAP;
const WIN_INDEX = 46;
const REEL_LENGTH = 58;
const STARS_PER_TON = 70;
const DEPOSIT_HOURLY_LIMIT = 1000;
const DEPOSIT_WINDOW_MS = 60 * 60 * 1000;

const state = {
  tab: 'cases',
  currency: 'ton', // 'ton' | 'stars' | 'gram'
  balance: 100,
  inventory: [],
  depositHistory: [],
  freeCooldownUntil: 0,
  openedCount: 0,
  soundOn: true,
  streamerMode: false,
  activeCaseId: null,
  showDeposit: false,
  fastMode: false,
  openCount: 1,
  spinning: false,
  wonEntries: [],
  soldWonUids: {},
  lastReels: null,
  lastTrackOffsets: null,
  liveDrops: [],
  toast: null,
  // Database filters
  dbQuery: '',
  dbRarity: 'all',
  dbKind: 'all', // 'all' | 'base' | 'models'
  dbSort: 'price-desc',
  activeModelsGift: null,
  // Upgrade state
  upgradeSourceUids: [],
  upgradeSourceTouched: false,
  upgradeTargetId: null,
  upgradeChancePreset: null,
  upgradeQuickPick: null,
  upgradeAddedTon: 0,
  upgradeFast: false,
  upgradeSpinning: false,
  upgradeRotation: 0,
  upgradeResult: null,
  upgradeMobileTab: 'target',
  upgradeSearch: '',
  upgradeMult: 'all', // 'all' | '1.5' | '2' | '3' | '5'
  upgradePriceMin: '',
  upgradePriceMax: '',
  upgradeTargetSort: 'asc', // 'asc' | 'desc'
  upgradeInvSort: 'desc', // 'desc' | 'asc'
  promoStatus: null,
  usedPromos: [],
  // Custom cases & builder
  customCases: [],
  myCaseIds: [],
  serverCommunitySync: false,
  showCaseBuilder: false,
  caseBuilder: null,
};

const VALID_PROMOS = {
  TNGIFTS: 300,
  PEPE: 250,
  DUROV: 200,
  GAZYAVA: 150,
  KIRIKI: 150,
  FREE: 100,
};

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const YT_SENSITIVE_RE =
  /shit|poop|poo|scat|stinky|kinky|cigar|baked|herbalist|purple haze|thug life|beer|wine|champagne|cocktail|vampire|coffin|tombstone|blood|devil|demon|hellscape|dirty bomb|flush|stool|dung|dead/i;

function sf(normalText, safeText) {
  return state.streamerMode ? safeText : normalText;
}

function ytSafeGiftName(name) {
  const str = String(name || '');
  if (!state.streamerMode) return str;
  if (str.startsWith('Happy Brownie · ') && YT_SENSITIVE_RE.test(str)) {
    return 'Happy Brownie · Collector';
  }
  if (str.startsWith('Pet Snake · ') && YT_SENSITIVE_RE.test(str)) {
    return 'Pet Snake · Emerald';
  }
  if (str.startsWith('Snoop Cigar')) {
    return str.replace(/Snoop Cigar/gi, 'Vintage Tube').replace(YT_SENSITIVE_RE, 'Edition');
  }
  if (str.startsWith('Snoop Dogg')) {
    return str.replace(/Snoop Dogg/gi, 'Hip-Hop Buddy').replace(YT_SENSITIVE_RE, 'Edition');
  }
  if (str.startsWith('Vintage Cigar')) {
    return str.replace(/Vintage Cigar/gi, 'Retro Keepsake').replace(YT_SENSITIVE_RE, 'Classic');
  }
  if (str.startsWith('Spiced Wine')) {
    return str.replace(/Spiced Wine/gi, 'Berry Nectar').replace(YT_SENSITIVE_RE, 'Special');
  }
  if (/^Champagne Bottle$/i.test(str)) return 'Sparkling Bottle';
  if (/^Vampire Coffin$/i.test(str)) return 'Mystery Chest';
  if (/^RIP Tombstone$/i.test(str)) return 'Stone Monument';
  if (/^Coconut Cocktail$/i.test(str)) return 'Tropical Coconut';
  return str.replace(YT_SENSITIVE_RE, 'Edition');
}

function ytSafeCaseView(c) {
  if (!state.streamerMode || !c) return c;
  if (c.id === 'kakulka') {
    const brownie = getGiftByName('Happy Brownie');
    return {
      ...c,
      name: 'Брауни Микс',
      subtitle: 'Коллекционные серии Happy Brownie без реальных денег',
      badge: 'MIX',
      coverImage: null,
      coverGiftId: brownie?.id || c.coverGiftId,
    };
  }
  const safeNameMap = {
    'ton-starter': 'Базовый Микс',
    'gazyava-kiriki': 'Еда и Напитки',
    'free-welcome': 'Стартовый Бокс',
  };
  const safeBadge = String(c.badge || '').replace(/TON/gi, 'PTS').replace(/★/g, 'PTS');
  const rawName = safeNameMap[c.id] || ytSafeGiftName(c.name).replace(/TON/gi, 'PTS').replace(/какульк[а-я]*/gi, 'Брауни');
  return {
    ...c,
    name: rawName,
    badge: safeBadge,
    subtitle: String(c.subtitle || '')
      .replace(/какашк[а-я]*/gi, 'модели')
      .replace(/кейс[а-я]*/gi, 'набор')
      .replace(/рулетк[а-я]*/gi, 'лента')
      .replace(/рыночным ценам/gi, 'игровым очкам')
      .replace(/TON/gi, 'PTS'),
  };
}

function giftImgTag(gift, extraClass = '', extraStyle = '', eager = false) {
  return `<img src="${esc(gift.image)}" alt="${esc(ytSafeGiftName(gift.name))}" class="${extraClass}" style="${extraStyle}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(gift.fallbackImage)}';}" />`;
}

function fmtPrice(tonAmount, { fixed2 = false, signed = false } = {}) {
  const num = Number(tonAmount) || 0;
  const prefix = signed && num > 0 ? '+' : '';
  if (state.streamerMode) {
    const formatted = fixed2 ? num.toFixed(2) : String(Number(num.toFixed(2)));
    return `${prefix}${formatted} PTS`;
  }
  if (state.currency === 'stars') {
    const starsVal = Math.round(num * STARS_PER_TON);
    return `${prefix}${starsVal.toLocaleString('ru-RU')} ★`;
  }
  const unit = state.currency === 'gram' ? 'GRAM' : 'TON';
  const formatted = fixed2 ? num.toFixed(2) : String(Number(num.toFixed(2)));
  return `${prefix}${formatted} ${unit}`;
}

function fmtBalance(tonAmount) {
  return fmtPrice(tonAmount, { fixed2: state.streamerMode || state.currency !== 'stars' });
}

function currencyUnitLabel() {
  if (state.streamerMode) return 'Очки PTS';
  if (state.currency === 'stars') return 'Звёзды ★';
  if (state.currency === 'gram') return 'GRAM';
  return 'TON';
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed.currency === 'ton' || parsed.currency === 'stars' || parsed.currency === 'gram') {
      state.currency = parsed.currency;
    }
    if (typeof parsed.balance === 'number') state.balance = parsed.balance;
    if (Array.isArray(parsed.inventory)) state.inventory = parsed.inventory;
    if (Array.isArray(parsed.depositHistory)) {
      const now = Date.now();
      state.depositHistory = parsed.depositHistory
        .filter((e) => e && Number.isFinite(Number(e.ts)) && Number.isFinite(Number(e.amount)) && Number(e.amount) > 0 && now - Number(e.ts) < DEPOSIT_WINDOW_MS)
        .map((e) => ({ ts: Number(e.ts), amount: Number(e.amount) }));
    }
    if (typeof parsed.freeCooldownUntil === 'number') state.freeCooldownUntil = parsed.freeCooldownUntil;
    if (typeof parsed.openedCount === 'number') state.openedCount = parsed.openedCount;
    if (Array.isArray(parsed.usedPromos)) state.usedPromos = parsed.usedPromos;
    if (typeof parsed.upgradeFast === 'boolean') state.upgradeFast = parsed.upgradeFast;
    if (typeof parsed.streamerMode === 'boolean') state.streamerMode = parsed.streamerMode;
  } catch {
    // ignore
  }
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        currency: state.currency,
        balance: state.balance,
        inventory: state.inventory,
        depositHistory: pruneDepositHistory(),
        freeCooldownUntil: state.freeCooldownUntil,
        openedCount: state.openedCount,
        usedPromos: state.usedPromos,
        upgradeFast: state.upgradeFast,
        streamerMode: state.streamerMode,
      })
    );
  } catch {
    // ignore
  }
}

function pruneDepositHistory(now = Date.now()) {
  const list = Array.isArray(state.depositHistory) ? state.depositHistory : [];
  const fresh = list
    .filter((e) => e && Number.isFinite(Number(e.ts)) && Number.isFinite(Number(e.amount)) && Number(e.amount) > 0 && now - Number(e.ts) < DEPOSIT_WINDOW_MS)
    .map((e) => ({ ts: Number(e.ts), amount: Number(e.amount) }))
    .sort((a, b) => a.ts - b.ts);
  state.depositHistory = fresh;
  return fresh;
}

function getDepositQuota(now = Date.now()) {
  const history = pruneDepositHistory(now);
  const used = Number(history.reduce((s, e) => s + e.amount, 0).toFixed(2));
  const remaining = Math.max(0, Number((DEPOSIT_HOURLY_LIMIT - used).toFixed(2)));
  const oldestTs = history.length ? history[0].ts : 0;
  const resetInMs = oldestTs ? Math.max(0, oldestTs + DEPOSIT_WINDOW_MS - now) : 0;
  return { limit: DEPOSIT_HOURLY_LIMIT, used, remaining, resetInMs };
}

function fmtCountdownMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getCooldownLeft() {
  return Math.max(0, state.freeCooldownUntil - Math.floor(Date.now() / 1000));
}

let toastTimer = null;
function showToast(msg) {
  state.toast = msg;
  if (toastTimer) clearTimeout(toastTimer);
  renderToast();
  toastTimer = setTimeout(() => {
    state.toast = null;
    renderToast();
  }, 3200);
}

function renderToast() {
  const existing = document.getElementById('toast-root');
  if (!existing) return;
  existing.innerHTML = state.toast
    ? `<div class="toast-banner">${icon('sparkles', 16, '#4ade80')}<span>${esc(state.toast)}</span></div>`
    : '';
}

function addLiveDrop(user, gift) {
  state.liveDrops = [{ id: `live-${Date.now()}-${Math.random()}`, user, gift }, ...state.liveDrops.slice(0, 14)];
  const strip = document.getElementById('live-strip');
  if (strip) {
    strip.innerHTML = renderLiveChips();
  }
}

function renderLiveChips() {
  const sourceDrops = state.streamerMode
    ? state.liveDrops.filter((d) => !YT_SENSITIVE_RE.test(d.gift.name))
    : state.liveDrops;
  return sourceDrops
    .map((drop, i) => {
      const rCfg = RARITY_CONFIG[drop.gift.rarity];
      const safeUser = state.streamerMode ? `collector_${(i % 9) + 1}` : drop.user;
      return `
        <div class="live-drop-chip" style="--chip-border: ${rCfg.border}">
          ${giftImgTag(drop.gift)}
          <div class="live-drop-meta">
            <span class="live-drop-name">${esc(ytSafeGiftName(drop.gift.name))}</span>
            <span class="live-drop-sub">${esc(safeUser)} · <strong style="color:${rCfg.color}">${fmtPrice(drop.gift.tonPrice)}</strong></span>
          </div>
        </div>
      `;
    })
    .join('');
}

function getAllCases() {
  return [...getStarterCases(), ...state.customCases];
}

function findCaseById(id) {
  return getAllCases().find((c) => c.id === id) || null;
}

function getLocalCustomCasesRaw() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_CASES_KEY) || '{}');
    return {
      list: Array.isArray(raw.list) ? raw.list : [],
      myIds: Array.isArray(raw.myIds) ? raw.myIds : [],
    };
  } catch {
    return { list: [], myIds: [] };
  }
}

function saveLocalCustomCases(rawList, myIds) {
  try {
    localStorage.setItem(CUSTOM_CASES_KEY, JSON.stringify({ list: rawList, myIds }));
  } catch {
    // ignore
  }
}

function applySmartWeightsToDraft(draft) {
  if (!draft || !Array.isArray(draft.items) || !draft.items.length) return;
  const gifts = draft.items.map((it) => getGiftById(it.giftId)).filter(Boolean);
  if (gifts.length !== draft.items.length) return;
  const weights = calcSmartCaseWeights(gifts);
  draft.items = draft.items.map((it, idx) => ({ ...it, weight: weights[idx] ?? it.weight }));
}

function createDefaultBuilderDraft() {
  const defaultItems = ['Trophy', 'Coconut Cocktail', 'Snoop Dogg', 'Vampire Coffin', 'Eternal Rose', 'Heroic Helmet', "Durov's Cap", 'Plush Pepe']
    .map((n) => {
      const g = getGiftByName(n);
      if (!g) return null;
      return { giftId: g.id, weight: 10 };
    })
    .filter(Boolean);
  const draft = {
    name: '',
    author: '@player',
    subtitle: '',
    badge: 'CUSTOM',
    themeId: CASE_THEMES[0].id,
    accent: CASE_THEMES[0].accent,
    pattern: 'grid',
    emblem: 'crown',
    search: '',
    quickFilter: 'all', // 'all' | 'poop' | 'top' | 'cheap'
    autoWeights: true,
    items: defaultItems,
  };
  applySmartWeightsToDraft(draft);
  return draft;
}

function fmtProfitPct(pct) {
  const v = Number(pct) || 0;
  if (v <= 0) return '0%';
  if (v < 1) return `${v.toFixed(2).replace(/\.?0+$/, '')}%`;
  return `${Math.round(v)}%`;
}

function getBuilderMetrics() {
  const b = state.caseBuilder;
  if (!b) return { resolved: [], totalW: 0, ev: 0, autoPriceTon: 5, finalPriceTon: 5, rtpPct: 94, profitChance: 25 };
  const resolved = (b.items || [])
    .map((it) => {
      const gift = getGiftById(it.giftId);
      if (!gift) return null;
      return { gift, giftId: gift.id, weight: clampCaseWeight(it.weight) };
    })
    .filter(Boolean);
  const totalW = resolved.reduce((s, x) => s + x.weight, 0);
  const ev = totalW > 0 ? resolved.reduce((s, x) => s + (x.weight / totalW) * x.gift.tonPrice, 0) : 0;
  const autoPriceTon = calcAutoCasePrice(resolved);
  const finalPriceTon = autoPriceTon;
  const rtpPct = finalPriceTon > 0 ? (ev / finalPriceTon) * 100 : 94;
  const profitChance =
    totalW > 0
      ? (resolved.reduce((s, x) => s + (x.gift.tonPrice >= finalPriceTon ? x.weight : 0), 0) / totalW) * 100
      : 0;
  return { resolved, totalW, ev, autoPriceTon, finalPriceTon, rtpPct, profitChance };
}

function buildCasePreviewObject() {
  const b = state.caseBuilder || createDefaultBuilderDraft();
  const theme = CASE_THEMES.find((t) => t.id === b.themeId) || CASE_THEMES[0];
  const { resolved, finalPriceTon } = getBuilderMetrics();
  const bestGift = resolved.length ? [...resolved].sort((a, b2) => b2.gift.tonPrice - a.gift.tonPrice)[0].gift : null;
  return {
    id: 'preview-custom-case',
    name: b.name.trim() || 'Твой кейс',
    subtitle: b.subtitle.trim() || `Автор: ${b.author.trim() || '@player'}`,
    author: b.author.trim() || '@player',
    badge: b.badge || 'CUSTOM',
    priceTon: finalPriceTon,
    cooldownSec: 0,
    accent: b.accent || theme.accent,
    gradient: theme.gradient,
    pattern: b.pattern || 'grid',
    emblem: b.emblem || 'crown',
    coverGiftId: bestGift?.id || null,
    items: resolved,
    isCustom: true,
  };
}

function buildShareUrlForCase(rawDef) {
  const token = encodeCaseShareToken(rawDef);
  return `${window.location.origin}${window.location.pathname}#case=${token}`;
}

function renderCaseCard(rawCase, { isPreview = false } = {}) {
  const c = ytSafeCaseView(rawCase);
  const cooldownLeft = getCooldownLeft();
  const coverGift = getGiftById(c.coverGiftId) || c.items?.[0]?.gift || getGifts()[0];
  const previews = [...(c.items || [])].sort((a, b) => b.gift.tonPrice - a.gift.tonPrice).slice(0, 4);
  const isFree = c.priceTon === 0;
  const ctaPrice = isFree
    ? cooldownLeft > 0
      ? `<span data-free-cd="card" style="display:inline-flex;align-items:center;gap:4px;color:#fbbf24">${icon('clock', 14, '#fbbf24')} ${cooldownLeft}с</span>`
      : `<span data-free-cd="card" style="color:#4ade80">БЕСПЛАТНО</span>`
    : `<span>${fmtPrice(c.priceTon)}</span>`;
  const patternCls = c.pattern && c.pattern !== 'none' ? `case-pattern-${esc(c.pattern)}` : '';
  const showEmblem = c.isCustom && c.emblem && c.emblem !== 'top-gift';
  const isMine = c.isCustom && state.myCaseIds.includes(c.id);

  return `
    <div class="case-card ${patternCls} ${isPreview ? 'is-preview' : ''}" ${isPreview ? '' : `data-action="open-case" data-case-id="${esc(c.id)}"`} style="--case-bg:${esc(c.gradient)};--case-accent:${esc(c.accent)}">
      <div class="case-card-body">
        <div class="case-card-top">
          <div style="display:flex;align-items:center;gap:6px;min-width:0">
            <span class="case-badge" style="color:${esc(c.accent)};border-color:${esc(c.accent)}40">${esc(c.badge)}</span>
            ${c.isCustom && c.author ? `<span class="case-author-pill" title="Автор кейса">${esc(c.author)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="case-count">${(c.items || []).length} шт.</span>
            ${
              isMine && !isPreview
                ? `<button class="case-mini-action is-danger" data-action="delete-custom-case" data-case-id="${esc(c.id)}" title="Удалить мой кейс">${icon('trash2', 13)}</button>`
                : ''
            }
          </div>
        </div>
        <div class="case-art-wrap">
          <div class="case-glow-orb" style="background:${esc(c.accent)}"></div>
          ${
            c.coverImage
              ? `<img src="${esc(c.coverImage)}" alt="${esc(c.name)}" class="case-cover-img case-cover-custom" loading="lazy" />`
              : showEmblem
                ? `<div class="case-emblem-medallion" style="--emblem-color:${esc(c.accent)}">${icon(c.emblem, 44, c.accent)}</div>`
                : coverGift
                  ? giftImgTag(coverGift, 'case-cover-img')
                  : ''
          }
        </div>
        <div class="case-mini-previews">
          ${previews.map((p) => `<div class="case-mini-item" title="${esc(ytSafeGiftName(p.gift.name))}">${giftImgTag(p.gift)}</div>`).join('')}
          ${(c.items || []).length > 4 ? `<span class="case-mini-more">+${c.items.length - 4}</span>` : ''}
        </div>
        <h3 class="case-name">${esc(c.name)}</h3>
        <p class="case-sub">${esc(c.subtitle)}</p>
      </div>
      <div class="case-open-cta">
        <span>${sf('Открыть', 'Распаковать')}</span>
        ${ctaPrice}
      </div>
    </div>
  `;
}

function renderCasesTab() {
  const cases = getStarterCases();
  const heroGifts = ['Plush Pepe', "Durov's Cap", 'Heart Locket']
    .map((n) => getGiftByName(n))
    .filter(Boolean);

  return `
    <section class="hero-banner">
      <div class="hero-left">
        <div class="hero-kicker">
          <span>${getGifts().length} подарков</span>
          <span class="hero-kicker-dot"></span>
          <span>${getTotalModelsCount().toLocaleString('ru-RU')} моделей</span>
          <span class="hero-kicker-dot"></span>
          <span>${sf('Цены TON', 'Виртуальные очки')}</span>
        </div>
        <h1 class="hero-title">${sf('Кейсы Telegram-подарков', 'Коллекция наборов Telegram')}</h1>
        <p class="hero-desc">
          ${sf(
            'Прозрачные шансы, быстрая прокрутка до x5, конструктор авторских кейсов и апгрейд.',
            'Игровой симулятор коллекций без реальных денег, ставок и вывода средств.'
          )}
        </p>
        <div class="hero-cta-row">
          <button class="btn-primary" data-action="open-case" data-case-id="free-welcome">
            ${icon('gift', 16, '#fff')}
            ${sf('Free Welcome Box', 'Стартовый набор')}
          </button>
          <button class="btn-secondary" data-action="open-case-builder">
            ${icon('plus', 15, 'currentColor')}
            ${sf('Создать кейс', 'Собрать набор')}
          </button>
        </div>
      </div>

      <div class="hero-showcase">
        ${heroGifts
          .map((g) => {
            const rCfg = RARITY_CONFIG[g.rarity];
            return `
          <div class="hero-pedestal" style="--pedestal-color:${rCfg.color}" title="${esc(ytSafeGiftName(g.name))} · ${fmtPrice(g.tonPrice)}">
            <span class="hero-pedestal-dot" style="background:${rCfg.color}"></span>
            ${giftImgTag(g)}
            <div class="hero-pedestal-name">${esc(ytSafeGiftName(g.name))}</div>
            <div class="hero-pedestal-price">${fmtPrice(g.tonPrice)}</div>
          </div>
        `;
          })
          .join('')}
      </div>
    </section>

    <div class="section-head">
      <div>
        <h2 class="section-title">${sf('Кейсы', 'Наборы')}</h2>
        <p class="section-sub">
          ${sf(
            'Официальные наборы с реальными подарками Telegram',
            'Тематические игровые наборы · Виртуальная коллекция'
          )}${state.openedCount > 0 ? ` · Открыто: ${state.openedCount}` : ''}
        </p>
      </div>
    </div>

    <div class="cases-grid">
      ${cases.map((c) => renderCaseCard(c)).join('')}
    </div>
  `;
}

function renderCommunityCasesTab() {
  const customCases = state.customCases || [];
  return `
    <div class="section-head">
      <div>
        <h2 class="section-title" style="display:flex;align-items:center;gap:9px">
          ${icon('sparkles', 20, '#fbbf24')}
          ${sf(`Авторские кейсы (${customCases.length})`, `Авторские наборы (${customCases.length})`)}
        </h2>
        <p class="section-sub">
          ${
            state.serverCommunitySync
              ? sf('Общая витрина: все созданные кейсы сразу видны другим игрокам', 'Общая витрина: все наборы видны участникам')
              : sf('Твои авторские кейсы (на статическом хостинге без облачной БД сохраняются в этом браузере)', 'Твои авторские наборы (локально в этом браузере)')
          }
        </p>
      </div>
      <button class="btn-primary" data-action="open-case-builder">
        ${icon('plus', 16, '#fff')}
        ${sf('Создать кейс', 'Собрать набор')}
      </button>
    </div>

    ${
      customCases.length
        ? `<div class="cases-grid">${customCases.map((c) => renderCaseCard(c)).join('')}</div>`
        : `
          <div class="community-empty-box">
            <div>
              <strong>Пока нет авторских кейсов</strong>
              <p>Собери свой кейс из любых подарков и моделей, выбери дизайн — цена рассчитается автоматически!</p>
            </div>
            <button class="btn-primary" data-action="open-case-builder">${icon('palette', 16, '#fff')}Собрать первый кейс</button>
          </div>
        `
    }
  `;
}

function filterAndSortDbGifts(gifts) {
  const q = state.dbQuery.trim().toLowerCase();
  const filtered = gifts.filter((g) => {
    if (state.dbKind === 'base' && g.isModel) return false;
    if (state.dbKind === 'models' && !g.isModel) return false;
    if (state.dbRarity !== 'all' && g.rarity !== state.dbRarity) return false;
    if (
      q &&
      !g.name.toLowerCase().includes(q) &&
      !(g.baseName || '').toLowerCase().includes(q) &&
      !g.drop.toLowerCase().includes(q) &&
      !g.id.includes(q)
    ) {
      return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (state.dbSort === 'price-desc') return b.tonPrice - a.tonPrice;
    if (state.dbSort === 'price-asc') return a.tonPrice - b.tonPrice;
    if (state.dbSort === 'models-desc') return (b.modelCount || 0) - (a.modelCount || 0) || b.tonPrice - a.tonPrice;
    return a.name.localeCompare(b.name);
  });
}

function renderDatabaseTab() {
  const gifts = getGifts();
  const baseCnt = gifts.filter((g) => !g.isModel).length;
  const modelsCnt = gifts.filter((g) => g.isModel).length;
  const filtered = filterAndSortDbGifts(gifts);

  return `
    <div>
      <div class="section-head">
        <div>
          <h2 class="section-title" style="display:flex;align-items:center;gap:10px">
            ${icon('database', 22, '#38bdf8')}
            База подарков и моделей (${gifts.length})
          </h2>
          <p class="section-sub">
            Реальные цены с маркета, ${baseCnt} базовых подарков и ${modelsCnt} игровых моделей · Нажми на коллекцию, чтобы открыть все ${getTotalModelsCount().toLocaleString('ru-RU')} моделей Telegram
          </p>
        </div>
      </div>

      <div class="filters-bar">
        <div class="search-input-wrap">
          ${icon('search', 16, '#64748b')}
          <input id="db-search-input" type="text" placeholder="Поиск по названию, модели (Deadpoo, Pepe, Durov...)..." value="${esc(state.dbQuery)}" />
        </div>
        <select id="db-rarity-select" class="filter-select">
          <option value="all" ${state.dbRarity === 'all' ? 'selected' : ''}>Все редкости (${gifts.length})</option>
          <option value="mythic" ${state.dbRarity === 'mythic' ? 'selected' : ''}>Мифические</option>
          <option value="legendary" ${state.dbRarity === 'legendary' ? 'selected' : ''}>Легендарные</option>
          <option value="epic" ${state.dbRarity === 'epic' ? 'selected' : ''}>Эпические</option>
          <option value="rare" ${state.dbRarity === 'rare' ? 'selected' : ''}>Редкие</option>
          <option value="uncommon" ${state.dbRarity === 'uncommon' ? 'selected' : ''}>Необычные</option>
          <option value="common" ${state.dbRarity === 'common' ? 'selected' : ''}>Обычные</option>
        </select>
        <select id="db-sort-select" class="filter-select">
          <option value="price-desc" ${state.dbSort === 'price-desc' ? 'selected' : ''}>Сначала дорогие (${currencyUnitLabel()})</option>
          <option value="price-asc" ${state.dbSort === 'price-asc' ? 'selected' : ''}>Сначала дешёвые (${currencyUnitLabel()})</option>
          <option value="models-desc" ${state.dbSort === 'models-desc' ? 'selected' : ''}>По числу моделей</option>
          <option value="name" ${state.dbSort === 'name' ? 'selected' : ''}>По алфавиту</option>
        </select>
      </div>

      <div class="rarity-chips-row">
        ${[
          ['all', `Всё (${gifts.length})`],
          ['base', `Базовые (${baseCnt})`],
          ['models', `Модели (${modelsCnt})`],
        ]
          .map(
            ([k, lbl]) => `
          <button class="rarity-filter-chip ${state.dbKind === k ? 'active' : ''}" data-action="set-db-kind" data-kind="${k}">
            ${lbl}
          </button>
        `
          )
          .join('')}
        ${[
          ['mythic', 'Мифические'],
          ['legendary', 'Легендарные'],
          ['epic', 'Эпические'],
          ['rare', 'Редкие'],
          ['uncommon', 'Необычные'],
          ['common', 'Обычные'],
        ]
          .map(([key, label]) => {
            const cnt = gifts.filter((g) => g.rarity === key).length;
            const dotColor = RARITY_CONFIG[key].color;
            return `
              <button class="rarity-filter-chip ${state.dbRarity === key ? 'active' : ''}" data-action="set-db-rarity" data-rarity="${key}">
                <span style="width:7px;height:7px;border-radius:50%;background:${dotColor}"></span>
                ${label} <span style="opacity:0.65">(${cnt})</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div id="db-grid-container" class="contents-grid" style="grid-template-columns:repeat(auto-fill,minmax(168px,1fr))">
        ${renderDatabaseCards(filtered)}
      </div>
    </div>
  `;
}

function renderDatabaseCards(list) {
  if (!list.length) {
    return `<div style="grid-column:1/-1;text-align:center;padding:36px;color:#94a3b8">Подарки по вашему запросу не найдены</div>`;
  }
  return list
    .map((gift) => {
      const rCfg = RARITY_CONFIG[gift.rarity];
      const baseKey = gift.isModel ? gift.baseName : gift.name;
      const hasCatalogModels = Boolean(getModelsForGift(baseKey));
      const clickableAttr = hasCatalogModels ? `data-action="open-gift-models" data-base-name="${esc(baseKey)}" style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg};padding:14px 12px;cursor:pointer"` : `style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg};padding:14px 12px"`;
      const metaLabel = gift.isModel
        ? `Модель · ${gift.modelRarity}%`
        : gift.modelCount > 0
          ? `${gift.modelCount} моделей →`
          : `Ориг. ${gift.stars} ★`;
      return `
        <div class="gift-tile" ${clickableAttr}>
          <span class="rarity-pill" style="background:${rCfg.glow};color:${rCfg.color}">${gift.isModel ? 'Модель' : rCfg.label}</span>
          ${giftImgTag(gift, '', 'width:76px;height:76px')}
          <div class="gift-tile-name" style="font-size:13px">${esc(ytSafeGiftName(gift.name))}</div>
          <div class="gift-tile-price" style="font-size:13px">${fmtPrice(gift.tonPrice)}</div>
          <div class="gift-tile-meta">${metaLabel}</div>
        </div>
      `;
    })
    .join('');
}

function renderInventoryTab() {
  const totalValue = state.inventory.reduce((sum, item) => sum + item.gift.tonPrice, 0);
  const bestItem = state.inventory.reduce(
    (best, cur) => (!best || cur.gift.tonPrice > best.gift.tonPrice ? cur : best),
    null
  );
  return `
    <div>
      <div class="section-head">
        <div>
          <h2 class="section-title" style="display:flex;align-items:center;gap:10px">
            ${icon('package', 22, '#38bdf8')}
            Мой инвентарь (${state.inventory.length})
          </h2>
          <p class="section-sub">
            ${sf('Управляй выбитыми Telegram-подарками или отправляй их в Апгрейд', 'Управляй коллекцией предметов или отправляй их в Крафт')}
          </p>
        </div>
        ${
          state.inventory.length > 0
            ? `<button class="btn-secondary" data-action="sell-all">${icon('trash2', 15, '#4ade80')}${sf('Продать всё за', 'Обменять всё за')} ${fmtBalance(totalValue)}</button>`
            : ''
        }
      </div>

      ${
        state.inventory.length > 0
          ? `
        <div class="inv-summary-bar">
          <div class="inv-stat-pill">
            ${icon('coins', 16, '#38bdf8')}
            <span>Сумма: <strong style="color:#38bdf8;font-family:'JetBrains Mono',monospace">${fmtBalance(totalValue)}</strong></span>
          </div>
          ${
            bestItem
              ? `<div class="inv-stat-pill">
                  ${icon('sparkles', 16, '#f59e0b')}
                  <span>${sf('Топ-дроп', 'Лучший предмет')}: <strong style="color:#fbbf24">${esc(ytSafeGiftName(bestItem.gift.name))} (${fmtPrice(bestItem.gift.tonPrice)})</strong></span>
                </div>`
              : ''
          }
          <button class="btn-secondary" data-tab="upgrade" style="padding:9px 14px;font-size:12.5px">
            ${icon('arrowUpRight', 15, '#4ade80')}${sf('В Апгрейд', 'В Крафт')}
          </button>
        </div>
      `
          : ''
      }

      ${
        state.inventory.length === 0
          ? `
        <div style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:20px;padding:44px;text-align:center">
          <div style="margin-bottom:10px">${icon('sparkles', 36, '#38bdf8')}</div>
          <h3 style="font-size:19px;font-weight:700;margin-bottom:6px">Пока пусто</h3>
          <p style="font-size:13px;color:#94a3b8;margin-bottom:18px">${sf('Открой бесплатный приветственный кейс или крути любые стартовые кейсы!', 'Открой стартовый набор, чтобы собрать первые предметы в коллекцию!')}</p>
          <button class="btn-primary" data-tab="cases">${sf('Открыть кейсы', 'Перейти к наборам')}</button>
        </div>
      `
          : `
        <div class="contents-grid" style="grid-template-columns:repeat(auto-fill,minmax(176px,1fr))">
          ${state.inventory
            .map((entry) => {
              const rCfg = RARITY_CONFIG[entry.gift.rarity];
              return `
                <div class="gift-tile" style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg};padding:14px">
                  <span class="rarity-pill" style="background:${rCfg.glow};color:${rCfg.color}">${rCfg.label}</span>
                  ${giftImgTag(entry.gift, '', 'width:74px;height:74px')}
                  <div class="gift-tile-name">${esc(ytSafeGiftName(entry.gift.name))}</div>
                  <div class="gift-tile-price">${fmtPrice(entry.gift.tonPrice)}</div>
                  <div class="gift-tile-meta">Из: ${esc(ytSafeGiftName(entry.source))}</div>
                  <button class="btn-secondary" data-action="sell-item" data-uid="${esc(entry.uid)}" style="width:100%;justify-content:center;padding:7px 10px;font-size:12px;margin-top:4px">
                    ${icon('coins', 13, '#4ade80')}${sf('Продать', 'Обменять')}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }
    </div>
  `;
}

function calcUpgradeChance(sourcePrice, targetPrice) {
  if (!sourcePrice || !targetPrice) return 0;
  const raw = (sourcePrice / targetPrice) * 92;
  return Math.max(2, Math.min(78, Number(raw.toFixed(2))));
}

function getMaxUpgradeAdd(sourcePrice, targetPrice) {
  if (!sourcePrice || !targetPrice) return 0;
  const maxBet = (targetPrice * 78) / 92;
  const maxNeeded = Math.max(0, maxBet - sourcePrice);
  return Math.max(0, Number(Math.min(state.balance, maxNeeded).toFixed(2)));
}

function getUpgradeSelection() {
  const byUid = new Map(state.inventory.map((x) => [x.uid, x]));
  let sourceItems = (state.upgradeSourceUids || []).map((uid) => byUid.get(uid)).filter(Boolean).slice(0, 6);
  if (!sourceItems.length && !state.upgradeSourceTouched && state.inventory.length) {
    sourceItems = [state.inventory[0]];
    state.upgradeSourceUids = [state.inventory[0].uid];
  } else {
    state.upgradeSourceUids = sourceItems.map((x) => x.uid);
  }
  const sourceItem = sourceItems[0] || null;
  const sourcePrice = Number(sourceItems.reduce((s, x) => s + x.gift.tonPrice, 0).toFixed(2));

  const minPrice = sourcePrice > 0 ? Math.max(sourcePrice * 1.15, sourcePrice + 0.15) : 0;
  const targetCandidates = getGifts()
    .filter((g) => g.tonPrice >= minPrice)
    .slice()
    .sort((a, b) => a.tonPrice - b.tonPrice);

  let targetGift = targetCandidates.find((g) => g.id === state.upgradeTargetId) || null;
  if (!targetGift && targetCandidates.length && sourcePrice > 0) {
    if (state.upgradeChancePreset) {
      targetGift = targetCandidates.reduce((best, g) => {
        const cBest = Math.abs(calcUpgradeChance(sourcePrice, best.tonPrice) - state.upgradeChancePreset);
        const cCur = Math.abs(calcUpgradeChance(sourcePrice, g.tonPrice) - state.upgradeChancePreset);
        return cCur < cBest ? g : best;
      }, targetCandidates[0]);
    } else {
      targetGift = targetCandidates[0];
    }
  }

  const maxAdd = sourcePrice > 0 && targetGift ? getMaxUpgradeAdd(sourcePrice, targetGift.tonPrice) : 0;
  const addedTon = Math.max(0, Math.min(Number(state.upgradeAddedTon) || 0, maxAdd));
  const effectiveBet = Number((sourcePrice + addedTon).toFixed(2));
  const winChance = sourcePrice > 0 && targetGift ? calcUpgradeChance(effectiveBet, targetGift.tonPrice) : 0;

  return { sourceItems, sourceItem, sourcePrice, targetCandidates, targetGift, addedTon, maxAdd, effectiveBet, winChance };
}

function renderDialTicks(winChance) {
  const winDeg = (winChance / 100) * 360;
  let out = '';
  for (let i = 0; i < 60; i++) {
    const deg = i * 6;
    const isMajor = i % 5 === 0;
    const inWin = deg <= winDeg && winChance > 0;
    const y1 = isMajor ? 10 : 12.5;
    const y2 = 17;
    const stroke = inWin ? 'rgba(34, 197, 94, 0.85)' : isMajor ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.08)';
    out += `<line x1="120" y1="${y1}" x2="120" y2="${y2}" stroke="${stroke}" stroke-width="${isMajor ? 1.5 : 1}" stroke-linecap="round" transform="rotate(${deg} 120 120)" />`;
  }
  return out;
}

function filterUpgradeTargets(targetCandidates, effectiveBet) {
  const q = (state.upgradeSearch || '').trim().toLowerCase();
  const minP = state.upgradePriceMin !== '' ? Number(state.upgradePriceMin) : null;
  const maxP = state.upgradePriceMax !== '' ? Number(state.upgradePriceMax) : null;
  const filtered = targetCandidates.filter((gift) => {
    if (q && !gift.name.toLowerCase().includes(q) && !(gift.baseName || '').toLowerCase().includes(q)) {
      return false;
    }
    if (minP !== null && Number.isFinite(minP) && gift.tonPrice < minP) return false;
    if (maxP !== null && Number.isFinite(maxP) && gift.tonPrice > maxP) return false;
    return true;
  });
  if (state.upgradeTargetSort === 'desc') {
    return [...filtered].sort((a, b) => b.tonPrice - a.tonPrice);
  }
  return filtered;
}

function renderUpgradeTargetCards(targetCandidates, effectiveBet, targetGift) {
  const filtered = filterUpgradeTargets(targetCandidates, effectiveBet);
  if (!targetCandidates.length) {
    return `<div class="upgrade-no-targets">Сумма ставки уже максимального уровня — убери часть предметов или выбери дешевле.</div>`;
  }
  if (!filtered.length) {
    return `<div class="upgrade-no-targets">Нет подходящих целей по фильтру. Попробуй изменить цену От/До или поиск.</div>`;
  }
  return filtered
    .map((gift) => {
      const active = targetGift?.id === gift.id;
      const rCfg = RARITY_CONFIG[gift.rarity];
      const chanceText = effectiveBet > 0 ? `${calcUpgradeChance(effectiveBet, gift.tonPrice)}%` : '—';
      return `
        <button class="gift-tile upgrade-tile ${active ? 'is-selected-target' : ''}" data-action="select-upg-target" data-gift-id="${esc(gift.id)}" style="--tile-border:${rCfg.border}">
          <span class="upgrade-target-chance">${chanceText}</span>
          ${giftImgTag(gift)}
          <div class="gift-tile-name">${esc(ytSafeGiftName(gift.name))}</div>
          <div class="gift-tile-price">${fmtPrice(gift.tonPrice)}</div>
        </button>
      `;
    })
    .join('');
}

function getSortedUpgradeInventory() {
  const copy = [...state.inventory];
  copy.sort((a, b) =>
    state.upgradeInvSort === 'asc' ? a.gift.tonPrice - b.gift.tonPrice : b.gift.tonPrice - a.gift.tonPrice
  );
  return copy;
}

function renderUpgradeSourceSlotBody(sourceItems) {
  if (!sourceItems.length) {
    return `
      <div class="upg-empty-slot-msg">
        ${icon('plus', 20, '#52525b')}
        <span>Выбери до 6 подарков на апгрейд снизу</span>
      </div>
    `;
  }
  if (sourceItems.length === 1) {
    const item = sourceItems[0];
    const cfg = RARITY_CONFIG[item.gift.rarity] || RARITY_CONFIG.common;
    return `
      <div class="upg-pedestal">
        ${giftImgTag(item.gift, 'upg-slot-img')}
      </div>
      <div class="upg-slot-foot">
        <div class="upg-slot-name" title="${esc(ytSafeGiftName(item.gift.name))}">${esc(ytSafeGiftName(item.gift.name))}</div>
        <div class="upg-slot-rarity">${esc(cfg.label)}</div>
      </div>
    `;
  }
  return `
    <div class="upg-multi-grid">
      ${sourceItems
        .map(
          (entry) => `
        <button class="upg-mini-item" data-action="remove-upg-source" data-uid="${esc(entry.uid)}" title="Убрать ${esc(ytSafeGiftName(entry.gift.name))}">
          <span class="upg-mini-x">${icon('x', 10)}</span>
          ${giftImgTag(entry.gift, 'upg-mini-img')}
          <span class="upg-mini-price">${fmtPrice(entry.gift.tonPrice)}</span>
        </button>
      `
        )
        .join('')}
    </div>
  `;
}

function renderUpgradeTab() {
  if (!state.inventory.length) {
    return `
      <div class="upgrade-empty-card">
        <div class="upgrade-empty-ico">${icon('arrowUpRight', 26, '#22c55e')}</div>
        <h3>Инвентарь пуст</h3>
        <p>Открой бесплатный или стартовый кейс, чтобы получить подарки для апгрейда.</p>
        <button class="btn-primary" data-tab="cases">Перейти к кейсам</button>
      </div>
    `;
  }

  const { sourceItems, sourcePrice, targetCandidates, targetGift, addedTon, maxAdd, effectiveBet, winChance } = getUpgradeSelection();
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const greenLength = (winChance / 100) * circumference;
  const sliderStep = maxAdd >= 20 ? 0.5 : maxAdd >= 2 ? 0.1 : 0.01;
  const srcCfg = sourceItems.length === 1 ? RARITY_CONFIG[sourceItems[0].gift.rarity] : sourceItems.length > 1 ? { color: '#2aabee' } : RARITY_CONFIG.common;
  const tgtCfg = targetGift ? RARITY_CONFIG[targetGift.rarity] : RARITY_CONFIG.rare;
  const profitTon = targetGift && effectiveBet > 0 ? Math.max(0, targetGift.tonPrice - effectiveBet) : 0;
  const multVal = sourceItems.length && targetGift && effectiveBet > 0 ? (targetGift.tonPrice / effectiveBet).toFixed(2) : '—';
  const mobList = state.upgradeMobileTab === 'source' ? 'source' : 'target';
  const filteredTargets = filterUpgradeTargets(targetCandidates, effectiveBet);
  const sortedInv = getSortedUpgradeInventory();
  const invTotalTon = state.inventory.reduce((s, x) => s + x.gift.tonPrice, 0);
  const selectedSet = new Set(sourceItems.map((x) => x.uid));

  return `
    <div class="upg-shell">
      <section class="upg-bench">
        <div class="upg-bench-head">
          <div class="upg-bench-title-group">
            <h2 class="upg-bench-title">${sf('Апгрейд', 'Крафт коллекции')}</h2>
            <span class="upg-bench-meta">
              ${sf('Ставка', 'Предметы')} <strong>${fmtPrice(effectiveBet)}</strong>
              ${targetGift && sourceItems.length ? `→ Цель <strong>${fmtPrice(targetGift.tonPrice)}</strong>` : ''}
            </span>
          </div>
          ${
            state.upgradeResult
              ? `<div class="upgrade-result-pill ${state.upgradeResult.ok ? 'is-win' : 'is-loss'}">${icon(state.upgradeResult.ok ? 'check' : 'x', 14, state.upgradeResult.ok ? '#34d399' : '#fb7185')}<span>${esc(state.upgradeResult.text)}</span></div>`
              : ''
          }
          <button
            id="upgrade-fast-btn"
            class="upg-switch-btn ${state.upgradeFast ? 'active' : ''}"
            data-action="toggle-upgrade-fast"
            ${state.upgradeSpinning ? 'disabled' : ''}
            title="Ускоренная прокрутка колеса"
          >
            ${icon('zap', 14, state.upgradeFast ? '#f59e0b' : 'currentColor')}
            <span>Быстро</span>
            <span class="upg-switch-track" aria-hidden="true"></span>
          </button>
        </div>

        <div class="upg-duel-grid">
          <div id="upgrade-slot-source" class="upg-slot is-source" data-action="set-upg-mob-tab" data-panel="source" style="--slot-accent:${srcCfg.color}">
            <div class="upg-slot-head">
              <span class="upg-slot-kicker">${sf('Отдаёшь', 'Исходные')} · ${sourceItems.length}/6</span>
              <span class="upg-slot-price">
                ${fmtPrice(sourcePrice)}
                <span id="upgrade-src-boost" class="upg-boost-tag" style="display:${addedTon > 0 ? 'inline-flex' : 'none'}">${addedTon > 0 ? fmtPrice(addedTon, { signed: true }) : ''}</span>
              </span>
            </div>
            ${renderUpgradeSourceSlotBody(sourceItems)}
          </div>

          <div class="upg-dial-wrap">
            <svg class="upg-dial-svg" viewBox="0 0 240 240" aria-hidden="true">
              <g id="upgrade-dial-ticks">${renderDialTicks(winChance)}</g>
              <circle cx="120" cy="120" r="${radius}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="10" />
              <circle
                id="upgrade-green-arc"
                cx="120"
                cy="120"
                r="${radius}"
                fill="none"
                stroke="#22c55e"
                stroke-width="10"
                stroke-dasharray="${greenLength} ${circumference}"
                stroke-linecap="${winChance > 2 && winChance < 98 ? 'round' : 'butt'}"
                transform="rotate(-90 120 120)"
              />
              <circle cx="120" cy="120" r="78" fill="#0c0c10" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
              <g id="upgrade-needle-rotator" transform="rotate(${state.upgradeRotation} 120 120)">
                <polygon points="120,6 115,20 125,20" fill="#fafafa" />
                <circle cx="120" cy="27" r="3.5" fill="#22c55e" stroke="#0c0c10" stroke-width="1.5" />
              </g>
            </svg>
            <div class="upg-dial-center">
              <span class="upg-dial-kicker">${sf('Шанс', 'Удача')}</span>
              <strong id="upgrade-pct-label" class="upg-dial-pct">${winChance}%</strong>
              ${sourceItems.length && targetGift ? `<span id="upgrade-mult-label" class="upg-dial-mult">x${multVal}</span>` : ''}
            </div>
          </div>

          <div id="upgrade-slot-target" class="upg-slot is-target" data-action="set-upg-mob-tab" data-panel="target" style="--slot-accent:${tgtCfg.color}">
            <div class="upg-slot-head">
              <span class="upg-slot-kicker">${sf('Получаешь', 'Цель')}</span>
              ${targetGift && sourceItems.length ? `<span id="upgrade-profit-delta" class="upg-profit-tag">+${fmtPrice(profitTon)}</span>` : ''}
            </div>
            <div class="upg-pedestal">
              ${targetGift ? giftImgTag(targetGift, 'upg-slot-img') : `<div class="upg-slot-placeholder">—</div>`}
            </div>
            <div class="upg-slot-foot">
              <div class="upg-slot-name" title="${esc(targetGift ? ytSafeGiftName(targetGift.name) : 'Выбери цель')}">${esc(targetGift ? ytSafeGiftName(targetGift.name) : 'Выбери подарок, который хочешь получить')}</div>
              <div class="upg-slot-foot-row">
                <span class="upg-slot-rarity">${targetGift ? esc(tgtCfg.label) : '—'}</span>
                ${targetGift ? `<span class="upg-target-price">${fmtPrice(targetGift.tonPrice)}</span>` : ''}
              </div>
            </div>
          </div>
        </div>

        <div class="upg-action-bar">
          <div class="upg-ctrl-left">
            <span class="upgrade-boost-label">Доплата</span>
            <input
              id="upgrade-add-slider"
              type="range"
              min="0"
              max="${maxAdd}"
              step="${sliderStep}"
              value="${addedTon}"
              ${state.upgradeSpinning || maxAdd <= 0 ? 'disabled' : ''}
            />
            <span id="upgrade-add-val" class="upgrade-boost-val">${addedTon > 0 ? fmtPrice(addedTon, { signed: true }) : fmtPrice(0)}</span>
            <button
              class="upgrade-mini-pill"
              data-action="set-upg-add"
              data-ratio="${addedTon > 0 && addedTon >= maxAdd ? '0' : '1'}"
              ${state.upgradeSpinning || maxAdd <= 0 ? 'disabled' : ''}
              title="Нажми для максимальной доплаты или сброса"
            >${addedTon > 0 && addedTon >= maxAdd ? '0' : `max ${fmtPrice(maxAdd)}`}</button>
          </div>

          <div class="upg-ctrl-center">
            ${
              state.upgradeSpinning
                ? `<button id="upgrade-skip-btn" class="btn-upgrade-skip is-full" data-action="skip-upgrade-spin">${icon('skipForward', 16)}<span>Пропустить</span></button>`
                : `
                  <button class="btn-upgrade-go" data-action="run-upgrade" ${!sourceItems.length || !targetGift ? 'disabled' : ''}>
                    ${icon('arrowUpRight', 17, '#052e16')}<span>${state.upgradeFast ? sf('Быстрый апгрейд', 'Быстрый крафт') : sf('Апгрейднуть', 'Скрафтить')}${winChance > 0 ? ` · <span id="upgrade-cta-pct">${winChance}%</span>` : ''}</span>
                  </button>
                `
            }
          </div>

          <div class="upg-ctrl-right">
            <div class="upgrade-segmented">
              ${[
                { k: 'x1.5', action: 'set-upg-mult-target', val: '1.5', lbl: 'x1.5' },
                { k: 'x2', action: 'set-upg-mult-target', val: '2', lbl: 'x2' },
                { k: 'x5', action: 'set-upg-mult-target', val: '5', lbl: 'x5' },
                { k: 'x10', action: 'set-upg-mult-target', val: '10', lbl: 'x10' },
                { k: '30%', action: 'set-upg-chance', val: '30', lbl: '30%' },
                { k: '50%', action: 'set-upg-chance', val: '50', lbl: '50%' },
                { k: '75%', action: 'set-upg-chance', val: '75', lbl: '75%' },
              ]
                .map(
                  (p) => `
                <button
                  class="upgrade-seg-btn ${state.upgradeQuickPick === p.k ? 'active' : ''}"
                  data-action="${p.action}"
                  data-val="${p.val}"
                  data-chance="${p.val}"
                  ${state.upgradeSpinning || !sourceItems.length || !targetCandidates.length ? 'disabled' : ''}
                >${p.lbl}</button>
              `
                )
                .join('')}
              <button
                class="upgrade-seg-btn ${state.upgradeQuickPick === 'rand' ? 'active' : ''}"
                data-action="pick-random-upg-target"
                ${state.upgradeSpinning || !targetCandidates.length ? 'disabled' : ''}
                title="Случайная цель"
              >${icon('shuffle', 13)}</button>
            </div>
          </div>
        </div>
      </section>

      <div class="upgrade-mob-switcher">
        <button class="upgrade-mob-tab ${mobList === 'source' ? 'active' : ''}" data-action="set-upg-mob-tab" data-panel="source">
          <span>Мои предметы</span>
          <span class="upgrade-dock-count">${state.inventory.length}</span>
        </button>
        <button class="upgrade-mob-tab ${mobList === 'target' ? 'active' : ''}" data-action="set-upg-mob-tab" data-panel="target">
          <span>Выбор цели</span>
          <span class="upgrade-dock-count">${filteredTargets.length}</span>
        </button>
      </div>

      <div class="upg-docks-grid">
        <section class="upgrade-dock-panel is-inventory ${mobList === 'source' ? 'is-mob-active' : ''}">
          <div class="upgrade-dock-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <h3>Мои предметы</h3>
              <span class="upgrade-dock-count">${state.inventory.length} шт · ${fmtPrice(invTotalTon)}</span>
            </div>
            <div class="upg-dock-tools">
              <button class="upg-tool-btn" data-action="upg-toggle-inv-sort" title="Сортировать инвентарь по цене">
                ${icon('arrowUpDown', 12)}
                <span>${state.upgradeInvSort === 'asc' ? 'Дешевле' : 'Дороже'}</span>
              </button>
              <button class="upg-tool-btn ${sourceItems.length ? 'is-accent' : ''}" data-action="upg-toggle-all">
                <span>${sourceItems.length ? `Сброс (${sourceItems.length})` : 'Выбрать до 6'}</span>
              </button>
            </div>
          </div>
          <div id="upgrade-source-grid" class="upgrade-items-grid">
            ${sortedInv
              .map((entry) => {
                const active = selectedSet.has(entry.uid);
                const rCfg = RARITY_CONFIG[entry.gift.rarity];
                return `
                  <button class="gift-tile upgrade-tile ${active ? 'is-selected-source' : ''}" data-action="select-upg-source" data-uid="${esc(entry.uid)}" style="--tile-border:${rCfg.border}">
                    ${active ? `<span class="upg-picked-badge">${icon('check', 10, '#fff')}</span>` : ''}
                    ${giftImgTag(entry.gift)}
                    <div class="gift-tile-name">${esc(ytSafeGiftName(entry.gift.name))}</div>
                    <div class="gift-tile-price">${fmtPrice(entry.gift.tonPrice)}</div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="upgrade-dock-panel is-targets ${mobList === 'target' ? 'is-mob-active' : ''}">
          <div class="upgrade-dock-head">
            <div style="display:flex;align-items:center;gap:8px">
              <h3>Выбор цели</h3>
              <span id="upgrade-targets-count" class="upgrade-dock-count">${filteredTargets.length}</span>
            </div>
            <div class="upg-dock-tools">
              <button class="upg-tool-btn" data-action="upg-toggle-target-sort" title="Сортировать цели по цене">
                ${icon('arrowUpDown', 12)}
                <span>Цена ${state.upgradeTargetSort === 'desc' ? '↓' : '↑'}</span>
              </button>
              <div class="upg-price-range">
                <input id="upgrade-price-min" type="number" min="0" step="0.5" placeholder="От" value="${esc(state.upgradePriceMin)}" />
                <span>—</span>
                <input id="upgrade-price-max" type="number" min="0" step="0.5" placeholder="До" value="${esc(state.upgradePriceMax)}" />
              </div>
              <div class="upg-inline-search">
                ${icon('search', 13, '#71717a')}
                <input id="upgrade-target-search" type="text" placeholder="Поиск..." value="${esc(state.upgradeSearch)}" />
              </div>
            </div>
          </div>
          <div id="upgrade-targets-grid" class="upgrade-items-grid">
            ${renderUpgradeTargetCards(targetCandidates, effectiveBet, targetGift)}
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderTrackSellPill(entry) {
  if (!entry) return '';
  const isSold = Boolean(state.soldWonUids[entry.uid]);
  if (isSold) {
    return `<span class="track-sold-badge">${icon('check', 13, '#4ade80')}${sf('Продано', 'Обменено')}</span>`;
  }
  return `<button class="track-sell-btn" data-action="sell-won-one" data-uid="${esc(entry.uid)}">${icon('coins', 14, '#4ade80')}${sf('Продать', 'Обменять')} ${fmtPrice(entry.gift.tonPrice, { signed: true })}</button>`;
}

function buildCaseSpinActionsHtml(caseData, count, totalCost, cooldownLeft) {
  if (state.spinning) {
    return `<button id="case-skip-btn" class="btn-upgrade-skip case-skip-btn" data-action="skip-case-spin">${icon('skipForward', 16)}<span>Пропустить анимацию</span></button>`;
  }
  const canAfford = caseData.priceTon === 0 ? cooldownLeft <= 0 : state.balance >= totalCost;
  const spinBtnLabel =
    caseData.priceTon === 0
      ? cooldownLeft > 0
        ? `${icon('clock', 17, '#fff')}Бесплатно через ${cooldownLeft}с`
        : `${icon('sparkles', 17, '#fff')}${sf('Открыть БЕСПЛАТНО', 'Распаковать БЕСПЛАТНО')}`
      : !canAfford
        ? `Недостаточно (${fmtPrice(totalCost)})`
        : `${icon('sparkles', 17, '#fff')}${sf('Открыть', 'Распаковать')} ${count > 1 ? `x${count} ` : ''}за ${fmtPrice(totalCost)}`;
  return `
    ${
      caseData.priceTon > 0 && state.balance < totalCost
        ? `<button class="free-dep-btn" data-action="open-deposit-from-case" style="padding:11px 16px;font-size:13px">${sf('+ Бесплатный деп', '+ Бонус-очки')}</button>`
        : ''
    }
    <button id="spin-case-btn" class="btn-primary" data-action="spin-case" ${caseData.priceTon === 0 && cooldownLeft > 0 ? 'disabled' : ''} style="padding:12px 26px;font-size:15px;opacity:${caseData.priceTon === 0 && cooldownLeft > 0 ? '0.65' : '1'}">
      ${spinBtnLabel}
    </button>
  `;
}

function renderCaseModal() {
  const rawCaseData = findCaseById(state.activeCaseId);
  if (!rawCaseData) return '';
  const caseData = ytSafeCaseView(rawCaseData);

  const count = caseData.priceTon === 0 ? 1 : state.openCount;
  const totalCost = Number((caseData.priceTon * count).toFixed(2));
  const cooldownLeft = caseData.priceTon === 0 ? getCooldownLeft() : 0;
  const sortedContents = [...caseData.items].sort((a, b) => b.gift.tonPrice - a.gift.tonPrice);

  const idleReel = Array.from({ length: 18 }, (_, i) => caseData.items[i % caseData.items.length].gift);
  const reelsToRender =
    state.lastReels && state.lastReels.length === count
      ? state.lastReels
      : Array.from({ length: count }, () => idleReel);
  const offsetsToRender =
    state.lastTrackOffsets && state.lastTrackOffsets.length === count
      ? state.lastTrackOffsets
      : Array.from({ length: count }, (_, idx) => STEP * (1.2 + idx * 0.35));

  return `
    <div class="modal-backdrop" data-action="close-case-backdrop">
      <div class="modal-panel">
        <div class="modal-header">
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <h2 style="font-size:21px;font-weight:800;letter-spacing:-0.02em">${esc(caseData.name)}</h2>
              <span class="case-badge" style="border-color:${caseData.accent};color:${caseData.accent}">${esc(caseData.badge)}</span>
            </div>
            <p style="font-size:13px;color:#94a3b8;margin-top:4px">${esc(caseData.subtitle)}</p>
          </div>
          <button class="close-btn" data-action="close-case" aria-label="Закрыть">${icon('x', 18)}</button>
        </div>

        <div class="roulette-multi-wrap">
          ${reelsToRender
            .map((reel, idx) => {
              const isResolved = !state.spinning && state.wonEntries.length === count && state.lastReels;
              const resolvedEntry = isResolved ? state.wonEntries[idx] : null;
              const resolvedWinner = resolvedEntry ? resolvedEntry.gift : null;
              const landedTop = resolvedWinner && isTopDrop(resolvedWinner, caseData);
              const resolvedCls = isResolved ? 'is-resolved' : '';
              const topCls = landedTop ? `is-top-landed ${getTopTierClass(resolvedWinner)}` : '';
              return `
            <div class="roulette-row-wrap">
              <div class="roulette-stage ${count > 1 ? 'compact' : ''} ${resolvedCls} ${topCls}" id="roulette-stage-${idx}">
                <div class="roulette-spotlight"></div>
                <div class="roulette-sparks">${'<span></span>'.repeat(9)}</div>
                <div class="roulette-shockwave"></div>
                <div class="roulette-needle"></div>
                <div class="roulette-track" id="roulette-track-${idx}" style="transform:translateX(-${offsetsToRender[idx]}px)">
                  ${reel
                    .map((g, cardIdx) =>
                      renderRouletteCard(g, isResolved ? (cardIdx === WIN_INDEX ? 'is-winner' : 'is-dimmed') : '')
                    )
                    .join('')}
                </div>
              </div>
              <div class="roulette-track-sell-slot" id="roulette-sell-slot-${idx}">
                ${isResolved ? renderTrackSellPill(resolvedEntry) : ''}
              </div>
            </div>
          `;
            })
            .join('')}
        </div>

        <div class="spin-controls">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <button id="fast-mode-btn" class="toggle-pill ${state.fastMode ? 'active' : ''}" data-action="toggle-fast" ${state.spinning ? 'disabled' : ''}>
              ${icon('zap', 15)}
              Быстро ${state.fastMode ? 'ВКЛ' : 'ВЫКЛ'}
            </button>

            ${
              caseData.priceTon > 0
                ? `
              <div class="qty-selector">
                ${[1, 2, 3, 5]
                  .map(
                    (n) => `
                  <button
                    class="qty-btn ${count === n ? 'active' : ''}"
                    data-action="set-open-count"
                    data-count="${n}"
                    ${state.spinning ? 'disabled' : ''}
                  >x${n}</button>
                `
                  )
                  .join('')}
              </div>
            `
                : ''
            }
          </div>

          <div id="spin-actions-wrap" style="display:flex;align-items:center;gap:10px">
            ${buildCaseSpinActionsHtml(caseData, count, totalCost, cooldownLeft)}
          </div>
        </div>

        <div id="win-banner-slot">
          ${renderWinBanner()}
        </div>

        <div>
          <div style="font-size:14px;font-weight:700;margin-bottom:12px;color:#cbd5e1">
            ${sf('Содержимое кейса', 'Состав набора')} (${sortedContents.length} подарков и ${sf('реальные шансы', 'шансы выпадения')}):
          </div>
          <div class="contents-grid">
            ${sortedContents
              .map(({ gift, weight }) => {
                const rCfg = RARITY_CONFIG[gift.rarity];
                return `
                  <div class="gift-tile" style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg}">
                    <span class="rarity-pill" style="background:${rCfg.glow};color:${rCfg.color}">${rCfg.label}</span>
                    ${giftImgTag(gift, '', '', true)}
                    <div class="gift-tile-name">${esc(ytSafeGiftName(gift.name))}</div>
                    <div class="gift-tile-price">${fmtPrice(gift.tonPrice)}</div>
                    <div class="gift-tile-meta" style="color:#4ade80;font-weight:700">Шанс ${getItemChance(caseData, weight)}%</div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderRouletteCard(gift, extraClass = '') {
  const rCfg = RARITY_CONFIG[gift.rarity];
  return `
    <div class="roulette-card ${extraClass}" style="background:${rCfg.bg};border-color:${extraClass === 'is-winner' ? rCfg.color : rCfg.border};--win-glow:${rCfg.glow};box-shadow:inset 0 0 18px ${rCfg.glow}">
      <span class="rarity-pill" style="background:${rCfg.glow};color:${rCfg.color}">${rCfg.label}</span>
      ${giftImgTag(gift, '', '', true)}
      <div style="width:100%">
        <div class="roulette-card-name">${esc(ytSafeGiftName(gift.name))}</div>
        <div class="roulette-card-price">${fmtPrice(gift.tonPrice)}</div>
      </div>
    </div>
  `;
}

function renderWinBanner() {
  if (!state.wonEntries || !state.wonEntries.length) return '';

  if (state.wonEntries.length === 1) {
    const entry = state.wonEntries[0];
    const g = entry.gift;
    const rCfg = RARITY_CONFIG[g.rarity];
    const isSold = Boolean(state.soldWonUids[entry.uid]);
    return `
      <div class="win-result-card" style="background:${rCfg.bg};border:1px solid ${rCfg.color};box-shadow:0 12px 32px ${rCfg.glow}">
        <div class="win-result-left">
          ${giftImgTag(g, 'win-result-img')}
          <div>
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:${rCfg.color};display:flex;align-items:center;gap:5px">
              ${icon('sparkles', 13, rCfg.color)}
              ${sf('Дроп', 'Предмет')}: ${rCfg.label}
            </div>
            <div style="font-size:21px;font-weight:800;margin-top:2px">${esc(ytSafeGiftName(g.name))}</div>
            <div style="font-size:13px;color:#cbd5e1;margin-top:3px">
              ${sf('Цена', 'Очки')}: <strong style="color:#38bdf8">${fmtPrice(g.tonPrice)}</strong>${g.isModel ? ` · Модель (${g.modelRarity}% редкость)` : state.streamerMode ? '' : ` · Ориг. ${g.stars} ★`}
            </div>
          </div>
        </div>
        <div class="win-actions">
          ${
            !isSold
              ? `<button class="btn-secondary" data-action="sell-won-one" data-uid="${esc(entry.uid)}">${icon('coins', 16, '#4ade80')}${sf('Продать за', 'Обменять за')} ${fmtPrice(g.tonPrice, { signed: true })}</button>`
              : `<span style="font-size:13px;color:#4ade80;font-weight:700;padding:0 10px">${sf('Продано за', 'Обменено за')} ${fmtPrice(g.tonPrice, { signed: true })}</span>`
          }
          <span style="font-size:12px;color:#94a3b8;display:inline-flex;align-items:center;gap:5px">
            ${icon('package', 15, '#38bdf8')}
            ${isSold ? sf('Баланс пополнен', 'Очки зачислены') : 'Добавлено в инвентарь'}
          </span>
        </div>
      </div>
    `;
  }

  const unsold = state.wonEntries.filter((e) => !state.soldWonUids[e.uid]);
  const totalDropVal = state.wonEntries.reduce((s, e) => s + e.gift.tonPrice, 0);
  const unsoldVal = unsold.reduce((s, e) => s + e.gift.tonPrice, 0);

  return `
    <div class="win-result-card" style="background:linear-gradient(135deg, rgba(0,152,234,0.16), rgba(15,23,42,0.92));border:1px solid rgba(56,189,248,0.45);flex-direction:column;align-items:stretch">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#38bdf8;display:flex;align-items:center;gap:6px">
            ${icon('sparkles', 14, '#38bdf8')}
            ${sf('Открыто кейсов', 'Распаковано наборов')}: x${state.wonEntries.length}
          </div>
          <div style="font-size:18px;font-weight:800;margin-top:2px">
            ${sf('Общий дроп', 'Итого в очках')}: <span style="color:#4ade80">${fmtBalance(totalDropVal)}</span>
          </div>
        </div>
        <div class="win-actions">
          ${
            unsold.length > 0
              ? `<button class="btn-secondary" data-action="sell-won-all">${icon('coins', 16, '#4ade80')}${sf('Продать все за', 'Обменять всё за')} ${fmtPrice(unsoldVal, { fixed2: state.streamerMode || state.currency !== 'stars', signed: true })}</button>`
              : `<span style="font-size:13px;color:#4ade80;font-weight:700">${sf('Все дропы проданы!', 'Все предметы обменены!')}</span>`
          }
        </div>
      </div>

      <div class="multi-drops-grid">
        ${state.wonEntries
          .map((entry) => {
            const g = entry.gift;
            const rCfg = RARITY_CONFIG[g.rarity];
            const isSold = Boolean(state.soldWonUids[entry.uid]);
            return `
              <div class="gift-tile" style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg};padding:10px">
                <span class="rarity-pill" style="background:${rCfg.glow};color:${rCfg.color}">${rCfg.label}</span>
                ${giftImgTag(g, '', 'width:56px;height:56px')}
                <div class="gift-tile-name">${esc(ytSafeGiftName(g.name))}</div>
                <div class="gift-tile-price">${fmtPrice(g.tonPrice)}</div>
                ${
                  !isSold
                    ? `<button class="btn-secondary" data-action="sell-won-one" data-uid="${esc(entry.uid)}" style="width:100%;justify-content:center;padding:5px 8px;font-size:11px;margin-top:4px">${icon('coins', 12, '#4ade80')}${sf('Продать', 'Обменять')}</button>`
                    : `<span style="font-size:11px;color:#4ade80;font-weight:700;margin-top:4px">${sf('Продано', 'Обменено')}</span>`
                }
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderDepositModal() {
  if (!state.showDeposit) return '';
  const quota = getDepositQuota();
  const usedPct = Math.min(100, Math.round((quota.used / quota.limit) * 100));
  const packs = [
    { amount: 25, label: 'Быстрый старт', desc: 'Хватит на несколько недорогих кейсов' },
    { amount: 100, label: 'Игровой набор', desc: 'Для Spooky, Бойцовского и Durov' },
    { amount: 500, label: 'VIP-баланс', desc: 'Можно крутить Whale Mythic' },
    { amount: 1000, label: 'Максимум за час', desc: 'Полный часовой лимит 1 000' },
  ];

  return `
    <div class="modal-backdrop" data-action="close-deposit-backdrop">
      <div class="modal-panel narrow">
        <div class="modal-header">
          <div>
            <h2 style="font-size:20px;font-weight:700;display:flex;align-items:center;gap:8px">
              ${icon('sparkles', 20, '#4ade80')}
              ${sf('Бесплатный депозит', 'Бесплатные демо-очки')}
            </h2>
            <p style="font-size:12px;color:#94a3b8;margin-top:3px">
              ${sf('Без реальных денег — до 1 000 GRAM в час на виртуальный баланс', 'Виртуальные очки для коллекции — до 1 000 в час, реальные деньги отсутствуют')}
            </p>
          </div>
          <button class="close-btn" data-action="close-deposit" aria-label="Закрыть">${icon('x', 18)}</button>
        </div>

        <div style="padding:12px 14px;border-radius:14px;background:rgba(0,152,234,0.1);border:1px solid rgba(56,189,248,0.25);display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:13px;color:#cbd5e1">Текущий баланс:</span>
          <strong id="deposit-balance-val" style="font-size:16px;color:${state.currency === 'stars' ? '#fbbf24' : state.currency === 'gram' ? '#34d399' : '#38bdf8'}">${fmtBalance(state.balance)}</strong>
        </div>

        <div id="deposit-quota-box" style="margin-top:10px;padding:10px 14px;border-radius:12px;background:${quota.remaining > 0 ? 'rgba(16,185,129,0.08)' : 'rgba(244,63,94,0.1)'};border:1px solid ${quota.remaining > 0 ? 'rgba(52,211,153,0.22)' : 'rgba(244,63,94,0.28)'}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px">
            <span style="color:#cbd5e1">Лимит на час: <strong id="deposit-quota-remaining" style="color:${quota.remaining > 0 ? '#34d399' : '#fb7185'}">${fmtPrice(quota.remaining)}</strong> / ${fmtPrice(quota.limit)}</span>
            <span id="deposit-quota-timer" style="color:${quota.remaining > 0 ? '#94a3b8' : '#fda4af'};font-family:'JetBrains Mono',monospace;font-size:11px">
              ${quota.used > 0 ? `Сброс через ${fmtCountdownMs(quota.resetInMs)}` : 'Лимит свободен'}
            </span>
          </div>
          <div style="height:5px;border-radius:999px;background:rgba(148,163,184,0.16);margin-top:8px;overflow:hidden">
            <div style="height:100%;width:${usedPct}%;background:${quota.remaining > 0 ? '#34d399' : '#f43f5e'};border-radius:999px;transition:width 0.2s"></div>
          </div>
        </div>

        <div class="faucet-grid">
          ${packs
            .map((p) => {
              const locked = quota.remaining <= 0;
              const capped = !locked && quota.remaining < p.amount;
              return `
            <button class="faucet-card" data-action="claim-faucet" data-amount="${p.amount}" data-label="${esc(p.label)}" ${locked ? 'disabled' : ''}>
              <div style="display:flex;align-items:center;gap:6px;color:${locked ? '#94a3b8' : '#4ade80'};font-weight:800;font-size:17px">
                ${icon('coins', 16, locked ? '#94a3b8' : '#4ade80')}${fmtPrice(capped ? quota.remaining : p.amount, { signed: true })}
              </div>
              <div style="font-size:13px;font-weight:700;margin-top:4px">${esc(p.label)}</div>
              <div style="font-size:11px;color:#94a3b8;margin-top:2px">${locked ? `Повтор через ${fmtCountdownMs(quota.resetInMs)}` : capped ? `Остаток часового лимита (до ${fmtPrice(quota.limit)})` : esc(p.desc)}</div>
            </button>
          `;
            })
            .join('')}
        </div>

        <div style="border-top:1px solid rgba(148,163,184,0.14);padding-top:14px">
          <div style="font-size:12px;font-weight:600;color:#cbd5e1;display:flex;align-items:center;gap:6px">
            ${icon('gift', 14, '#f59e0b')}
            ${sf('Промокод', 'Бонус-код')} (рабочие: <code style="color:#fbbf24">TNGIFTS</code>, <code style="color:#fbbf24">PEPE</code>, <code style="color:#fbbf24">GAZYAVA</code>)
          </div>
          <form id="promo-form" class="promo-row">
            <input id="promo-input" type="text" placeholder="${sf('Введи промокод...', 'Введи бонус-код...')}" />
            <button type="submit" class="btn-primary" style="padding:9px 16px">Активировать</button>
          </form>
          ${
            state.promoStatus
              ? `<div id="promo-status-msg" style="margin-top:10px;font-size:12px;font-weight:600;color:${state.promoStatus.ok ? '#4ade80' : '#fb7185'};display:flex;align-items:center;gap:6px">${icon(state.promoStatus.ok ? 'check' : 'x', 14, state.promoStatus.ok ? '#4ade80' : '#fb7185')}${esc(state.promoStatus.msg)}</div>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

function renderModelsModal() {
  if (!state.activeModelsGift) return '';
  const entry = getModelsForGift(state.activeModelsGift);
  const baseGift = getGiftByName(state.activeModelsGift);
  if (!entry || !entry.models?.length) return '';

  return `
    <div class="modal-backdrop" data-action="close-models-backdrop">
      <div class="modal-panel">
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:14px">
            ${baseGift ? giftImgTag(baseGift, '', 'width:52px;height:52px') : ''}
            <div>
              <h2 style="font-size:20px;font-weight:800">${esc(state.activeModelsGift)} — модели (${entry.models.length})</h2>
              <p style="font-size:12px;color:#94a3b8;margin-top:2px">
                Все официальные модели Telegram · Базовая цена: ${baseGift ? fmtPrice(baseGift.tonPrice) : '—'}
              </p>
            </div>
          </div>
          <button class="close-btn" data-action="close-models" aria-label="Закрыть">${icon('x', 18)}</button>
        </div>

        <div class="contents-grid" style="grid-template-columns:repeat(auto-fill,minmax(145px,1fr))">
          ${entry.models
            .map((m) => {
              const rCfg = RARITY_CONFIG[m.tier || 'common'];
              const imgUrl = `https://cdn.changes.tg/gifts/models/${encodeURIComponent(entry.apiName)}/png/${encodeURIComponent(m.name)}.png`;
              return `
                <div class="gift-tile" style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg};padding:12px 10px">
                  <span class="rarity-pill" style="background:${rCfg.glow};color:${rCfg.color}">${m.rarityPct}%</span>
                  <img src="${esc(imgUrl)}" alt="${esc(m.name)}" style="width:68px;height:68px" loading="lazy" onerror="if(!this.dataset.fb&&'${esc(baseGift?.image || '')}'){this.dataset.fb='1';this.src='${esc(baseGift?.image || '')}';}" />
                  <div class="gift-tile-name">${esc(ytSafeGiftName(m.name))}</div>
                  <div class="gift-tile-price">${fmtPrice(m.tonPrice)}</div>
                  <div class="gift-tile-meta">Шанс модели ${m.rarityPct}%</div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function getFilteredBuilderCatalog() {
  const b = state.caseBuilder || createDefaultBuilderDraft();
  const q = (b.search || '').trim().toLowerCase();
  return getGifts()
    .filter((g) => {
      if (b.quickFilter === 'poop' && g.baseName !== 'Happy Brownie') return false;
      if (b.quickFilter === 'top' && g.tonPrice < 100) return false;
      if (b.quickFilter === 'cheap' && g.tonPrice > 10) return false;
      if (q && !g.name.toLowerCase().includes(q) && !(g.baseName || '').toLowerCase().includes(q)) return false;
      return true;
    })
    .slice(0, 60);
}

function renderCaseBuilderPickerCards() {
  const b = state.caseBuilder;
  const addedSet = new Set((b?.items || []).map((i) => i.giftId));
  const list = getFilteredBuilderCatalog();
  if (!list.length) {
    return `<div style="grid-column:1/-1;padding:24px;text-align:center;color:#94a3b8;font-size:12px">Подарки не найдены</div>`;
  }
  return list
    .map((g) => {
      const rCfg = RARITY_CONFIG[g.rarity];
      const added = addedSet.has(g.id);
      return `
        <button class="gift-tile cb-picker-tile ${added ? 'is-added' : ''}" data-action="cb-add-item" data-gift-id="${esc(g.id)}" style="--tile-border:${rCfg.border};--tile-bg:${rCfg.bg}">
          <span class="cb-add-badge">${added ? '✓' : '+'}</span>
          ${giftImgTag(g, '', 'width:46px;height:46px')}
          <div class="gift-tile-name">${esc(g.name)}</div>
          <div class="gift-tile-price">${fmtPrice(g.tonPrice)}</div>
        </button>
      `;
    })
    .join('');
}

function renderCaseBuilderModal() {
  if (!state.showCaseBuilder) return '';
  if (!state.caseBuilder) state.caseBuilder = createDefaultBuilderDraft();
  const b = state.caseBuilder;
  const { resolved, totalW, ev, autoPriceTon, finalPriceTon, rtpPct, profitChance } = getBuilderMetrics();
  const previewCase = buildCasePreviewObject();

  return `
    <div class="modal-backdrop" data-action="close-builder-backdrop">
      <div class="modal-panel cb-modal-panel">
        <div class="modal-header">
          <div>
            <h2 style="font-size:20px;font-weight:800;display:flex;align-items:center;gap:8px">
              ${icon('palette', 20, '#38bdf8')}
              Конструктор своего кейса
            </h2>
            <p style="font-size:12px;color:#94a3b8;margin-top:2px">
              Придумай название, оформи обложку без загрузки фото и выбери любые подарки или модели
            </p>
          </div>
          <button class="close-btn" data-action="close-builder" aria-label="Закрыть">${icon('x', 18)}</button>
        </div>

        <div class="cb-layout">
          <div class="cb-left">
            <div class="cb-preview-stage">
              <div class="cb-section-label">Живой предпросмотр</div>
              <div id="cb-preview-slot" class="cb-preview-wrap">
                ${renderCaseCard(previewCase, { isPreview: true })}
              </div>
            </div>

            <div class="cb-form-group">
              <label class="cb-label" for="cb-name">Название кейса</label>
              <input id="cb-name" class="cb-input" type="text" maxlength="36" placeholder="Например: Королевский Пепе" value="${esc(b.name)}" />
            </div>

            <div class="cb-two-cols">
              <div class="cb-form-group">
                <label class="cb-label" for="cb-author">Твой ник</label>
                <input id="cb-author" class="cb-input" type="text" maxlength="24" placeholder="@player" value="${esc(b.author)}" />
              </div>
              <div class="cb-form-group">
                <label class="cb-label">Бейдж</label>
                <div class="cb-chips-row">
                  ${CASE_BADGES.map(
                    (badge) => `<button class="cb-chip ${b.badge === badge ? 'active' : ''}" data-action="cb-set-badge" data-val="${badge}">${badge}</button>`
                  ).join('')}
                </div>
              </div>
            </div>

            <div class="cb-form-group">
              <label class="cb-label" for="cb-subtitle">Описание (необязательно)</label>
              <input id="cb-subtitle" class="cb-input" type="text" maxlength="90" placeholder="Короткое описание дропов..." value="${esc(b.subtitle)}" />
            </div>

            <div class="cb-form-group">
              <label class="cb-label">Фон обложки</label>
              <div class="cb-swatches-grid">
                ${CASE_THEMES.map(
                  (t) => `
                  <button class="cb-theme-swatch ${b.themeId === t.id ? 'active' : ''}" data-action="cb-set-theme" data-val="${t.id}" style="background:${t.gradient};--sw-accent:${t.accent}" title="${t.label}">
                    <span>${t.label}</span>
                  </button>
                `
                ).join('')}
              </div>
            </div>

            <div class="cb-two-cols">
              <div class="cb-form-group">
                <label class="cb-label">Цвет свечения</label>
                <div class="cb-color-dots">
                  ${CASE_ACCENTS.map(
                    (col) => `<button class="cb-color-dot ${b.accent === col ? 'active' : ''}" data-action="cb-set-accent" data-val="${col}" style="background:${col}"></button>`
                  ).join('')}
                </div>
              </div>
              <div class="cb-form-group">
                <label class="cb-label">Узор фона</label>
                <div class="cb-chips-row">
                  ${CASE_PATTERNS.map(
                    (p) => `<button class="cb-chip ${b.pattern === p.id ? 'active' : ''}" data-action="cb-set-pattern" data-val="${p.id}">${p.label}</button>`
                  ).join('')}
                </div>
              </div>
            </div>

            <div class="cb-form-group">
              <label class="cb-label">Символ на обложке</label>
              <div class="cb-chips-row">
                ${CASE_EMBLEMS.map(
                  (em) => `<button class="cb-chip ${b.emblem === em.id ? 'active' : ''}" data-action="cb-set-emblem" data-val="${em.id}">${em.label}</button>`
                ).join('')}
              </div>
            </div>
          </div>

          <div class="cb-right">
            <div class="cb-picker-box">
              <div class="cb-picker-head">
                <span class="cb-label" style="margin:0">Добавить подарки и модели</span>
                <div class="cb-chips-row">
                  ${[
                    ['all', 'Все'],
                    ['top', 'Топ'],
                    ['poop', 'Какашки'],
                    ['cheap', 'До 10 TON'],
                  ]
                    .map(([k, lbl]) => `<button class="cb-chip ${b.quickFilter === k ? 'active' : ''}" data-action="cb-set-filter" data-val="${k}">${lbl}</button>`)
                    .join('')}
                </div>
              </div>
              <div class="search-input-wrap" style="padding:7px 10px">
                ${icon('search', 14, '#64748b')}
                <input id="cb-search" type="text" placeholder="Поиск подарка или модели (Pepe, Deadpoo, Cap...)" value="${esc(b.search)}" />
              </div>
              <div id="cb-picker-grid" class="cb-picker-grid">
                ${renderCaseBuilderPickerCards()}
              </div>
            </div>

            <div class="cb-selected-box">
              <div class="cb-picker-head" style="gap:8px;flex-wrap:wrap">
                <span class="cb-label" style="margin:0">Содержимое кейса (${resolved.length}/20)</span>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <span id="cb-rtp-summary" style="font-size:11px;color:#94a3b8">Ср. дроп: ${fmtPrice(ev)} · Окуп: <strong style="color:${profitChance >= 15 ? '#34d399' : profitChance > 0 ? '#fbbf24' : '#f87171'}">${fmtProfitPct(profitChance)}</strong> · RTP ${rtpPct.toFixed(1)}%</span>
                  <button class="cb-chip ${b.autoWeights !== false ? 'active' : ''}" data-action="cb-auto-weights" title="Сбалансировать шансы выпадения относительно цен в кейсе">${icon('sparkles', 11)}Авто-шансы</button>
                </div>
              </div>
              <div class="cb-selected-list">
                ${
                  resolved.length === 0
                    ? `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:12px">Выбери минимум 2 подарка сверху</div>`
                    : resolved
                        .map(({ gift, weight }, idx) => {
                          const chance = totalW > 0 ? ((weight / totalW) * 100).toFixed(2) : '0.00';
                          return `
                            <div class="cb-selected-row">
                              ${giftImgTag(gift, '', 'width:34px;height:34px')}
                              <div class="cb-sel-info">
                                <div class="cb-sel-name">${esc(gift.name)}</div>
                                <div class="cb-sel-price">${fmtPrice(gift.tonPrice)}</div>
                              </div>
                              <div class="cb-sel-weight">
                                <input class="cb-weight-inp" type="number" min="0.01" max="500" step="0.05" data-cb-weight-idx="${idx}" value="${weight}" title="Вес выпадения" />
                                <span class="cb-chance-pill" data-cb-chance-idx="${idx}">${chance}%</span>
                              </div>
                              <button class="cb-remove-btn" data-action="cb-remove-item" data-idx="${idx}" title="Убрать">${icon('x', 14)}</button>
                            </div>
                          `;
                        })
                        .join('')
                }
              </div>
            </div>

            <div class="cb-price-footer">
              <div id="cb-auto-price-box" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;border-radius:10px;background:${profitChance > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)'};border:1px solid ${profitChance > 0 ? 'rgba(16,185,129,0.28)' : 'rgba(245,158,11,0.32)'};font-size:12px">
                <span id="cb-auto-price-label" style="color:#cbd5e1">Авто-цена по кейсу (RTP ~${rtpPct.toFixed(1)}%, окуп <strong id="cb-profit-val" style="color:${profitChance >= 15 ? '#34d399' : profitChance > 0 ? '#fbbf24' : '#f87171'}">${fmtProfitPct(profitChance)}</strong>):</span>
                <strong id="cb-auto-price-val" style="color:#34d399;font-family:'JetBrains Mono',monospace">${fmtPrice(finalPriceTon)}</strong>
              </div>
              <button class="btn-upgrade-go" data-action="cb-publish" ${resolved.length < 2 ? 'disabled' : ''}>
                ${icon('sparkles', 17, '#052e16')}
                <span>Опубликовать кейс (${fmtPrice(finalPriceTon)})</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderApp() {
  const prevWinY = window.scrollY;
  const prevModal = document.querySelector('.modal-panel');
  const prevModalScroll = prevModal ? prevModal.scrollTop : 0;
  const prevUpgSrcEl = document.getElementById('upgrade-source-grid');
  const prevUpgTgtEl = document.getElementById('upgrade-targets-grid');
  const prevUpgSrcScroll = prevUpgSrcEl ? prevUpgSrcEl.scrollTop : 0;
  const prevUpgTgtScroll = prevUpgTgtEl ? prevUpgTgtEl.scrollTop : 0;

  const root = document.getElementById('app');
  const giftsCount = getGifts().length;
  let tabHtml = '';
  if (state.tab === 'cases') tabHtml = renderCasesTab();
  else if (state.tab === 'community') tabHtml = renderCommunityCasesTab();
  else if (state.tab === 'upgrade') tabHtml = renderUpgradeTab();
  else if (state.tab === 'database') tabHtml = renderDatabaseTab();
  else if (state.tab === 'inventory') tabHtml = renderInventoryTab();

  root.innerHTML = `
    <div class="app-shell">
      ${
        state.streamerMode
          ? `<div class="streamer-yt-strip">${icon('shield', 14, '#4ade80')}<span>YOUTUBE SAFE · Виртуальная игра без реальных денег, ставок и вывода · Демо-очки PTS</span></div>`
          : ''
      }
      <div class="live-feed-bar">
        <div class="live-badge"><span class="live-dot"></span>${sf('Live дропы', 'Коллекция')}</div>
        <div class="live-strip" id="live-strip">${renderLiveChips()}</div>
      </div>

      <header class="top-header">
        <div class="header-inner">
          <div class="brand" data-tab="cases">
            <div class="brand-icon">${icon('gift', 18, '#fff')}</div>
            <div class="brand-text">
              <div class="brand-title">TNgifts<span class="brand-demo-tag">${state.streamerMode ? 'YT SAFE' : 'FREE'}</span></div>
            </div>
          </div>

          <nav class="nav-tabs desktop-nav">
            <button class="nav-tab ${state.tab === 'cases' ? 'active' : ''}" data-tab="cases">
              ${icon('flame', 15)}${sf('Кейсы', 'Наборы')}
            </button>
            <button class="nav-tab ${state.tab === 'community' ? 'active' : ''}" data-tab="community">
              ${icon('sparkles', 15)}Авторские
              ${state.customCases.length > 0 ? `<span class="tab-count">${state.customCases.length}</span>` : ''}
            </button>
            <button class="nav-tab ${state.tab === 'upgrade' ? 'active' : ''}" data-tab="upgrade">
              ${icon('arrowUpRight', 15)}${sf('Апгрейд', 'Крафт')}
            </button>
            <button class="nav-tab ${state.tab === 'database' ? 'active' : ''}" data-tab="database" title="База: ${giftsCount} подарков и моделей">
              ${icon('database', 15)}База
            </button>
            <button class="nav-tab ${state.tab === 'inventory' ? 'active' : ''}" data-tab="inventory" data-inv-btn="1">
              ${icon('package', 15)}Инвентарь
              ${state.inventory.length > 0 ? `<span class="tab-count nav-inv-count">${state.inventory.length}</span>` : ''}
            </button>
          </nav>

          <div class="header-actions">
            ${
              state.streamerMode
                ? `<span class="streamer-safe-pill" title="Включён безопасный режим для стримов и YouTube">DEMO PTS</span>`
                : `
                  <div class="currency-toggle" title="Переключить валюту отображения (TON / Звёзды ★ / GRAM)">
                    <button class="currency-btn ${state.currency === 'ton' ? 'active-ton' : ''}" data-action="set-currency" data-currency="ton">TON</button>
                    <button class="currency-btn ${state.currency === 'stars' ? 'active-stars' : ''}" data-action="set-currency" data-currency="stars">★</button>
                    <button class="currency-btn ${state.currency === 'gram' ? 'active-gram' : ''}" data-action="set-currency" data-currency="gram">GRAM</button>
                  </div>
                `
            }
            <button
              id="streamer-mode-btn"
              class="streamer-btn ${state.streamerMode ? 'active' : ''}"
              data-action="toggle-streamer"
              title="Стример-мод (YouTube Safe): скрывает крипто-цены, ставки, казино-лексику и нецензурные названия"
            >
              ${icon('shield', 15, state.streamerMode ? '#4ade80' : 'currentColor')}
              <span class="streamer-btn-label">Стример</span>
            </button>
            <button class="icon-btn" data-action="toggle-sound" title="${state.soundOn ? 'Выключить звук' : 'Включить звук'}">
              ${icon(state.soundOn ? 'volume2' : 'volumeX', 16)}
            </button>
            <div class="balance-widget">
              <div class="balance-value">
                <span class="ton-gem ${state.streamerMode ? 'is-gram' : state.currency === 'stars' ? 'is-stars' : state.currency === 'gram' ? 'is-gram' : ''}">${state.streamerMode ? 'P' : state.currency === 'stars' ? '★' : state.currency === 'gram' ? 'G' : 'T'}</span>
                <span id="header-balance">${fmtBalance(state.balance)}</span>
              </div>
              <button class="free-dep-btn" data-action="open-deposit">
                ${icon('plus', 14, '#052e16')}<span class="dep-text-desktop">${sf('Депозит', 'Бонус')}</span><span class="dep-text-mobile">${sf('Деп', 'Бонус')}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="main-content">${tabHtml}</main>

      <footer class="footer-bar">
        TNgifts · ${sf('Виртуальный симулятор кейсов Telegram Gifts (без реальных денег)', 'Безопасный коллекционный симулятор Telegram Gifts · Без реальных денег и вывода (YouTube Safe)')} · База: ${giftsCount} подарков и ${getTotalModelsCount().toLocaleString('ru-RU')} моделей
      </footer>

      <nav class="mobile-bottom-nav" aria-label="Мобильная навигация">
        <button class="mob-tab ${state.tab === 'cases' ? 'active' : ''}" data-tab="cases">
          ${icon('flame', 19)}
          <span>${sf('Кейсы', 'Наборы')}</span>
        </button>
        <button class="mob-tab ${state.tab === 'community' ? 'active' : ''}" data-tab="community">
          ${icon('sparkles', 19)}
          <span>Авторские</span>
          ${state.customCases.length > 0 ? `<span class="mob-tab-badge">${state.customCases.length}</span>` : ''}
        </button>
        <button class="mob-tab ${state.tab === 'upgrade' ? 'active' : ''}" data-tab="upgrade">
          ${icon('arrowUpRight', 19)}
          <span>${sf('Апгрейд', 'Крафт')}</span>
        </button>
        <button class="mob-tab ${state.tab === 'database' ? 'active' : ''}" data-tab="database">
          ${icon('database', 19)}
          <span>База</span>
        </button>
        <button class="mob-tab ${state.tab === 'inventory' ? 'active' : ''}" data-tab="inventory" data-inv-btn="1">
          ${icon('package', 19)}
          <span>Инвентарь</span>
          ${state.inventory.length > 0 ? `<span class="mob-tab-badge nav-inv-count">${state.inventory.length}</span>` : ''}
        </button>
      </nav>

      <div id="modal-root">
        ${state.activeCaseId ? renderCaseModal() : ''}
        ${renderDepositModal()}
        ${renderModelsModal()}
        ${renderCaseBuilderModal()}
      </div>
      <div id="toast-root"></div>
    </div>
  `;

  renderToast();
  bindDynamicInputs();

  const nextModal = document.querySelector('.modal-panel');
  if (nextModal && prevModalScroll > 0) {
    nextModal.scrollTop = prevModalScroll;
  }
  const nextUpgSrcEl = document.getElementById('upgrade-source-grid');
  if (nextUpgSrcEl && prevUpgSrcScroll > 0) {
    nextUpgSrcEl.scrollTop = prevUpgSrcScroll;
  }
  const nextUpgTgtEl = document.getElementById('upgrade-targets-grid');
  if (nextUpgTgtEl && prevUpgTgtScroll > 0) {
    nextUpgTgtEl.scrollTop = prevUpgTgtScroll;
  }
  if (prevWinY > 0) {
    window.scrollTo(0, prevWinY);
  }
}

function updateHeaderBalance() {
  const hb = document.getElementById('header-balance');
  if (hb) hb.textContent = fmtBalance(state.balance);
  const db = document.getElementById('deposit-balance-val');
  if (db) db.textContent = fmtBalance(state.balance);
}

function bindDynamicInputs() {
  const searchInput = document.getElementById('db-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.dbQuery = e.target.value;
      const container = document.getElementById('db-grid-container');
      if (container) {
        container.innerHTML = renderDatabaseCards(filterAndSortDbGifts(getGifts()));
      }
    });
  }

  const raritySel = document.getElementById('db-rarity-select');
  if (raritySel) {
    raritySel.addEventListener('change', (e) => {
      state.dbRarity = e.target.value;
      renderApp();
    });
  }

  const sortSel = document.getElementById('db-sort-select');
  if (sortSel) {
    sortSel.addEventListener('change', (e) => {
      state.dbSort = e.target.value;
      renderApp();
    });
  }

  const customPctInp = document.getElementById('upgrade-custom-pct');
  if (customPctInp) {
    customPctInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomUpgradePct(customPctInp.value);
      }
    });
  }

  const syncTargetGridLive = () => {
    const { targetCandidates, effectiveBet, targetGift } = getUpgradeSelection();
    const grid = document.getElementById('upgrade-targets-grid');
    if (grid) grid.innerHTML = renderUpgradeTargetCards(targetCandidates, effectiveBet, targetGift);
    const cntEl = document.getElementById('upgrade-targets-count');
    if (cntEl) cntEl.textContent = String(filterUpgradeTargets(targetCandidates, effectiveBet).length);
  };

  const upgSearchInp = document.getElementById('upgrade-target-search');
  if (upgSearchInp) {
    upgSearchInp.addEventListener('input', (e) => {
      state.upgradeSearch = e.target.value;
      syncTargetGridLive();
    });
  }

  const upgMinInp = document.getElementById('upgrade-price-min');
  if (upgMinInp) {
    upgMinInp.addEventListener('input', (e) => {
      state.upgradePriceMin = e.target.value;
      syncTargetGridLive();
    });
  }

  const upgMaxInp = document.getElementById('upgrade-price-max');
  if (upgMaxInp) {
    upgMaxInp.addEventListener('input', (e) => {
      state.upgradePriceMax = e.target.value;
      syncTargetGridLive();
    });
  }

  const addSlider = document.getElementById('upgrade-add-slider');
  if (addSlider) {
    const syncAddSlider = (shouldRerender) => {
      if (state.upgradeSpinning) return;
      state.upgradeAddedTon = Number(addSlider.value) || 0;
      const { sourceItems, targetGift, addedTon, effectiveBet, winChance } = getUpgradeSelection();
      if (sourceItems.length && targetGift) {
        if (!shouldRerender) {
          const circ = 2 * Math.PI * 92;
          const arc = document.getElementById('upgrade-green-arc');
          if (arc) arc.setAttribute('stroke-dasharray', `${(winChance / 100) * circ} ${circ}`);
          const pctEl = document.getElementById('upgrade-pct-label');
          if (pctEl) pctEl.textContent = `${winChance}%`;
          const ctaPctEl = document.getElementById('upgrade-cta-pct');
          if (ctaPctEl) ctaPctEl.textContent = `${winChance}%`;
          const multEl = document.getElementById('upgrade-mult-label');
          if (multEl) multEl.textContent = `x${(targetGift.tonPrice / effectiveBet).toFixed(2)}`;
          const addValEl = document.getElementById('upgrade-add-val');
          if (addValEl) addValEl.textContent = addedTon > 0 ? fmtPrice(addedTon, { signed: true }) : fmtPrice(0);
          const boostEl = document.getElementById('upgrade-src-boost');
          if (boostEl) {
            boostEl.style.display = addedTon > 0 ? 'inline-flex' : 'none';
            boostEl.textContent = addedTon > 0 ? fmtPrice(addedTon, { signed: true }) : '';
          }
          const deltaEl = document.getElementById('upgrade-profit-delta');
          if (deltaEl) {
            deltaEl.textContent = `+${fmtPrice(Math.max(0, targetGift.tonPrice - effectiveBet))}`;
          }
          const ticksEl = document.getElementById('upgrade-dial-ticks');
          if (ticksEl) ticksEl.innerHTML = renderDialTicks(winChance);
          return;
        }
      }
      renderApp();
    };
    addSlider.addEventListener('input', () => syncAddSlider(false));
    addSlider.addEventListener('change', () => syncAddSlider(true));
  }

  function syncBuilderPreviewDom() {
    const slot = document.getElementById('cb-preview-slot');
    if (slot) slot.innerHTML = renderCaseCard(buildCasePreviewObject(), { isPreview: true });
    const rtpEl = document.getElementById('cb-rtp-summary');
    const { ev, rtpPct, finalPriceTon, profitChance } = getBuilderMetrics();
    if (rtpEl) {
      rtpEl.innerHTML = `Ср. дроп: ${fmtPrice(ev)} · Окуп: <strong style="color:${profitChance >= 15 ? '#34d399' : profitChance > 0 ? '#fbbf24' : '#f87171'}">${fmtProfitPct(profitChance)}</strong> · RTP ${rtpPct.toFixed(1)}%`;
    }
    const priceBox = document.getElementById('cb-auto-price-box');
    if (priceBox) {
      priceBox.style.background = profitChance > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)';
      priceBox.style.borderColor = profitChance > 0 ? 'rgba(16,185,129,0.28)' : 'rgba(245,158,11,0.32)';
    }
    const priceLabel = document.getElementById('cb-auto-price-label');
    if (priceLabel) {
      priceLabel.innerHTML = `Авто-цена по кейсу (RTP ~${rtpPct.toFixed(1)}%, окуп <strong id="cb-profit-val" style="color:${profitChance >= 15 ? '#34d399' : profitChance > 0 ? '#fbbf24' : '#f87171'}">${fmtProfitPct(profitChance)}</strong>):`;
    }
    const autoWeightsBtn = document.querySelector('[data-action="cb-auto-weights"]');
    if (autoWeightsBtn) autoWeightsBtn.classList.toggle('active', state.caseBuilder?.autoWeights !== false);
    const autoPriceEl = document.getElementById('cb-auto-price-val');
    if (autoPriceEl) autoPriceEl.textContent = fmtPrice(finalPriceTon);
    const pubBtn = document.querySelector('[data-action="cb-publish"] span');
    if (pubBtn) pubBtn.textContent = `Опубликовать кейс (${fmtPrice(finalPriceTon)})`;
  }

  const cbName = document.getElementById('cb-name');
  if (cbName) {
    cbName.addEventListener('input', (e) => {
      if (!state.caseBuilder) return;
      state.caseBuilder.name = e.target.value;
      syncBuilderPreviewDom();
    });
  }

  const cbAuthor = document.getElementById('cb-author');
  if (cbAuthor) {
    cbAuthor.addEventListener('input', (e) => {
      if (!state.caseBuilder) return;
      state.caseBuilder.author = e.target.value;
      syncBuilderPreviewDom();
    });
  }

  const cbSubtitle = document.getElementById('cb-subtitle');
  if (cbSubtitle) {
    cbSubtitle.addEventListener('input', (e) => {
      if (!state.caseBuilder) return;
      state.caseBuilder.subtitle = e.target.value;
      syncBuilderPreviewDom();
    });
  }

  const cbSearch = document.getElementById('cb-search');
  if (cbSearch) {
    cbSearch.addEventListener('input', (e) => {
      if (!state.caseBuilder) return;
      state.caseBuilder.search = e.target.value;
      const grid = document.getElementById('cb-picker-grid');
      if (grid) grid.innerHTML = renderCaseBuilderPickerCards();
    });
  }

  document.querySelectorAll('[data-cb-weight-idx]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      if (!state.caseBuilder) return;
      const idx = Number(e.target.dataset.cbWeightIdx);
      const val = clampCaseWeight(e.target.value);
      if (state.caseBuilder.items[idx]) {
        state.caseBuilder.autoWeights = false;
        state.caseBuilder.items[idx].weight = val;
        const { resolved, totalW } = getBuilderMetrics();
        resolved.forEach((item, i) => {
          const chEl = document.querySelector(`[data-cb-chance-idx="${i}"]`);
          if (chEl) chEl.textContent = `${totalW > 0 ? ((item.weight / totalW) * 100).toFixed(2) : '0.00'}%`;
        });
        syncBuilderPreviewDom();
      }
    });
  });

  const promoForm = document.getElementById('promo-form');
  if (promoForm) {
    promoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('promo-input');
      const code = (inp?.value || '').trim().toUpperCase();
      if (!code) {
        sound.fail();
        state.promoStatus = { ok: false, msg: 'Введи промокод!' };
        renderApp();
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(VALID_PROMOS, code)) {
        sound.fail();
        state.promoStatus = { ok: false, msg: `Промокод «${code}» не найден!` };
        renderApp();
        return;
      }
      if (state.usedPromos.includes(code)) {
        sound.fail();
        state.promoStatus = { ok: false, msg: `Промокод «${code}» уже использован!` };
        renderApp();
        return;
      }
      const amount = VALID_PROMOS[code];
      state.balance = Number((state.balance + amount).toFixed(2));
      state.usedPromos.push(code);
      saveState();
      sound.coin();
      state.promoStatus = { ok: true, msg: `${fmtPrice(amount, { signed: true })} начислено по промокоду ${code}!` };
      renderApp();
      showToast(`${fmtPrice(amount, { signed: true })} (Промокод ${code})`);
    });
  }
}

function isTopDrop(gift, caseData) {
  if (!gift || !caseData) return false;
  if (caseData.priceTon === 0) {
    return gift.tonPrice >= 3.2 || ['rare', 'epic', 'legendary', 'mythic'].includes(gift.rarity);
  }
  const mult = gift.tonPrice / caseData.priceTon;
  if (mult >= 2.0) return true;
  if (['legendary', 'mythic'].includes(gift.rarity) && mult >= 1.3) return true;
  return false;
}

function getTopTierClass(gift) {
  if (!gift) return '';
  if (gift.rarity === 'mythic') return 'top-tier-mythic';
  if (gift.rarity === 'legendary') return 'top-tier-legendary';
  return 'top-tier-epic';
}

const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

function buildSmartReel(caseData, winner) {
  const sortedAsc = [...caseData.items].sort((a, b) => a.gift.tonPrice - b.gift.tonPrice);
  const neokupPool = sortedAsc
    .map((x) => x.gift)
    .filter((g) => g.id !== winner.id && g.tonPrice < winner.tonPrice && (caseData.priceTon === 0 || g.tonPrice < caseData.priceTon));
  const cheapPool = neokupPool.length
    ? neokupPool.slice(0, 4)
    : sortedAsc.slice(0, Math.min(3, sortedAsc.length)).map((x) => x.gift).filter((g) => g.id !== winner.id);
  const topRares = [...sortedAsc]
    .reverse()
    .slice(0, 3)
    .map((x) => x.gift)
    .filter((g) => g.id !== winner.id);

  const topDrop = isTopDrop(winner, caseData);
  // For top drops, always place a cheap "неокуп" card at WIN_INDEX + 1 so the reel overshoots onto it before rolling back!
  const baitGift = topDrop && cheapPool.length ? cheapPool[Math.floor(Math.random() * cheapPool.length)] : null;
  const teaserSide = !topDrop && Math.random() < 0.6 && topRares.length ? (Math.random() < 0.5 ? WIN_INDEX - 1 : WIN_INDEX + 1) : -1;
  const teaserGift = teaserSide >= 0 ? topRares[Math.floor(Math.random() * topRares.length)] : null;

  const reel = [];
  for (let idx = 0; idx < REEL_LENGTH; idx++) {
    if (idx === WIN_INDEX) {
      reel.push(winner);
      continue;
    }
    if (idx === WIN_INDEX + 1 && baitGift) {
      reel.push(baitGift);
      continue;
    }
    if (idx === teaserSide && teaserGift) {
      reel.push(teaserGift);
      continue;
    }
    const prevId = idx > 0 ? reel[idx - 1].id : null;
    const avoidNextWinner = idx === WIN_INDEX - 1 ? winner.id : null;
    const avoidNextBait = idx === WIN_INDEX && baitGift ? baitGift.id : null;
    const avoidNextTeaser = idx === teaserSide - 1 && teaserGift ? teaserGift.id : null;

    let candidate = rollCaseItem(caseData);
    for (let tries = 0; tries < 8; tries++) {
      if (
        candidate.id !== prevId &&
        candidate.id !== avoidNextWinner &&
        candidate.id !== avoidNextBait &&
        candidate.id !== avoidNextTeaser
      ) {
        break;
      }
      candidate = rollCaseItem(caseData);
    }
    reel.push(candidate);
  }
  return reel;
}

let spinRaf = null;
let pendingCaseFinish = null;
function startCaseSpin() {
  if (state.spinning) return;
  const caseData = findCaseById(state.activeCaseId);
  if (!caseData) return;

  const count = caseData.priceTon === 0 ? 1 : state.openCount;
  const totalCost = Number((caseData.priceTon * count).toFixed(2));
  const cooldownLeft = caseData.priceTon === 0 ? getCooldownLeft() : 0;
  if (caseData.priceTon === 0 && cooldownLeft > 0) return;
  if (caseData.priceTon > 0 && state.balance < totalCost) {
    state.activeCaseId = null;
    state.showDeposit = true;
    renderApp();
    return;
  }

  const winners = Array.from({ length: count }, () => rollCaseItem(caseData));
  const reels = winners.map((winner) => buildSmartReel(caseData, winner));

  if (caseData.priceTon === 0) {
    state.freeCooldownUntil = Math.floor(Date.now() / 1000) + (caseData.cooldownSec || 45);
  } else {
    state.balance = Number(Math.max(0, state.balance - totalCost).toFixed(2));
  }

  const nowTs = Date.now();
  const newEntries = winners.map((winner, idx) => ({
    uid: `inv-${nowTs}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
    gift: winner,
    source: caseData.name,
    obtainedAt: nowTs,
  }));

  state.inventory = [...newEntries, ...state.inventory];
  state.openedCount += count;
  state.spinning = true;
  state.wonEntries = [];
  state.soldWonUids = {};
  saveState();
  updateHeaderBalance();

  const tracks = Array.from({ length: count }, (_, idx) => document.getElementById(`roulette-track-${idx}`));
  const stages = Array.from({ length: count }, (_, idx) => document.getElementById(`roulette-stage-${idx}`));
  const stageWidth = tracks[0]?.parentElement?.clientWidth || 800;
  const winSlot = document.getElementById('win-banner-slot');
  const actionsWrap = document.getElementById('spin-actions-wrap');
  const fastBtn = document.getElementById('fast-mode-btn');
  if (winSlot) winSlot.innerHTML = '';
  if (actionsWrap) {
    actionsWrap.innerHTML = `<button id="case-skip-btn" class="btn-upgrade-skip case-skip-btn" data-action="skip-case-spin">${icon('skipForward', 16)}<span>Пропустить анимацию</span></button>`;
  }
  if (fastBtn) fastBtn.disabled = true;
  document.querySelectorAll('.qty-btn').forEach((b) => (b.disabled = true));

  stages.forEach((st, idx) => {
    if (st) {
      st.classList.remove('is-resolved', 'is-top-anticipation', 'is-top-landed', 'top-tier-epic', 'top-tier-legendary', 'top-tier-mythic');
    }
    const sellSlot = document.getElementById(`roulette-sell-slot-${idx}`);
    if (sellSlot) sellSlot.innerHTML = '';
  });

  tracks.forEach((tr, idx) => {
    if (tr) {
      tr.innerHTML = reels[idx].map((g) => renderRouletteCard(g)).join('');
      tr.style.transform = 'translateX(0px)';
    }
  });

  const targetOffsets = winners.map(() => {
    const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.34);
    return WIN_INDEX * STEP + CARD_WIDTH / 2 - stageWidth / 2 + jitter;
  });

  state.lastReels = reels;
  state.lastTrackOffsets = targetOffsets;
  const baseDuration = state.fastMode ? 1200 : 5200;
  const topExtraMs = state.fastMode ? 550 : 1200;
  const staggerMs = state.fastMode ? 120 : 280;
  const trackTopFlags = winners.map((w) => isTopDrop(w, caseData));
  const trackDurations = tracks.map(
    (_, idx) => baseDuration + (trackTopFlags[idx] ? topExtraMs : 0) + idx * staggerMs
  );
  const trackDone = tracks.map(() => false);
  const trackAnticipated = tracks.map(() => false);
  const trackRolledBack = tracks.map(() => false);
  const trackBaitOffsets = targetOffsets.map((off) => off + STEP * 1.03);
  const anticipationTriggerT = state.fastMode ? 0.25 : 0.36;
  const startTime = performance.now();
  let lastTickIdx = -1;
  let finished = false;
  sound.spinStart();

  const resolveTrack = (idx, silent = false) => {
    if (trackDone[idx]) return;
    trackDone[idx] = true;
    const tr = tracks[idx];
    const st = stages[idx];
    const isTop = trackTopFlags[idx];
    if (st) st.classList.add('is-resolved');
    if (st && isTop) {
      st.classList.remove('is-top-anticipation');
      st.classList.add('is-top-landed', getTopTierClass(winners[idx]));
    }
    if (tr) {
      const cards = tr.querySelectorAll('.roulette-card');
      cards.forEach((c, cIdx) => c.classList.add(cIdx === WIN_INDEX ? 'is-winner' : 'is-dimmed'));
    }
    const sellSlot = document.getElementById(`roulette-sell-slot-${idx}`);
    if (sellSlot && newEntries[idx]) {
      sellSlot.innerHTML = renderTrackSellPill(newEntries[idx]);
    }
    if (!silent && idx < count - 1) sound.tap();
  };

  const finalizeSpin = (skipped = false) => {
    if (finished) return;
    finished = true;
    if (spinRaf) {
      cancelAnimationFrame(spinRaf);
      spinRaf = null;
    }
    pendingCaseFinish = null;

    if (skipped) {
      tracks.forEach((tr, idx) => {
        if (tr) tr.style.transform = `translateX(-${targetOffsets[idx]}px)`;
        resolveTrack(idx, true);
      });
    }

    state.spinning = false;
    state.wonEntries = newEntries;
    const bestRarity = winners.reduce(
      (best, g) => (RARITY_ORDER.indexOf(g.rarity) > RARITY_ORDER.indexOf(best) ? g.rarity : best),
      'common'
    );
    sound.win(bestRarity);
    winners.forEach((w) => addLiveDrop('@you (TNgifts)', w));

    // Update modal controls & win banner in place without resetting scroll or tearing down roulette animations
    if (winSlot) {
      winSlot.innerHTML = renderWinBanner();
    }
    if (fastBtn) fastBtn.disabled = false;
    document.querySelectorAll('.qty-btn').forEach((b) => (b.disabled = false));
    const currentActionsWrap = document.getElementById('spin-actions-wrap');
    if (currentActionsWrap) {
      const nextCooldown = caseData.priceTon === 0 ? getCooldownLeft() : 0;
      currentActionsWrap.innerHTML = buildCaseSpinActionsHtml(caseData, count, totalCost, nextCooldown);
    }
    updateHeaderBalance();
    syncInventoryNavBadges();
  };

  pendingCaseFinish = () => finalizeSpin(true);

  const animate = (now) => {
    if (finished) return;
    const elapsed = now - startTime;
    let allFinished = true;

    tracks.forEach((tr, idx) => {
      if (!tr) return;
      const st = stages[idx];
      const dur = trackDurations[idx];
      const t = Math.min(1, elapsed / dur);
      const isTop = trackTopFlags[idx];
      let currentX;

      if (isTop) {
        const baitOff = trackBaitOffsets[idx];
        const winOff = targetOffsets[idx];
        if (t < 0.68) {
          // Phase 1: Spin fast and roll right past the top drop onto the cheap bait card
          const p1 = t / 0.68;
          const ease1 = 1 - Math.pow(1 - p1, 4.1);
          currentX = baitOff * ease1;
        } else if (t < 0.81) {
          // Phase 2: Brief suspense pause on the cheap "неокуп" card
          const p2 = (t - 0.68) / 0.13;
          currentX = baitOff + Math.sin(p2 * Math.PI) * 2.5;
        } else {
          // Phase 3: Magnetic rollback back onto the glowing top-drop card!
          if (!trackRolledBack[idx]) {
            trackRolledBack[idx] = true;
            sound.rollback();
          }
          const p3 = (t - 0.81) / 0.19;
          const backEase = p3 < 0.5 ? 4 * p3 * p3 * p3 : 1 - Math.pow(-2 * p3 + 2, 3) / 2;
          currentX = baitOff + (winOff - baitOff) * backEase;
        }
      } else {
        const baseEase = 1 - Math.pow(1 - t, 4.4);
        const recoil = t > 0.87 && t < 1 ? Math.sin(((t - 0.87) / 0.13) * Math.PI) * 8 : 0;
        currentX = targetOffsets[idx] * baseEase + recoil;
      }

      tr.style.transform = `translateX(-${currentX}px)`;

      if (idx === 0 && (!isTop || t < 0.68)) {
        const currentIdx = Math.floor((currentX + stageWidth / 2) / STEP);
        if (currentIdx > lastTickIdx) {
          lastTickIdx = currentIdx;
          sound.tick(1.15 - t * 0.7);
        }
      }

      if (isTop && !trackAnticipated[idx] && t >= anticipationTriggerT) {
        trackAnticipated[idx] = true;
        if (st) {
          st.classList.add('is-top-anticipation', getTopTierClass(winners[idx]));
        }
        sound.tension(winners[idx].rarity);
      }

      if (t < 1) {
        allFinished = false;
      } else {
        resolveTrack(idx, false);
      }
    });

    if (!allFinished) {
      spinRaf = requestAnimationFrame(animate);
    } else {
      finalizeSpin(false);
    }
  };

  spinRaf = requestAnimationFrame(animate);
}

let upgradeRaf = null;
let pendingUpgradeFinish = null;
function runUpgradeSpin() {
  if (state.upgradeSpinning) return;
  const { sourceItems, targetGift, addedTon, winChance } = getUpgradeSelection();
  if (!sourceItems.length || !targetGift) return;
  if (addedTon > state.balance) return;

  if (addedTon > 0) {
    state.balance = Number(Math.max(0, state.balance - addedTon).toFixed(2));
    saveState();
  }

  state.upgradeSpinning = true;
  state.upgradeResult = null;
  renderApp();

  const roll = Math.random() * 100;
  const isWin = roll < winChance;
  const targetPct = isWin
    ? Math.max(1.2, Math.random() * Math.max(1.5, winChance - 1.2))
    : winChance + 1.8 + Math.random() * Math.max(2, 98 - winChance - 2);

  const isFast = Boolean(state.upgradeFast);
  const targetAngle = (targetPct / 100) * 360;
  const winAngle = (winChance / 100) * 360;
  const startAngle = state.upgradeRotation % 360;
  const totalDelta = 360 * (isFast ? 1 : 4) + ((targetAngle - startAngle + 360) % 360);
  const duration = isFast ? 850 : 5200;
  const startTime = performance.now();
  let lastTickStep = -1;
  let tensionPlayed = false;
  let finished = false;
  sound.upgradeStart();

  const finalizeSpin = () => {
    if (finished) return;
    finished = true;
    if (upgradeRaf) {
      cancelAnimationFrame(upgradeRaf);
      upgradeRaf = null;
    }
    pendingUpgradeFinish = null;
    state.upgradeSpinning = false;
    state.upgradeAddedTon = 0;
    state.upgradeRotation = targetAngle;
    const usedUids = new Set(sourceItems.map((x) => x.uid));
    state.inventory = state.inventory.filter((x) => !usedUids.has(x.uid));
    if (isWin) {
      const wonUid = `upg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      state.inventory.unshift({
        uid: wonUid,
        gift: targetGift,
        source: 'Апгрейд',
        obtainedAt: Date.now(),
      });
      state.upgradeSourceUids = [wonUid];
      state.upgradeSourceTouched = true;
      sound.upgradeWin(targetGift.rarity);
      addLiveDrop('@you (Upgrade)', targetGift);
      state.upgradeResult = {
        ok: true,
        text: `${sf('Успешный апгрейд! Получен', 'Успешный крафт! Получен')} ${ytSafeGiftName(targetGift.name)} (${fmtPrice(targetGift.tonPrice)})`,
      };
    } else {
      state.upgradeSourceUids = state.inventory[0] ? [state.inventory[0].uid] : [];
      state.upgradeSourceTouched = false;
      sound.upgradeFail();
      state.upgradeResult = {
        ok: false,
        text: `${sf('Не повезло', 'Не получилось')} (${roll.toFixed(1)}% при ${sf('шансе', 'удаче')} ${winChance}%). Попробуй ещё!`,
      };
    }
    saveState();
    renderApp();
  };

  pendingUpgradeFinish = finalizeSpin;

  const animate = (now) => {
    if (finished) return;
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, isFast ? 2.8 : 3.6);
    const currentDeg = startAngle + totalDelta * eased;
    state.upgradeRotation = currentDeg;

    const needle = document.getElementById('upgrade-needle-rotator');
    if (needle) {
      needle.setAttribute('transform', `rotate(${currentDeg} 120 120)`);
    }

    if (!isFast && !tensionPlayed && t >= 0.74) {
      tensionPlayed = true;
      sound.upgradeTension();
    }

    const tickStep = Math.floor(currentDeg / 24);
    if (tickStep !== lastTickStep) {
      lastTickStep = tickStep;
      const degMod = ((currentDeg % 360) + 360) % 360;
      const inWinZone = degMod <= winAngle;
      sound.upgradeTick(Math.max(0.15, Math.pow(1 - t, 1.4)), inWinZone);
    }

    if (t < 1) {
      upgradeRaf = requestAnimationFrame(animate);
    } else {
      finalizeSpin();
    }
  };

  upgradeRaf = requestAnimationFrame(animate);
}

function applyCustomUpgradePct(rawVal) {
  if (state.upgradeSpinning) return;
  const parsed = Number(String(rawVal ?? '').replace(',', '.'));
  if (!Number.isFinite(parsed)) return;
  const desired = Math.max(2, Math.min(78, Math.round(parsed)));
  sound.tap();
  state.upgradeChancePreset = desired;
  state.upgradeQuickPick = `${desired}%`;
  state.upgradeAddedTon = 0;
  const { sourcePrice, targetCandidates } = getUpgradeSelection();
  if (sourcePrice > 0 && targetCandidates.length) {
    const best = targetCandidates.reduce((b, g) => {
      const cb = Math.abs(calcUpgradeChance(sourcePrice, b.tonPrice) - desired);
      const cc = Math.abs(calcUpgradeChance(sourcePrice, g.tonPrice) - desired);
      return cc < cb ? g : b;
    }, targetCandidates[0]);
    state.upgradeTargetId = best.id;
  }
  state.upgradeResult = null;
  renderApp();
  scrollSelectedTargetIntoView();
}

function applyUpgradeMultTarget(rawMult) {
  if (state.upgradeSpinning) return;
  const mult = Number(rawMult);
  if (!Number.isFinite(mult) || mult <= 1) return;
  const { sourcePrice, targetCandidates } = getUpgradeSelection();
  if (!sourcePrice || !targetCandidates.length) return;
  sound.tap();
  state.upgradeChancePreset = null;
  state.upgradeQuickPick = `x${mult}`;
  state.upgradeAddedTon = 0;
  const desiredPrice = sourcePrice * mult;
  const best = targetCandidates.reduce((b, g) =>
    Math.abs(g.tonPrice - desiredPrice) < Math.abs(b.tonPrice - desiredPrice) ? g : b
  , targetCandidates[0]);
  state.upgradeTargetId = best.id;
  state.upgradeResult = null;
  renderApp();
  scrollSelectedTargetIntoView();
}

function scrollSelectedTargetIntoView() {
  const grid = document.getElementById('upgrade-targets-grid');
  const active = grid?.querySelector('.is-selected-target');
  if (grid && active) {
    const top = active.offsetTop - grid.offsetTop - grid.clientHeight / 2 + active.clientHeight / 2;
    grid.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
}

function syncInventoryNavBadges() {
  document.querySelectorAll('[data-inv-btn]').forEach((btn) => {
    const existing = btn.querySelector('.nav-inv-count');
    if (state.inventory.length > 0) {
      if (existing) {
        existing.textContent = String(state.inventory.length);
      } else {
        const cls = btn.classList.contains('mob-tab') ? 'mob-tab-badge nav-inv-count' : 'tab-count nav-inv-count';
        btn.insertAdjacentHTML('beforeend', `<span class="${cls}">${state.inventory.length}</span>`);
      }
    } else if (existing) {
      existing.remove();
    }
  });
}

function syncOpenCaseAfterSell() {
  updateHeaderBalance();
  syncInventoryNavBadges();
  const winSlot = document.getElementById('win-banner-slot');
  if (winSlot) winSlot.innerHTML = renderWinBanner();
  state.wonEntries.forEach((entry, idx) => {
    const slot = document.getElementById(`roulette-sell-slot-${idx}`);
    if (slot) slot.innerHTML = renderTrackSellPill(entry);
  });
  const caseData = findCaseById(state.activeCaseId);
  const actionsWrap = document.getElementById('spin-actions-wrap');
  if (caseData && actionsWrap) {
    const count = caseData.priceTon === 0 ? 1 : state.openCount;
    const totalCost = Number((caseData.priceTon * count).toFixed(2));
    const cooldownLeft = caseData.priceTon === 0 ? getCooldownLeft() : 0;
    actionsWrap.innerHTML = buildCaseSpinActionsHtml(caseData, count, totalCost, cooldownLeft);
  }
}

document.addEventListener('click', (e) => {
  const tabEl = e.target.closest('[data-tab]');
  if (tabEl) {
    if (state.spinning || state.upgradeSpinning) return;
    sound.tap();
    state.tab = tabEl.dataset.tab;
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderApp();
    return;
  }

  const actEl = e.target.closest('[data-action]');
  if (!actEl) return;
  const action = actEl.dataset.action;

  if (action === 'open-case') {
    sound.tap();
    state.activeCaseId = actEl.dataset.caseId;
    state.wonEntries = [];
    state.soldWonUids = {};
    state.lastReels = null;
    state.lastTrackOffsets = null;
    const c = findCaseById(state.activeCaseId);
    if (c) {
      c.items.forEach(({ gift }) => {
        const img = new Image();
        img.src = gift.image;
      });
    }
    renderApp();
  } else if (action === 'close-case') {
    if (state.spinning) return;
    state.activeCaseId = null;
    renderApp();
  } else if (action === 'close-case-backdrop') {
    if (state.spinning || e.target !== actEl) return;
    state.activeCaseId = null;
    renderApp();
  } else if (action === 'toggle-fast') {
    if (state.spinning) return;
    sound.tap();
    state.fastMode = !state.fastMode;
    renderApp();
  } else if (action === 'set-open-count') {
    if (state.spinning) return;
    sound.tap();
    state.openCount = Number(actEl.dataset.count || 1);
    state.wonEntries = [];
    state.soldWonUids = {};
    state.lastReels = null;
    state.lastTrackOffsets = null;
    renderApp();
  } else if (action === 'spin-case') {
    startCaseSpin();
  } else if (action === 'skip-case-spin') {
    if (state.spinning && typeof pendingCaseFinish === 'function') {
      sound.tap();
      pendingCaseFinish();
    }
  } else if (action === 'sell-won-one') {
    const uid = actEl.dataset.uid;
    if (!uid || state.soldWonUids[uid]) return;
    const entry = state.wonEntries.find((x) => x.uid === uid);
    if (!entry) return;
    state.inventory = state.inventory.filter((x) => x.uid !== uid);
    state.balance = Number((state.balance + entry.gift.tonPrice).toFixed(2));
    state.soldWonUids[uid] = true;
    saveState();
    sound.coin();
    syncOpenCaseAfterSell();
    showToast(`${sf('Продано', 'Обменено')}: ${ytSafeGiftName(entry.gift.name)} (${fmtPrice(entry.gift.tonPrice, { signed: true })})`);
  } else if (action === 'sell-won-all') {
    const unsold = state.wonEntries.filter((x) => !state.soldWonUids[x.uid]);
    if (!unsold.length) return;
    const unsoldSet = new Set(unsold.map((x) => x.uid));
    const sum = unsold.reduce((acc, x) => acc + x.gift.tonPrice, 0);
    state.inventory = state.inventory.filter((x) => !unsoldSet.has(x.uid));
    unsold.forEach((x) => {
      state.soldWonUids[x.uid] = true;
    });
    state.balance = Number((state.balance + sum).toFixed(2));
    saveState();
    sound.coin();
    syncOpenCaseAfterSell();
    showToast(`${sf('Продано', 'Обменено')} ${unsold.length} подарков за ${fmtPrice(sum, { fixed2: state.streamerMode || state.currency !== 'stars', signed: true })}`);
  } else if (action === 'sell-item') {
    const uid = actEl.dataset.uid;
    const item = state.inventory.find((x) => x.uid === uid);
    if (!item) return;
    state.inventory = state.inventory.filter((x) => x.uid !== uid);
    state.balance = Number((state.balance + item.gift.tonPrice).toFixed(2));
    saveState();
    sound.coin();
    renderApp();
    showToast(`Продано: ${item.gift.name} (${fmtPrice(item.gift.tonPrice, { signed: true })})`);
  } else if (action === 'sell-all') {
    if (!state.inventory.length) return;
    const sum = state.inventory.reduce((acc, x) => acc + x.gift.tonPrice, 0);
    state.inventory = [];
    state.balance = Number((state.balance + sum).toFixed(2));
    saveState();
    sound.coin();
    renderApp();
    showToast(`Весь инвентарь продан за ${fmtPrice(sum, { fixed2: state.currency !== 'stars', signed: true })}`);
  } else if (action === 'open-deposit') {
    state.promoStatus = null;
    state.showDeposit = true;
    renderApp();
  } else if (action === 'open-deposit-from-case') {
    if (state.spinning) return;
    state.activeCaseId = null;
    state.promoStatus = null;
    state.showDeposit = true;
    renderApp();
  } else if (action === 'close-deposit') {
    state.showDeposit = false;
    renderApp();
  } else if (action === 'close-deposit-backdrop') {
    if (e.target !== actEl) return;
    state.showDeposit = false;
    renderApp();
  } else if (action === 'claim-faucet') {
    const requested = Math.max(0, Number(actEl.dataset.amount || 0));
    const label = actEl.dataset.label || 'Бесплатный депозит';
    const now = Date.now();
    const quota = getDepositQuota(now);
    if (quota.remaining <= 0) {
      sound.fail();
      renderApp();
      showToast(`Лимит пополнения ${fmtPrice(quota.limit)} / час исчерпан! Доступно через ${fmtCountdownMs(quota.resetInMs)}`);
      return;
    }
    const actualAmount = Number(Math.min(requested, quota.remaining).toFixed(2));
    if (actualAmount <= 0) return;
    state.depositHistory.push({ ts: now, amount: actualAmount });
    state.balance = Number((state.balance + actualAmount).toFixed(2));
    saveState();
    sound.coin();
    renderApp();
    showToast(
      actualAmount < requested
        ? `${fmtPrice(actualAmount, { signed: true })} — достигнут часовой лимит ${fmtPrice(quota.limit)}`
        : `${fmtPrice(actualAmount, { signed: true })} (${label}) — бесплатный депозит!`
    );
  } else if (action === 'set-currency') {
    if (state.spinning || state.upgradeSpinning) return;
    const rawCur = actEl.dataset.currency;
    const next = rawCur === 'stars' ? 'stars' : rawCur === 'gram' ? 'gram' : 'ton';
    if (state.currency !== next) {
      sound.tap();
      state.currency = next;
      saveState();
      renderApp();
    }
  } else if (action === 'set-db-rarity') {
    sound.tap();
    state.dbRarity = actEl.dataset.rarity || 'all';
    renderApp();
  } else if (action === 'set-db-kind') {
    sound.tap();
    state.dbKind = actEl.dataset.kind || 'all';
    renderApp();
  } else if (action === 'open-gift-models') {
    const baseName = actEl.dataset.baseName;
    if (baseName && getModelsForGift(baseName)) {
      sound.tap();
      state.activeModelsGift = baseName;
      renderApp();
    }
  } else if (action === 'close-models' || (action === 'close-models-backdrop' && e.target === actEl)) {
    sound.tap();
    state.activeModelsGift = null;
    renderApp();
  } else if (action === 'toggle-sound') {
    state.soundOn = !state.soundOn;
    sound.enabled = state.soundOn;
    renderApp();
  } else if (action === 'toggle-streamer') {
    if (state.spinning || state.upgradeSpinning) return;
    sound.tap();
    state.streamerMode = !state.streamerMode;
    saveState();
    renderApp();
    showToast(
      state.streamerMode
        ? 'Стример-мод ВКЛ (YouTube Safe): скрыты крипто-цены, казино-слова и нецензурные названия.'
        : 'Стример-мод ВЫКЛ: возвращён обычный режим.'
    );
  } else if (action === 'select-upg-source') {
    if (state.upgradeSpinning) return;
    const uid = actEl.dataset.uid;
    if (!uid) return;
    state.upgradeSourceTouched = true;
    const cur = [...(state.upgradeSourceUids || [])];
    const idx = cur.indexOf(uid);
    if (idx >= 0) {
      sound.tap();
      cur.splice(idx, 1);
      state.upgradeSourceUids = cur;
    } else {
      if (cur.length >= 6) {
        sound.fail();
        showToast('Максимум 6 подарков в один апгрейд!');
        return;
      }
      sound.tap();
      state.upgradeSourceUids = [...cur, uid];
    }
    state.upgradeTargetId = null;
    state.upgradeAddedTon = 0;
    state.upgradeQuickPick = null;
    state.upgradeResult = null;
    renderApp();
  } else if (action === 'remove-upg-source') {
    e.stopPropagation();
    if (state.upgradeSpinning) return;
    const uid = actEl.dataset.uid;
    state.upgradeSourceTouched = true;
    sound.tap();
    state.upgradeSourceUids = (state.upgradeSourceUids || []).filter((x) => x !== uid);
    state.upgradeTargetId = null;
    state.upgradeAddedTon = 0;
    state.upgradeQuickPick = null;
    state.upgradeResult = null;
    renderApp();
  } else if (action === 'upg-toggle-all') {
    if (state.upgradeSpinning) return;
    sound.tap();
    state.upgradeSourceTouched = true;
    if ((state.upgradeSourceUids || []).length > 0) {
      state.upgradeSourceUids = [];
    } else {
      state.upgradeSourceUids = getSortedUpgradeInventory()
        .slice(0, 6)
        .map((x) => x.uid);
    }
    state.upgradeTargetId = null;
    state.upgradeAddedTon = 0;
    state.upgradeQuickPick = null;
    state.upgradeResult = null;
    renderApp();
  } else if (action === 'upg-toggle-inv-sort') {
    sound.tap();
    state.upgradeInvSort = state.upgradeInvSort === 'asc' ? 'desc' : 'asc';
    renderApp();
  } else if (action === 'upg-toggle-target-sort') {
    sound.tap();
    state.upgradeTargetSort = state.upgradeTargetSort === 'desc' ? 'asc' : 'desc';
    renderApp();
  } else if (action === 'select-upg-target') {
    if (state.upgradeSpinning) return;
    sound.tap();
    state.upgradeTargetId = actEl.dataset.giftId;
    state.upgradeChancePreset = null;
    state.upgradeQuickPick = null;
    state.upgradeResult = null;
    renderApp();
  } else if (action === 'set-upg-mult-target') {
    applyUpgradeMultTarget(actEl.dataset.val || 2);
  } else if (action === 'pick-random-upg-target') {
    if (state.upgradeSpinning) return;
    const { targetCandidates, effectiveBet } = getUpgradeSelection();
    const filtered = filterUpgradeTargets(targetCandidates, effectiveBet);
    const pool = filtered.length ? filtered : targetCandidates;
    if (!pool.length) return;
    sound.tap();
    const pick = pool[Math.floor(Math.random() * pool.length)];
    state.upgradeTargetId = pick.id;
    state.upgradeChancePreset = null;
    state.upgradeQuickPick = 'rand';
    state.upgradeAddedTon = 0;
    state.upgradeResult = null;
    renderApp();
    scrollSelectedTargetIntoView();
  } else if (action === 'set-upg-chance') {
    applyCustomUpgradePct(actEl.dataset.chance || 50);
  } else if (action === 'apply-custom-pct') {
    const inp = document.getElementById('upgrade-custom-pct');
    applyCustomUpgradePct(inp ? inp.value : 50);
  } else if (action === 'set-upg-add') {
    if (state.upgradeSpinning) return;
    sound.tap();
    const ratio = Number(actEl.dataset.ratio || 0);
    const { maxAdd } = getUpgradeSelection();
    state.upgradeAddedTon = ratio <= 0 ? 0 : Number((maxAdd * ratio).toFixed(2));
    state.upgradeResult = null;
    renderApp();
  } else if (action === 'set-upg-mob-tab') {
    const panel = actEl.dataset.panel;
    if (panel === 'source' || panel === 'target') {
      if (state.upgradeMobileTab !== panel) {
        sound.tap();
        state.upgradeMobileTab = panel;
        renderApp();
      }
    }
  } else if (action === 'set-upg-mult') {
    if (state.upgradeSpinning) return;
    sound.tap();
    state.upgradeMult = actEl.dataset.mult || 'all';
    renderApp();
  } else if (action === 'toggle-upgrade-fast') {
    if (state.upgradeSpinning) return;
    sound.tap();
    state.upgradeFast = !state.upgradeFast;
    saveState();
    renderApp();
  } else if (action === 'skip-upgrade-spin') {
    if (state.upgradeSpinning && typeof pendingUpgradeFinish === 'function') {
      sound.tap();
      pendingUpgradeFinish();
    }
  } else if (action === 'run-upgrade') {
    runUpgradeSpin();
  } else if (action === 'open-case-builder') {
    sound.tap();
    if (!state.caseBuilder) state.caseBuilder = createDefaultBuilderDraft();
    state.showCaseBuilder = true;
    renderApp();
  } else if (action === 'close-builder' || (action === 'close-builder-backdrop' && e.target === actEl)) {
    sound.tap();
    state.showCaseBuilder = false;
    renderApp();
  } else if (action === 'cb-set-theme') {
    sound.tap();
    const t = CASE_THEMES.find((x) => x.id === actEl.dataset.val);
    if (t && state.caseBuilder) {
      state.caseBuilder.themeId = t.id;
      state.caseBuilder.accent = t.accent;
      renderApp();
    }
  } else if (action === 'cb-set-accent') {
    sound.tap();
    if (state.caseBuilder) {
      state.caseBuilder.accent = actEl.dataset.val || '#38BDF8';
      renderApp();
    }
  } else if (action === 'cb-set-pattern') {
    sound.tap();
    if (state.caseBuilder) {
      state.caseBuilder.pattern = actEl.dataset.val || 'grid';
      renderApp();
    }
  } else if (action === 'cb-set-emblem') {
    sound.tap();
    if (state.caseBuilder) {
      state.caseBuilder.emblem = actEl.dataset.val || 'crown';
      renderApp();
    }
  } else if (action === 'cb-set-badge') {
    sound.tap();
    if (state.caseBuilder) {
      state.caseBuilder.badge = actEl.dataset.val || 'CUSTOM';
      renderApp();
    }
  } else if (action === 'cb-set-filter') {
    sound.tap();
    if (state.caseBuilder) {
      state.caseBuilder.quickFilter = actEl.dataset.val || 'all';
      renderApp();
    }
  } else if (action === 'cb-auto-weights') {
    if (!state.caseBuilder) return;
    sound.coin();
    state.caseBuilder.autoWeights = true;
    applySmartWeightsToDraft(state.caseBuilder);
    renderApp();
    showToast('Шансы выровнены относительно цен в кейсе!');
  } else if (action === 'cb-add-item') {
    if (!state.caseBuilder) return;
    const gid = actEl.dataset.giftId;
    if (!gid) return;
    const existingIdx = state.caseBuilder.items.findIndex((i) => i.giftId === gid);
    if (existingIdx >= 0) {
      if (state.caseBuilder.items.length > 2) {
        sound.tap();
        state.caseBuilder.items.splice(existingIdx, 1);
        if (state.caseBuilder.autoWeights !== false) applySmartWeightsToDraft(state.caseBuilder);
        renderApp();
      }
      return;
    }
    if (state.caseBuilder.items.length >= 20) {
      sound.fail();
      showToast('Максимум 20 подарков в одном кейсе!');
      return;
    }
    sound.tap();
    const g = getGiftById(gid);
    const defaultWeight = g && g.tonPrice >= 300 ? 0.5 : g && g.tonPrice >= 50 ? 5 : 15;
    state.caseBuilder.items.push({ giftId: gid, weight: defaultWeight });
    if (state.caseBuilder.autoWeights !== false) applySmartWeightsToDraft(state.caseBuilder);
    renderApp();
  } else if (action === 'cb-remove-item') {
    if (!state.caseBuilder) return;
    const idx = Number(actEl.dataset.idx);
    sound.tap();
    state.caseBuilder.items.splice(idx, 1);
    if (state.caseBuilder.autoWeights !== false) applySmartWeightsToDraft(state.caseBuilder);
    renderApp();
  } else if (action === 'cb-publish') {
    publishBuilderCase();
  } else if (action === 'share-case') {
    e.stopPropagation();
    const cid = actEl.dataset.caseId;
    const found = findCaseById(cid);
    if (found && found.rawDef) {
      const shareUrl = buildShareUrlForCase(found.rawDef);
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      sound.coin();
      showToast('Ссылка на кейс скопирована! Отправь её друзьям.');
    }
  } else if (action === 'delete-custom-case') {
    e.stopPropagation();
    const cid = actEl.dataset.caseId;
    sound.tap();
    removeCustomCase(cid);
  }
});

async function publishBuilderCase() {
  const b = state.caseBuilder;
  if (!b) return;
  const name = b.name.trim() || 'Кейс игрока';
  const { resolved, finalPriceTon } = getBuilderMetrics();
  if (resolved.length < 2) {
    sound.fail();
    showToast('Добавь минимум 2 подарка в кейс!');
    return;
  }
  const theme = CASE_THEMES.find((t) => t.id === b.themeId) || CASE_THEMES[0];
  const bestGift = [...resolved].sort((a, b2) => b2.gift.tonPrice - a.gift.tonPrice)[0].gift;
  const rawDef = {
    id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.slice(0, 36),
    subtitle: b.subtitle.trim().slice(0, 90) || `Автор: ${b.author.trim() || '@player'}`,
    author: (b.author.trim() || '@player').slice(0, 24),
    badge: b.badge || 'CUSTOM',
    priceTon: finalPriceTon,
    accent: b.accent || theme.accent,
    gradient: theme.gradient,
    pattern: b.pattern || 'grid',
    emblem: b.emblem || 'crown',
    coverGiftId: bestGift.id,
    items: resolved.map((x) => ({ giftId: x.giftId, weight: x.weight })),
    createdAt: Date.now(),
    isCustom: true,
  };

  const hydrated = hydrateCustomCase(rawDef);
  if (!hydrated) return;

  state.customCases = [hydrated, ...state.customCases.filter((c) => c.id !== hydrated.id)];
  if (!state.myCaseIds.includes(hydrated.id)) {
    state.myCaseIds = [hydrated.id, ...state.myCaseIds];
  }
  const local = getLocalCustomCasesRaw();
  const nextRaw = [rawDef, ...local.list.filter((c) => c.id !== rawDef.id)].slice(0, 40);
  saveLocalCustomCases(nextRaw, state.myCaseIds);

  const serverRes = await publishCommunityCaseToServer(rawDef);

  state.showCaseBuilder = false;
  state.caseBuilder = createDefaultBuilderDraft();
  state.tab = 'community';
  sound.win('rare');
  renderApp();
  showToast(
    serverRes.serverSync
      ? `Кейс «${hydrated.name}» опубликован во вкладке «Авторские»!`
      : `Кейс «${hydrated.name}» добавлен во вкладку «Авторские»!`
  );
}

async function removeCustomCase(cid) {
  state.customCases = state.customCases.filter((c) => c.id !== cid);
  state.myCaseIds = state.myCaseIds.filter((id) => id !== cid);
  const local = getLocalCustomCasesRaw();
  saveLocalCustomCases(
    local.list.filter((c) => c.id !== cid),
    state.myCaseIds
  );
  if (state.activeCaseId === cid) state.activeCaseId = null;
  await deleteCommunityCaseFromServer(cid);
  renderApp();
  showToast('Пользовательский кейс удалён');
}

async function syncCommunityCases() {
  const local = getLocalCustomCasesRaw();
  state.myCaseIds = local.myIds;

  const { cases: remoteRaw, serverSync } = await loadCommunityCases();
  state.serverCommunitySync = serverSync;

  const byCaseId = new Map();
  remoteRaw.forEach((raw) => {
    const h = hydrateCustomCase(raw);
    if (h) byCaseId.set(h.id, h);
  });
  local.list.forEach((raw) => {
    const h = hydrateCustomCase(raw);
    if (h && !byCaseId.has(h.id)) byCaseId.set(h.id, h);
  });

  if (window.location.hash.startsWith('#case=')) {
    const token = window.location.hash.slice(6);
    const decoded = decodeCaseShareToken(token);
    if (decoded) {
      const h = hydrateCustomCase(decoded);
      if (h) {
        byCaseId.set(h.id, h);
        const mergedLocal = [decoded, ...local.list.filter((c) => c.id !== decoded.id)].slice(0, 40);
        saveLocalCustomCases(mergedLocal, state.myCaseIds);
        state.activeCaseId = h.id;
        showToast(`Открыт кейс от ${h.author}: «${h.name}»`);
      }
    }
    try {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // ignore
    }
  }

  state.customCases = [...byCaseId.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (state.showCaseBuilder) {
    state.showCaseBuilder = false;
    renderApp();
  } else if (state.activeModelsGift) {
    state.activeModelsGift = null;
    renderApp();
  } else if (state.showDeposit) {
    state.showDeposit = false;
    renderApp();
  } else if (state.activeCaseId && !state.spinning) {
    state.activeCaseId = null;
    renderApp();
  }
});

async function init() {
  loadSaved();
  await loadGiftsDatabase();
  await syncCommunityCases();
  if (state.inventory.length) {
    state.inventory = state.inventory.map((entry) => {
      const fresh = (entry.gift?.id && getGiftById(entry.gift.id)) || (entry.gift?.name && getGiftByName(entry.gift.name));
      return fresh ? { ...entry, gift: fresh } : entry;
    });
    saveState();
  }
  const pool = getGifts().filter((g) => g.tonPrice >= 3 && g.tonPrice <= 700);
  state.liveDrops = Array.from({ length: 10 }, (_, idx) => ({
    id: `live-init-${idx}`,
    user: FAKE_NAMES[idx % FAKE_NAMES.length],
    gift: pool[Math.floor(Math.random() * pool.length)] || getGifts()[0],
  }));

  renderApp();

  setInterval(() => {
    const p = getGifts().filter((g) => g.tonPrice >= 1.5);
    const gift = p[Math.floor(Math.random() * p.length)] || getGifts()[0];
    const user = FAKE_NAMES[Math.floor(Math.random() * FAKE_NAMES.length)];
    addLiveDrop(user, gift);
  }, 4500);

  setInterval(() => {
    if (state.spinning || state.upgradeSpinning) return;
    const left = getCooldownLeft();
    const cardCd = document.querySelector('[data-free-cd="card"]');
    if (cardCd) {
      cardCd.innerHTML =
        left > 0
          ? `${icon('clock', 14, '#fbbf24')} ${left}с`
          : `<span style="color:#4ade80">БЕСПЛАТНО</span>`;
    }
    const modalBtn = document.getElementById('spin-case-btn');
    if (modalBtn && state.activeCaseId === 'free-welcome') {
      modalBtn.disabled = left > 0;
      modalBtn.style.opacity = left > 0 ? '0.65' : '1';
      modalBtn.innerHTML =
        left > 0
          ? `${icon('clock', 17, '#fff')}Бесплатно через ${left}с`
          : `${icon('sparkles', 17, '#fff')}Открыть БЕСПЛАТНО`;
    }
    if (state.showDeposit) {
      const timerEl = document.getElementById('deposit-quota-timer');
      const remEl = document.getElementById('deposit-quota-remaining');
      if (timerEl || remEl) {
        const prevRem = remEl?.dataset.rem;
        const quota = getDepositQuota();
        if (prevRem !== undefined && Number(prevRem) !== quota.remaining) {
          renderApp();
        } else {
          if (remEl) {
            remEl.dataset.rem = String(quota.remaining);
            remEl.textContent = fmtPrice(quota.remaining);
          }
          if (timerEl) {
            timerEl.textContent = quota.used > 0 ? `Сброс через ${fmtCountdownMs(quota.resetInMs)}` : 'Лимит свободен';
          }
        }
      }
    }
  }, 1000);
}

init().catch((err) => {
  console.error(err);
  const root = document.getElementById('app');
  if (root) {
    root.innerHTML = `<div style="padding:40px;color:#fb7185">Ошибка запуска TNgifts: ${esc(err.message)}</div>`;
  }
});
