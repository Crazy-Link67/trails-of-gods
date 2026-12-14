(function () {
  "use strict";

  const ZeldaAudio = {
    ctx: null,
    masterGain: null,
    volume: 0.65,
    muted: false,
    ambientRunning: false,
    ambientGain: null,

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, val));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.volume,
          this.ctx.currentTime,
          0.02
        );
      }
    },

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.setVolume(this.volume);
    },

    tone(freq, endFreq, duration, type = "sine", gainVal = 0.2, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.015, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },

    noise(duration, filterFreq = 900, gainVal = 0.16) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const sampleCount = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = filterFreq;
      const g = ctx.createGain();
      const now = ctx.currentTime;
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    },

    startAmbient() {
      const ctx = this.ensureContext();
      if (!ctx || this.ambientRunning) return;
      this.ambientRunning = true;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc1.type = "triangle";
      osc1.frequency.value = 55; // A1 cavern drone
      osc2.type = "sine";
      osc2.frequency.value = 82.41; // E2 fifth

      filter.type = "lowpass";
      filter.frequency.value = 210;
      this.ambientFilter = filter;

      g.gain.value = 0.045;
      this.ambientGain = g;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc1.start();
      osc2.start();
    },

    setRegionMood(region) {
      if (!this.ctx || !this.ambientFilter) return;
      const freq = region === "sky_islands" ? 390 : region === "hyrule" ? 310 : 205;
      this.ambientFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.45);
    },

    footstep() {
      this.noise(0.045, 520 + Math.random() * 180, 0.035);
    },

    land() {
      this.noise(0.11, 340, 0.10);
      this.tone(160, 82, 0.12, "sine", 0.08);
    },

    swordSlash(comboStep = 0) {
      const base = 520 + comboStep * 110;
      this.noise(0.11, 1600, 0.14);
      this.tone(base, 170, 0.13, "triangle", 0.14);
    },

    spinAttack() {
      this.noise(0.26, 2200, 0.2);
      this.tone(420, 980, 0.18, "sawtooth", 0.12);
      this.tone(860, 320, 0.24, "triangle", 0.14, 0.06);
    },

    swordBeam() {
      this.tone(920, 1480, 0.12, "sine", 0.14);
      this.tone(1320, 620, 0.22, "triangle", 0.12, 0.05);
    },

    dash() {
      this.noise(0.14, 700, 0.16);
      this.tone(240, 520, 0.12, "sine", 0.09);
    },

    shieldBlock(parried = false) {
      if (parried) {
        this.tone(980, 1520, 0.18, "triangle", 0.22);
        this.tone(1520, 2100, 0.24, "sine", 0.16, 0.04);
      } else {
        this.tone(360, 190, 0.1, "square", 0.14);
      }
    },

    summon() {
      this.tone(440, 660, 0.2, "sine", 0.14);
      this.tone(660, 880, 0.24, "triangle", 0.12, 0.06);
      this.tone(990, 1320, 0.3, "sine", 0.1, 0.12);
    },

    terraform(mode = "pillar") {
      if (mode === "quake") {
        this.noise(0.35, 280, 0.28);
        this.tone(120, 42, 0.4, "sawtooth", 0.22);
      } else {
        this.noise(0.18, 420, 0.18);
        this.tone(150, 92, 0.22, "triangle", 0.18);
        this.tone(523.25, 659.25, 0.18, "sine", 0.08, 0.05);
      }
    },

    hitEnemy() {
      this.noise(0.08, 1200, 0.14);
      this.tone(260, 95, 0.1, "square", 0.14);
    },

    hurtLink() {
      this.tone(220, 105, 0.22, "sawtooth", 0.2);
      this.tone(175, 88, 0.25, "square", 0.12, 0.04);
    },

    pickupRupee() {
      this.tone(987.77, 987.77, 0.08, "sine", 0.14);
      this.tone(1318.51, 1318.51, 0.16, "sine", 0.14, 0.07);
    },

    pickupHeart() {
      this.tone(587.33, 880, 0.14, "sine", 0.14);
      this.tone(880, 1174.66, 0.18, "sine", 0.12, 0.08);
    },

    chestFanfare() {
      const notes = [440, 466.16, 493.88, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.tone(n, n, idx === notes.length - 1 ? 0.55 : 0.11, "triangle", 0.16, idx * 0.11);
      });
    },

    dialogueBlip(pitch = 520, step = 0) {
      const mod = 0.95 + Math.sin(step * 1.15) * 0.07;
      this.tone(pitch * mod, pitch * mod * 1.05, 0.042, "sine", 0.045);
    },

    dialogueAdvance() {
      this.tone(660, 880, 0.06, "sine", 0.055);
    },

    ganondorfAppear() {
      this.tone(73.42, 55, 1.3, "sawtooth", 0.22);
      this.tone(110, 82.41, 1.2, "triangle", 0.18, 0.05);
      this.tone(146.83, 138.59, 1.0, "sawtooth", 0.14, 0.12);
      this.noise(0.55, 260, 0.22);
    },

    menuToggle(open) {
      if (open) {
        this.tone(523.25, 659.25, 0.1, "sine", 0.1);
        this.tone(783.99, 1046.5, 0.14, "sine", 0.1, 0.05);
      } else {
        this.tone(783.99, 523.25, 0.12, "sine", 0.09);
      }
    },

    cookingFanfare() {
      const notes = [523.25, 587.33, 659.25, 783.99, 659.25, 1046.5];
      notes.forEach((n, idx) => {
        this.tone(n, n * 1.02, idx === notes.length - 1 ? 0.42 : 0.09, "triangle", 0.16, idx * 0.09);
      });
      this.noise(0.28, 1900, 0.08);
    },

    shrineChime() {
      this.tone(587.33, 587.33, 0.25, "sine", 0.14);
      this.tone(880, 880, 0.28, "sine", 0.13, 0.09);
      this.tone(1174.66, 1174.66, 0.45, "triangle", 0.15, 0.18);
    },

    bowDraw() {
      this.tone(190, 265, 0.08, "triangle", 0.07);
    },

    bowShoot(charged = false) {
      this.tone(charged ? 520 : 410, 145, 0.12, "triangle", 0.14);
      this.noise(0.09, 2600, 0.12);
    },

    ultrahandGrab() {
      this.tone(330, 520, 0.14, "sine", 0.11);
      this.tone(660, 880, 0.11, "triangle", 0.06, 0.04);
    },

    ultrahandFuse() {
      this.tone(440, 880, 0.12, "sine", 0.13);
      this.tone(659.25, 1174.66, 0.18, "triangle", 0.12, 0.06);
      this.noise(0.07, 1800, 0.08);
    },

    recallCast() {
      this.tone(987.77, 659.25, 0.20, "sine", 0.14);
      this.tone(783.99, 523.25, 0.24, "triangle", 0.11, 0.06);
    },

    dispenserGacha() {
      this.tone(523.25, 783.99, 0.14, "triangle", 0.13);
      this.tone(880, 1318.51, 0.22, "sine", 0.12, 0.10);
    }
  };

  window.ZeldaAudio = ZeldaAudio;
})();
