/**
 * StorageManager.js — localStorage持久化
 */
class StorageManager {
  constructor(prefix = 'qtetris_') {
    this.prefix = prefix;
    this._defaults = {
      coins:          0,
      highscore:      0,
      currentLevel:   1,
      unlockedLevel:  1,
      settings: {
        music:    true,
        sfx:      true,
        physics:  true,
        touch:    true,
        ghost:    true,
      }
    };
    this._ensure();
  }

  _ensure() {
    for (const [k, v] of Object.entries(this._defaults)) {
      if (this.get(k) === null) {
        this.set(k, v);
      }
    }
  }

  get(key) {
    try {
      const raw = localStorage.getItem(this.prefix + key);
      if (raw === null) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  set(key, value) {
    try {
      localStorage.setItem(this.prefix + key, JSON.stringify(value));
    } catch (e) {
      console.warn('StorageManager: failed to save', key, e);
    }
  }

  updateSetting(key, value) {
    const settings = this.get('settings') || { ...this._defaults.settings };
    settings[key] = value;
    this.set('settings', settings);
  }

  getSetting(key) {
    const settings = this.get('settings') || this._defaults.settings;
    return settings[key] !== undefined ? settings[key] : this._defaults.settings[key];
  }

  resetAll() {
    for (const k of Object.keys(this._defaults)) {
      this.set(k, this._defaults[k]);
    }
  }
}
