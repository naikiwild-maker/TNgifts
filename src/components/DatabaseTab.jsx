import React, { useMemo, useState } from 'react';
import { Search, Database } from 'lucide-react';
import { gifts, RARITY_CONFIG } from '../data/cases';
import { GiftImage } from './GiftImage';

export function DatabaseTab() {
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState('all');
  const [sortBy, setSortBy] = useState('price-desc');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = gifts.filter((g) => {
      if (rarity !== 'all' && g.rarity !== rarity) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.drop.toLowerCase().includes(q) && !g.id.includes(q)) {
        return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'price-desc') return b.tonPrice - a.tonPrice;
      if (sortBy === 'price-asc') return a.tonPrice - b.tonPrice;
      if (sortBy === 'supply-asc') return (a.supply ?? 99999999) - (b.supply ?? 99999999);
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [query, rarity, sortBy]);

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Database size={22} color="#38bdf8" />
            База Telegram-подарков ({gifts.length})
          </h2>
          <p className="section-sub">
            Реальный каталог подарков Telegram: названия, оригинальные PNG-фото, стоимость в Stars, тираж и сезон дропа
          </p>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-input-wrap">
          <Search size={16} color="#64748b" />
          <input
            type="text"
            placeholder="Поиск по названию (Plush Pepe, Durov, Peach...) или ID..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <select className="filter-select" value={rarity} onChange={(e) => setRarity(e.target.value)}>
          <option value="all">Все редкости ({gifts.length})</option>
          <option value="mythic">Мифические</option>
          <option value="legendary">Легендарные</option>
          <option value="epic">Эпические</option>
          <option value="rare">Редкие</option>
          <option value="uncommon">Необычные</option>
          <option value="common">Обычные</option>
        </select>

        <select className="filter-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="price-desc">Сначала дорогие (TON)</option>
          <option value="price-asc">Сначала дешёвые (TON)</option>
          <option value="supply-asc">Самый редкий тираж</option>
          <option value="name">По алфавиту</option>
        </select>
      </div>

      <div className="contents-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))' }}>
        {filtered.map((gift) => {
          const rCfg = RARITY_CONFIG[gift.rarity];
          return (
            <div
              key={gift.id}
              className="gift-tile"
              style={{ '--tile-border': rCfg.border, '--tile-bg': rCfg.bg, padding: '14px 12px' }}
            >
              <span className="rarity-pill" style={{ background: rCfg.glow, color: rCfg.color }}>
                {rCfg.label}
              </span>
              <GiftImage gift={gift} style={{ width: 76, height: 76 }} />
              <div className="gift-tile-name" style={{ fontSize: 13 }}>{gift.name}</div>
              <div className="gift-tile-price" style={{ fontSize: 13 }}>{gift.tonPrice} TON</div>
              <div className="gift-tile-meta">
                <span style={{ color: '#fbbf24' }}>{gift.stars} ★</span>
                {' · '}
                {gift.supply ? `${gift.supply.toLocaleString()} шт.` : 'Безлимит'}
              </div>
              <div className="gift-tile-meta" style={{ fontSize: 9, opacity: 0.7 }}>
                {gift.drop} · #{gift.id.slice(-6)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
