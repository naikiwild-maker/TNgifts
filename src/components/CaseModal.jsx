import React, { useEffect, useRef, useState } from 'react';
import { X, Zap, RotateCw, Coins, PackageCheck, Sparkles, Clock } from 'lucide-react';
import { RARITY_CONFIG, rollCaseItem, getItemChance } from '../data/cases';
import { GiftImage } from './GiftImage';
import { sound } from '../utils/sound';

const CARD_WIDTH = 136;
const CARD_GAP = 12;
const STEP = CARD_WIDTH + CARD_GAP;
const WIN_INDEX = 46;
const REEL_LENGTH = 58;

export function CaseModal({
  caseData,
  balance,
  cooldownLeft,
  onClose,
  onSpendAndWin,
  onSellItem,
  onOpenFreeDeposit,
}) {
  const [spinning, setSpinning] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [reel, setReel] = useState([]);
  const [wonEntry, setWonEntry] = useState(null);
  const [soldLast, setSoldLast] = useState(false);
  const trackRef = useRef(null);
  const rafRef = useRef(null);

  // Build initial idle reel preview
  useEffect(() => {
    const initial = Array.from({ length: 18 }, (_, i) => ({
      key: `init-${i}`,
      gift: caseData.items[i % caseData.items.length].gift,
    }));
    setReel(initial);
    setWonEntry(null);
    setSoldLast(false);
    if (trackRef.current) {
      trackRef.current.style.transform = `translateX(-${STEP * 3}px)`;
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [caseData]);

  const canAfford = caseData.priceTon === 0 ? cooldownLeft <= 0 : balance >= caseData.priceTon;

  const handleSpin = () => {
    if (spinning) return;
    if (caseData.priceTon === 0 && cooldownLeft > 0) return;
    if (caseData.priceTon > 0 && balance < caseData.priceTon) {
      onOpenFreeDeposit();
      return;
    }

    const winner = rollCaseItem(caseData);
    const nextReel = Array.from({ length: REEL_LENGTH }, (_, idx) => {
      if (idx === WIN_INDEX) {
        return { key: `win-${Date.now()}-${idx}`, gift: winner };
      }
      const randomGift = rollCaseItem(caseData);
      return { key: `reel-${Date.now()}-${idx}`, gift: randomGift };
    });

    setReel(nextReel);
    setWonEntry(null);
    setSoldLast(false);
    setSpinning(true);

    // Deduct price immediately and reserve cooldown if free
    const createdInventoryItem = onSpendAndWin(caseData, winner, { deferReveal: true });

    const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.62);
    const targetOffset = WIN_INDEX * STEP + CARD_WIDTH / 2 + jitter;
    const duration = fastMode ? 1100 : 4800;

    if (trackRef.current) {
      trackRef.current.style.transform = 'translateX(0px)';
    }

    const startTime = performance.now();
    let lastTickIdx = -1;

    const animate = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Quintic ease-out for crisp deceleration
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentX = targetOffset * eased;

      if (trackRef.current) {
        trackRef.current.style.transform = `translateX(-${currentX}px)`;
      }

      const currentIdx = Math.floor(currentX / STEP);
      if (currentIdx !== lastTickIdx) {
        lastTickIdx = currentIdx;
        sound.tick(520 + (1 - t) * 240);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        setWonEntry(createdInventoryItem);
        sound.win(winner.rarity);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  const handleSell = () => {
    if (!wonEntry || soldLast) return;
    onSellItem(wonEntry.uid);
    setSoldLast(true);
  };

  const sortedContents = [...caseData.items].sort((a, b) => b.gift.tonPrice - a.gift.tonPrice);

  return (
    <div className="modal-backdrop" onClick={() => !spinning && onClose()}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif' }}>
                {caseData.name}
              </h2>
              <span
                className="case-badge"
                style={{ borderColor: caseData.accent, color: caseData.accent }}
              >
                {caseData.badge}
              </span>
            </div>
            <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>{caseData.subtitle}</p>
          </div>
          <button
            className="close-btn"
            onClick={() => !spinning && onClose()}
            disabled={spinning}
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>

        {/* Roulette Stage */}
        <div className="roulette-stage">
          <div className="roulette-needle" />
          <div className="roulette-track" ref={trackRef}>
            {reel.map((entry) => {
              const rCfg = RARITY_CONFIG[entry.gift.rarity];
              return (
                <div
                  key={entry.key}
                  className="roulette-card"
                  style={{
                    background: rCfg.bg,
                    borderColor: rCfg.border,
                    boxShadow: `inset 0 0 18px ${rCfg.glow}`,
                  }}
                >
                  <span
                    className="rarity-pill"
                    style={{ background: rCfg.glow, color: rCfg.color }}
                  >
                    {rCfg.label}
                  </span>
                  <GiftImage gift={entry.gift} />
                  <div style={{ width: '100%' }}>
                    <div className="roulette-card-name">{entry.gift.name}</div>
                    <div className="roulette-card-price">{entry.gift.tonPrice} TON</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Win Result Banner */}
        {wonEntry && (
          <div
            className="win-result-card"
            style={{
              background: RARITY_CONFIG[wonEntry.gift.rarity].bg,
              border: `1px solid ${RARITY_CONFIG[wonEntry.gift.rarity].color}`,
              boxShadow: `0 12px 32px ${RARITY_CONFIG[wonEntry.gift.rarity].glow}`,
            }}
          >
            <div className="win-result-left">
              <GiftImage gift={wonEntry.gift} className="win-result-img" />
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: RARITY_CONFIG[wonEntry.gift.rarity].color, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={13} />
                  Дроп: {RARITY_CONFIG[wonEntry.gift.rarity].label}
                </div>
                <div style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>{wonEntry.gift.name}</div>
                <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 3 }}>
                  Цена: <strong style={{ color: '#38bdf8' }}>{wonEntry.gift.tonPrice} TON</strong>
                  {' · '}
                  <span style={{ color: '#fbbf24' }}>{wonEntry.gift.stars} ★</span>
                  {wonEntry.gift.supply ? ` · Тираж ${wonEntry.gift.supply.toLocaleString()}` : ''}
                </div>
              </div>
            </div>
            <div className="win-actions">
              {!soldLast ? (
                <button className="btn-secondary" onClick={handleSell}>
                  <Coins size={16} color="#4ade80" />
                  Продать за +{wonEntry.gift.tonPrice} TON
                </button>
              ) : (
                <span style={{ fontSize: 13, color: '#4ade80', fontWeight: 700, padding: '0 10px' }}>
                  Продано за +{wonEntry.gift.tonPrice} TON
                </span>
              )}
              <span style={{ fontSize: 12, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <PackageCheck size={15} color="#38bdf8" />
                {soldLast ? 'Баланс пополнен' : 'Добавлено в инвентарь'}
              </span>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="spin-controls">
          <button
            className={`toggle-pill ${fastMode ? 'active' : ''}`}
            onClick={() => setFastMode((v) => !v)}
            disabled={spinning}
          >
            <Zap size={15} />
            Быстро {fastMode ? 'ВКЛ' : 'ВЫКЛ'}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {caseData.priceTon > 0 && balance < caseData.priceTon && (
              <button className="free-dep-btn" onClick={onOpenFreeDeposit} style={{ padding: '11px 16px', fontSize: 13 }}>
                + Бесплатный деп
              </button>
            )}

            <button
              className="btn-primary"
              onClick={handleSpin}
              disabled={spinning || (caseData.priceTon === 0 && cooldownLeft > 0)}
              style={{
                padding: '12px 26px',
                fontSize: 15,
                opacity: spinning || (caseData.priceTon === 0 && cooldownLeft > 0) ? 0.65 : 1,
              }}
            >
              {spinning ? (
                <>
                  <RotateCw size={17} className="spin-icon" />
                  Крутим рулетку...
                </>
              ) : caseData.priceTon === 0 ? (
                cooldownLeft > 0 ? (
                  <>
                    <Clock size={17} />
                    Бесплатно через {cooldownLeft}с
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    Открыть БЕСПЛАТНО
                  </>
                )
              ) : !canAfford ? (
                <>Недостаточно TON ({caseData.priceTon} TON)</>
              ) : (
                <>
                  <Sparkles size={17} />
                  Открыть за {caseData.priceTon} TON
                </>
              )}
            </button>
          </div>
        </div>

        {/* Case Contents */}
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#cbd5e1' }}>
            Содержимое кейса ({sortedContents.length} подарков и реальные шансы):
          </div>
          <div className="contents-grid">
            {sortedContents.map(({ gift, weight }) => {
              const rCfg = RARITY_CONFIG[gift.rarity];
              return (
                <div
                  key={gift.id}
                  className="gift-tile"
                  style={{ '--tile-border': rCfg.border, '--tile-bg': rCfg.bg }}
                >
                  <span className="rarity-pill" style={{ background: rCfg.glow, color: rCfg.color }}>
                    {getItemChance(caseData, weight)}%
                  </span>
                  <GiftImage gift={gift} />
                  <div className="gift-tile-name">{gift.name}</div>
                  <div className="gift-tile-price">{gift.tonPrice} TON</div>
                  <div className="gift-tile-meta">
                    {gift.supply ? `Тираж ${gift.supply.toLocaleString()}` : 'Обычный'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
