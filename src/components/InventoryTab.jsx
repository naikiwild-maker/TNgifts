import React from 'react';
import { Coins, Package, Trash2, Sparkles } from 'lucide-react';
import { RARITY_CONFIG } from '../data/cases';
import { GiftImage } from './GiftImage';

export function InventoryTab({ inventory, onSellItem, onSellAll, onGoCases }) {
  const totalValue = inventory.reduce((sum, item) => sum + item.gift.tonPrice, 0);

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Package size={22} color="#38bdf8" />
            Мой инвентарь ({inventory.length})
          </h2>
          <p className="section-sub">
            Общая стоимость коллекции: <strong style={{ color: '#38bdf8' }}>{totalValue.toFixed(2)} TON</strong>
          </p>
        </div>

        {inventory.length > 0 && (
          <button className="btn-secondary" onClick={onSellAll}>
            <Trash2 size={15} color="#4ade80" />
            Продать всё за +{totalValue.toFixed(2)} TON
          </button>
        )}
      </div>

      {inventory.length === 0 ? (
        <div
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 20,
            padding: 44,
            textAlign: 'center',
          }}
        >
          <Sparkles size={36} color="#38bdf8" style={{ marginBottom: 10 }} />
          <h3 style={{ fontSize: 19, fontWeight: 700, marginBottom: 6 }}>Пока пусто</h3>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 18 }}>
            Открой бесплатный приветственный кейс или крути любые стартовые кейсы!
          </p>
          <button className="btn-primary" onClick={onGoCases}>
            Открыть кейсы
          </button>
        </div>
      ) : (
        <div className="contents-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(176px, 1fr))' }}>
          {inventory.map((entry) => {
            const rCfg = RARITY_CONFIG[entry.gift.rarity];
            return (
              <div
                key={entry.uid}
                className="gift-tile"
                style={{ '--tile-border': rCfg.border, '--tile-bg': rCfg.bg, padding: 14 }}
              >
                <span className="rarity-pill" style={{ background: rCfg.glow, color: rCfg.color }}>
                  {rCfg.label}
                </span>
                <GiftImage gift={entry.gift} style={{ width: 74, height: 74 }} />
                <div className="gift-tile-name">{entry.gift.name}</div>
                <div className="gift-tile-price">{entry.gift.tonPrice} TON</div>
                <div className="gift-tile-meta">Из: {entry.source}</div>
                <button
                  className="btn-secondary"
                  style={{ width: '100%', justifyContent: 'center', padding: '7px 10px', fontSize: 12, marginTop: 4 }}
                  onClick={() => onSellItem(entry.uid)}
                >
                  <Coins size={13} color="#4ade80" />
                  Продать
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
