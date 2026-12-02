import React, { useState } from 'react';
import { X, Sparkles, Gift, Coins, CheckCircle2 } from 'lucide-react';

const FREE_PACKS = [
  { amount: 25, label: 'Быстрый старт', desc: 'Хватит на 5 стартовых кейсов' },
  { amount: 100, label: 'Игровой набор', desc: 'Для Spooky и Durov Vault' },
  { amount: 500, label: 'VIP-баланс', desc: 'Можно крутить Whale Mythic' },
  { amount: 2500, label: 'Безлимитный тест', desc: 'Охота за Plush Pepe и кубками' },
];

export function FreeDepositModal({ onClose, onDeposit, balance }) {
  const [promo, setPromo] = useState('');
  const [promoStatus, setPromoStatus] = useState(null);

  const handlePromo = (e) => {
    e.preventDefault();
    const code = promo.trim().toUpperCase();
    if (!code) return;
    if (code === 'TNGIFTS' || code === 'DUROV' || code === 'PEPE' || code === 'FREE') {
      onDeposit(300, `Промокод ${code}`);
      setPromoStatus({ ok: true, msg: '+300 TON зачислено по промокоду!' });
      setPromo('');
    } else {
      onDeposit(50, `Бонус за код ${code}`);
      setPromoStatus({ ok: true, msg: '+50 TON начислено в демо-режиме!' });
      setPromo('');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="#4ade80" />
              Бесплатный депозит
            </h2>
            <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
              Без реальных денег — пополняй виртуальный баланс бесплатно в любой момент
            </p>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(0, 152, 234, 0.1)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 13, color: '#cbd5e1' }}>Текущий баланс:</span>
          <strong style={{ fontSize: 16, color: '#38bdf8' }}>{balance.toFixed(2)} TON</strong>
        </div>

        <div className="faucet-grid">
          {FREE_PACKS.map((pack) => (
            <button
              key={pack.amount}
              className="faucet-card"
              onClick={() => onDeposit(pack.amount, pack.label)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#4ade80', fontWeight: 800, fontSize: 17 }}>
                <Coins size={16} />+{pack.amount} TON
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>{pack.label}</div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{pack.desc}</div>
            </button>
          ))}
        </div>

        <div style={{ borderTop: '1px solid rgba(148,163,184,0.14)', paddingTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Gift size={14} color="#f59e0b" />
            Промокод (попробуй: <code style={{ color: '#fbbf24' }}>TNGIFTS</code> или <code style={{ color: '#fbbf24' }}>PEPE</code>)
          </div>
          <form className="promo-row" onSubmit={handlePromo}>
            <input
              type="text"
              placeholder="Введи промокод..."
              value={promo}
              onChange={(e) => setPromo(e.target.value)}
            />
            <button type="submit" className="btn-primary" style={{ padding: '9px 16px' }}>
              Активировать
            </button>
          </form>
          {promoStatus && (
            <div
              style={{
                marginTop: 10,
                fontSize: 12,
                color: '#4ade80',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <CheckCircle2 size={14} />
              {promoStatus.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
