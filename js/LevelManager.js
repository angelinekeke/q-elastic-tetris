/**
 * LevelManager.js — 关卡配置读取、当前关卡管理、通关判断
 */
class LevelManager {
  constructor(levelsCfg, gameCfg, storage) {
    this.levels    = levelsCfg.levels || [];
    this.maxLevel  = gameCfg.maxLevel || 20;
    this.storage   = storage;
    this._current  = storage.get('currentLevel') || 1;
  }

  getCurrentLevel() {
    return this._current;
  }

  setLevel(n) {
    this._current = Math.max(1, Math.min(n, this.maxLevel));
  }

  getLevelData(n = null) {
    const lvl = n !== null ? n : this._current;
    return this.levels.find(l => l.level === lvl) || this.levels[0] || {
      level: 1, dropInterval: 1000, targetScore: 500, name: '关卡1'
    };
  }

  getDropInterval() {
    return this.getLevelData().dropInterval;
  }

  getTargetScore() {
    return this.getLevelData().targetScore;
  }

  getLevelName() {
    return this.getLevelData().name || `关卡 ${this._current}`;
  }

  getUnlockedLevel() {
    return this.storage.get('unlockedLevel') || 1;
  }

  isUnlocked(n) {
    return n <= this.getUnlockedLevel();
  }

  isCompleted(n) {
    return n < this.getUnlockedLevel();
  }
}
