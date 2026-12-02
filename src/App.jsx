import React, { useEffect, useState } from 'react';
import {
  Gift,
  Sparkles,
  Database,
  Package,
  ArrowUpRight,
  Volume2,
  VolumeX,
  Plus,
  Flame,
  Clock,
} from 'lucide-react';
import { STARTER_CASES, RARITY_CONFIG, gifts, getGiftById } from './data/cases';
import { GiftImage } from './components/GiftImage';
import { CaseModal } from './components/CaseModal';
import { FreeDepositModal } from './components/FreeDepositModal';
import { UpgradeTab } from './components/UpgradeTab';
import { DatabaseTab } from './components/DatabaseTab';
import { InventoryTab } from './components/InventoryTab';
import { sound } from './utils/sound';

const STORAGE_KEY = 'tngifts_state_v1';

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

function createInitialLiveDrops() {
  const pool = gifts.filter((g) => g.tonPrice >= 3 && g.tonPrice <= 700);
  return Array.from({ length: 10 }, (_, idx) => {
    const gift = pool[Math.floor(Math.random() * pool.length)] || gifts[0];
    return {
      id: `live-init-${idx}`,
      user: FAKE_NAMES[idx % FAKE_NAMES.length],
      gift,
    };
  });
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        balance: typeof parsed.balance === 'number' ? parsed.balance : 100,
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
        freeCooldownUntil: typeof parsed.freeCooldownUntil === 'number' ? parsed.freeCooldownUntil : 0,
        openedCount: typeof parsed.openedCount === 'number' ? parsed.openedCount : 0,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    balance: 100,
    inventory: [],
    freeCooldownUntil: 0,
    openedCount: 0,
  };
}

