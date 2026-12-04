export const RARITY_CONFIG = {
  common: {
    label: 'Обычный',
    color: '#94A3B8',
    glow: 'rgba(148, 163, 184, 0.28)',
    bg: 'linear-gradient(180deg, rgba(148,163,184,0.14) 0%, rgba(15,23,42,0.85) 100%)',
    border: 'rgba(148, 163, 184, 0.3)',
  },
  uncommon: {
    label: 'Необычный',
    color: '#22C55E',
    glow: 'rgba(34, 197, 94, 0.32)',
    bg: 'linear-gradient(180deg, rgba(34,197,94,0.16) 0%, rgba(15,23,42,0.85) 100%)',
    border: 'rgba(34, 197, 94, 0.35)',
  },
  rare: {
    label: 'Редкий',
    color: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.38)',
    bg: 'linear-gradient(180deg, rgba(56,189,248,0.18) 0%, rgba(15,23,42,0.85) 100%)',
    border: 'rgba(56, 189, 248, 0.42)',
  },
  epic: {
    label: 'Эпический',
    color: '#A855F7',
    glow: 'rgba(168, 85, 247, 0.42)',
    bg: 'linear-gradient(180deg, rgba(168,85,247,0.22) 0%, rgba(15,23,42,0.85) 100%)',
    border: 'rgba(168, 85, 247, 0.48)',
  },
  legendary: {
    label: 'Легендарный',
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.48)',
    bg: 'linear-gradient(180deg, rgba(245,158,11,0.24) 0%, rgba(15,23,42,0.85) 100%)',
    border: 'rgba(245, 158, 11, 0.55)',
  },
  mythic: {
    label: 'Мифический',
    color: '#F43F5E',
    glow: 'rgba(244, 63, 94, 0.55)',
    bg: 'linear-gradient(180deg, rgba(244,63,94,0.28) 0%, rgba(15,23,42,0.85) 100%)',
    border: 'rgba(244, 63, 94, 0.65)',
  },
};

let giftsList = [];
let byName = {};
let byId = {};
let modelsCatalog = {};
let totalModelsCount = 0;
let starterCases = [];

