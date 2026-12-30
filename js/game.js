 /* ==========================================================================
   Filament Pyrometer — Core Game Simulation & State Machine
   ========================================================================== */

(function (FP) {
  'use strict';

  const C = FP.CONFIG;

  class Game {
    constructor(audio, onStateChange) {
      this.audio = audio;
      this.onStateChange = onStateChange;

      this.state = C.STATE.TITLE;
      this.aperture = { cx: 480, cy: 320, r: 240 };

      this.score = 0;
      this.bestScore = this._loadBest();
      this.wave = 1;
      this.combo = 1;
      this.maxCombo = 1;
      this.fuses = C.MAX_FUSES;
      this.readings = 0;
      this.waveReadings = 0;
      this.totalErrorK = 0;
      this.lastEndReason = 'FUSES BLOWN';

      this.filamentTemp = C.START_TEMP;
      this.aimX = 0;
      this.aimY = 0;
      this.stress = 0;
      this.burnoutTimer = 0;

      this.targets = [];
      this.particles = [];
      this.shockwaves = [];
      this.floatingTexts = [];
      this.focusedTarget = null;

      this.spawnTimer = 0.6;
      this.waveBannerTimer = 0;
      this.shake = 0;
      this.flashAlpha = 0;
      this.flashColor = '255, 224, 150';

      this._seedTitleShowcase();
    }

    _loadBest() {
      try {
        const raw = localStorage.getItem(C.STORAGE_BEST_KEY);
        const val = parseInt(raw, 10);
        return Number.isFinite(val) && val > 0 ? val : 0;
      } catch (_) {
        return 0;
      }
    }

    _saveBest() {
      try {
        localStorage.setItem(C.STORAGE_BEST_KEY, String(this.bestScore));
      } catch (_) {
        // Storage unavailable
      }
    }

    _seedTitleShowcase() {
      this.targets = [
        new FP.Entities.ThermalTarget({ type: 'crucible', x: -0.34, y: -0.18, temp: 1450, lifetime: 999 }),
        new FP.Entities.ThermalTarget({ type: 'crucible', x: 0.36, y: 0.16, temp: 2350, lifetime: 999 }),
        new FP.Entities.ThermalTarget({ type: 'spark', x: 0.04, y: -0.02, temp: 1850, lifetime: 999 }),
      ];
      this.filamentTemp = 1850;
    }

    setAperture(aperture) {
      this.aperture = aperture;
    }

    startNewGame() {
      this.audio.unlock();
      this.state = C.STATE.PLAYING;
      this.score = 0;
      this.wave = 1;
      this.combo = 1;
      this.maxCombo = 1;
      this.fuses = C.MAX_FUSES;
      this.readings = 0;
      this.waveReadings = 0;
      this.totalErrorK = 0;

      this.filamentTemp = C.START_TEMP;
      this.aimX = 0;
      this.aimY = 0;
      this.stress = 0;
      this.burnoutTimer = 0;

      this.targets = [];
      this.particles = [];
      this.shockwaves = [];
      this.floatingTexts = [];
      this.focusedTarget = null;

      this.spawnTimer = 0.25;
      this.waveBannerTimer = 1.6;
      this.shake = 0;
      this.flashAlpha = 0;

      this._spawnTarget();
      this.onStateChange(this.state);
    }

    togglePause() {
      if (this.state === C.STATE.PLAYING) {
        this.state = C.STATE.PAUSED;
        this.audio.updateHum(this.filamentTemp, false, 0);
        this.onStateChange(this.state);
      } else if (this.state === C.STATE.PAUSED) {
        this.state = C.STATE.PLAYING;
        this.onStateChange(this.state);
      }
    }

    setFilamentTemp(k) {
      if (this.state !== C.STATE.PLAYING || this.burnoutTimer > 0) return;
      const clamped = FP.Color.clamp(k, C.MIN_TEMP, C.MAX_TEMP);
      if (Math.abs(clamped - this.filamentTemp) >= 1) {
        const norm = (clamped - C.MIN_TEMP) / (C.MAX_TEMP - C.MIN_TEMP);
        this.audio.playTick(norm);
      }
      this.filamentTemp = clamped;
    }

    _pickArchetype() {
      const pool = [];
      let total = 0;
      for (const [key, arch] of Object.entries(C.ARCHETYPES)) {
        if (this.wave >= arch.minWave) {
          pool.push({ key, weight: arch.weight });
          total += arch.weight;
        }
      }
      let r = Math.random() * total;
      for (const item of pool) {
        r -= item.weight;
        if (r <= 0) return item.key;
      }
      return 'crucible';
    }

    _spawnTarget() {
      const type = this._pickArchetype();
      const arch = C.ARCHETYPES[type];

      // Choose spawn position avoiding close overlap with existing targets
      let x = 0;
      let y = 0;
      for (let attempt = 0; attempt < 18; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.08 + Math.sqrt(Math.random()) * 0.56;
        x = Math.cos(ang) * rad;
        y = Math.sin(ang) * rad;
        const clear = this.targets.every((t) => Math.hypot(t.x - x, t.y - y) > t.radius + arch.baseRadius + 0.09);
        if (clear) break;
      }

      const speedMult = 1 + (this.wave - 1) * 0.1;
      const dir = Math.random() * Math.PI * 2;
      const vx = Math.cos(dir) * arch.speed * speedMult;
      const vy = Math.sin(dir) * arch.speed * speedMult;

      // Wide exciting temperature distribution with wave escalation
      const minT = C.MIN_TEMP + 120;
      const maxT = Math.min(C.MAX_TEMP - 100, 2350 + this.wave * 175);
      const temp = Math.round((minT + Math.random() * (maxT - minT)) / 10) * 10;

      const lifetime = Math.max(8.5, arch.lifetime - (this.wave - 1) * 0.75);
      const radius = Math.max(0.072, arch.baseRadius - (this.wave - 1) * 0.004);

      this.targets.push(
        new FP.Entities.ThermalTarget({
          type,
          x,
          y,
          vx,
          vy,
          temp,
          lifetime,
          radius,
          pulseScale: 1 + (this.wave - 1) * 0.08,
        })
      );
    }

    _updateFocus() {
      let best = null;
      let bestDist = Infinity;
      for (const t of this.targets) {
        const d = Math.hypot(t.x - this.aimX, t.y - this.aimY);
        const hitR = t.radius * C.AIM_RADIUS_MULT;
        if (d <= hitR && d < bestDist) {
          best = t;
          bestDist = d;
        }
      }
      this.focusedTarget = best;
    }

    attemptLock() {
      if (this.state !== C.STATE.PLAYING) return;
      if (this.burnoutTimer > 0) {
        this.audio.playMiss();
        return;
      }
      this._updateFocus();
      const target = this.focusedTarget;
      if (!target) {
        // Empty click — light feedback only
        this._spawnFloatingText(
          this.aperture.cx + this.aimX * this.aperture.r,
          this.aperture.cy + this.aimY * this.aperture.r - 18,
          'NO TARGET',
          'AIM AT GLOW',
          '#c9b394'
        );
        return;
      }

      const tx = this.aperture.cx + target.x * this.aperture.r;
      const ty = this.aperture.cy + target.y * this.aperture.r;
      const signedErr = Math.round(this.filamentTemp - target.temp);
      const absErr = Math.abs(signedErr);
      const signStr = signedErr >= 0 ? `+${signedErr}` : `${signedErr}`;

      if (absErr <= C.PERFECT_TOL) {
        const pts = (C.SCORE_PERFECT + (target.isBonus ? C.SCORE_PRISM_BONUS : 0)) * this.combo;
        this._recordHit(target, tx, ty, absErr, pts, 'PERFECT!', `${signStr} K · +${pts}`, '#fff3b8', true);
      } else if (absErr <= C.GOOD_TOL) {
        const pts = (C.SCORE_GOOD + (target.isBonus ? Math.round(C.SCORE_PRISM_BONUS * 0.6) : 0)) * this.combo;
        this._recordHit(target, tx, ty, absErr, pts, 'GOOD MATCH', `${signStr} K · +${pts}`, '#ffbe55', false);
      } else if (absErr <= C.OK_TOL) {
        const pts = C.SCORE_OK * Math.max(1, Math.floor(this.combo * 0.5));
        this.combo = 1;
        this._recordHit(target, tx, ty, absErr, pts, 'ROUGH', `${signStr} K · +${pts}`, '#e39a6e', false, true);
      } else {
        // Bad mismatch blows a reading fuse penalty (target remains)
        this.combo = 1;
        this.audio.playMiss();
        this.shake = 7;
        const hint = signedErr < 0 ? 'TOO COLD' : 'TOO HOT';
        this._spawnFloatingText(tx, ty - 22, hint, `${signStr} K`, '#ff7a61');
        this._spawnBurst(tx, ty, '#ff684a', 10);
      }
    }

    _recordHit(target, tx, ty, absErr, pts, label, sub, color, isPerfect, keepComboFlat) {
      target.resolved = true;
      this.score += pts;
      this.readings += 1;
      this.waveReadings += 1;
      this.totalErrorK += absErr;

      if (isPerfect) {
        this.combo = Math.min(C.MAX_COMBO, this.combo + 1);
        this.stress = Math.max(0, this.stress - 0.3);
        this.flashColor = '255, 232, 168';
        this.flashAlpha = 0.16;
        if (target.isBonus && this.fuses < C.MAX_FUSES) {
          this.fuses += 1;
          sub = 'FUSE RESTORED · ' + sub;
        }
        this.audio.playMatch('PERFECT', this.combo);
      } else if (!keepComboFlat) {
        this.audio.playMatch('GOOD', this.combo);
      } else {
        this.audio.playMatch('OK', 1);
      }

      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this._saveBest();
      }

      this.shockwaves.push(new FP.Entities.Shockwave(tx, ty, this.aperture.r * 0.28, color, 0.45));
      this._spawnBurst(tx, ty, FP.Color.kelvinToCSS(target.temp), isPerfect ? 22 : 12);
      this._spawnFloatingText(tx, ty - 16, label, sub, color);

      if (this.waveReadings >= C.READINGS_PER_WAVE) {
        this.wave += 1;
        this.waveReadings = 0;
        this.waveBannerTimer = 1.6;
        this.audio.playWaveUp();
      }
    }

    _blowFuse(reason, x, y) {
      this.fuses -= 1;
      this.combo = 1;
      this.shake = 12;
      this.flashColor = '226, 80, 59';
      this.flashAlpha = 0.24;
      this.audio.playMiss();

      if (x !== undefined && y !== undefined) {
        this._spawnFloatingText(x, y - 16, 'FUSE BLOWN', reason, '#ff8066');
        this._spawnBurst(x, y, '#ff5938', 18);
      }

      if (this.fuses <= 0) {
        this.fuses = 0;
        this.lastEndReason = reason;
        this.state = C.STATE.GAME_OVER;
        this.audio.updateHum(this.filamentTemp, false, 0);
        this.onStateChange(this.state);
      }
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 45 + Math.random() * 145;
        this.particles.push(
          new FP.Entities.Particle(
            x,
            y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            1.6 + Math.random() * 2.8,
            color,
            0.35 + Math.random() * 0.45
          )
        );
      }
    }

    _spawnFloatingText(x, y, text, subtext, color) {
      this.floatingTexts.push(new FP.Entities.FloatingText(x, y, text, subtext, color));
    }

    update(dt, inputState) {
      // Visual decay always smooth
      this.shake = Math.max(0, this.shake - dt * 28);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.85);
      if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);

      // Update FX
      for (let i = this.particles.length - 1; i >= 0; i--) {
        this.particles[i].update(dt);
        if (this.particles[i].life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        this.shockwaves[i].update(dt);
        if (this.shockwaves[i].done) this.shockwaves.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        this.floatingTexts[i].update(dt);
        if (this.floatingTexts[i].done) this.floatingTexts.splice(i, 1);
      }

      if (this.state === C.STATE.TITLE) {
        // Gentle idle showcase breathing
        for (const t of this.targets) {
          t.spawnScale = Math.min(1, t.spawnScale + dt * 2.5);
          t.phase += dt;
        }
        const now = performance.now() * 0.001;
        this.filamentTemp = 1850 + Math.sin(now * 0.9) * 580;
        this.aimX = Math.sin(now * 0.55) * 0.24;
        this.aimY = Math.cos(now * 0.42) * 0.14;
        this.focusedTarget = null;
        return;
      }

      if (this.state !== C.STATE.PLAYING) return;

      // Aiming (pointer or keyboard)
      if (inputState.pointerActive) {
        const lerp = Math.min(1, dt * 18);
        this.aimX += (inputState.pointerNorm.x - this.aimX) * lerp;
        this.aimY += (inputState.pointerNorm.y - this.aimY) * lerp;
      } else if (inputState.aimX !== 0 || inputState.aimY !== 0) {
        const spd = inputState.fine ? C.AIM_SPEED_KEY * 0.4 : C.AIM_SPEED_KEY;
        this.aimX += inputState.aimX * spd * dt;
        this.aimY += inputState.aimY * spd * dt;
        const d = Math.hypot(this.aimX, this.aimY);
        if (d > 0.85) {
          this.aimX = (this.aimX / d) * 0.85;
          this.aimY = (this.aimY / d) * 0.85;
        }
      }

      // Burnout cooldown or active filament tuning
      if (this.burnoutTimer > 0) {
        this.burnoutTimer = Math.max(0, this.burnoutTimer - dt);
        this.stress = Math.max(0, this.stress - dt * 0.45);
        this.filamentTemp = Math.max(C.MIN_TEMP, this.filamentTemp - dt * 520);
      } else {
        if (inputState.tempDir !== 0) {
          const speed = inputState.fine ? C.TUNE_SPEED_KEY * C.TUNE_FINE_MULT : C.TUNE_SPEED_KEY;
          this.setFilamentTemp(this.filamentTemp + inputState.tempDir * speed * dt);
        }
        if (inputState.wheel !== 0) {
          this.setFilamentTemp(this.filamentTemp + inputState.wheel);
        }

        // Thermal stress builds near maximum current
        if (this.filamentTemp >= C.STRESS_THRESHOLD) {
          const ratio = (this.filamentTemp - C.STRESS_THRESHOLD) / (C.MAX_TEMP - C.STRESS_THRESHOLD);
          this.stress = Math.min(1, this.stress + (0.2 + ratio * C.STRESS_RISE_RATE) * dt);
          if (this.stress >= 1) {
            this.burnoutTimer = C.BURNOUT_COOLDOWN;
            this.audio.playBurnout();
            this._blowFuse(
              'FILAMENT BURNOUT',
              this.aperture.cx + this.aimX * this.aperture.r,
              this.aperture.cy + this.aimY * this.aperture.r
            );
          }
        } else {
          this.stress = Math.max(0, this.stress - C.STRESS_COOL_RATE * dt);
        }
      }

      // Update active thermal targets
      for (let i = this.targets.length - 1; i >= 0; i--) {
        const t = this.targets[i];
        t.update(dt);
        if (t.resolved) {
          this.targets.splice(i, 1);
        } else if (t.expired) {
          const tx = this.aperture.cx + t.x * this.aperture.r;
          const ty = this.aperture.cy + t.y * this.aperture.r;
          this.targets.splice(i, 1);
          if (!t.isBonus) {
            this._blowFuse('TARGET LOST', tx, ty);
          }
        }
      }

      // Spawner scales with wave
      const maxTargets = Math.min(4, 1 + Math.floor((this.wave + 1) * 0.55));
      this.spawnTimer -= dt;
      if (this.targets.length === 0 || (this.spawnTimer <= 0 && this.targets.length < maxTargets)) {
        this._spawnTarget();
        this.spawnTimer = Math.max(1.8, 3.8 - this.wave * 0.24);
      }

      this._updateFocus();

      // Update continuous filament hum pitched to temperature & match closeness
      const closeness = this.focusedTarget
        ? FP.Color.clamp(1 - Math.abs(this.filamentTemp - this.focusedTarget.temp) / 360, 0, 1)
        : 0;
      this.audio.updateHum(this.filamentTemp, this.burnoutTimer <= 0, closeness);
    }

    getSummary() {
      return {
        score: this.score,
        bestScore: this.bestScore,
        wave: this.wave,
        combo: this.combo,
        maxCombo: this.maxCombo,
        fuses: this.fuses,
        readings: this.readings,
        avgError: this.readings > 0 ? `${Math.round(this.totalErrorK / this.readings)} K` : '—',
        endReason: this.lastEndReason,
      };
    }
  }

  FP.Game = Game;
})((window.FP = window.FP || {}));
