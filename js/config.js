/* ==========================================================================
   Filament Pyrometer — Configuration & Tuning Constants
   ========================================================================== */

(function (FP) {
  'use strict';

  FP.CONFIG = {
    // Temperature bounds (Kelvin)
    MIN_TEMP: 800,
    MAX_TEMP: 3200,
    START_TEMP: 1600,
    STRESS_THRESHOLD: 3020,

    // Match tolerances (Kelvin difference |T_filament - T_target|)
    PERFECT_TOL: 38,
    GOOD_TOL: 95,
    OK_TOL: 165,

    // Gameplay rules
    MAX_FUSES: 3,
    MAX_COMBO: 8,
    READINGS_PER_WAVE: 5,
    AIM_RADIUS_MULT: 1.25, // generous hit check relative to target radius

    // Filament thermal stress / burnout
    STRESS_RISE_RATE: 0.42, // per second at max temp
    STRESS_COOL_RATE: 0.34, // per second below threshold
    BURNOUT_COOLDOWN: 2.1,  // seconds stunned if stress hits 1.0

    // Tuning speeds (Kelvin per second / per wheel tick)
    TUNE_SPEED_KEY: 950,
    TUNE_FINE_MULT: 0.3,
    TUNE_WHEEL_STEP: 36,
    AIM_SPEED_KEY: 0.92, // normalized aperture radius units per second

    // Scoring
    SCORE_PERFECT: 350,
    SCORE_GOOD: 180,
    SCORE_OK: 75,
    SCORE_PRISM_BONUS: 250,

    // Storage
    STORAGE_BEST_KEY: 'filament_pyrometer_best_v1',

    // Game states
    STATE: {
      TITLE: 'TITLE',
      PLAYING: 'PLAYING',
      PAUSED: 'PAUSED',
      GAME_OVER: 'GAME_OVER',
    },

    // Target archetypes
    ARCHETYPES: {
      crucible: {
        label: 'CRUCIBLE',
        baseRadius: 0.115,
        lifetime: 16,
        minWave: 1,
        weight: 4,
        speed: 0.0,
        pulseAmp: 0,
        pulseFreq: 0,
      },
      spark: {
        label: 'EMBER',
        baseRadius: 0.092,
        lifetime: 14,
        minWave: 1,
        weight: 3,
        speed: 0.18,
        pulseAmp: 0,
        pulseFreq: 0,
      },
      reactor: {
        label: 'PULSAR',
        baseRadius: 0.106,
        lifetime: 15.5,
        minWave: 2,
        weight: 2.4,
        speed: 0.09,
        pulseAmp: 170,
        pulseFreq: 0.55,
      },
      prism: {
        label: 'FLUX PRISM',
        baseRadius: 0.088,
        lifetime: 11.5,
        minWave: 2,
        weight: 0.85,
        speed: 0.22,
        pulseAmp: 90,
        pulseFreq: 0.7,
        isBonus: true,
      },
    },
  };
})((window.FP = window.FP || {}));
