/* ==========================================================================
   Filament Pyrometer — Procedural Web Audio Synthesizer
   ========================================================================== */

(function (FP) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.unlocked = false;

      // Continuous filament hum nodes
      this.humOsc = null;
      this.humSub = null;
      this.humGain = null;
      this.humFilter = null;
      this.lastTickAt = 0;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.humOsc = this.ctx.createOscillator();
        this.humSub = this.ctx.createOscillator();
        this.humFilter = this.ctx.createBiquadFilter();
        this.humGain = this.ctx.createGain();

        this.humOsc.type = 'sawtooth';
        this.humSub.type = 'sine';
        this.humOsc.frequency.value = 110;
        this.humSub.frequency.value = 55;

        this.humFilter.type = 'lowpass';
        this.humFilter.frequency.value = 220;
        this.humFilter.Q.value = 1.6;

        this.humGain.gain.value = 0.0;

        this.humOsc.connect(this.humFilter);
        this.humSub.connect(this.humFilter);
        this.humFilter.connect(this.humGain);
        this.humGain.connect(this.ctx.destination);

        this.humOsc.start();
        this.humSub.start();
        this.unlocked = true;
      } catch (_) {
        this.ctx = null;
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.humGain && this.ctx) {
        this.humGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    updateHum(filamentTemp, isPlaying, matchCloseness) {
      if (!this.ctx || !this.humGain) return;
      const now = this.ctx.currentTime;
      if (this.muted || !isPlaying) {
        this.humGain.gain.setTargetAtTime(0, now, 0.08);
        return;
      }

      const norm =
        (filamentTemp - FP.CONFIG.MIN_TEMP) /
        (FP.CONFIG.MAX_TEMP - FP.CONFIG.MIN_TEMP);
      const baseFreq = 62 + norm * 165;
      this.humOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.humSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      this.humFilter.frequency.setTargetAtTime(160 + norm * 420 + matchCloseness * 260, now, 0.06);
      const vol = 0.012 + norm * 0.02 + matchCloseness * 0.016;
      this.humGain.gain.setTargetAtTime(vol, now, 0.06);
    }

    playTick(normTemp) {
      if (this.muted || !this.ctx) return;
      const nowMs = performance.now();
      if (nowMs - this.lastTickAt < 38) return;
      this.lastTickAt = nowMs;

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + normTemp * 540, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.022);
      gain.gain.setValueAtTime(0.032, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.028);
    }

    playMatch(tier, combo) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const semitoneBoost = Math.min(combo - 1, 7) * 2;
      const base = (tier === 'PERFECT' ? 523.25 : tier === 'GOOD' ? 440 : 349.23) *
        Math.pow(2, semitoneBoost / 12);

      const notes = tier === 'PERFECT' ? [1, 1.25, 1.5] : tier === 'GOOD' ? [1, 1.25] : [1];
      notes.forEach((mult, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        const start = t + idx * 0.042;
        osc.frequency.setValueAtTime(base * mult, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.11 / (idx + 1), start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
      });
    }

    playMiss() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(72, t + 0.24);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    }

    playBurnout() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.45);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(340, t + 0.42);
      filter.Q.value = 1.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(t);
    }

    playWaveUp() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = t + i * 0.065;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.075, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.34);
      });
    }
  }

  FP.SoundEngine = SoundEngine;
})((window.FP = window.FP || {}));