export async function loadGiftsDatabase() {
  const [res, mRes] = await Promise.all([
    fetch('./data/gifts-db.json?v=34'),
    fetch('./data/models-catalog.json?v=34'),
  ]);
  if (!res.ok) throw new Error('Не удалось загрузить базу подарков');
  giftsList = await res.json();
  if (mRes.ok) {
    modelsCatalog = await mRes.json();
    totalModelsCount = Object.values(modelsCatalog).reduce((s, c) => s + (c.models?.length || 0), 0);
  }
  byName = {};
  byId = {};
  for (const g of giftsList) {
    if (!byName[g.name]) byName[g.name] = g;
    byId[g.id] = g;
  }

  const pick = (name, weight) => {
    const gift = byName[name];
    if (!gift) throw new Error(`Подарок не найден в базе: ${name}`);
    return { gift, weight };
  };

  const allJarModels = giftsList
    .filter((g) => g.baseName === 'Restless Jar' && g.isModel)
    .sort((a, b) => a.tonPrice - b.tonPrice || a.name.localeCompare(b.name))
    .map((gift) => ({ gift, weight: Number(gift.modelRarity) || 1.5 }));

  starterCases = [
    {
      id: 'free-welcome',
      name: 'Free Welcome Box',
      subtitle: 'Бесплатный кейс каждые 45 сек — начни без вложений',
      badge: 'FREE',
      priceTon: 0,
      cooldownSec: 45,
      accent: '#22C55E',
      gradient: 'linear-gradient(135deg, #064E3B 0%, #0F172A 65%, #022C22 100%)',
      coverGiftId: '5170250947678437525',
      items: [
        pick('Love Heart', 28),
        pick('Teddy Bear', 26),
        pick('Gift Box', 15),
        pick('Red Rose', 13),
        pick('Birthday Cake', 8),
        pick('Easter Cake', 4.5),
        pick('Trophy', 2.8),
        pick('Coconut Cocktail', 1.5),
        pick('Sand Castle', 0.8),
        pick('Easter Egg', 0.3),
        pick('Homemade Cake', 0.1),
      ],
    },
    {
      id: 'kakulka',
      name: 'Какулька',
      subtitle: 'Онли какашки разных моделей: от классических до редчайшей Kinky Stinky',
      badge: 'POOP',
      priceTon: 7.5,
      cooldownSec: 0,
      accent: '#D97706',
      gradient: 'linear-gradient(135deg, #451A03 0%, #0F172A 62%, #064E3B 100%)',
      coverImage: './cases/kaka-case.jpg?v=17',
      coverGiftId: '5832371318007268701',
      items: [
        pick('Happy Brownie · Brownwood', 7.5),
        pick('Happy Brownie · Censored', 7.5),
        pick('Happy Brownie · Shitty Coffee', 7.5),
        pick('Happy Brownie · Captain Flush', 7),
        pick('Happy Brownie · Dirty Bomb', 7),
        pick('Happy Brownie · Plunger', 6),
        pick('Happy Brownie · Smelly Yeti', 6),
        pick('Happy Brownie · Deadpoo', 6.5),
        pick('Happy Brownie · Octopoo', 6),
        pick('Happy Brownie · Solid Waste', 6),
        pick('Happy Brownie · Toilet Bot', 5.5),
        pick('Happy Brownie · Stool Sample', 5.5),
        pick('Happy Brownie · Wasteroid', 5),
        pick('Happy Brownie · Hot Shit', 4.5),
        pick('Happy Brownie · Dung Beetle', 3.0),
        pick('Happy Brownie · Poocano', 2.6),
        pick('Happy Brownie · Winnie Poo', 2.2),
        pick('Happy Brownie · Huge Mess', 1.6),
        pick('Happy Brownie · Mud King', 1.0),
        pick('Happy Brownie · Poopy Dragon', 0.6),
        pick('Happy Brownie · Holy Shit', 0.5),
        pick('Happy Brownie · Cat Scat', 0.3),
        pick('Happy Brownie · Gold Nugget', 0.3),
        pick('Happy Brownie · Golgothan', 0.18),
        pick('Happy Brownie · Modern Art', 0.14),
        pick('Happy Brownie · Kinky Stinky', 0.08),
      ],
    },
    {
      id: 'varenye',
      name: 'Варенье',
      subtitle: 'Все 50 моделей Restless Jar — от Chocolate до редчайшего Gift Holder',
      badge: 'JAR',
      priceTon: 8,
      cooldownSec: 0,
      accent: '#F43F5E',
      gradient: 'linear-gradient(135deg, #881337 0%, #111115 62%, #4C0519 100%)',
      coverGiftId: 'm_5870784783948186838_5231304070999868093',
      items: allJarModels,
    },
    {
      id: 'gazyava-kiriki',
      name: 'Газява + Кирики',
      subtitle: 'Фулл еда и напитки: лапша, газява, тортики и редкий персик',
      badge: '500 ★',
      priceTon: 7.14,
      cooldownSec: 0,
      accent: '#06B6D4',
      gradient: 'linear-gradient(135deg, #083344 0%, #0F172A 62%, #422006 100%)',
      coverImage: './cases/gazyava-kiriki.jpg?v=9',
      coverGiftId: '5832371318007268701',
      items: [
        pick('Coconut Cocktail', 7),
        pick('Ice Cream Sundae', 7),
        pick('Instant Ramen', 15),
        pick('Vice Cream', 12),
        pick('Ice Cream', 11),
        pick('Whip Cupcake', 10),
        pick('Candy Cane', 9),
        pick('Happy Brownie', 8),
        pick('Mousse Cake', 6.5),
        pick('Holiday Drink', 5),
        pick('Ginger Cookie', 3.5),
        pick('Instant Ramen · Gold Chain', 2.2),
        pick('Bunny Muffin', 1.8),
        pick('Berry Box', 1.2),
        pick('Love Potion', 0.55),
        pick('Precious Peach', 0.25),
      ],
    },
    {
      id: 'ton-starter',
      name: 'TON Starter',
      subtitle: 'Сбалансированный кейс по реальным рыночным ценам',
      badge: 'HIT',
      priceTon: 5,
      cooldownSec: 0,
      accent: '#0098EA',
      gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0F172A 65%, #082F49 100%)',
      coverGiftId: '5902339509239940491',
      items: [
        pick('Trophy', 18),
        pick('Coconut Cocktail', 22),
        pick('Sand Castle', 18),
        pick('Mood Pack', 12),
        pick('Swag Bag', 9),
        pick('Snoop Dogg', 9),
        pick('Liberty Figure', 5.5),
        pick('Jolly Chimp', 4.0),
        pick('Myth Mask', 1.8),
        pick('Eternal Rose', 0.6),
        pick('Signet Ring', 0.1),
      ],
    },
    {
      id: 'spooky-magic',
      name: 'Spooky & Magic',
      subtitle: 'Мистические подарки Хэллоуина и редкие зелья',
      badge: 'HOT',
      priceTon: 20,
      cooldownSec: 0,
      accent: '#A855F7',
      gradient: 'linear-gradient(135deg, #4C1D95 0%, #0F172A 65%, #2E1065 100%)',
      coverGiftId: '5846226946928673709',
      items: [
        pick('Chill Flame', 22),
        pick('Myth Mask', 25),
        pick('Vampire Coffin', 18),
        pick('Scared Cat', 14),
        pick('Kissed Frog', 10),
        pick('Genie Lamp', 6.5),
        pick('Magic Potion', 2.2),
        pick('Ion Gem', 1.8),
        pick('RIP Tombstone', 0.5),
      ],
    },
    {
      id: 'fight-club',
      name: 'Бойцовский',
      subtitle: 'UFC Strike, папахи Хабиба, Mighty Arm и чемпионские медали',
      badge: 'UFC',
      priceTon: 25,
      cooldownSec: 0,
      accent: '#EF4444',
      gradient: 'linear-gradient(135deg, #7F1D1D 0%, #111115 62%, #450A0A 100%)',
      coverGiftId: 'm_5882260270843168924_5296281643378577626',
      items: [
        pick('Victory Medal', 12),
        pick('Victory Medal · Nice Try', 9),
        pick('Victory Medal · Brewmaster', 8),
        pick('Victory Medal · Master Of Luck', 9),
        pick('UFC Strike', 12),
        pick('Victory Medal · Aegis', 8),
        pick('UFC Strike · Classic Red', 9),
        pick('UFC Strike · Fist Bump', 9),
        pick('UFC Strike · UFC Keychain', 6),
        pick("Khabib's Papakha", 5.5),
        pick("Khabib's Papakha · Honor", 4.5),
        pick("Khabib's Papakha · Strelka", 2.2),
        pick('UFC Strike · Gold Adesanya', 1.8),
        pick('UFC Strike · Gold Volkanovski', 1.8),
        pick("Khabib's Papakha · Jade Black", 0.9),
        pick('Mighty Arm', 0.45),
        pick('Mighty Arm · Fatality', 0.35),
        pick("Khabib's Papakha · Legendary Item", 0.25),
        pick('Mighty Arm · Predator', 0.12),
        pick('Heroic Helmet · King Leonidas', 0.06),
        pick('Mighty Arm · Best Muscles', 0.04),
        pick('Westside Sign · Champion', 0.03),
      ],
    },
    {
      id: 'love-luxury',
      name: 'Love & Luxury',
      subtitle: 'Бриллианты, кольца и элитное сердце Heart Locket',
      badge: 'LUX',
      priceTon: 35,
      cooldownSec: 0,
      accent: '#EC4899',
      gradient: 'linear-gradient(135deg, #831843 0%, #0F172A 65%, #500724 100%)',
      coverGiftId: '5868455043362980631',
      items: [
        pick('Lush Bouquet', 26),
        pick('Valentine Box', 22),
        pick('Cupid Charm', 18),
        pick('Eternal Rose', 14),
        pick('Toy Bear', 8),
        pick('Diamond Ring', 6),
        pick('Bonded Ring', 3.5),
        pick('Nail Bracelet', 1.5),
        pick('Precious Peach', 0.85),
        pick('Heart Locket', 0.15),
      ],
    },
    {
      id: 'durov-legends',
      name: "Durov's Vault",
      subtitle: 'Культовые кепки Дурова, очки, Hoarse Horse и Resistance Dog',
      badge: 'VIP',
      priceTon: 80,
      cooldownSec: 0,
      accent: '#38BDF8',
      gradient: 'linear-gradient(135deg, #075985 0%, #0F172A 65%, #1E1B4B 100%)',
      coverGiftId: '5915521180483191380',
      items: [
        pick('Desk Calendar', 24),
        pick('Fine Pen', 22),
        pick('Black Briefcase', 18),
        pick('Hoarse Horse', 15),
        pick('Telegram Pin', 8),
        pick("Durov's Glasses", 6),
        pick('Durov Figurine', 3.5),
        pick('Heroic Helmet', 2.0),
        pick("Durov's Cap", 1.0),
        pick('Resistance Dog', 0.35),
        pick("Durov's Cap · Redrum", 0.1),
        pick('Resistance Dog · Amethyst', 0.05),
      ],
    },
    {
      id: 'whale-mythic',
      name: 'Whale Mythic',
      subtitle: 'Хайроллер-кейс с Plush Pepe (7 800+ TON) и мифическими кубками',
      badge: 'MYTHIC',
      priceTon: 160,
      cooldownSec: 0,
      accent: '#F59E0B',
      gradient: 'linear-gradient(135deg, #78350F 0%, #0F172A 65%, #450A0A 100%)',
      coverGiftId: '5936013938331222567',
      items: [
        pick('Signet Ring', 22),
        pick('Neko Helmet', 20),
        pick('Hoarse Horse', 16),
        pick('Loot Bag', 12),
        pick('Westside Sign', 10),
        pick('Heroic Helmet', 7),
        pick('Scared Cat', 5),
        pick('Precious Peach', 4),
        pick("Durov's Cap", 2.2),
        pick('Resistance Dog', 1.1),
        pick('Heart Locket', 0.4),
        pick('Algorithm Cup', 0.2),
        pick('Plush Pepe', 0.08),
        pick('Plush Pepe · Cozy Galaxy', 0.02),
      ],
    },
    {
      id: 'royal-case',
      name: 'Королевский',
      subtitle: 'Элитные короны, кубки, Resistance Dog · The King и Plush Pepe Cozy Galaxy',
      badge: 'ROYAL',
      priceTon: 420,
      cooldownSec: 0,
      accent: '#FBBF24',
      gradient: 'linear-gradient(135deg, #422006 0%, #0F172A 60%, #3B0764 100%)',
      coverImage: './cases/royal-case.jpg?v=23',
      coverGiftId: '5936013938331222567',
      items: [
        pick('Heroic Helmet · King Leonidas', 18),
        pick('Scared Cat', 18),
        pick('Precious Peach', 14),
        pick('Nail Bracelet · Diamond', 12),
        pick('Loot Bag · Ardente', 10),
        pick('Westside Sign · Champion', 8),
        pick("Durov's Cap", 6),
        pick('Gem Signet · Molten Core', 4.5),
        pick('Resistance Dog', 3.2),
        pick('Ion Gem · Elements', 2.2),
        pick('Hoarse Horse · Golden Dream', 1.5),
        pick("Durov's Cap · Asterix", 0.9),
        pick('Intelligence Cup · Gold', 0.6),
        pick('Algorithm Cup · Gold', 0.4),
        pick('Heart Locket · Queen Bee', 0.35),
        pick('Resistance Dog · The King', 0.25),
        pick('Plush Pepe', 0.08),
        pick('Plush Pepe · Cozy Galaxy', 0.02),
      ],
    },
  ];
}

