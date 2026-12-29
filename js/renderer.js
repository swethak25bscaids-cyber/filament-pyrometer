/* ==========================================================================
   Filament Pyrometer — HTML5 Canvas Renderer
   ========================================================================== */

(function (FP) {
  'use strict';

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 960;
      this.height = 640;
      this.dpr = 1;
      this.aperture = { cx: 480, cy: 320, r: 240 };

      // Ambient floating dust motes inside the optical tube
      this.motes = [];
      for (let i = 0; i < 28; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * 0.92;
        this.motes.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          size: 0.8 + Math.random() * 1.9,
          speed: 0.015 + Math.random() * 0.035,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.1 + Math.random() * 0.25,
        });
      }
    }

    resize(cssWidth, cssHeight) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.width = Math.max(320, Math.floor(cssWidth));
      this.height = Math.max(240, Math.floor(cssHeight));

      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const minDim = Math.min(this.width, this.height);
      this.aperture = {
        cx: this.width * 0.5,
        cy: this.height * 0.5,
        r: Math.max(100, minDim * 0.43),
      };
      return this.aperture;
    }

    render(game, timeSec) {
      const ctx = this.ctx;
      const { width: w, height: h } = this;
      const { cx, cy, r } = this.aperture;

      ctx.save();
      // Subtle screen shake on miss or burnout
      if (game.shake > 0.1) {
        const sx = (Math.random() * 2 - 1) * game.shake;
        const sy = (Math.random() * 2 - 1) * game.shake;
        ctx.translate(sx, sy);
      }

      // 1. Outer instrument housing background
      this._drawBackdrop(ctx, w, h, cx, cy, r);

      // 2. Clipped interior of the circular optical lens
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      this._drawLensInterior(ctx, cx, cy, r, game, timeSec);
      this._drawAmbientMotes(ctx, cx, cy, r, timeSec);
      this._drawTargets(ctx, cx, cy, r, game, timeSec);
      this._drawShockwaves(ctx, game);
      this._drawParticles(ctx, game);

      // Optical reticle & disappearing tungsten filament at aim position
      this._drawReticleAndFilament(ctx, cx, cy, r, game, timeSec);

      // Glass reflection + subtle interior vignette
      this._drawLensGlassOverlay(ctx, cx, cy, r, game);

      // Floating feedback callouts
      this._drawFloatingTexts(ctx, game);

      ctx.restore();

      // 3. Machined brass bezel and degree tick markings
      this._drawBrassBezel(ctx, cx, cy, r, game);

      // 4. Side vernier indicator ticks inside housing (desktop width)
      if (w >= 620) {
        this._drawSideScales(ctx, cx, cy, r, game);
      }

      // 5. Wave banner toast
      if (game.waveBannerTimer > 0) {
        this._drawWaveBanner(ctx, cx, cy, r, game);
      }

      // 6. Subtle flash overlay on perfect match or fuse blow
      if (game.flashAlpha > 0.005) {
        ctx.fillStyle = `rgba(${game.flashColor}, ${game.flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
    }

    _drawBackdrop(ctx, w, h, cx, cy, r) {
      const bg = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#1e1710');
      bg.addColorStop(0.55, '#0e0b08');
      bg.addColorStop(1, '#050403');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Faint concentric engineering grid rings in outer housing
      ctx.strokeStyle = 'rgba(214, 168, 96, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + 42 + i * 38, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _drawLensInterior(ctx, cx, cy, r, game, timeSec) {
      // Base furnace cavity glow
      const glowPulse = 0.04 + Math.sin(timeSec * 1.4) * 0.015;
      const cav = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      cav.addColorStop(0, `rgba(62, 34, 14, ${0.42 + glowPulse})`);
      cav.addColorStop(0.65, 'rgba(22, 14, 9, 0.94)');
      cav.addColorStop(1, '#070504');
      ctx.fillStyle = cav;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Subtle crosshair optical grid
      ctx.strokeStyle = 'rgba(220, 178, 108, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();

      for (const frac of [0.33, 0.66]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Faint degree notches around inner rim
      ctx.strokeStyle = 'rgba(230, 190, 122, 0.16)';
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const inner = i % 3 === 0 ? r * 0.9 : r * 0.94;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }

      // Burnout warning tint
      if (game.burnoutTimer > 0) {
        const b = Math.min(0.28, game.burnoutTimer * 0.15);
        ctx.fillStyle = `rgba(220, 56, 30, ${b.toFixed(3)})`;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    }

    _drawAmbientMotes(ctx, cx, cy, r, timeSec) {
      for (const m of this.motes) {
        const mx = cx + (m.x + Math.sin(timeSec * m.speed * 4 + m.phase) * 0.04) * r;
        const my = cy + (m.y + Math.cos(timeSec * m.speed * 3 + m.phase) * 0.04) * r;
        ctx.fillStyle = `rgba(255, 200, 120, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawTargets(ctx, cx, cy, r, game, timeSec) {
      const aimTarget = game.focusedTarget;

      for (const t of game.targets) {
        const tx = cx + t.x * r;
        const ty = cy + t.y * r;
        const tr = t.radius * r * t.spawnScale;
        const rgb = FP.Color.kelvinToRGB(t.temp);
        const lum = FP.Color.kelvinLuminance(t.temp);
        const rem = t.getRemainingRatio();
        const isFocused = aimTarget && aimTarget.id === t.id;

        // Ambient radiant halo
        const halo = ctx.createRadialGradient(tx, ty, tr * 0.25, tx, ty, tr * 2.15);
        halo.addColorStop(0, FP.Color.rgbString(rgb, 0.45 * lum));
        halo.addColorStop(0.5, FP.Color.rgbString(rgb, 0.14 * lum));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(tx, ty, tr * 2.15, 0, Math.PI * 2);
        ctx.fill();

        // Main incandescent target disk (uniform core so filament comparison is crystal clear)
        const coreGrad = ctx.createRadialGradient(
          tx - tr * 0.12,
          ty - tr * 0.12,
          tr * 0.1,
          tx,
          ty,
          tr
        );
        const coreColor = FP.Color.rgbString(rgb, 1);
        const rimColor = FP.Color.rgbString({
          r: Math.max(0, rgb.r - 36),
          g: Math.max(0, rgb.g - 32),
          b: Math.max(0, rgb.b - 28),
        }, 0.96);
        coreGrad.addColorStop(0, coreColor);
        coreGrad.addColorStop(0.82, coreColor);
        coreGrad.addColorStop(1, rimColor);

        ctx.save();
        if (t.isBonus) {
          // Diamond-rounded octagon silhouette for Flux Prism bonus target
          ctx.beginPath();
          const sides = 6;
          for (let i = 0; i < sides; i++) {
            const ang = timeSec * 0.7 + (i / sides) * Math.PI * 2;
            const px = tx + Math.cos(ang) * tr * 1.04;
            const py = ty + Math.sin(ang) * tr * 1.04;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = coreGrad;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(255, 240, 190, 0.75)';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(tx, ty, tr, 0, Math.PI * 2);
          ctx.fillStyle = coreGrad;
          ctx.fill();
        }
        ctx.restore();

        // Subtle heat-stability arc around the target
        const urgent = rem < 0.28;
        const arcColor = urgent
          ? `rgba(255, 76, 52, ${0.65 + Math.sin(timeSec * 16) * 0.25})`
          : isFocused
          ? 'rgba(255, 232, 168, 0.85)'
          : 'rgba(220, 180, 110, 0.42)';
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = isFocused ? 3 : 2;
        ctx.beginPath();
        ctx.arc(tx, ty, tr + 6, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * rem);
        ctx.stroke();

        // Pulsing indicator ring for oscillating reactor targets
        if (t.pulseAmp > 0 && !t.isBonus) {
          const waveR = tr + 11 + Math.sin(timeSec * 6 + t.phase) * 3;
          ctx.strokeStyle = 'rgba(255, 224, 150, 0.25)';
          ctx.setLineDash([4, 6]);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(tx, ty, waveR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    _drawReticleAndFilament(ctx, cx, cy, r, game, timeSec) {
      const rx = cx + game.aimX * r;
      const ry = cy + game.aimY * r;
      const retR = Math.max(24, r * 0.135);
      const filTemp = game.filamentTemp;
      const filRGB = FP.Color.kelvinToRGB(filTemp);

      const focused = game.focusedTarget;
      const diff = focused ? Math.abs(filTemp - focused.temp) : 999;
      const inPerfect = focused && diff <= FP.CONFIG.PERFECT_TOL;
      const inGood = focused && diff <= FP.CONFIG.GOOD_TOL;

      // Subtle glowing guide line connecting lens center to reticle when aiming far
      if (Math.hypot(game.aimX, game.aimY) > 0.08) {
        ctx.strokeStyle = 'rgba(230, 190, 122, 0.14)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Outer precision reticle ring
      const ringColor = game.burnoutTimer > 0
        ? 'rgba(255, 86, 56, 0.78)'
        : inPerfect
        ? `rgba(255, 240, 178, ${0.88 + Math.sin(timeSec * 14) * 0.12})`
        : inGood
        ? 'rgba(255, 198, 92, 0.78)'
        : 'rgba(230, 190, 122, 0.5)';

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = inPerfect ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, retR, 0, Math.PI * 2);
      ctx.stroke();

      // Harmonic lock corner arcs when aligned closely
      if (inGood) {
        const lockGap = inPerfect ? 0.35 : 0.6;
        ctx.strokeStyle = inPerfect ? '#fff3c4' : '#ffb84d';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const base = i * Math.PI * 0.5;
          ctx.beginPath();
          ctx.arc(rx, ry, retR + 8, base - (0.5 - lockGap * 0.5), base + (0.5 - lockGap * 0.5));
          ctx.stroke();
        }
      }

      // Reticle cross ticks
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(rx + Math.cos(a) * (retR - 5), ry + Math.sin(a) * (retR - 5));
        ctx.lineTo(rx + Math.cos(a) * (retR + 6), ry + Math.sin(a) * (retR + 6));
        ctx.stroke();
      }

      // The Disappearing Tungsten Filament Arch!
      // When colder than the target, it naturally silhouettes darker/redder;
      // when hotter, it glows brighter/whiter; when equal, it vanishes seamlessly.
      const span = retR * 0.92;
      const archLift = retR * 0.58;

      ctx.save();
      ctx.lineCap = 'round';

      // Delicate lead-in wire shadow (only faintly visible if burnout inactive)
      const glowStrength = game.burnoutTimer > 0 ? 0 : FP.Color.kelvinLuminance(filTemp);
      if (glowStrength > 0.2 && (!focused || diff > FP.CONFIG.PERFECT_TOL * 0.9)) {
        const contrastAlpha = focused
          ? FP.Color.clamp((diff - 18) / 220, 0, 0.32)
          : 0.28;
        ctx.strokeStyle = FP.Color.rgbString(filRGB, contrastAlpha);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(rx - span, ry + retR * 0.34);
        ctx.quadraticCurveTo(rx, ry - archLift, rx + span, ry + retR * 0.34);
        ctx.stroke();
      }

      // Core tungsten wire
      const wireColor = game.burnoutTimer > 0
        ? 'rgba(55, 32, 26, 0.92)'
        : FP.Color.rgbString(filRGB, 1);

      ctx.strokeStyle = wireColor;
      ctx.lineWidth = inPerfect ? 4.2 : 4.6;
      ctx.beginPath();
      ctx.moveTo(rx - span, ry + retR * 0.34);
      ctx.quadraticCurveTo(rx, ry - archLift, rx + span, ry + retR * 0.34);
      ctx.stroke();

      // Tiny filament mounting posts
      ctx.fillStyle = '#3a2c1c';
      ctx.strokeStyle = 'rgba(230, 190, 122, 0.55)';
      ctx.lineWidth = 1;
      for (const sx of [-span, span]) {
        ctx.beginPath();
        ctx.arc(rx + sx, ry + retR * 0.34, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Crisp miniature temperature tag just below reticle
      if (game.state === FP.CONFIG.STATE.PLAYING) {
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        const tagText = game.burnoutTimer > 0
          ? `COOLING ${game.burnoutTimer.toFixed(1)}s`
          : `${Math.round(filTemp)} K`;
        ctx.fillStyle = game.burnoutTimer > 0
          ? '#ff8e78'
          : inPerfect
          ? '#fff3c4'
          : 'rgba(244, 234, 216, 0.85)';
        ctx.fillText(tagText, rx, ry + retR + 20);
      }
    }

    _drawShockwaves(ctx, game) {
      for (const sw of game.shockwaves) {
        const p = sw.progress;
        const rad = 10 + p * sw.maxRadius;
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = 4 * (1 - p) + 0.8;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    _drawParticles(ctx, game) {
      for (const pt of game.particles) {
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _drawFloatingTexts(ctx, game) {
      ctx.textAlign = 'center';
      for (const ft of game.floatingTexts) {
        ctx.globalAlpha = ft.alpha;
        ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#090705';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);

        if (ft.subtext) {
          ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.fillStyle = '#e8dcc8';
          ctx.fillText(ft.subtext, ft.x, ft.y + 15);
        }
      }
      ctx.globalAlpha = 1;
    }

    _drawLensGlassOverlay(ctx, cx, cy, r, game) {
      // Soft edge vignette inside eyepiece
      const vig = ctx.createRadialGradient(cx, cy, r * 0.68, cx, cy, r);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Curved glass sheen highlight
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 0.32, r * 0.78, Math.PI * 1.12, Math.PI * 1.56);
      ctx.strokeStyle = 'rgba(255, 244, 220, 0.08)';
      ctx.lineWidth = Math.max(6, r * 0.055);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // Slight overheat rim pulse
      if (game.stress > 0.25) {
        const s = (game.stress - 0.25) / 0.75;
        ctx.strokeStyle = `rgba(255, 92, 42, ${(s * 0.55).toFixed(3)})`;
        ctx.lineWidth = 10 + s * 10;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _drawBrassBezel(ctx, cx, cy, r) {
      // Outer metallic brass ring
      const bezelW = Math.max(12, r * 0.07);
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, '#f0d08a');
      grad.addColorStop(0.28, '#9e7238');
      grad.addColorStop(0.55, '#4c3416');
      grad.addColorStop(0.78, '#c69952');
      grad.addColorStop(1, '#5d411c');

      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = bezelW;
      ctx.beginPath();
      ctx.arc(cx, cy, r + bezelW * 0.45, 0, Math.PI * 2);
      ctx.stroke();

      // Fine inner rim highlight
      ctx.strokeStyle = 'rgba(255, 236, 186, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
      ctx.stroke();

      // Outer shadow groove
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + bezelW * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawSideScales(ctx, cx, cy, r, game) {
      // Left-side miniature blackbody thermometer bar showing filament Kelvin
      const barH = r * 1.15;
      const barW = 10;
      const bx = cx - r - 48;
      const by = cy - barH * 0.5;
      if (bx < 22) return;

      const grad = ctx.createLinearGradient(bx, by + barH, bx, by);
      grad.addColorStop(0, '#3d0600');
      grad.addColorStop(0.28, '#c93806');
      grad.addColorStop(0.6, '#ff9d2e');
      grad.addColorStop(0.85, '#ffe5a4');
      grad.addColorStop(1, '#ffffff');

      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, barW, barH);
      ctx.strokeStyle = 'rgba(230, 190, 122, 0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, barW, barH);

      const norm =
        (game.filamentTemp - FP.CONFIG.MIN_TEMP) /
        (FP.CONFIG.MAX_TEMP - FP.CONFIG.MIN_TEMP);
      const markerY = by + barH * (1 - norm);

      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.moveTo(bx + barW + 3, markerY);
      ctx.lineTo(bx + barW + 10, markerY - 5);
      ctx.lineTo(bx + barW + 10, markerY + 5);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = 'rgba(200, 180, 148, 0.72)';
      ctx.textAlign = 'center';
      ctx.fillText('3200', bx + barW * 0.5, by - 7);
      ctx.fillText('800K', bx + barW * 0.5, by + barH + 14);
      ctx.restore();
    }

    _drawWaveBanner(ctx, cx, cy, r, game) {
      const a = Math.min(1, game.waveBannerTimer * 2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12, 9, 6, 0.72)';
      const bw = 180;
      const bh = 36;
      ctx.fillRect(cx - bw * 0.5, cy - r * 0.72 - bh * 0.5, bw, bh);
      ctx.strokeStyle = 'rgba(230, 190, 122, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - bw * 0.5, cy - r * 0.72 - bh * 0.5, bw, bh);
      ctx.fillStyle = '#ffe5a4';
      ctx.fillText(`WAVE ${String(game.wave).padStart(2, '0')}`, cx, cy - r * 0.72 + 6);
      ctx.restore();
    }
  }

  FP.Renderer = Renderer;
})((window.FP = window.FP || {}));
