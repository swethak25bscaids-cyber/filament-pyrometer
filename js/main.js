/* ==========================================================================
   Filament Pyrometer — Application Bootstrap & HUD Bindings
   ========================================================================== */

(function (FP) {
  'use strict';

  function pad(num, len) {
    return String(Math.floor(num)).padStart(len, '0');
  }

  function init() {
    const canvas = document.getElementById('game-canvas');
    const canvasFrame = document.getElementById('canvas-frame');
    const slider = document.getElementById('temp-slider');

    // HUD elements
    const hudScore = document.getElementById('hud-score');
    const hudBest = document.getElementById('hud-best');
    const hudWave = document.getElementById('hud-wave');
    const hudCombo = document.getElementById('hud-combo');
    const hudFuses = document.getElementById('hud-fuses');
    const hudFilamentK = document.getElementById('hud-filament-k');
    const hudZone = document.getElementById('hud-zone');
    const hudStressFill = document.getElementById('hud-stress-fill');

    // Buttons & Overlays
    const btnStart = document.getElementById('btn-start');
    const btnResume = document.getElementById('btn-resume');
    const btnRestartPause = document.getElementById('btn-restart-pause');
    const btnRestart = document.getElementById('btn-restart');
    const btnPause = document.getElementById('btn-pause');
    const btnMute = document.getElementById('btn-mute');
    const muteLabel = document.getElementById('mute-label');
    const btnLock = document.getElementById('btn-lock');

    const overlayTitle = document.getElementById('overlay-title');
    const overlayPause = document.getElementById('overlay-pause');
    const overlayGameOver = document.getElementById('overlay-gameover');

    const goBadge = document.getElementById('gameover-badge');
    const goScore = document.getElementById('go-score');
    const goBest = document.getElementById('go-best');
    const goReadings = document.getElementById('go-readings');
    const goError = document.getElementById('go-error');
    const goCombo = document.getElementById('go-combo');
    const goWave = document.getElementById('go-wave');

    const audio = new FP.SoundEngine();
    const renderer = new FP.Renderer(canvas);

    let input = null;

    const setOverlay = (el, visible) => {
      el.classList.toggle('overlay-visible', visible);
      el.setAttribute('aria-hidden', String(!visible));
    };

    const syncOverlays = (state) => {
      const S = FP.CONFIG.STATE;
      setOverlay(overlayTitle, state === S.TITLE);
      setOverlay(overlayPause, state === S.PAUSED);
      setOverlay(overlayGameOver, state === S.GAME_OVER);

      const activePlay = state === S.PLAYING || state === S.PAUSED;
      btnPause.disabled = !activePlay;
      btnPause.querySelector('span').textContent = state === S.PAUSED ? 'RESUME' : 'PAUSE';
      btnLock.disabled = state !== S.PLAYING;

      if (state === S.GAME_OVER) {
        const s = game.getSummary();
        goBadge.textContent = s.endReason;
        goScore.textContent = s.score.toLocaleString();
        goBest.textContent = s.bestScore.toLocaleString();
        goReadings.textContent = String(s.readings);
        goError.textContent = s.avgError;
        goCombo.textContent = `x${s.maxCombo}`;
        goWave.textContent = pad(s.wave, 2);
      }
    };

    const game = new FP.Game(audio, syncOverlays);

    input = new FP.InputController(canvas, slider, {
      onUserInteract: () => audio.unlock(),
      onSetTemp: (k) => game.setFilamentTemp(k),
      onLockAttempt: () => game.attemptLock(),
      onTogglePause: () => game.togglePause(),
      onToggleMute: () => {
        const muted = audio.toggleMute();
        btnMute.setAttribute('aria-pressed', String(muted));
        muteLabel.textContent = muted ? 'SFX OFF' : 'SFX ON';
      },
    });

    // Button listeners
    btnStart.addEventListener('click', () => game.startNewGame());
    btnResume.addEventListener('click', () => game.togglePause());
    btnRestartPause.addEventListener('click', () => game.startNewGame());
    btnRestart.addEventListener('click', () => game.startNewGame());
    btnPause.addEventListener('click', () => game.togglePause());
    btnLock.addEventListener('click', () => {
      audio.unlock();
      game.attemptLock();
    });
    btnMute.addEventListener('click', () => {
      audio.unlock();
      const muted = audio.toggleMute();
      btnMute.setAttribute('aria-pressed', String(muted));
      muteLabel.textContent = muted ? 'SFX OFF' : 'SFX ON';
    });

    // Responsive sizing with ResizeObserver
    const handleResize = () => {
      const rect = canvasFrame.getBoundingClientRect();
      const aperture = renderer.resize(rect.width, rect.height);
      input.setAperture(aperture.cx, aperture.cy, aperture.r);
      game.setAperture(aperture);
    };

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(handleResize);
      ro.observe(canvasFrame);
    }
    window.addEventListener('resize', handleResize);
    handleResize();

    // Update HUD DOM efficiently
    let lastScore = -1;
    let lastBest = -1;
    let lastWave = -1;
    let lastCombo = -1;
    let lastFuses = -1;

    const updateHUD = () => {
      if (game.score !== lastScore) {
        hudScore.textContent = pad(game.score, 6);
        lastScore = game.score;
      }
      if (game.bestScore !== lastBest) {
        hudBest.textContent = pad(game.bestScore, 6);
        lastBest = game.bestScore;
      }
      if (game.wave !== lastWave) {
        hudWave.textContent = pad(game.wave, 2);
        lastWave = game.wave;
      }
      if (game.combo !== lastCombo) {
        hudCombo.textContent = `x${game.combo}`;
        lastCombo = game.combo;
      }
      if (game.fuses !== lastFuses) {
        const pips = hudFuses.querySelectorAll('.fuse-pip');
        pips.forEach((pip, idx) => {
          pip.classList.toggle('active', idx < game.fuses);
          pip.classList.toggle('blown', idx >= game.fuses);
        });
        lastFuses = game.fuses;
      }

      const roundedK = Math.round(game.filamentTemp);
      hudFilamentK.textContent = `${roundedK} K`;
      if (hudZone) {
        const z = FP.Color.getKelvinZone(roundedK);
        hudZone.textContent = `${z.id} ${z.name}`;
        hudZone.style.color = z.color;
        hudZone.style.borderColor = z.color;
      }
      if (document.activeElement !== slider) {
        slider.value = String(roundedK);
      }
      hudStressFill.style.width = `${Math.round(game.stress * 100)}%`;

      const ready =
        game.state === FP.CONFIG.STATE.PLAYING &&
        game.focusedTarget &&
        Math.abs(game.filamentTemp - game.focusedTarget.temp) <= FP.CONFIG.GOOD_TOL;
      btnLock.classList.toggle('ready', Boolean(ready));
    };

    syncOverlays(game.state);
    updateHUD();

    // Main animation loop with clamped delta time
    let lastTime = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const inputState = input.getState();
      game.update(dt, inputState);
      renderer.render(game, now * 0.001);
      updateHUD();

      requestAnimationFrame(frame);
    };

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})((window.FP = window.FP || {}));
