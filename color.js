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
  const STOPS_AMBER = [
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

  // Cool-spectrum plasma filament ramp for CYAN mode (equally readable brightness steps)
  const STOPS_CYAN = [
    { k: 800,  r: 6,   g: 40,  b: 62  },
    { k: 1050, r: 10,  g: 78,  b: 112 },
    { k: 1300, r: 16,  g: 122, b: 162 },
    { k: 1600, r: 26,  g: 166, b: 208 },
    { k: 1950, r: 48,  g: 208, b: 240 },
    { k: 2300, r: 96,  g: 232, b: 252 },
    { k: 2650, r: 160, g: 246, b: 255 },
    { k: 2950, r: 214, g: 252, b: 255 },
    { k: 3200, r: 246, g: 255, b: 255 },
  ];

  function kelvinToRGB(kelvin, spectrum) {
    const stops = spectrum === 'cyan' ? STOPS_CYAN : STOPS_AMBER;
    const k = clamp(kelvin, FP.CONFIG.MIN_TEMP, FP.CONFIG.MAX_TEMP);
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (k >= a.k && k <= b.k) {
        const t = (k - a.k) / (b.k - a.k);
        return {
          r: Math.round(a.r + (b.r - a.r) * t),
          g: Math.round(a.g + (b.g - a.g) * t),
          b: Math.round(a.b + (b.b - a.b) * t),
        };
      }
    }
    const last = stops[stops.length - 1];
    return { r: last.r, g: last.g, b: last.b };
  }

  // Smoothly blend between Amber (mix = 0) and Cyan (mix = 1) at a given Kelvin temperature
  function kelvinToBlendedRGB(kelvin, cyanMix) {
    const m = clamp(cyanMix, 0, 1);
    if (m <= 0.001) return kelvinToRGB(kelvin, 'amber');
    if (m >= 0.999) return kelvinToRGB(kelvin, 'cyan');
    const a = kelvinToRGB(kelvin, 'amber');
    const c = kelvinToRGB(kelvin, 'cyan');
    // Slight warm-white energy lift at midpoint for natural luminous crossfade
    const boost = Math.sin(m * Math.PI) * 28;
    return {
      r: Math.min(255, Math.round(a.r + (c.r - a.r) * m + boost)),
      g: Math.min(255, Math.round(a.g + (c.g - a.g) * m + boost)),
      b: Math.min(255, Math.round(a.b + (c.b - a.b) * m + boost)),
    };
  }

  function rgbString(rgb, alpha) {
    if (alpha === undefined) {
      return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    }
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  function kelvinToCSS(kelvin, alpha, spectrum) {
    return rgbString(kelvinToRGB(kelvin, spectrum), alpha);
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
    kelvinToBlendedRGB,
    rgbString,
    kelvinToCSS,
    kelvinLuminance,
    getKelvinZone,
  };
})((window.FP = window.FP || {}));