export default function App() {
  const [saved] = useState(loadSavedState);
  const [tab, setTab] = useState('cases');
  const [balance, setBalance] = useState(saved.balance);
  const [inventory, setInventory] = useState(saved.inventory);
  const [freeCooldownUntil, setFreeCooldownUntil] = useState(saved.freeCooldownUntil);
  const [openedCount, setOpenedCount] = useState(saved.openedCount);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const [activeCase, setActiveCase] = useState(null);
  const [showDeposit, setShowDeposit] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [liveDrops, setLiveDrops] = useState(createInitialLiveDrops);
  const [toast, setToast] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    sound.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ balance, inventory, freeCooldownUntil, openedCount })
      );
    } catch {
      // ignore quota errors
    }
  }, [balance, inventory, freeCooldownUntil, openedCount]);

  // Cooldown ticker
  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  // Ambient live drop feed
  useEffect(() => {
    const pool = gifts.filter((g) => g.tonPrice >= 1.5);
    const id = setInterval(() => {
      const gift = pool[Math.floor(Math.random() * pool.length)] || gifts[0];
      const user = FAKE_NAMES[Math.floor(Math.random() * FAKE_NAMES.length)];
      setLiveDrops((prev) => [{ id: `live-${Date.now()}`, user, gift }, ...prev.slice(0, 14)]);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const freeCooldownLeft = Math.max(0, freeCooldownUntil - nowSec);

  const handleDeposit = (amount, label) => {
    setBalance((prev) => Number((prev + amount).toFixed(2)));
    sound.win('rare');
    showToast(`+${amount} TON (${label}) — бесплатный депозит!`);
  };

  const handleSpendAndWin = (caseData, winnerGift) => {
    if (caseData.priceTon === 0) {
      setFreeCooldownUntil(Math.floor(Date.now() / 1000) + (caseData.cooldownSec || 45));
    } else {
      setBalance((prev) => Number(Math.max(0, prev - caseData.priceTon).toFixed(2)));
    }

    const newEntry = {
      uid: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      gift: winnerGift,
      source: caseData.name,
      obtainedAt: Date.now(),
    };

    setInventory((prev) => [newEntry, ...prev]);
    setOpenedCount((c) => c + 1);

    setTimeout(() => {
      setLiveDrops((prev) => [
        { id: `you-${Date.now()}`, user: '@you (TNgifts)', gift: winnerGift },
        ...prev.slice(0, 14),
      ]);
    }, 4500);

    return newEntry;
  };

  const handleSellItem = (uid) => {
    const item = inventory.find((x) => x.uid === uid);
    if (!item) return;
    setInventory((prev) => prev.filter((x) => x.uid !== uid));
    setBalance((prev) => Number((prev + item.gift.tonPrice).toFixed(2)));
    showToast(`Продано: ${item.gift.name} (+${item.gift.tonPrice} TON)`);
  };

  const handleSellAll = () => {
    if (!inventory.length) return;
    const sum = inventory.reduce((acc, x) => acc + x.gift.tonPrice, 0);
    setInventory([]);
    setBalance((prev) => Number((prev + sum).toFixed(2)));
    sound.win('epic');
    showToast(`Весь инвентарь продан за +${sum.toFixed(2)} TON`);
  };

  const handleUpgradeResult = (sourceUid, targetGift, isWin) => {
    setInventory((prev) => {
      const withoutSource = prev.filter((x) => x.uid !== sourceUid);
      if (!isWin) return withoutSource;
      return [
        {
          uid: `upg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          gift: targetGift,
          source: 'Апгрейд',
          obtainedAt: Date.now(),
        },
        ...withoutSource,
      ];
    });
    if (isWin) {
      setLiveDrops((prev) => [
        { id: `you-upg-${Date.now()}`, user: '@you (Upgrade)', gift: targetGift },
        ...prev.slice(0, 14),
      ]);
    }
  };

  const heroGifts = ['Plush Pepe', "Durov's Cap", 'Heart Locket']
    .map((n) => gifts.find((g) => g.name === n))
    .filter(Boolean);

  return (
    <div className="app-shell">
      {/* Live Drops Feed */}
      <div className="live-feed-bar">
        <div className="live-badge">
          <span className="live-dot" />
          Live дропы
        </div>
        <div className="live-strip">
          {liveDrops.map((drop) => {
            const rCfg = RARITY_CONFIG[drop.gift.rarity];
            return (
              <div
                key={drop.id}
                className="live-drop-chip"
                style={{ '--chip-border': rCfg.border }}
              >
                <GiftImage gift={drop.gift} />
                <div className="live-drop-meta">
                  <span className="live-drop-name">{drop.gift.name}</span>
                  <span className="live-drop-sub">
                    {drop.user} · <strong style={{ color: rCfg.color }}>{drop.gift.tonPrice} TON</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Header */}
      <header className="top-header">
        <div className="header-inner">
          <div className="brand" onClick={() => setTab('cases')}>
            <div className="brand-icon">
              <Gift size={20} />
            </div>
            <div className="brand-text">
              <div className="brand-title">
                TNgifts
                <span className="brand-demo-tag">FREE PLAY</span>
              </div>
              <div className="brand-sub">Кейсы Telegram-подарков без доната</div>
            </div>
          </div>

          <nav className="nav-tabs">
            <button
              className={`nav-tab ${tab === 'cases' ? 'active' : ''}`}
              onClick={() => setTab('cases')}
            >
              <Flame size={15} />
              Кейсы
            </button>
            <button
              className={`nav-tab ${tab === 'upgrade' ? 'active' : ''}`}
              onClick={() => setTab('upgrade')}
            >
              <ArrowUpRight size={15} />
              Апгрейд
            </button>
            <button
              className={`nav-tab ${tab === 'database' ? 'active' : ''}`}
              onClick={() => setTab('database')}
            >
              <Database size={15} />
              База ({gifts.length})
            </button>
            <button
              className={`nav-tab ${tab === 'inventory' ? 'active' : ''}`}
              onClick={() => setTab('inventory')}
            >
              <Package size={15} />
              Инвентарь
              {inventory.length > 0 && <span className="tab-count">{inventory.length}</span>}
            </button>
          </nav>

          <div className="header-actions">
            <button
              className="icon-btn"
              onClick={() => setSoundOn((s) => !s)}
              title={soundOn ? 'Выключить звук' : 'Включить звук'}
            >
              {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>

            <div className="balance-widget">
              <div className="balance-value">
                <span className="ton-gem">T</span>
                <span>{balance.toFixed(2)} TON</span>
              </div>
              <button className="free-dep-btn" onClick={() => setShowDeposit(true)}>
                <Plus size={14} />
                Бесплатный деп
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {tab === 'cases' && (
          <>
            <section className="hero-banner">
              <div className="hero-left">
                <div className="hero-pill">
                  <Sparkles size={13} />
                  152 реальных Telegram-подарка · 100% бесплатный режим
                </div>
                <h1 className="hero-title">
                  Крути кейсы <span>TNgifts</span> и выбивай редкие Telegram-подарки
                </h1>
                <p className="hero-desc">
                  Никаких реальных денег — пополняй виртуальный TON-баланс бесплатно, открывай
                  стартовые кейсы от 0 TON, улучшай дропы в Апгрейде и изучай всю базу подарков.
                </p>
                <div className="hero-cta-row">
                  <button
                    className="btn-primary"
                    onClick={() => setActiveCase(STARTER_CASES[0])}
                  >
                    <Gift size={17} />
                    Открыть Free Welcome Box
                  </button>
                  <button className="btn-secondary" onClick={() => setShowDeposit(true)}>
                    <Plus size={16} color="#4ade80" />
                    Взять бесплатные TON
                  </button>
                </div>
              </div>

              <div className="hero-showcase">
                {heroGifts.map((g) => (
                  <div key={g.id} className="hero-gift-float" title={`${g.name} · ${g.tonPrice} TON`}>
                    <GiftImage gift={g} />
                  </div>
                ))}
              </div>
            </section>

            <div className="section-head">
              <div>
                <h2 className="section-title">Стартовые кейсы</h2>
                <p className="section-sub">
                  Выбери кейс — внутри только реальные подарки Telegram и прозрачные шансы
                  {openedCount > 0 ? ` · Открыто тобой: ${openedCount}` : ''}
                </p>
              </div>
            </div>

            <div className="cases-grid">
              {STARTER_CASES.map((c) => {
                const coverGift = getGiftById(c.coverGiftId) || c.items[0].gift;
                const previews = [...c.items]
                  .sort((a, b) => b.gift.tonPrice - a.gift.tonPrice)
                  .slice(0, 4);
                const isFree = c.priceTon === 0;

                return (
                  <div
                    key={c.id}
                    className="case-card"
                    style={{ background: c.gradient, '--case-accent': c.accent }}
                    onClick={() => setActiveCase(c)}
                  >
                    <div>
                      <div className="case-card-top">
                        <span className="case-badge" style={{ color: c.accent, borderColor: `${c.accent}55` }}>
                          {c.badge}
                        </span>
                        <span className="case-count">{c.items.length} подарков</span>
                      </div>

                      <div className="case-art-wrap">
                        <div className="case-glow-orb" style={{ background: c.accent }} />
                        <GiftImage gift={coverGift} className="case-cover-img" />
                      </div>

                      <div className="case-mini-previews">
                        {previews.map((p) => (
                          <div key={p.gift.id} className="case-mini-item" title={p.gift.name}>
                            <GiftImage gift={p.gift} />
                          </div>
                        ))}
                        {c.items.length > 4 && (
                          <span className="case-mini-more">+{c.items.length - 4}</span>
                        )}
                      </div>

                      <h3 className="case-name">{c.name}</h3>
                      <p className="case-sub">{c.subtitle}</p>
                    </div>

                    <div className="case-open-cta">
                      <span>Открыть кейс</span>
                      {isFree ? (
                        freeCooldownLeft > 0 ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#fbbf24' }}>
                            <Clock size={14} /> {freeCooldownLeft}с
                          </span>
                        ) : (
                          <span style={{ color: '#4ade80' }}>БЕСПЛАТНО</span>
                        )
                      ) : (
                        <span>{c.priceTon} TON</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'upgrade' && (
          <UpgradeTab
            inventory={inventory}
            onUpgradeResult={handleUpgradeResult}
            onGoCases={() => setTab('cases')}
          />
        )}

        {tab === 'database' && <DatabaseTab />}

        {tab === 'inventory' && (
          <InventoryTab
            inventory={inventory}
            onSellItem={handleSellItem}
            onSellAll={handleSellAll}
            onGoCases={() => setTab('cases')}
          />
        )}
      </main>

      <footer className="footer-bar">
        TNgifts · Виртуальный симулятор кейсов Telegram Gifts (без реальных денег) · База: 152 подарка
      </footer>

      {activeCase && (
        <CaseModal
          caseData={activeCase}
          balance={balance}
          cooldownLeft={activeCase.priceTon === 0 ? freeCooldownLeft : 0}
          onClose={() => setActiveCase(null)}
          onSpendAndWin={handleSpendAndWin}
          onSellItem={handleSellItem}
          onOpenFreeDeposit={() => {
            setActiveCase(null);
            setShowDeposit(true);
          }}
        />
      )}

      {showDeposit && (
        <FreeDepositModal
          balance={balance}
          onClose={() => setShowDeposit(false)}
          onDeposit={handleDeposit}
        />
      )}

      {toast && (
        <div className="toast-banner">
          <Sparkles size={16} color="#4ade80" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
