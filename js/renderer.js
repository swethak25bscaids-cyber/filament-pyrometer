/* ==========================================================================
   Filament Pyrometer — Futuristic Vacuum Tube Laboratory Canvas Renderer
   ========================================================================== */

(function (FP) {
  'use strict';

  const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 960;
      this.height = 640;
      this.dpr = 1;
      this.aperture = { cx: 480, cy: 320, r: 240 };

      // Ambient floating dust motes inside the optical lens
      this.motes = [];
      for (let i = 0; i < 32; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * 0.92;
        this.motes.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          size: 0.7 + Math.random() * 1.8,
          speed: 0.015 + Math.random() * 0.035,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.09 + Math.random() * 0.24,
        });
      }

      // Rising ionization sparks inside the left/right vacuum tube chambers
      this.tubeSparks = [];
      for (let i = 0; i < 24; i++) {
        this.tubeSparks.push({
          side: i % 2 === 0 ? -1 : 1,
          u: (Math.random() - 0.5) * 0.65,
          v: Math.random(),
          speed: 0.14 + Math.random() * 0.26,
          size: 1 + Math.random() * 1.7,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Ambient background laboratory particles
      this.labDust = [];
      for (let i = 0; i < 26; i++) {
        this.labDust.push({
          x: Math.random(),
          y: Math.random(),
          size: 0.8 + Math.random() * 1.4,
          drift: 0.004 + Math.random() * 0.01,
          phase: Math.random() * Math.PI * 2,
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
      // Leave generous flanking room for vacuum tube chambers on wide viewports
      const maxByWidth = this.width >= 860 ? this.width * 0.26 : this.width * 0.42;
      const r = Math.max(96, Math.min(minDim * 0.415, maxByWidth));

      this.aperture = {
        cx: this.width * 0.5,
        cy: this.height * 0.5,
        r,
      };
      return this.aperture;
    }

    render(game, timeSec) {
      const ctx = this.ctx;
      const { width: w, height: h } = this;
      const { cx, cy, r } = this.aperture;
      const filRGB = FP.Color.kelvinToRGB(game.filamentTemp);
      const zone = FP.Color.getKelvinZone(game.filamentTemp);

      ctx.save();
      // Subtle screen shake on miss or burnout
      if (game.shake > 0.1) {
        const sx = (Math.random() * 2 - 1) * game.shake;
        const sy = (Math.random() * 2 - 1) * game.shake;
        ctx.translate(sx, sy);
      }

      // 1. Atmospheric dark vacuum laboratory wall, conduits & bulkheads
      this._drawLabEnvironment(ctx, w, h, cx, cy, r, filRGB, zone, game, timeSec);

      // 2. Industrial side rack panels & twin glowing tungsten vacuum tube chambers
      if (w >= 860) {
        this._drawSideRacks(ctx, w, h, cx, cy, r, game, filRGB, zone, timeSec);
      } else if (w >= 620) {
        this._drawCompactTubes(ctx, w, h, cx, cy, r, game, filRGB, zone, timeSec);
      }

      // 3. Heavy optical pyrometer mounting collar & Kelvin Zone radial arc
      this._drawHousingMount(ctx, cx, cy, r, game, zone);

      // 4. Clipped interior of the circular optical lens
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      this._drawLensInterior(ctx, cx, cy, r, game, zone, timeSec);
      this._drawAmbientMotes(ctx, cx, cy, r, timeSec);
      this._drawTargets(ctx, cx, cy, r, game, timeSec);
      this._drawShockwaves(ctx, game);
      this._drawParticles(ctx, game);
      this._drawReticleAndFilament(ctx, cx, cy, r, game, timeSec);
      this._drawLensGlassOverlay(ctx, cx, cy, r, game);
      this._drawFloatingTexts(ctx, game);

      ctx.restore();

      // 5. Machined titanium-brass bezel + Kelvin zone outer ticks
      this._drawBrassBezel(ctx, cx, cy, r, game, zone);

      // 6. Wave banner toast
      if (game.waveBannerTimer > 0) {
        this._drawWaveBanner(ctx, cx, cy, r, game, zone);
      }

      // 7. Subtle flash overlay on perfect match or fuse blow
      if (game.flashAlpha > 0.005) {
        ctx.fillStyle = `rgba(${game.flashColor}, ${game.flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       1. Atmospheric Dark Vacuum Laboratory Backdrop
       ---------------------------------------------------------------------- */
    _drawLabEnvironment(ctx, w, h, cx, cy, r, filRGB, zone, game, timeSec) {
      // Base dark obsidian steel chamber gradient
      const bg = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#181c23');
      bg.addColorStop(0.45, '#0e1116');
      bg.addColorStop(1, '#06070a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Cool overhead cryo-lab sodium/cyan light wash
      const topLight = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      topLight.addColorStop(0, 'rgba(98, 178, 224, 0.09)');
      topLight.addColorStop(1, 'rgba(98, 178, 224, 0)');
      ctx.fillStyle = topLight;
      ctx.fillRect(0, 0, w, h * 0.36);

      // Dynamic filament bounce light radiating into the laboratory chamber
      const bounceAlpha = game.burnoutTimer > 0 ? 0.04 : 0.075 + FP.Color.kelvinLuminance(game.filamentTemp) * 0.08;
      const warmGlow = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 2.4);
      warmGlow.addColorStop(0, FP.Color.rgbString(filRGB, bounceAlpha));
      warmGlow.addColorStop(0.55, FP.Color.rgbString(filRGB, bounceAlpha * 0.28));
      warmGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = warmGlow;
      ctx.fillRect(0, 0, w, h);

      // Industrial vertical bulkhead panel seams
      ctx.strokeStyle = 'rgba(130, 155, 185, 0.065)';
      ctx.lineWidth = 1;
      const seamStep = Math.max(72, Math.floor(w / 14));
      for (let x = seamStep; x < w; x += seamStep) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      // Subtle horizontal gantry ribs
      for (const frac of [0.16, 0.84]) {
        const y = Math.floor(h * frac) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Faint caution chevron rails along top & bottom chamber margins
      this._drawHazardRail(ctx, 0, 0, w, 6, 'rgba(224, 156, 52, 0.22)');
      this._drawHazardRail(ctx, 0, h - 6, w, 6, 'rgba(224, 156, 52, 0.22)');

      // Braided high-voltage power conduits connecting side bays to main lens collar
      const conduitOffsets = [-0.52, -0.22, 0.22, 0.52];
      ctx.save();
      for (const frac of conduitOffsets) {
        const yEnd = cy + frac * r * 1.15;
        const yStart = cy + frac * h * 0.52;
        for (const dir of [-1, 1]) {
          const xStart = dir < 0 ? 0 : w;
          const xEnd = cx + dir * r * 0.98;
          const ctrlX = cx + dir * r * 1.48;

          // Dark rubber cable sheath
          ctx.strokeStyle = 'rgba(12, 14, 18, 0.95)';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(xStart, yStart);
          ctx.bezierCurveTo(ctrlX, yStart, ctrlX, yEnd, xEnd, yEnd);
          ctx.stroke();

          // Metallic rim highlight
          ctx.strokeStyle = 'rgba(148, 168, 194, 0.16)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xStart, yStart - 2);
          ctx.bezierCurveTo(ctrlX, yStart - 2, ctrlX, yEnd - 2, xEnd, yEnd - 2);
          ctx.stroke();

          // Subtle live energy pulse line along inner two cables
          if (Math.abs(frac) < 0.3) {
            ctx.strokeStyle = game.burnoutTimer > 0
              ? 'rgba(255, 76, 52, 0.45)'
              : zone.glow;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([8, 16]);
            ctx.lineDashOffset = -dir * timeSec * 36;
            ctx.beginPath();
            ctx.moveTo(xStart, yStart);
            ctx.bezierCurveTo(ctrlX, yStart, ctrlX, yEnd, xEnd, yEnd);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }
      ctx.restore();

      // Atmospheric floating lab dust specks catching overhead light
      for (const d of this.labDust) {
        const dx = d.x * w + Math.sin(timeSec * 0.4 + d.phase) * 14;
        const dy = ((d.y - timeSec * d.drift) % 1 + 1) % 1 * h;
        ctx.fillStyle = 'rgba(170, 210, 240, 0.14)';
        ctx.beginPath();
        ctx.arc(dx, dy, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawHazardRail(ctx, x, y, w, h, color) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = 'rgba(10, 11, 14, 0.85)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = color;
      const stripe = 18;
      for (let sx = -h; sx < w + stripe; sx += stripe * 2) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + h, y);
        ctx.lineTo(sx + h + stripe * 0.7, y);
        ctx.lineTo(sx + stripe * 0.7, y + h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       2. Industrial Side Rack Panels & Vacuum Tube Chambers (Desktop)
       ---------------------------------------------------------------------- */
    _drawSideRacks(ctx, w, h, cx, cy, r, game, filRGB, zone, timeSec) {
      const margin = 16;
      const availLeft = cx - r - 34;
      const panelW = Math.min(242, Math.max(150, availLeft - margin));
      const panelH = Math.min(h - 36, r * 2.18);
      const py = cy - panelH * 0.5;

      const leftX = Math.max(margin, cx - r - 28 - panelW);
      const rightX = Math.min(w - margin - panelW, cx + r + 28);

      // Draw LEFT RACK: Tungsten Vacuum Chamber CH-01 + Kelvin Zones Column
      this._drawPanelShell(ctx, leftX, py, panelW, panelH, 'CH-01 · FILAMENT CHAMBER', 'VAC 1.4e-6 TORR', '#58c9f0');

      const pad = 14;
      const tubeW = Math.min(72, panelW * 0.34);
      const innerTop = py + 44;
      const innerH = panelH - 58;
      const tubeX = leftX + pad;
      const tubeH = innerH;

      this._drawVacuumTube(ctx, tubeX, innerTop, tubeW, tubeH, -1, game, filRGB, zone, timeSec);

      // Right sub-column of left rack: Kelvin Zones Spectrum & Readout Bars
      const kzX = tubeX + tubeW + 12;
      const kzW = leftX + panelW - pad - kzX;
      if (kzW >= 54) {
        this._drawKelvinZonesPanel(ctx, kzX, innerTop, kzW, tubeH, game, zone, timeSec);
      }

      // Draw RIGHT RACK: Secondary Ballast Tube CH-02 + Live Temp Displays + CRT Scope
      this._drawPanelShell(ctx, rightX, py, panelW, panelH, 'CH-02 · PYRO TELEMETRY', zone.id + ' ' + zone.name, zone.color);

      const rTubeW = Math.min(58, panelW * 0.28);
      const rTubeX = rightX + panelW - pad - rTubeW;
      const diagW = rTubeX - (rightX + pad) - 10;

      // Secondary vacuum diode / plasma regulator tube
      this._drawVacuumTube(ctx, rTubeX, innerTop, rTubeW, tubeH, 1, game, filRGB, zone, timeSec);

      // Live temperature digital displays + oscilloscope waveform
      if (diagW >= 70) {
        this._drawTelemetryDisplays(ctx, rightX + pad, innerTop, diagW, tubeH, game, zone, timeSec);
      }
    }

    _drawCompactTubes(ctx, w, h, cx, cy, r, game, filRGB, zone, timeSec) {
      const tubeW = 42;
      const tubeH = Math.min(h - 48, r * 1.85);
      const ty = cy - tubeH * 0.5;
      const lx = Math.max(12, cx - r - 22 - tubeW);
      const rx = Math.min(w - 12 - tubeW, cx + r + 22);
      if (lx + tubeW < cx - r - 6) {
        this._drawVacuumTube(ctx, lx, ty, tubeW, tubeH, -1, game, filRGB, zone, timeSec);
      }
      if (rx > cx + r + 6) {
        this._drawVacuumTube(ctx, rx, ty, tubeW, tubeH, 1, game, filRGB, zone, timeSec);
      }
    }

    _drawPanelShell(ctx, x, y, w, h, title, sub, accentColor) {
      ctx.save();
      // Drop shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;

      // Anodized dark steel chassis
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, 'rgba(26, 31, 39, 0.92)');
      grad.addColorStop(0.5, 'rgba(15, 18, 24, 0.94)');
      grad.addColorStop(1, 'rgba(10, 12, 17, 0.96)');
      ctx.fillStyle = grad;
      this._roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Crisp metallic bevel border
      ctx.strokeStyle = 'rgba(168, 188, 214, 0.22)';
      ctx.lineWidth = 1.25;
      this._roundRect(ctx, x, y, w, h, 10);
      ctx.stroke();

      // Inner recessed line
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 8);
      ctx.stroke();

      // Top header bar
      ctx.fillStyle = 'rgba(7, 9, 13, 0.75)';
      this._roundRect(ctx, x + 8, y + 8, w - 16, 26, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(214, 168, 96, 0.22)';
      ctx.stroke();

      // Status LED pip
      ctx.fillStyle = accentColor;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.arc(x + 19, y + 21, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Header stencil text
      ctx.font = `700 9px ${MONO}`;
      ctx.fillStyle = '#d7e2f0';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 28, y + 19);
      ctx.font = `600 8px ${MONO}`;
      ctx.fillStyle = accentColor;
      ctx.fillText(sub, x + 28, y + 29);

      // Corner machined hex rivets
      const rOff = 7;
      for (const [rx, ry] of [
        [x + rOff, y + rOff],
        [x + w - rOff, y + rOff],
        [x + rOff, y + h - rOff],
        [x + w - rOff, y + h - rOff],
      ]) {
        ctx.fillStyle = '#47505c';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#181c22';
        ctx.beginPath();
        ctx.arc(rx, ry, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawVacuumTube(ctx, x, y, w, h, side, game, filRGB, zone, timeSec) {
      const capH = 26;
      const gx = x + 4;
      const gy = y + capH;
      const gw = w - 8;
      const gh = Math.max(40, h - capH * 2);
      const midX = x + w * 0.5;
      const lum = game.burnoutTimer > 0 ? 0.08 : FP.Color.kelvinLuminance(game.filamentTemp);

      ctx.save();
      // Recessed dark bay behind tube
      ctx.fillStyle = 'rgba(4, 6, 9, 0.85)';
      this._roundRect(ctx, x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 155, 185, 0.16)';
      ctx.stroke();

      // Volumetric plasma / incandescent glass glow bleeding behind tube
      const glowColor = side > 0 && game.stress > 0.35
        ? 'rgba(255, 92, 52, ' + (0.28 + game.stress * 0.38).toFixed(2) + ')'
        : FP.Color.rgbString(filRGB, 0.25 + lum * 0.42);
      const bloom = ctx.createRadialGradient(midX, gy + gh * 0.5, gw * 0.1, midX, gy + gh * 0.5, Math.max(gw * 1.6, gh * 0.45));
      bloom.addColorStop(0, glowColor);
      bloom.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(x - 10, gy - 8, w + 20, gh + 16);

      // Borosilicate glass cylinder
      const glassGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
      glassGrad.addColorStop(0, 'rgba(120, 185, 225, 0.22)');
      glassGrad.addColorStop(0.22, 'rgba(16, 22, 30, 0.72)');
      glassGrad.addColorStop(0.55, 'rgba(8, 11, 16, 0.8)');
      glassGrad.addColorStop(0.84, 'rgba(145, 200, 235, 0.16)');
      glassGrad.addColorStop(1, 'rgba(200, 235, 255, 0.28)');
      ctx.fillStyle = glassGrad;
      this._roundRect(ctx, gx, gy, gw, gh, gw * 0.42);
      ctx.fill();

      // Clip interior of glass cylinder
      ctx.save();
      this._roundRect(ctx, gx, gy, gw, gh, gw * 0.42);
      ctx.clip();

      // Subtle inner plasma tint for high Kelvin Z-IV PLASMA
      if (game.filamentTemp >= 2650 && game.burnoutTimer <= 0) {
        const pAlpha = ((game.filamentTemp - 2650) / 550) * 0.24;
        ctx.fillStyle = `rgba(130, 225, 255, ${pAlpha.toFixed(3)})`;
        ctx.fillRect(gx, gy, gw, gh);
      }

      // Internal anode guide rods
      ctx.strokeStyle = 'rgba(155, 165, 180, 0.35)';
      ctx.lineWidth = 1.5;
      for (const rx of [midX - gw * 0.28, midX + gw * 0.28]) {
        ctx.beginPath();
        ctx.moveTo(rx, gy);
        ctx.lineTo(rx, gy + gh);
        ctx.stroke();
      }

      // Mica spacer discs
      ctx.fillStyle = 'rgba(110, 120, 134, 0.38)';
      for (const frac of [0.16, 0.5, 0.84]) {
        const my = gy + gh * frac;
        ctx.fillRect(gx + 3, my - 2, gw - 6, 4);
      }

      // Glowing helical tungsten filament coil inside the chamber
      const coils = 13;
      const coilW = gw * 0.22;
      const coilTop = gy + gh * 0.14;
      const coilBot = gy + gh * 0.86;
      const coilStep = (coilBot - coilTop) / coils;

      const wireColor = game.burnoutTimer > 0
        ? 'rgba(72, 46, 38, 0.9)'
        : FP.Color.rgbString(filRGB, 1);

      // Soft outer halo on coil
      if (game.burnoutTimer <= 0) {
        ctx.strokeStyle = FP.Color.rgbString(filRGB, 0.45);
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i <= coils; i++) {
          const cy1 = coilTop + i * coilStep;
          const cx1 = midX + (i % 2 === 0 ? -coilW : coilW);
          if (i === 0) ctx.moveTo(midX, gy);
          ctx.lineTo(cx1, cy1);
        }
        ctx.lineTo(midX, gy + gh);
        ctx.stroke();
      }

      // Bright core tungsten coil
      ctx.strokeStyle = wireColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i <= coils; i++) {
        const cy1 = coilTop + i * coilStep;
        const cx1 = midX + (i % 2 === 0 ? -coilW : coilW);
        if (i === 0) ctx.moveTo(midX, gy);
        ctx.lineTo(cx1, cy1);
      }
      ctx.lineTo(midX, gy + gh);
      ctx.stroke();

      // Rising ionization sparks inside tube
      const sparkColor = game.burnoutTimer > 0 ? '#ff5938' : zone.color;
      for (const sp of this.tubeSparks) {
        if (sp.side !== side) continue;
        const v = ((sp.v - timeSec * sp.speed * (0.6 + lum)) % 1 + 1) % 1;
        const sx = midX + sp.u * gw * 0.6 + Math.sin(timeSec * 3.5 + sp.phase) * 3;
        const sy = gy + v * gh;
        ctx.fillStyle = sparkColor;
        ctx.globalAlpha = (1 - Math.abs(v - 0.5) * 1.8) * (0.25 + lum * 0.65);
        ctx.beginPath();
        ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Specular glass highlight strip
      ctx.fillStyle = 'rgba(235, 248, 255, 0.22)';
      ctx.fillRect(gx + gw * 0.14, gy + 8, Math.max(2, gw * 0.08), gh - 16);

      ctx.restore();

      // Glass outer rim
      ctx.strokeStyle = 'rgba(190, 224, 248, 0.35)';
      ctx.lineWidth = 1.2;
      this._roundRect(ctx, gx, gy, gw, gh, gw * 0.42);
      ctx.stroke();

      // Top & bottom machined copper/brass vacuum end caps with cooling fins
      for (const [cyCap, isTop] of [[y + 3, true], [y + h - capH - 3, false]]) {
        const capGrad = ctx.createLinearGradient(x + 2, cyCap, x + w - 2, cyCap);
        capGrad.addColorStop(0, '#5a3f1e');
        capGrad.addColorStop(0.35, '#d7a85c');
        capGrad.addColorStop(0.6, '#7a5425');
        capGrad.addColorStop(0.85, '#b88842');
        capGrad.addColorStop(1, '#3e2911');
        ctx.fillStyle = capGrad;
        this._roundRect(ctx, x + 3, cyCap, w - 6, capH, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 232, 180, 0.42)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Cooling grooves
        ctx.strokeStyle = 'rgba(20, 14, 8, 0.65)';
        ctx.lineWidth = 1.4;
        const g1 = cyCap + 7;
        const g2 = cyCap + 13;
        const g3 = cyCap + 19;
        for (const gyLine of [g1, g2, g3]) {
          ctx.beginPath();
          ctx.moveTo(x + 6, gyLine);
          ctx.lineTo(x + w - 6, gyLine);
          ctx.stroke();
        }

        // Tiny electrode pin label
        ctx.fillStyle = isTop ? 'rgba(255, 235, 195, 0.8)' : 'rgba(180, 218, 242, 0.72)';
        ctx.font = `700 7px ${MONO}`;
        ctx.textAlign = 'center';
        ctx.fillText(isTop ? 'ANODE' : 'CATH', midX, isTop ? cyCap + capH + 10 : cyCap - 4);
      }

      ctx.restore();
    }

    _drawKelvinZonesPanel(ctx, x, y, w, h, game, activeZone, timeSec) {
      ctx.save();
      ctx.font = `700 9px ${MONO}`;
      ctx.fillStyle = '#9bb0c8';
      ctx.textAlign = 'left';
      ctx.fillText('KELVIN ZONES', x, y + 10);

      const colTop = y + 20;
      const colH = h - 78;
      const barW = 14;
      const minT = FP.CONFIG.MIN_TEMP;
      const maxT = FP.CONFIG.MAX_TEMP;
      const span = maxT - minT;

      // Background channel
      ctx.fillStyle = 'rgba(6, 8, 12, 0.88)';
      ctx.fillRect(x, colTop, barW, colH);

      // Draw each Kelvin Zone band (bottom = MIN_TEMP, top = MAX_TEMP)
      for (const z of FP.CONFIG.KELVIN_ZONES) {
        const yBot = colTop + colH * (1 - (z.min - minT) / span);
        const yTop = colTop + colH * (1 - (z.max - minT) / span);
        const zh = Math.max(2, yBot - yTop);
        const isCurrent = z.id === activeZone.id;

        ctx.fillStyle = z.color;
        ctx.globalAlpha = isCurrent ? 0.96 : 0.34;
        ctx.fillRect(x + 1, yTop + 1, barW - 2, zh - 2);
        ctx.globalAlpha = 1;

        // Subtle label box for each zone
        const ly = yTop + zh * 0.5;
        ctx.fillStyle = isCurrent ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.015)';
        ctx.fillRect(x + barW + 6, yTop + 2, w - barW - 6, zh - 4);
        ctx.strokeStyle = isCurrent ? z.color : 'rgba(130, 155, 185, 0.14)';
        ctx.lineWidth = isCurrent ? 1.2 : 0.8;
        ctx.strokeRect(x + barW + 6, yTop + 2, w - barW - 6, zh - 4);

        ctx.textAlign = 'left';
        ctx.font = `700 8px ${MONO}`;
        ctx.fillStyle = isCurrent ? z.color : '#8091a6';
        ctx.fillText(z.id + ' ' + z.name, x + barW + 11, ly - 1);

        ctx.font = `600 7.5px ${MONO}`;
        ctx.fillStyle = isCurrent ? '#e6eef7' : '#637183';
        ctx.fillText(`${z.min}–${z.max}K`, x + barW + 11, ly + 10);
      }

      // Live Kelvin pointer needle
      const norm = (game.filamentTemp - minT) / span;
      const needleY = colTop + colH * (1 - norm);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = activeZone.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(x - 5, needleY - 4);
      ctx.lineTo(x + barW + 3, needleY);
      ctx.lineTo(x - 5, needleY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // Bottom Vacuum Pressure / Flux segmented bargraph
      const meterY = colTop + colH + 14;
      ctx.font = `700 8px ${MONO}`;
      ctx.fillStyle = '#8fa3ba';
      ctx.fillText('FLUX OUTPUT', x, meterY);

      const segs = 12;
      const segW = (w - (segs - 1) * 2) / segs;
      const filled = Math.round(norm * segs);
      for (let i = 0; i < segs; i++) {
        const sx = x + i * (segW + 2);
        const active = i < filled;
        const c = i >= 10 ? '#9ee8ff' : i >= 7 ? '#ffd978' : i >= 3 ? '#ff9e32' : '#e04f2a';
        ctx.fillStyle = active ? c : 'rgba(130, 150, 175, 0.14)';
        ctx.fillRect(sx, meterY + 6, segW, 12);
      }

      // Small pulsing status footer
      const pulse = 0.55 + Math.sin(timeSec * 3.5) * 0.35;
      ctx.font = `600 8px ${MONO}`;
      ctx.fillStyle = game.burnoutTimer > 0
        ? `rgba(255, 96, 70, ${pulse.toFixed(2)})`
        : 'rgba(116, 204, 240, 0.78)';
      ctx.fillText(game.burnoutTimer > 0 ? 'STATUS: OVERHEAT' : 'SEAL: NOMINAL', x, meterY + 34);

      ctx.restore();
    }

    _drawTelemetryDisplays(ctx, x, y, w, h, game, zone, timeSec) {
      ctx.save();
      // Display 1: Primary Filament Temperature Readout
      const box1H = 66;
      this._drawDigitalBox(ctx, x, y, w, box1H, 'FILAMENT TEMP', zone.color);
      ctx.font = `800 ${w > 118 ? 22 : 18}px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = game.burnoutTimer > 0 ? '#ff6d52' : '#fff3cf';
      ctx.shadowColor = game.burnoutTimer > 0 ? '#ff4a2e' : zone.glow;
      ctx.shadowBlur = 10;
      ctx.fillText(`${Math.round(game.filamentTemp)} K`, x + w - 9, y + 44);
      ctx.shadowBlur = 0;
      ctx.font = `600 8px ${MONO}`;
      ctx.fillStyle = zone.color;
      ctx.fillText(`${zone.id} · ${zone.name}`, x + w - 9, y + 58);

      // Display 2: Target Lock & Calibration Status
      const b2Y = y + box1H + 10;
      const box2H = 64;
      const focused = game.focusedTarget;
      const diff = focused ? Math.abs(game.filamentTemp - focused.temp) : 999;
      const statusText = game.burnoutTimer > 0
        ? 'COOLING'
        : !focused
        ? 'SCANNING'
        : diff <= FP.CONFIG.PERFECT_TOL
        ? 'VANISHED!'
        : diff <= FP.CONFIG.GOOD_TOL
        ? 'NEAR LOCK'
        : 'TUNING';
      const statusCol = game.burnoutTimer > 0
        ? '#ff6b52'
        : diff <= FP.CONFIG.PERFECT_TOL && focused
        ? '#fff2a8'
        : diff <= FP.CONFIG.GOOD_TOL && focused
        ? '#ffbe55'
        : '#69c6eb';

      this._drawDigitalBox(ctx, x, b2Y, w, box2H, 'OPTICAL MATCH', statusCol);
      ctx.textAlign = 'left';
      ctx.font = `800 13px ${MONO}`;
      ctx.fillStyle = statusCol;
      ctx.fillText(statusText, x + 9, b2Y + 38);

      ctx.font = `600 8px ${MONO}`;
      ctx.fillStyle = '#92a5bd';
      const targetSub = focused ? `TGT: ${focused.label}` : `TARGETS: ${game.targets.length}`;
      ctx.fillText(targetSub, x + 9, b2Y + 54);

      // Display 3: Live CRT Oscilloscope Harmonic Wave
      const b3Y = b2Y + box2H + 10;
      const box3H = Math.max(66, Math.min(118, h - (b3Y - y) - 52));
      this._drawDigitalBox(ctx, x, b3Y, w, box3H, 'HARMONIC CRT', '#5de3b6');

      const sx = x + 6;
      const sy = b3Y + 20;
      const sw = w - 12;
      const sh = box3H - 26;

      // CRT graticule grid
      ctx.strokeStyle = 'rgba(93, 227, 182, 0.12)';
      ctx.lineWidth = 0.8;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + (sw * i) / 4, sy);
        ctx.lineTo(sx + (sw * i) / 4, sy + sh);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(sx, sy + sh * 0.5);
      ctx.lineTo(sx + sw, sy + sh * 0.5);
      ctx.stroke();

      // Waveform: smooth harmonic sine when locked, jittery multi-frequency when off
      const closeness = focused ? FP.Color.clamp(1 - diff / 420, 0, 1) : 0.12;
      const amp = sh * (0.28 + (1 - closeness) * 0.12);
      const waveCol = closeness > 0.88 && focused ? '#fff2a8' : closeness > 0.65 ? '#ffbe55' : '#5de3b6';
      ctx.strokeStyle = waveCol;
      ctx.shadowColor = waveCol;
      ctx.shadowBlur = 6;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let px = 0; px <= sw; px += 2) {
        const u = px / sw;
        const mainWave = Math.sin(u * Math.PI * 4 - timeSec * 5.2);
        const ripple = (1 - closeness) * Math.sin(u * Math.PI * 19 + timeSec * 14) * 0.55;
        const wy = sy + sh * 0.5 + (mainWave + ripple) * amp * 0.65;
        if (px === 0) ctx.moveTo(sx + px, wy);
        else ctx.lineTo(sx + px, wy);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Display 4: Vacuum Pressure & Thermal Stress numeric strip
      const b4Y = b3Y + box3H + 10;
      const torrJitter = (1.36 + Math.sin(timeSec * 2.1) * 0.08 + game.stress * 2.4).toFixed(2);
      ctx.textAlign = 'left';
      ctx.font = `600 8px ${MONO}`;
      ctx.fillStyle = '#8094ac';
      ctx.fillText(`TORR: ${torrJitter}e-6`, x + 2, b4Y + 10);
      ctx.fillStyle = game.stress > 0.45 ? '#ff7c5e' : '#96adc7';
      ctx.fillText(`STRESS: ${Math.round(game.stress * 100)}%`, x + 2, b4Y + 24);

      ctx.restore();
    }

    _drawDigitalBox(ctx, x, y, w, h, title, accent) {
      ctx.fillStyle = 'rgba(5, 8, 12, 0.92)';
      this._roundRect(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 158, 190, 0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Tiny corner accent bar
      ctx.fillStyle = accent;
      ctx.fillRect(x + 6, y + 6, 3, 9);

      ctx.font = `700 7.5px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8ea3ba';
      ctx.fillText(title, x + 13, y + 13);
    }

    /* ----------------------------------------------------------------------
       3. Central Optical Pyrometer Collar & Kelvin Zone Radial Arc
       ---------------------------------------------------------------------- */
    _drawHousingMount(ctx, cx, cy, r, game, activeZone) {
      const mountR = r + Math.max(20, r * 0.12);
      ctx.save();

      // Dark machined chassis collar
      ctx.fillStyle = '#11151b';
      ctx.beginPath();
      ctx.arc(cx, cy, mountR + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(155, 178, 204, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Engraved radial bolts around collar
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const bx = cx + Math.cos(a) * (mountR - 2);
        const by = cy + Math.sin(a) * (mountR - 2);
        ctx.fillStyle = '#38404b';
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#101318';
        ctx.beginPath();
        ctx.arc(bx, by, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Kelvin Zone Radial Gauge Arc along top outer rim (205° → 335°)
      const startA = Math.PI * 1.14;
      const endA = Math.PI * 1.86;
      const arcSpan = endA - startA;
      const arcR = mountR + 12;
      const minT = FP.CONFIG.MIN_TEMP;
      const maxT = FP.CONFIG.MAX_TEMP;
      const tSpan = maxT - minT;

      for (const z of FP.CONFIG.KELVIN_ZONES) {
        const a0 = startA + ((z.min - minT) / tSpan) * arcSpan;
        const a1 = startA + ((z.max - minT) / tSpan) * arcSpan;
        const isCurrent = z.id === activeZone.id;
        ctx.strokeStyle = z.color;
        ctx.globalAlpha = isCurrent ? 1 : 0.35;
        ctx.lineWidth = isCurrent ? 5.5 : 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, a0 + 0.015, a1 - 0.015);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Gliding indicator pip along the radial Kelvin Zone arc
      const norm = (game.filamentTemp - minT) / tSpan;
      const pipA = startA + norm * arcSpan;
      const px = cx + Math.cos(pipA) * arcR;
      const py = cy + Math.sin(pipA) * arcR;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = activeZone.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       4. Optical Lens Interior & Disappearing-Filament Mechanic
       ---------------------------------------------------------------------- */
    _drawLensInterior(ctx, cx, cy, r, game, zone, timeSec) {
      const glowPulse = 0.03 + Math.sin(timeSec * 1.5) * 0.012;
      const cav = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      cav.addColorStop(0, `rgba(46, 30, 18, ${0.44 + glowPulse})`);
      cav.addColorStop(0.65, 'rgba(13, 13, 16, 0.95)');
      cav.addColorStop(1, '#040507');
      ctx.fillStyle = cav;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Subtle cool-amber optical grid etched onto glass
      ctx.strokeStyle = 'rgba(170, 200, 224, 0.08)';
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

      // Inner degree vernier ticks
      ctx.strokeStyle = 'rgba(230, 190, 122, 0.16)';
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const inner = i % 4 === 0 ? r * 0.895 : r * 0.945;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }

      // Subtle active zone watermark inside bottom rim of lens
      ctx.font = `700 9px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = zone.glow;
      ctx.fillText(`ACTIVE ${zone.id} · ${zone.name}`, cx, cy + r * 0.84);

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
        ctx.fillStyle = `rgba(255, 210, 145, ${m.alpha})`;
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
        const halo = ctx.createRadialGradient(tx, ty, tr * 0.25, tx, ty, tr * 2.25);
        halo.addColorStop(0, FP.Color.rgbString(rgb, 0.48 * lum));
        halo.addColorStop(0.5, FP.Color.rgbString(rgb, 0.16 * lum));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(tx, ty, tr * 2.25, 0, Math.PI * 2);
        ctx.fill();

        // Main incandescent target disk (uniform center so disappearing filament is accurate)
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
          ctx.strokeStyle = 'rgba(180, 238, 255, 0.85)';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(tx, ty, tr, 0, Math.PI * 2);
          ctx.fillStyle = coreGrad;
          ctx.fill();
        }
        ctx.restore();

        // Stability countdown arc around the target
        const urgent = rem < 0.28;
        const arcColor = urgent
          ? `rgba(255, 76, 52, ${0.65 + Math.sin(timeSec * 16) * 0.25})`
          : isFocused
          ? 'rgba(255, 232, 168, 0.9)'
          : 'rgba(180, 200, 224, 0.36)';
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = isFocused ? 3 : 2;
        ctx.beginPath();
        ctx.arc(tx, ty, tr + 6, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * rem);
        ctx.stroke();

        // Pulsing indicator ring for oscillating reactor targets
        if (t.pulseAmp > 0 && !t.isBonus) {
          const waveR = tr + 11 + Math.sin(timeSec * 6 + t.phase) * 3;
          ctx.strokeStyle = 'rgba(158, 232, 255, 0.28)';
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

      // Subtle guide line from center
      if (Math.hypot(game.aimX, game.aimY) > 0.08) {
        ctx.strokeStyle = 'rgba(158, 210, 240, 0.15)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const ringColor = game.burnoutTimer > 0
        ? 'rgba(255, 86, 56, 0.8)'
        : inPerfect
        ? `rgba(255, 240, 178, ${0.9 + Math.sin(timeSec * 14) * 0.1})`
        : inGood
        ? 'rgba(255, 198, 92, 0.82)'
        : 'rgba(180, 206, 228, 0.48)';

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = inPerfect ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, retR, 0, Math.PI * 2);
      ctx.stroke();

      // Harmonic lock corner brackets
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

      // Precision reticle ticks
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(rx + Math.cos(a) * (retR - 5), ry + Math.sin(a) * (retR - 5));
        ctx.lineTo(rx + Math.cos(a) * (retR + 6), ry + Math.sin(a) * (retR + 6));
        ctx.stroke();
      }

      // Disappearing Tungsten Filament Arch
      const span = retR * 0.92;
      const archLift = retR * 0.58;

      ctx.save();
      ctx.lineCap = 'round';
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

      const wireColor = game.burnoutTimer > 0
        ? 'rgba(55, 32, 26, 0.92)'
        : FP.Color.rgbString(filRGB, 1);

      ctx.strokeStyle = wireColor;
      ctx.lineWidth = inPerfect ? 4.2 : 4.6;
      ctx.beginPath();
      ctx.moveTo(rx - span, ry + retR * 0.34);
      ctx.quadraticCurveTo(rx, ry - archLift, rx + span, ry + retR * 0.34);
      ctx.stroke();

      // Filament mounting posts
      ctx.fillStyle = '#333a44';
      ctx.strokeStyle = 'rgba(230, 190, 122, 0.65)';
      ctx.lineWidth = 1;
      for (const sx of [-span, span]) {
        ctx.beginPath();
        ctx.arc(rx + sx, ry + retR * 0.34, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Miniature Kelvin readout beneath reticle during active play
      if (game.state === FP.CONFIG.STATE.PLAYING) {
        ctx.font = `700 11px ${MONO}`;
        ctx.textAlign = 'center';
        const tagText = game.burnoutTimer > 0
          ? `COOLING ${game.burnoutTimer.toFixed(1)}s`
          : `${Math.round(filTemp)} K`;
        ctx.fillStyle = game.burnoutTimer > 0
          ? '#ff8e78'
          : inPerfect
          ? '#fff3c4'
          : 'rgba(234, 240, 248, 0.88)';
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
        ctx.font = `800 15px ${MONO}`;
        ctx.fillStyle = '#07090d';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);

        if (ft.subtext) {
          ctx.font = `600 11px ${MONO}`;
          ctx.fillStyle = '#e5edf7';
          ctx.fillText(ft.subtext, ft.x, ft.y + 15);
        }
      }
      ctx.globalAlpha = 1;
    }

    _drawLensGlassOverlay(ctx, cx, cy, r, game) {
      const vig = ctx.createRadialGradient(cx, cy, r * 0.68, cx, cy, r);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2,4,8,0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Cool optical borosilicate sheen highlight
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 0.32, r * 0.78, Math.PI * 1.12, Math.PI * 1.56);
      ctx.strokeStyle = 'rgba(205, 236, 255, 0.09)';
      ctx.lineWidth = Math.max(6, r * 0.055);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // Overheat rim pulse
      if (game.stress > 0.25) {
        const s = (game.stress - 0.25) / 0.75;
        ctx.strokeStyle = `rgba(255, 92, 42, ${(s * 0.58).toFixed(3)})`;
        ctx.lineWidth = 10 + s * 10;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _drawBrassBezel(ctx, cx, cy, r, game, zone) {
      const bezelW = Math.max(11, r * 0.068);
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, '#e8c882');
      grad.addColorStop(0.28, '#916833');
      grad.addColorStop(0.55, '#3b2e1d');
      grad.addColorStop(0.78, '#c19450');
      grad.addColorStop(1, '#3f301b');

      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = bezelW;
      ctx.beginPath();
      ctx.arc(cx, cy, r + bezelW * 0.45, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp inner glowing ring reacting subtly to active Kelvin Zone
      ctx.strokeStyle = game.burnoutTimer > 0 ? 'rgba(255, 86, 56, 0.65)' : zone.glow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
      ctx.stroke();

      // Outer dark shadow groove
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + bezelW * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawWaveBanner(ctx, cx, cy, r, game, zone) {
      const a = Math.min(1, game.waveBannerTimer * 2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 18px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8, 11, 16, 0.82)';
      const bw = 192;
      const bh = 38;
      ctx.fillRect(cx - bw * 0.5, cy - r * 0.72 - bh * 0.5, bw, bh);
      ctx.strokeStyle = zone.color;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(cx - bw * 0.5, cy - r * 0.72 - bh * 0.5, bw, bh);
      ctx.fillStyle = '#fff2cb';
      ctx.fillText(`WAVE ${String(game.wave).padStart(2, '0')}`, cx, cy - r * 0.72 + 6);
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, radius) {
      const rr = Math.min(radius, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }
  }

  FP.Renderer = Renderer;
})((window.FP = window.FP || {}));
