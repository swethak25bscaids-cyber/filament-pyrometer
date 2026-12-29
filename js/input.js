/* ==========================================================================
   Filament Pyrometer — Unified Input Controller
   ========================================================================== */

(function (FP) {
  'use strict';

  class InputController {
    constructor(canvas, slider, callbacks) {
      this.canvas = canvas;
      this.slider = slider;
      this.cb = callbacks;

      this.keys = new Set();
      this.pointerNorm = { x: 0, y: 0 }; // normalized relative to aperture (-1..1)
      this.pointerActive = false;
      this.wheelDelta = 0;

      // Aperture geometry set by renderer/game each frame
      this.aperture = { cx: 480, cy: 320, r: 240 };

      this._bindEvents();
    }

    setAperture(cx, cy, r) {
      this.aperture.cx = cx;
      this.aperture.cy = cy;
      this.aperture.r = Math.max(1, r);
    }

    _updatePointerFromClient(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let nx = (x - this.aperture.cx) / this.aperture.r;
      let ny = (y - this.aperture.cy) / this.aperture.r;

      const dist = Math.hypot(nx, ny);
      const maxDist = 0.88;
      if (dist > maxDist) {
        nx = (nx / dist) * maxDist;
        ny = (ny / dist) * maxDist;
      }

      this.pointerNorm.x = nx;
      this.pointerNorm.y = ny;
      this.pointerActive = true;
    }

    _bindEvents() {
      this._onKeyDown = (e) => {
        const code = e.code;
        if (
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'Space'
        ) {
          e.preventDefault();
        }

        if (code === 'KeyP' || code === 'Escape') {
          this.cb.onTogglePause();
          return;
        }
        if (code === 'KeyM') {
          this.cb.onToggleMute();
          return;
        }
        if ((code === 'Space' || code === 'Enter') && !e.repeat) {
          this.cb.onLockAttempt();
        }

        this.keys.add(code);
      };

      this._onKeyUp = (e) => {
        this.keys.delete(e.code);
      };

      this._onBlur = () => {
        this.keys.clear();
      };

      this._onPointerMove = (e) => {
        this._updatePointerFromClient(e.clientX, e.clientY);
      };

      this._onPointerDown = (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        this._updatePointerFromClient(e.clientX, e.clientY);
        this.cb.onUserInteract();
        if (e.pointerType === 'mouse') {
          this.cb.onLockAttempt();
        }
      };

      this._onWheel = (e) => {
        e.preventDefault();
        this.cb.onUserInteract();
        const dir = e.deltaY < 0 ? 1 : -1;
        const step = e.shiftKey
          ? FP.CONFIG.TUNE_WHEEL_STEP * FP.CONFIG.TUNE_FINE_MULT
          : FP.CONFIG.TUNE_WHEEL_STEP;
        this.wheelDelta += dir * step;
      };

      this._onSliderInput = () => {
        this.cb.onUserInteract();
        this.cb.onSetTemp(Number(this.slider.value));
      };

      window.addEventListener('keydown', this._onKeyDown, { passive: false });
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);

      this.canvas.addEventListener('pointermove', this._onPointerMove);
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
      this.slider.addEventListener('input', this._onSliderInput);
    }

    getState() {
      let aimX = 0;
      let aimY = 0;
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) aimX -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) aimX += 1;

      let tempDir = 0;
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) tempDir += 1;
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) tempDir -= 1;

      const fine = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const wheel = this.wheelDelta;
      this.wheelDelta = 0;

      // Also support keyboard Q/E for vertical aiming
      if (this.keys.has('KeyQ')) aimY -= 1;
      if (this.keys.has('KeyE')) aimY += 1;

      if (aimX !== 0 || aimY !== 0) {
        this.pointerActive = false;
      }

      return {
        aimX,
        aimY,
        tempDir,
        fine,
        wheel,
        pointerNorm: this.pointerNorm,
        pointerActive: this.pointerActive,
      };
    }

    destroy() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('wheel', this._onWheel);
      this.slider.removeEventListener('input', this._onSliderInput);
    }
  }

  FP.InputController = InputController;
})((window.FP = window.FP || {}));
