/* ==========================================================================
   Filament Pyrometer — Game Entities (Targets, Particles, Callouts)
   ========================================================================== */

(function (FP) {
  'use strict';

  let nextId = 1;

  class ThermalTarget {
    constructor(opts) {
      this.id = nextId++;
      this.type = opts.type;
      const arch = FP.CONFIG.ARCHETYPES[opts.type];

      this.label = arch.label;
      this.isBonus = Boolean(arch.isBonus);

      // Normalized coordinates inside circular aperture (-0.72..0.72)
      this.x = opts.x;
      this.y = opts.y;
      this.vx = opts.vx || 0;
      this.vy = opts.vy || 0;

      this.radius = opts.radius || arch.baseRadius;
      this.baseTemp = opts.temp;
      this.temp = opts.temp;

      this.pulseAmp = arch.pulseAmp * (opts.pulseScale || 1);
      this.pulseFreq = arch.pulseFreq;
      this.phase = Math.random() * Math.PI * 2;

      this.lifetime = opts.lifetime || arch.lifetime;
      this.age = 0;
      this.spawnScale = 0.01;
      this.resolved = false;
      this.expired = false;
    }

    update(dt) {
      this.age += dt;
      this.spawnScale = Math.min(1, this.spawnScale + dt * 4.5);

      // Move and softly reflect inside the aperture
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const maxR = 0.72 - this.radius * 0.4;
      const dist = Math.hypot(this.x, this.y);
      if (dist > maxR && dist > 0) {
        const nx = this.x / dist;
        const ny = this.y / dist;
        this.x = nx * maxR;
        this.y = ny * maxR;
        const dot = this.vx * nx + this.vy * ny;
        this.vx -= 2 * dot * nx;
        this.vy -= 2 * dot * ny;
      }

      // Sinusoidal temperature modulation for pulsing archetypes
      if (this.pulseAmp > 0) {
        const raw = this.baseTemp + Math.sin(this.age * this.pulseFreq * Math.PI * 2 + this.phase) * this.pulseAmp;
        this.temp = FP.Color.clamp(raw, FP.CONFIG.MIN_TEMP + 40, FP.CONFIG.MAX_TEMP - 60);
      } else {
        this.temp = this.baseTemp;
      }

      if (this.age >= this.lifetime) {
        this.expired = true;
      }
    }

    getRemainingRatio() {
      return FP.Color.clamp(1 - this.age / this.lifetime, 0, 1);
    }
  }

  class Particle {
    constructor(x, y, vx, vy, size, color, life) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.size = size;
      this.color = color;
      this.life = life;
      this.maxLife = life;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.96;
      this.vy *= 0.96;
      this.life -= dt;
    }

    get alpha() {
      return FP.Color.clamp(this.life / this.maxLife, 0, 1);
    }
  }

  class Shockwave {
    constructor(x, y, maxRadius, color, duration) {
      this.x = x;
      this.y = y;
      this.maxRadius = maxRadius;
      this.color = color;
      this.duration = duration || 0.48;
      this.age = 0;
    }

    update(dt) {
      this.age += dt;
    }

    get done() {
      return this.age >= this.duration;
    }

    get progress() {
      return FP.Color.clamp(this.age / this.duration, 0, 1);
    }
  }

  class FloatingText {
    constructor(x, y, text, subtext, color) {
      this.x = x;
      this.y = y;
      this.vy = -46;
      this.text = text;
      this.subtext = subtext || '';
      this.color = color;
      this.age = 0;
      this.duration = 1.15;
    }

    update(dt) {
      this.age += dt;
      this.y += this.vy * dt;
      this.vy *= 0.94;
    }

    get done() {
      return this.age >= this.duration;
    }

    get alpha() {
      const t = this.age / this.duration;
      return t < 0.7 ? 1 : FP.Color.clamp(1 - (t - 0.7) / 0.3, 0, 1);
    }
  }

  FP.Entities = {
    ThermalTarget,
    Particle,
    Shockwave,
    FloatingText,
  };
})((window.FP = window.FP || {}));
