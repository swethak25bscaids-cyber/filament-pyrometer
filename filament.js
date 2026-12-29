/* ==========================================================================
   Filament Pyrometer — Dedicated Dual-State Filament System (AMBER / CYAN)
   ========================================================================== */

(function (FP) {
  'use strict';

  const C = FP.CONFIG;

  class FilamentSystem {
    constructor(initialTemp, initialState) {
      this.state = initialState === 'cyan' ? 'cyan' : 'amber';
      this.colorMix = this.state === 'cyan' ? 1 : 0; // smoothly blended 0 (amber) -> 1 (cyan)
      this.targetMix = this.colorMix;

      this.temp = FP.Color.clamp(initialTemp || C.START_TEMP, C.MIN_TEMP, C.MAX_TEMP);
      this.displayTemp = this.temp; // smoothly interpolated visual temperature
      this.stress = 0;
      this.burnoutTimer = 0;

      // Transition feedback timers
      this.transitionSpeed = 7.5; // smooth ~0.18s visual colour sweep
      this.transitionFlash = 0;   // 0..1 burst when switching states
      this.switchCount = 0;
      this.lastZoneId = FP.Color.getKelvinZone(this.temp).id;
    }

    reset(temp, state) {
      this.state = state === 'cyan' ? 'cyan' : 'amber';
      this.targetMix = this.state === 'cyan' ? 1 : 0;
      this.colorMix = this.targetMix;
      this.temp = FP.Color.clamp(temp || C.START_TEMP, C.MIN_TEMP, C.MAX_TEMP);
      this.displayTemp = this.temp;
      this.stress = 0;
      this.burnoutTimer = 0;
      this.transitionFlash = 0;
      this.lastZoneId = FP.Color.getKelvinZone(this.temp).id;
    }

    /**
     * Switch logical state immediately (zero input lag for arcade scoring)
     * while visually blending colorMix smoothly between Amber (0) and Cyan (1).
     */
    setState(nextState) {
      const normalized = nextState === 'cyan' ? 'cyan' : 'amber';
      if (normalized === this.state) return false;
      this.state = normalized;
      this.targetMix = normalized === 'cyan' ? 1 : 0;
      this.transitionFlash = 1.0;
      this.switchCount += 1;
      return true;
    }

    toggleState() {
      return this.setState(this.state === 'amber' ? 'cyan' : 'amber');
    }

    /**
     * Evaluate whether this filament's state matches a target's indicator.
     */
    matchesTarget(target) {
      if (!target) return false;
      return this.state === target.spectrum;
    }

    getSpectrumMeta() {
      return C.SPECTRA[this.state] || C.SPECTRA.amber;
    }

    getBlendedRGB() {
      return FP.Color.kelvinToBlendedRGB(this.displayTemp, this.colorMix);
    }

    getBlendedAccentRGB() {
      // Accent glow smoothly transitioning #ffae3c (amber) <-> #4de4ff (cyan)
      const t = this.colorMix;
      return {
        r: Math.round(255 + (77 - 255) * t),
        g: Math.round(174 + (228 - 174) * t),
        b: Math.round(60 + (255 - 60) * t),
      };
    }

    getBlendedAccentCSS(alpha) {
      return FP.Color.rgbString(this.getBlendedAccentRGB(), alpha);
    }

    update(dt) {
      // Smooth exponential-ease interpolation between Amber (0) and Cyan (1)
      const delta = this.targetMix - this.colorMix;
      if (Math.abs(delta) < 0.002) {
        this.colorMix = this.targetMix;
      } else {
        const step = 1 - Math.exp(-this.transitionSpeed * dt);
        this.colorMix += delta * step;
      }

      // Smooth exponential-ease interpolation for visual filament temperature
      const tDelta = this.temp - this.displayTemp;
      if (Math.abs(tDelta) < 0.5) {
        this.displayTemp = this.temp;
      } else {
        this.displayTemp += tDelta * (1 - Math.exp(-16 * dt));
      }

      if (this.transitionFlash > 0) {
        this.transitionFlash = Math.max(0, this.transitionFlash - dt * 2.8);
      }
    }

    getTransitionProgress() {
      return 1 - Math.abs(this.targetMix - this.colorMix);
    }
  }

  FP.FilamentSystem = FilamentSystem;
})((window.FP = window.FP || {}));
