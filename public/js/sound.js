// Rich Web Audio API sound synthesizer (no external audio files required)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.enabled = true;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;

        const master = this.ctx.createGain();
        master.gain.value = 0.72;
        master.connect(comp);
        comp.connect(this.ctx.destination);
        this.master = master;

        // Precompute short white-noise buffer for mechanical clicks & whooshes
        const len = Math.floor(this.ctx.sampleRate * 0.25);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Crisp mechanical roulette peg snap
  tick(speedFactor = 1) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    // 1) Woody resonant click body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 680 + Math.min(1.5, speedFactor) * 280;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.026);
    oscGain.gain.setValueAtTime(0.11, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    osc.connect(oscGain);
    oscGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.032);

    // 2) Short filtered transient snap
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.value = 2.2;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.055, now);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.016);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.02);
    }
  }

  // Soft glassy UI tap
  tap() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.035);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // Soft air swoosh when starting a spin
  spinStart() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + 0.23);
  }

  // Soft rising harmonic swell during top-drop slowdown
  tension(rarity = 'epic') {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const freqs = rarity === 'mythic' ? [261.63, 392.0, 523.25] : rarity === 'legendary' ? [246.94, 369.99] : [220, 329.63];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.94, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, now + 1.4);
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.55);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }

  // Magnetic reverse zip when rolling back from bait card onto top drop
  rollback() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.34);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + 0.25);
      filter.Q.value = 1.6;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.08, now + 0.08);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.28);
    }
  }

  // Coin / TON deposit & sell shimmer
  coin() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.065;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Rarity-scaled harmonic drop fanfare
  win(rarity = 'common') {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const presets = {
      common: { notes: [523.25, 659.25], step: 0.07, sub: false, sparkle: false },
      uncommon: { notes: [523.25, 659.25, 783.99], step: 0.065, sub: false, sparkle: false },
      rare: { notes: [523.25, 659.25, 783.99, 1046.5], step: 0.065, sub: true, sparkle: false },
      epic: { notes: [587.33, 739.99, 880, 1174.66], step: 0.065, sub: true, sparkle: true },
      legendary: { notes: [523.25, 659.25, 783.99, 987.77, 1318.51], step: 0.065, sub: true, sparkle: true },
      mythic: { notes: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98], step: 0.06, sub: true, sparkle: true },
    };

    const cfg = presets[rarity] || presets.common;

    // Warm sub bass impact on rare+
    if (cfg.sub) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(130, now);
      sub.frequency.exponentialRampToValueAtTime(55, now + 0.35);
      subGain.gain.setValueAtTime(0.16, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.44);
    }

    // Layered bell/marimba arpeggio
    cfg.notes.forEach((freq, idx) => {
      const start = now + idx * cfg.step;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, start);
      filter.frequency.exponentialRampToValueAtTime(1100, start + 0.45);

      const ovGain = ctx.createGain();
      ovGain.gain.value = 0.25;

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.48);

      osc.connect(filter);
      overtone.connect(ovGain);
      ovGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.5);
      overtone.stop(start + 0.5);
    });

    // High shimmer tail for epic/legendary/mythic
    if (cfg.sparkle) {
      const shimmerStart = now + cfg.notes.length * cfg.step;
      [2093, 2637.02].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = shimmerStart + i * 0.05;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.04, t);
        gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.55);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }
  }

  // Smooth silky launch for upgrade wheel
  upgradeStart() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    this._lastUpgTickAt = 0;

    // 1) Warm low-mid sine rise
    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(165, now);
    sweep.frequency.exponentialRampToValueAtTime(370, now + 0.16);
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.07, now + 0.045);
    sweepGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
    sweep.connect(sweepGain);
    sweepGain.connect(this.master);
    sweep.start(now);
    sweep.stop(now + 0.21);

    // 2) Soft tactile detent release
    const latch = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latch.type = 'sine';
    latch.frequency.setValueAtTime(580, now);
    latch.frequency.exponentialRampToValueAtTime(220, now + 0.028);
    latchGain.gain.setValueAtTime(0.06, now);
    latchGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
    latch.connect(latchGain);
    latchGain.connect(this.master);
    latch.start(now);
    latch.stop(now + 0.035);

    // 3) Gentle filtered air breath
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
      filter.Q.value = 1.1;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.038, now + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.19);
    }
  }

  // Soft watchmaker detent tick — warm rounded wood/kalimba feel, gentler in win arc
  upgradeTick(speedFactor = 1, inWinZone = false) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    // Prevent rapid-frame stacking on initial fast spin
    if (this._lastUpgTickAt && now - this._lastUpgTickAt < 0.022) return;
    this._lastUpgTickAt = now;

    const spd = Math.max(0.1, Math.min(1.0, speedFactor));

    // 1) Warm damped low-mid acoustic body (pure sine — zero harshness)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = (inWinZone ? 520 : 390) + spd * 110;
    const endFreq = inWinZone ? 210 : 140;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.022);
    const vol = (inWinZone ? 0.075 : 0.058) * (0.7 + 0.3 * (1 - spd));
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(vol, now + 0.002);
    oscGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.026);
    osc.connect(oscGain);
    oscGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.03);

    // 2) Subtle soft warm overtone in win sector (silky kalimba droplet, never shrill)
    if (inWinZone) {
      const droplet = ctx.createOscillator();
      const dropletGain = ctx.createGain();
      droplet.type = 'sine';
      droplet.frequency.setValueAtTime(784 + spd * 60, now);
      droplet.frequency.exponentialRampToValueAtTime(660, now + 0.036);
      dropletGain.gain.setValueAtTime(0.001, now);
      dropletGain.gain.linearRampToValueAtTime(0.026, now + 0.003);
      dropletGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.042);
      droplet.connect(dropletGain);
      dropletGain.connect(this.master);
      droplet.start(now);
      droplet.stop(now + 0.048);
    }

    // 3) Soft brushed transient (lowpassed so there's no metallic hiss)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(inWinZone ? 1600 : 1150, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(inWinZone ? 0.026 : 0.02, now);
      nGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.012);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.015);
    }
  }

  // Warm soft pad breath during final deceleration
  upgradeTension() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    [261.63, 392.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.98, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.85);
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 1 ? 0.02 : 0.028, now + 0.42);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.92);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.96);
    });
  }

  // Warm rounded lock-in chime + rarity win fanfare
  upgradeWin(rarity = 'common') {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(659.25, now);
    chime.frequency.exponentialRampToValueAtTime(987.77, now + 0.09);
    chimeGain.gain.setValueAtTime(0.001, now);
    chimeGain.gain.linearRampToValueAtTime(0.065, now + 0.01);
    chimeGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.16);
    chime.connect(chimeGain);
    chimeGain.connect(this.master);
    chime.start(now);
    chime.stop(now + 0.18);
    this.win(rarity);
  }

  // Soft muted two-note lo-fi drop for upgrade miss
  upgradeFail() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    [293.66, 220.0].forEach((freq, idx) => {
      const start = now + idx * 0.1;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, start + 0.22);
      filter.type = 'lowpass';
      filter.frequency.value = 560;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.24);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  // Soft muted miss sound (pleasant low marimba drop)
  fail() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    [293.66, 220].forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, start + 0.22);
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }
}

export const sound = new SoundEngine();
