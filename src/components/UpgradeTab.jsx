import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Sparkles, AlertCircle, RotateCw } from 'lucide-react';
import { gifts, RARITY_CONFIG } from '../data/cases';
import { GiftImage } from './GiftImage';
import { sound } from '../utils/sound';

export function UpgradeTab({ inventory, onUpgradeResult, onGoCases }) {
  const [selectedSourceUid, setSelectedSourceUid] = useState(null);
  const [selectedTargetId, setSelectedTargetId] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [resultMsg, setResultMsg] = useState(null);

  const sourceItem = useMemo(
    () => inventory.find((x) => x.uid === selectedSourceUid) || inventory[0] || null,
    [inventory, selectedSourceUid]
  );

  const targetCandidates = useMemo(() => {
    if (!sourceItem) return [];
    const minPrice = Math.max(sourceItem.gift.tonPrice * 1.25, sourceItem.gift.tonPrice + 0.5);
    return gifts
      .filter((g) => g.tonPrice >= minPrice && g.tonPrice <= sourceItem.gift.tonPrice * 25)
      .slice()
      .sort((a, b) => a.tonPrice - b.tonPrice);
  }, [sourceItem]);

  const targetGift = useMemo(() => {
    if (!targetCandidates.length) return null;
    return targetCandidates.find((g) => g.id === selectedTargetId) || targetCandidates[0];
  }, [targetCandidates, selectedTargetId]);

  const winChance = useMemo(() => {
    if (!sourceItem || !targetGift) return 0;
    const raw = (sourceItem.gift.tonPrice / targetGift.tonPrice) * 92; // 8% house edge in virtual game
    return Math.max(3, Math.min(78, Number(raw.toFixed(2))));
  }, [sourceItem, targetGift]);

  const handleUpgrade = () => {
    if (!sourceItem || !targetGift || spinning) return;
    setSpinning(true);
    setResultMsg(null);

    const roll = Math.random() * 100;
    const isWin = roll < winChance;

    // Land inside green arc [0, winChance%] if win, else outside
    const targetPct = isWin
      ? Math.max(1.5, Math.random() * (winChance - 1.5))
      : winChance + 2 + Math.random() * (98 - winChance - 2);

    const targetAngle = (targetPct / 100) * 360;
    const extraSpins = 360 * 5;
    const nextRotation = rotation - (rotation % 360) + extraSpins + targetAngle;
    setRotation(nextRotation);

    setTimeout(() => {
      setSpinning(false);
      onUpgradeResult(sourceItem.uid, targetGift, isWin);
      if (isWin) {
        sound.win(targetGift.rarity);
        setResultMsg({
          ok: true,
          text: `Успешный апгрейд! Получен ${targetGift.name} (${targetGift.tonPrice} TON)`,
        });
      } else {
        sound.fail();
        setResultMsg({
          ok: false,
          text: `Не повезло (${roll.toFixed(1)}% при шансе ${winChance}%). Попробуй ещё!`,
        });
      }
    }, 3200);
  };

  if (!inventory.length) {
    return (
      <div
        style={{
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 20,
          padding: 40,
          textAlign: 'center',
        }}
      >
        <AlertCircle size={36} color="#38bdf8" style={{ marginBottom: 10 }} />
        <h3 style={{ fontSize: 19, fontWeight: 700, marginBottom: 6 }}>Инвентарь пуст</h3>
        <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 18 }}>
          Открой бесплатный или стартовый кейс, чтобы получить подарки для апгрейда!
        </p>
        <button className="btn-primary" onClick={onGoCases}>
          Перейти к кейсам
        </button>
      </div>
    );
  }

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const greenLength = (winChance / 100) * circumference;

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title">Апгрейд подарков</h2>
          <p className="section-sub">
            Поставь свой подарок и попробуй улучшить его до более редкого Telegram Gift
          </p>
        </div>
      </div>

      <div className="upgrade-grid">
        {/* Source Inventory */}
        <div className="upgrade-box">
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
            1. Выбери свой подарок ({inventory.length})
          </div>
          <div className="contents-grid" style={{ maxHeight: 390, overflowY: 'auto', paddingRight: 4 }}>
            {inventory.map((entry) => {
              const active = sourceItem?.uid === entry.uid;
              const rCfg = RARITY_CONFIG[entry.gift.rarity];
              return (
                <button
                  key={entry.uid}
                  className="gift-tile"
                  onClick={() => !spinning && setSelectedSourceUid(entry.uid)}
                  style={{
                    '--tile-border': active ? '#38bdf8' : rCfg.border,
                    '--tile-bg': rCfg.bg,
                    outline: active ? '2px solid #38bdf8' : 'none',
                  }}
                >
                  <GiftImage gift={entry.gift} />
                  <div className="gift-tile-name">{entry.gift.name}</div>
                  <div className="gift-tile-price">{entry.gift.tonPrice} TON</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Wheel */}
        <div className="upgrade-wheel-panel">
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
            Шанс апгрейда
          </div>

          <div className="wheel-svg-wrap">
            <div className="wheel-pointer" />
            <svg
              width="210"
              height="210"
              viewBox="0 0 210 210"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 3.1s cubic-bezier(0.14, 0.86, 0.22, 1)' : 'none',
              }}
            >
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="#070b14"
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth="18"
              />
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="#22c55e"
                strokeWidth="18"
                strokeDasharray={`${greenLength} ${circumference}`}
                transform="rotate(-90 105 105)"
                strokeLinecap="butt"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <strong style={{ fontSize: 28, fontWeight: 800, color: '#4ade80' }}>
                {winChance}%
              </strong>
              {sourceItem && targetGift && (
                <span style={{ fontSize: 11, color: '#94a3b8' }}>
                  x{(targetGift.tonPrice / sourceItem.gift.tonPrice).toFixed(2)}
                </span>
              )}
            </div>
          </div>

          {sourceItem && targetGift && (
            <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.45 }}>
              <strong>{sourceItem.gift.name}</strong> ({sourceItem.gift.tonPrice} TON)
              <br />→{' '}
              <strong style={{ color: '#fbbf24' }}>{targetGift.name}</strong> ({targetGift.tonPrice} TON)
            </div>
          )}

          <button
            className="btn-primary"
            onClick={handleUpgrade}
            disabled={spinning || !sourceItem || !targetGift}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {spinning ? (
              <>
                <RotateCw size={16} />
                Крутим колесо...
              </>
            ) : (
              <>
                <ArrowUpRight size={17} />
                Апгрейднуть
              </>
            )}
          </button>

          {resultMsg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                fontSize: 12,
                fontWeight: 600,
                background: resultMsg.ok ? 'rgba(34,197,94,0.16)' : 'rgba(244,63,94,0.16)',
                border: `1px solid ${resultMsg.ok ? 'rgba(34,197,94,0.4)' : 'rgba(244,63,94,0.4)'}`,
                color: resultMsg.ok ? '#4ade80' : '#fb7185',
              }}
            >
              {resultMsg.text}
            </div>
          )}
        </div>

        {/* Target Gifts */}
        <div className="upgrade-box">
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
            2. Выбери цель ({targetCandidates.length})
          </div>
          <div className="contents-grid" style={{ maxHeight: 390, overflowY: 'auto', paddingRight: 4 }}>
            {targetCandidates.slice(0, 36).map((gift) => {
              const active = targetGift?.id === gift.id;
              const rCfg = RARITY_CONFIG[gift.rarity];
              return (
                <button
                  key={gift.id}
                  className="gift-tile"
                  onClick={() => !spinning && setSelectedTargetId(gift.id)}
                  style={{
                    '--tile-border': active ? '#f59e0b' : rCfg.border,
                    '--tile-bg': rCfg.bg,
                    outline: active ? '2px solid #f59e0b' : 'none',
                  }}
                >
                  <span className="rarity-pill" style={{ background: rCfg.glow, color: rCfg.color }}>
                    <Sparkles size={9} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                    {rCfg.label}
                  </span>
                  <GiftImage gift={gift} />
                  <div className="gift-tile-name">{gift.name}</div>
                  <div className="gift-tile-price">{gift.tonPrice} TON</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
