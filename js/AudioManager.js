/**
 * AudioManager.js — Web Audio API合成音效
 */
class AudioManager {
  constructor() {
    this._ctx = null;
    this._bgmNode = null;
    this._bgmGain = null;
    this._masterGain = null;
    this._musicEnabled = true;
    this._sfxEnabled   = true;
    this._bgmRunning   = false;
    this._bgmInterval  = null;
  }

  _getCtx() {
    if (!this._ctx) {
      try {
        this._ctx = new (window.AudioContext || window.webkitAudioContext)();
        this._masterGain = this._ctx.createGain();
        this._masterGain.gain.value = 0.35;
        this._masterGain.connect(this._ctx.destination);
        this._bgmGain = this._ctx.createGain();
        this._bgmGain.gain.value = 0.22;
        this._bgmGain.connect(this._masterGain);
      } catch {
        return null;
      }
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume();
    }
    return this._ctx;
  }

  _playTone(freq, type, duration, gainVal = 0.3, delay = 0) {
    if (!this._sfxEnabled) return;
    const ctx = this._getCtx();
    if (!ctx) return;
    try {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(this._masterGain || ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    } catch {}
  }

  play(sound) {
    switch (sound) {
      case 'rotate':
        this._playTone(440, 'sine', 0.06, 0.15);
        break;
      case 'land':
        this._playTone(120, 'square', 0.12, 0.25);
        this._playTone(80,  'square', 0.08, 0.15, 0.06);
        break;
      case 'clear':
        this._playTone(523, 'sine', 0.1, 0.2);
        this._playTone(659, 'sine', 0.1, 0.2, 0.1);
        this._playTone(784, 'sine', 0.15, 0.2, 0.2);
        break;
      case 'tetris':
        [523,659,784,1047].forEach((f, i) => {
          this._playTone(f, 'sine', 0.15, 0.25, i * 0.08);
        });
        break;
      case 'drop':
        this._playTone(200, 'sawtooth', 0.1, 0.3);
        this._playTone(100, 'sawtooth', 0.08, 0.2, 0.05);
        break;
      case 'hold':
        this._playTone(300, 'triangle', 0.1, 0.2);
        this._playTone(400, 'triangle', 0.08, 0.15, 0.08);
        break;
      case 'levelup':
        [523,659,784,1047,1319].forEach((f, i) => {
          this._playTone(f, 'sine', 0.2, 0.3, i * 0.1);
        });
        break;
      case 'gameover':
        this._playTone(400, 'sawtooth', 0.4, 0.3);
        this._playTone(300, 'sawtooth', 0.4, 0.25, 0.2);
        this._playTone(200, 'sawtooth', 0.5, 0.2, 0.45);
        break;
      case 'move':
        this._playTone(330, 'sine', 0.04, 0.08);
        break;
    }
  }

  // ===== BGM生成（arpeggio） =====
  startBGM() {
    if (!this._musicEnabled) return;
    this.stopBGM();
    const ctx = this._getCtx();
    if (!ctx) return;
    this._bgmRunning = true;

    const scale = [261.6, 293.7, 329.6, 349.2, 392.0, 440.0, 493.9, 523.3];
    let noteIdx = 0;
    const pattern = [0,2,4,7,4,2,0,2, 4,5,7,9,7,5,4,2];

    const playNote = () => {
      if (!this._bgmRunning) return;
      if (!this._musicEnabled) return;
      try {
        const freq = scale[pattern[noteIdx % pattern.length] % scale.length];
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(this._bgmGain);
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
        noteIdx++;
      } catch {}
    };

    this._bgmInterval = setInterval(playNote, 200);
    playNote();
  }

  pauseBGM() {
    clearInterval(this._bgmInterval);
    clearInterval(this._bgmPadInterval);
    this._bgmInterval = null;
    this._bgmPadInterval = null;
  }

  resumeBGM() {
    if (this._musicEnabled && this._bgmRunning) {
      this.startBGM();
    }
  }

  stopBGM() {
    this._bgmRunning = false;
    clearInterval(this._bgmInterval);
    clearInterval(this._bgmPadInterval);
    this._bgmInterval = null;
    this._bgmPadInterval = null;
  }

  setMusicEnabled(val) {
    this._musicEnabled = val;
    if (!val) this.stopBGM();
  }

  setSfxEnabled(val) {
    this._sfxEnabled = val;
  }
}