export function getGifts() {
  return giftsList;
}

export function getModelsForGift(baseName) {
  return modelsCatalog[baseName] || null;
}

export function getTotalModelsCount() {
  return totalModelsCount;
}

export function getStarterCases() {
  return starterCases;
}

export function getGiftById(id) {
  return byId[id];
}

export function getGiftByName(name) {
  return byName[name];
}

export function rollCaseItem(caseData) {
  const totalWeight = caseData.items.reduce((acc, item) => acc + (Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 0), 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    return caseData.items[0].gift;
  }
  let roll = Math.random() * totalWeight;
  for (const item of caseData.items) {
    const w = Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 0;
    roll -= w;
    if (roll <= 0) return item.gift;
  }
  return caseData.items[caseData.items.length - 1].gift;
}

export const CASE_THEMES = [
  { id: 'cyan', label: 'Кибер Синий', accent: '#38BDF8', gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0F172A 65%, #082F49 100%)' },
  { id: 'gold', label: 'Королевский', accent: '#FBBF24', gradient: 'linear-gradient(135deg, #451A03 0%, #0F172A 60%, #78350F 100%)' },
  { id: 'emerald', label: 'Изумруд', accent: '#34D399', gradient: 'linear-gradient(135deg, #064E3B 0%, #0F172A 65%, #022C22 100%)' },
  { id: 'violet', label: 'Аметист', accent: '#A855F7', gradient: 'linear-gradient(135deg, #4C1D95 0%, #0F172A 65%, #2E1065 100%)' },
  { id: 'crimson', label: 'Рубин', accent: '#F43F5E', gradient: 'linear-gradient(135deg, #881337 0%, #0F172A 65%, #4C0519 100%)' },
  { id: 'pink', label: 'Неон Роза', accent: '#EC4899', gradient: 'linear-gradient(135deg, #831843 0%, #0F172A 65%, #500724 100%)' },
  { id: 'sunset', label: 'Янтарь', accent: '#FB923C', gradient: 'linear-gradient(135deg, #7C2D12 0%, #0F172A 65%, #431407 100%)' },
  { id: 'slate', label: 'Обсидиан', accent: '#94A3B8', gradient: 'linear-gradient(135deg, #1E293B 0%, #090D16 65%, #0F172A 100%)' },
];

export const CASE_ACCENTS = ['#38BDF8', '#34D399', '#FBBF24', '#A855F7', '#F43F5E', '#FB923C'];

export const CASE_PATTERNS = [
  { id: 'grid', label: 'Сетка' },
  { id: 'rays', label: 'Лучи' },
  { id: 'dots', label: 'Точки' },
  { id: 'none', label: 'Чистый' },
];

export const CASE_EMBLEMS = [
  { id: 'top-gift', label: 'Топ дроп' },
  { id: 'crown', label: 'Корона' },
  { id: 'sparkles', label: 'Искры' },
  { id: 'flame', label: 'Огонь' },
  { id: 'zap', label: 'Молния' },
  { id: 'gift', label: 'Коробка' },
];

export const CASE_BADGES = ['CUSTOM', 'TOP', 'LUCK', 'VIP', 'HOT', 'MEME'];

export function calcSmartCaseWeights(gifts) {
  if (!gifts || !gifts.length) return [];
  const prices = gifts.map((g) => Math.max(0.1, Number(g?.tonPrice) || 1));
  const sorted = [...prices].sort((a, b) => a - b);
  const minP = sorted[0];
  const anchorP = sorted[Math.floor((sorted.length - 1) * 0.4)] || minP;
  const raw = prices.map((p) => {
    const relMin = Math.max(1, p / Math.max(0.1, minP));
    const relAnchor = Math.max(1, p / Math.max(0.2, anchorP));
    let w = 100 / Math.pow(relMin, 0.85);
    if (relAnchor > 3.5) {
      w /= Math.pow(relAnchor / 3.5, 1.35);
    }
    return w;
  });
  const total = raw.reduce((a, b) => a + b, 0) || 1;
  return raw.map((w) => Number(Math.max(0.01, (w / total) * 100).toFixed(2)));
}

const CUSTOM_CASE_TARGET_RTP = 0.94;

export function clampCaseWeight(w) {
  const num = Number(w);
  if (!Number.isFinite(num)) return 1;
  return Math.min(500, Math.max(0.01, Number(num.toFixed(2))));
}

export function calcAutoCasePrice(resolvedItems) {
  const weighted = resolvedItems.map((x) => ({
    price: Math.max(0, Number(x?.gift?.tonPrice) || 0),
    weight: clampCaseWeight(x?.weight),
  }));
  const totalW = weighted.reduce((s, x) => s + x.weight, 0);
  const ev = totalW > 0 ? weighted.reduce((s, x) => s + (x.weight / totalW) * x.price, 0) : 0;
  if (!Number.isFinite(ev) || ev <= 0) return 0.5;
  const fairPrice = Math.ceil((ev / CUSTOM_CASE_TARGET_RTP) * 100) / 100;
  return Math.max(0.5, Number(fairPrice.toFixed(2)));
}

export function hydrateCustomCase(raw) {
  if (!raw || !Array.isArray(raw.items)) return null;
  const resolvedItems = raw.items
    .slice(0, 24)
    .map((it) => {
      const gid = Array.isArray(it) ? it[0] : it.giftId;
      const w = Array.isArray(it) ? it[1] : it.weight;
      const gift = byId[gid];
      if (!gift) return null;
      return { gift, weight: clampCaseWeight(w) };
    })
    .filter(Boolean);
  if (resolvedItems.length < 2) return null;
  const fairPriceTon = calcAutoCasePrice(resolvedItems);
  const bestGift = [...resolvedItems].sort((a, b) => b.gift.tonPrice - a.gift.tonPrice)[0].gift;
  return {
    id: String(raw.id || `user-${raw.createdAt || Date.now()}`),
    name: String(raw.name || 'Мой кейс').slice(0, 36),
    subtitle: String(raw.subtitle || `Кейс игрока ${raw.author || '@player'}`).slice(0, 90),
    author: String(raw.author || '@player').slice(0, 24),
    badge: String(raw.badge || 'CUSTOM').slice(0, 10),
    priceTon: fairPriceTon,
    cooldownSec: 0,
    accent: raw.accent || '#38BDF8',
    gradient: raw.gradient || CASE_THEMES[0].gradient,
    pattern: raw.pattern || 'grid',
    emblem: raw.emblem || 'top-gift',
    coverGiftId: raw.coverGiftId || bestGift.id,
    items: resolvedItems,
    createdAt: Number(raw.createdAt) || Date.now(),
    isCustom: true,
    rawDef: raw,
  };
}

export function encodeCaseShareToken(raw) {
  const compact = {
    id: raw.id,
    n: raw.name,
    s: raw.subtitle || '',
    a: raw.author || '@player',
    b: raw.badge || 'CUSTOM',
    p: Number(raw.priceTon) || 5,
    ac: raw.accent,
    g: raw.gradient,
    pt: raw.pattern || 'grid',
    em: raw.emblem || 'top-gift',
    cg: raw.coverGiftId || null,
    c: raw.createdAt || Date.now(),
    it: (raw.items || []).map((x) => [x.giftId, x.weight]),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCaseShareToken(token) {
  try {
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const d = JSON.parse(new TextDecoder().decode(bytes));
    if (!d || !Array.isArray(d.it)) return null;
    return {
      id: String(d.id || `shared-${Date.now()}`),
      name: String(d.n || 'Кейс игрока'),
      subtitle: String(d.s || ''),
      author: String(d.a || '@friend'),
      badge: String(d.b || 'CUSTOM'),
      priceTon: Number(d.p) || 5,
      accent: d.ac || '#38BDF8',
      gradient: d.g || CASE_THEMES[0].gradient,
      pattern: d.pt || 'grid',
      emblem: d.em || 'top-gift',
      coverGiftId: d.cg || null,
      createdAt: Number(d.c) || Date.now(),
      items: d.it.map(([giftId, weight]) => ({ giftId, weight })),
      isCustom: true,
    };
  } catch {
    return null;
  }
}

export async function loadCommunityCases() {
  try {
    const apiRes = await fetch('./api/community-cases');
    if (apiRes.ok) {
      const ct = apiRes.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const payload = await apiRes.json();
        if (payload?.ok && Array.isArray(payload.cases)) {
          return { cases: payload.cases, serverSync: true };
        }
      }
    }
  } catch {
    // static hosting fallback
  }
  try {
    const res = await fetch(`./data/community-cases.json?t=${Date.now()}`);
    if (res.ok) {
      const list = await res.json();
      return { cases: Array.isArray(list) ? list : [], serverSync: false };
    }
  } catch {
    // ignore
  }
  return { cases: [], serverSync: false };
}

export async function publishCommunityCaseToServer(raw) {
  try {
    const res = await fetch('./api/community-cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(raw),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok) return { ok: true, serverSync: true };
    }
  } catch {
    // static GitHub Pages host has no writable backend
  }
  return { ok: false, serverSync: false };
}

export async function deleteCommunityCaseFromServer(id) {
  try {
    await fetch(`./api/community-cases?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore on static host
  }
}

export function getItemChance(caseData, weight) {
  const total = caseData.items.reduce((acc, i) => acc + i.weight, 0);
  return ((weight / total) * 100).toFixed(2);
}
