/* ==========================================================================
   Filament Pyrometer — Blackbody Radiation & Kelvin Color Mapping
   ========================================================================== */

(function (FP) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  // Physically-inspired blackbody ramp tuned for crisp visual discrimination
  // across the arcade range of 800 K (dull cherry) to 3200 K (incandescent white).
  const STOPS = [
    { k: 800,  r: 84,  g: 10,  b: 4   },
    { k: 1050, r: 148, g: 26,  b: 6   },
    { k: 1300, r: 208, g: 58,  b: 10  },
    { k: 1600, r: 242, g: 104, b: 18  },
    { k: 1950, r: 255, g: 156, b: 44  },
    { k: 2300, r: 255, g: 198, b: 96  },
    { k: 2650, r: 255, g: 229, b: 164 },
    { k: 2950, r: 255, g: 245, b: 214 },
    { k: 3200, r: 255, g: 253, b: 246 },
  ];

  function kelvinToRGB(kelvin) {
    const k = clamp(kelvin, FP.CONFIG.MIN_TEMP, FP.CONFIG.MAX_TEMP);
    for (let i = 0; i < STOPS.length - 1; i++) {
      const a = STOPS[i];
      const b = STOPS[i + 1];
      if (k >= a.k && k <= b.k) {
        const t = (k - a.k) / (b.k - a.k);
        return {
          r: Math.round(a.r + (b.r - a.r) * t),
          g: Math.round(a.g + (b.g - a.g) * t),
          b: Math.round(a.b + (b.b - a.b) * t),
        };
      }
    }
    const last = STOPS[STOPS.length - 1];
    return { r: last.r, g: last.g, b: last.b };
  }

  function rgbString(rgb, alpha) {
    if (alpha === undefined) {
      return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    }
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  function kelvinToCSS(kelvin, alpha) {
    return rgbString(kelvinToRGB(kelvin), alpha);
  }

  // Normalized radiant luminance 0..1 for visual glow intensity
  function kelvinLuminance(kelvin) {
    const norm = (clamp(kelvin, FP.CONFIG.MIN_TEMP, FP.CONFIG.MAX_TEMP) - FP.CONFIG.MIN_TEMP) /
      (FP.CONFIG.MAX_TEMP - FP.CONFIG.MIN_TEMP);
    return 0.22 + Math.pow(norm, 1.35) * 0.78;
  }

  function getKelvinZone(kelvin) {
    const zones = FP.CONFIG.KELVIN_ZONES;
    const k = clamp(kelvin, FP.CONFIG.MIN_TEMP, FP.CONFIG.MAX_TEMP);
    for (let i = 0; i < zones.length; i++) {
      if (k < zones[i].max || i === zones.length - 1) {
        return zones[i];
      }
    }
    return zones[0];
  }

  FP.Color = {
    clamp,
    kelvinToRGB,
    rgbString,
    kelvinToCSS,
    kelvinLuminance,
    getKelvinZone,
  };
})((window.FP = window.FP || {}));
