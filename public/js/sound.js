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

  // Upgrade wheel launch: energetic synth charge-up + crisp release latch
  upgradeStart() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    // 1) Rising magnetic spin-up sweep
    const sweep = ctx.createOscillator();
    const sweepFilter = ctx.createBiquadFilter();
    const sweepGain = ctx.createGain();
    sweep.type = 'triangle';
    sweep.frequency.setValueAtTime(170, now);
    sweep.frequency.exponentialRampToValueAtTime(620, now + 0.19);
    sweepFilter.type = 'lowpass';
    sweepFilter.frequency.setValueAtTime(900, now);
    sweepFilter.frequency.exponentialRampToValueAtTime(2800, now + 0.19);
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    sweepGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    sweep.connect(sweepFilter);
    sweepFilter.connect(sweepGain);
    sweepGain.connect(this.master);
    sweep.start(now);
    sweep.stop(now + 0.24);

    // 2) Crisp release click
    const latch = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latch.type = 'sine';
    latch.frequency.setValueAtTime(1480, now);
    latch.frequency.exponentialRampToValueAtTime(340, now + 0.032);
    latchGain.gain.setValueAtTime(0.09, now);
    latchGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);
    latch.connect(latchGain);
    latchGain.connect(this.master);
    latch.start(now);
    latch.stop(now + 0.04);

    // 3) Whoosh burst
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + 0.2);
      filter.Q.value = 1.5;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.085, now + 0.045);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.24);
    }
  }

  // Upgrade wheel radial peg click — brighter crystalline shimmer inside green win arc
  upgradeTick(speedFactor = 1, inWinZone = false) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const spd = Math.max(0.15, Math.min(1.2, speedFactor));

    // 1) Precision mechanical peg detent
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = (inWinZone ? 920 : 640) + spd * 320;
    const endFreq = inWinZone ? 260 : 175;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.024);
    const bodyVol = (inWinZone ? 0.095 : 0.075) * (0.75 + 0.25 * (1 - spd));
    oscGain.gain.setValueAtTime(bodyVol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    osc.connect(oscGain);
    oscGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.032);

    // 2) Luminous crystal accent when sweeping through the green win sector
    if (inWinZone) {
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      const bellFreq = 1318.51 + spd * 260;
      bell.frequency.setValueAtTime(bellFreq, now);
      bell.frequency.exponentialRampToValueAtTime(bellFreq * 1.04, now + 0.045);
      bellGain.gain.setValueAtTime(0.048, now);
      bellGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.055);
      bell.connect(bellGain);
      bellGain.connect(this.master);
      bell.start(now);
      bell.stop(now + 0.06);
    }

    // 3) Crisp transient click
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(inWinZone ? 3400 : 2100, now);
      filter.Q.value = inWinZone ? 2.8 : 2.0;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(inWinZone ? 0.055 : 0.04, now);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.015);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.018);
    }
  }

  // Subtle final-stretch suspense swell while upgrade needle decelerates
  upgradeTension() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    [246.94, 369.99, 493.88].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.95);
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.022 : 0.035, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.02);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.06);
    });
  }

  // Upgrade lock-in chime followed by rarity win fanfare
  upgradeWin(rarity = 'common') {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1046.5, now);
    chime.frequency.exponentialRampToValueAtTime(1567.98, now + 0.09);
    chimeGain.gain.setValueAtTime(0.09, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    chime.connect(chimeGain);
    chimeGain.connect(this.master);
    chime.start(now);
    chime.stop(now + 0.18);
    this.win(rarity);
  }

  // Punchy mechanical power-down miss for Upgrade
  upgradeFail() {
    const ctx = this._ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    // Low lock-out thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    subGain.gain.setValueAtTime(0.13, now);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.24);

    // Downward minor motif
    [311.13, 233.08].forEach((freq, idx) => {
      const start = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.84, start + 0.2);
      filter.type = 'lowpass';
      filter.frequency.value = 780;
      gain.gain.setValueAtTime(0.095, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.22);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.25);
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
