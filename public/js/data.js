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
let starterCases = [];

export async function loadGiftsDatabase() {
  const res = await fetch('./data/gifts-db.json');
  if (!res.ok) throw new Error('Не удалось загрузить базу подарков');
  giftsList = await res.json();
  byName = Object.fromEntries(giftsList.map((g) => [g.name, g]));
  byId = Object.fromEntries(giftsList.map((g) => [g.id, g]));

  const pick = (name, weight) => {
    const gift = byName[name];
    if (!gift) throw new Error(`Подарок не найден в базе: ${name}`);
    return { gift, weight };
  };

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
        pick('Love Heart', 26),
        pick('Teddy Bear', 24),
        pick('Red Rose', 18),
        pick('Xmas Stocking', 12),
        pick('B-Day Candle', 8),
        pick('Homemade Cake', 6),
        pick('Easter Egg', 3.5),
        pick('Victory Medal', 2),
        pick('Eternal Rose', 0.5),
      ],
    },
    {
      id: 'gazyava-kiriki',
      name: 'Газява + Кирики',
      subtitle: 'Фулл еда и напитки: лапша, газява, тортики и Precious Peach',
      badge: '500 ★',
      priceTon: 7.14,
      cooldownSec: 0,
      accent: '#06B6D4',
      gradient: 'linear-gradient(135deg, #083344 0%, #0F172A 62%, #422006 100%)',
      coverImage: './cases/gazyava-kiriki.jpg?v=9',
      coverGiftId: '5832371318007268701',
      items: [
        pick('Instant Ramen', 11.5),
        pick('Coconut Cocktail', 12.5),
        pick('Holiday Drink', 13),
        pick('Ginger Cookie', 10),
        pick('Happy Brownie', 11),
        pick('Mousse Cake', 10),
        pick('Ice Cream Sundae', 9),
        pick('Homemade Cake', 7),
        pick('Spy Agaric', 5),
        pick('Bunny Muffin', 4.5),
        pick('Berry Box', 3.5),
        pick('Love Potion', 2.1),
        pick('Precious Peach', 0.9),
      ],
    },
    {
      id: 'ton-starter',
      name: 'TON Starter',
      subtitle: 'Сбалансированный кейс для разгона баланса',
      badge: 'HIT',
      priceTon: 5,
      cooldownSec: 0,
      accent: '#0098EA',
      gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0F172A 65%, #082F49 100%)',
      coverGiftId: '5902339509239940491',
      items: [
        pick('Red Rose', 20),
        pick('Snoop Dogg', 20),
        pick('Homemade Cake', 16),
        pick('Mood Pack', 15),
        pick('Swag Bag', 12),
        pick('Jolly Chimp', 8),
        pick('Love Candle', 4.5),
        pick('Eternal Rose', 2.8),
        pick('Signet Ring', 1.2),
        pick('Scared Cat', 0.5),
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
      id: 'love-luxury',
      name: 'Love & Luxury',
      subtitle: 'Бриллианты, кольца и элитное сердце 2000 шт.',
      badge: 'LUX',
      priceTon: 35,
      cooldownSec: 0,
      accent: '#EC4899',
      gradient: 'linear-gradient(135deg, #831843 0%, #0F172A 65%, #500724 100%)',
      coverGiftId: '5868455043362980631',
      items: [
        pick('Diamond Ring', 20),
        pick('Lush Bouquet', 22),
        pick('Eternal Rose', 18),
        pick('Toy Bear', 15),
        pick('Valentine Box', 11),
        pick('Cupid Charm', 8),
        pick('Bonded Ring', 3.5),
        pick('Precious Peach', 1.5),
        pick('Nail Bracelet', 0.7),
        pick('Heart Locket', 0.3),
      ],
    },
    {
      id: 'durov-legends',
      name: "Durov's Vault",
      subtitle: 'Культовые кепка, очки, фигурка Дурова и Telegram Pin',
      badge: 'VIP',
      priceTon: 50,
      cooldownSec: 0,
      accent: '#38BDF8',
      gradient: 'linear-gradient(135deg, #075985 0%, #0F172A 65%, #1E1B4B 100%)',
      coverGiftId: '5915521180483191380',
      items: [
        pick('Desk Calendar', 18),
        pick('Trophy', 18),
        pick('Gem', 16),
        pick('Fine Pen', 16),
        pick('Black Briefcase', 12),
        pick('Resistance Dog', 10),
        pick('Heroic Helmet', 5),
        pick("Durov's Cap", 3),
        pick("Durov's Glasses", 1.2),
        pick('Durov Figurine', 0.5),
        pick('Telegram Pin', 0.3),
      ],
    },
    {
      id: 'whale-mythic',
      name: 'Whale Mythic',
      subtitle: 'Хайроллер-кейс с Plush Pepe и мифическими кубками',
      badge: 'MYTHIC',
      priceTon: 150,
      cooldownSec: 0,
      accent: '#F59E0B',
      gradient: 'linear-gradient(135deg, #78350F 0%, #0F172A 65%, #450A0A 100%)',
      coverGiftId: '5936013938331222567',
      items: [
        pick('Signet Ring', 19),
        pick('Neko Helmet', 18),
        pick('Loot Bag', 17),
        pick('Westside Sign', 15),
        pick('Heroic Helmet', 10),
        pick('Precious Peach', 8),
        pick("Durov's Cap", 6),
        pick("Durov's Glasses", 3.5),
        pick('Plush Pepe', 2.0),
        pick('Heart Locket', 0.8),
        pick('Durov Figurine', 0.5),
        pick('Algorithm Cup', 0.2),
      ],
    },
  ];
}

export function getGifts() {
  return giftsList;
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
  const totalWeight = caseData.items.reduce((acc, item) => acc + item.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const item of caseData.items) {
    roll -= item.weight;
    if (roll <= 0) return item.gift;
  }
  return caseData.items[caseData.items.length - 1].gift;
}

export function getItemChance(caseData, weight) {
  const total = caseData.items.reduce((acc, i) => acc + i.weight, 0);
  return ((weight / total) * 100).toFixed(2);
}
