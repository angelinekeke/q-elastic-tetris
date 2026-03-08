/**
 * InputHandler.js — 键盘+触控统一输入封装（支持DAS）
 */
class InputHandler {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.cfg    = config.touch || {};
    this.das    = config.das   || { delay: 170, interval: 50 };

    this.callbacks = {
      moveLeft:   null,
      moveRight:  null,
      softDrop:   null,
      hardDrop:   null,
      rotateCW:   null,
      rotateCCW:  null,
      hold:       null,
      pause:      null,
    };

    this._keys = {};
    this._dasTimer   = null;
    this._dasActive  = false;
    this._dasDir     = 0;    // -1=左, 1=右
    this._softTimer  = null;

    // 触控状态
    this._touchStart  = null;
    this._touchMoved  = false;
    this._lastTapTime = 0;

    this._bindKeyboard();
    this._bindTouch();
    this._bindTouchButtons();
  }

  on(event, cb) {
    this.callbacks[event] = cb;
    return this;
  }

  _fire(event, ...args) {
    if (this.callbacks[event]) this.callbacks[event](...args);
  }

  // ===== 键盘 =====
  _bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (this._keys[e.code]) return; // 防重复
      this._keys[e.code] = true;

      switch (e.code) {
        case 'ArrowLeft':  case 'KeyA': this._startDAS(-1); e.preventDefault(); break;
        case 'ArrowRight': case 'KeyD': this._startDAS(1);  e.preventDefault(); break;
        case 'ArrowDown':  case 'KeyS': this._startSoftDrop(); e.preventDefault(); break;
        case 'ArrowUp':    case 'KeyW': this._fire('rotateCW');  e.preventDefault(); break;
        case 'KeyZ': case 'ControlLeft': this._fire('rotateCCW'); e.preventDefault(); break;
        case 'KeyX':   this._fire('rotateCW'); e.preventDefault(); break;
        case 'Space':  this._fire('hardDrop'); e.preventDefault(); break;
        case 'KeyC':   case 'ShiftLeft': this._fire('hold'); e.preventDefault(); break;
        case 'Escape': case 'KeyP': this._fire('pause'); e.preventDefault(); break;
      }
    });

    document.addEventListener('keyup', (e) => {
      this._keys[e.code] = false;
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA':
          if (this._dasDir === -1) this._stopDAS(); break;
        case 'ArrowRight': case 'KeyD':
          if (this._dasDir === 1) this._stopDAS(); break;
        case 'ArrowDown':  case 'KeyS':
          this._stopSoftDrop(); break;
      }
    });
  }

  _startDAS(dir) {
    this._stopDAS();
    this._dasDir = dir;
    if (dir < 0) this._fire('moveLeft');
    else         this._fire('moveRight');

    this._dasTimer = setTimeout(() => {
      this._dasActive = true;
      this._dasInterval = setInterval(() => {
        if (dir < 0) this._fire('moveLeft');
        else         this._fire('moveRight');
      }, this.das.interval);
    }, this.das.delay);
  }

  _stopDAS() {
    clearTimeout(this._dasTimer);
    clearInterval(this._dasInterval);
    this._dasActive = false;
    this._dasDir = 0;
  }

  _startSoftDrop() {
    this._fire('softDrop');
    this._softTimer = setInterval(() => {
      this._fire('softDrop');
    }, 50);
  }

  _stopSoftDrop() {
    clearInterval(this._softTimer);
    this._softTimer = null;
  }

  // ===== 触控手势 =====
  _bindTouch() {
    const el = this.canvas;
    const threshold = this.cfg.swipeThreshold || 30;
    const tapMax    = this.cfg.tapMaxDistance || 10;
    const dblInt    = this.cfg.doubleTapInterval || 300;

    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      this._touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
      this._touchMoved = false;
    }, { passive: false });

    el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (!this._touchStart) return;
      const t = e.touches[0];
      const dx = t.clientX - this._touchStart.x;
      const dy = t.clientY - this._touchStart.y;

      if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
        this._touchMoved = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          // 水平滑动
          if (dx < 0) this._fire('moveLeft');
          else         this._fire('moveRight');
        } else {
          // 垂直滑动
          if (dy > threshold * 2) this._fire('hardDrop');
          else if (dy > 0)        this._fire('softDrop');
        }
        this._touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
      }
    }, { passive: false });

    el.addEventListener('touchend', (e) => {
      e.preventDefault();
      if (!this._touchStart || this._touchMoved) {
        this._touchStart = null;
        return;
      }
      const now = Date.now();
      const dt  = now - this._lastTapTime;
      this._lastTapTime = now;

      if (dt < dblInt && dt > 0) {
        // 双击→逆时针旋转
        this._fire('rotateCCW');
      } else {
        // 单击→顺时针旋转
        this._fire('rotateCW');
      }
      this._touchStart = null;
    }, { passive: false });
  }

  // ===== 触控按钮 =====
  _bindTouchButtons() {
    const bind = (id, event) => {
      const el = document.getElementById(id);
      if (!el) return;
      let interval = null;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this._fire(event);
        if (event === 'moveLeft' || event === 'moveRight' || event === 'softDrop') {
          interval = setInterval(() => this._fire(event), 80);
        }
      }, { passive: false });
      el.addEventListener('touchend', (e) => {
        e.preventDefault();
        clearInterval(interval);
      }, { passive: false });
      // 鼠标支持（PC调试）
      el.addEventListener('mousedown', () => {
        this._fire(event);
        if (event === 'moveLeft' || event === 'moveRight' || event === 'softDrop') {
          interval = setInterval(() => this._fire(event), 80);
        }
      });
      el.addEventListener('mouseup', () => clearInterval(interval));
    };

    bind('touch-left',      'moveLeft');
    bind('touch-right',     'moveRight');
    bind('touch-soft-drop', 'softDrop');
    bind('touch-hard-drop', 'hardDrop');
    bind('touch-rotate-cw', 'rotateCW');
    bind('touch-rotate-ccw','rotateCCW');
    bind('touch-hold',      'hold');
  }

  destroy() {
    this._stopDAS();
    this._stopSoftDrop();
  }

  setTouchControlsVisible(visible) {
    const el = document.getElementById('touch-controls');
    if (el) el.style.display = visible ? '' : 'none';
  }
}
