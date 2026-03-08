/**
 * UIManager.js — DOM元素更新、弹窗管理、关卡选择网格
 */
class UIManager {
  constructor(engine) {
    this.engine = engine;
    this._toastContainer = document.getElementById('toast-container');
    this._screens = {
      'loading-screen':    document.getElementById('loading-screen'),
      'main-menu':         document.getElementById('main-menu'),
      'game-screen':       document.getElementById('game-screen'),
      'level-select-screen': document.getElementById('level-select-screen'),
    };

    this._bindButtons();
    this._buildLevelGrid();
    this._simulateLoading();
  }

  // ===== 屏幕切换 =====
  showScreen(id) {
    for (const [k, el] of Object.entries(this._screens)) {
      if (el) el.classList.toggle('active', k === id);
    }
  }

  showOverlay(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  hideOverlay(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  // ===== 加载模拟 =====
  _simulateLoading() {
    const bar  = document.getElementById('loading-bar');
    const text = document.getElementById('loading-text');
    const steps = ['初始化物理引擎...', '加载关卡数据...', '准备音效...', '就绪！'];
    let i = 0;
    const tick = () => {
      i++;
      if (bar) bar.style.width = (i / steps.length * 100) + '%';
      if (text) text.textContent = steps[Math.min(i, steps.length - 1)];
    };
    tick();
    const iv = setInterval(() => {
      tick();
      if (i >= steps.length) {
        clearInterval(iv);
        setTimeout(() => this.showScreen('main-menu'), 300);
      }
    }, 350);
  }

  // ===== 按钮绑定 =====
  _bindButtons() {
    const e = this.engine;

    this._bind('btn-start', () => e.startGame());
    this._bind('btn-select-level', () => {
      this._buildLevelGrid();
      this.showScreen('level-select-screen');
    });
    this._bind('btn-settings', () => {
      this._applySettingsToUI();
      this.showOverlay('settings-overlay');
    });
    this._bind('btn-back-from-levels', () => this.showScreen('main-menu'));

    // 暂停弹窗
    this._bind('btn-pause',        () => e.pause());
    this._bind('btn-resume',       () => e.resume());
    this._bind('btn-restart',      () => e.restart());
    this._bind('btn-back-to-menu', () => e.goToMenu());

    // 游戏结束弹窗
    this._bind('btn-play-again',    () => e.restart());
    this._bind('btn-next-level',    () => e.nextLevel());
    this._bind('btn-menu-from-over',() => e.goToMenu());

    // 设置
    this._bind('btn-close-settings', () => {
      this._saveSettings();
      this.hideOverlay('settings-overlay');
    });
    this._bind('btn-reset-data', () => {
      if (confirm('确认重置所有游戏数据？')) {
        e.storage.resetAll();
        this.hideOverlay('settings-overlay');
        this.updateMenuStats();
        this._buildLevelGrid();
        this.showToast('数据已重置', 'level');
      }
    });
  }

  _bind(id, fn) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  }

  // ===== HUD更新 =====
  updateHUD() {
    const e = this.engine;
    const b = e.board;
    const lm = e.levelMgr;

    this._setText('score-display',  b.score.toLocaleString());
    this._setText('target-display', lm.getTargetScore().toLocaleString());
    this._setText('level-display',  lm.getCurrentLevel());
    this._setText('combo-display',  b.combo >= 0 ? b.combo : 0);
    this._setText('lines-display',  b.lines);

    // 进度条
    const progress = Math.min(1, b.score / lm.getTargetScore());
    const bar = document.getElementById('level-progress');
    if (bar) bar.style.width = (progress * 100) + '%';
  }

  updateMenuStats() {
    const e = this.engine;
    this._setText('menu-highscore', (e.storage.get('highscore') || 0).toLocaleString());
    this._setText('menu-coins',     (e.storage.get('coins')     || 0).toLocaleString());
    this._setText('menu-level',     e.storage.get('currentLevel') || 1);
    this._setText('coins-in-levels',e.storage.get('coins')     || 0);
  }

  _setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  // ===== 游戏结束弹窗 =====
  showGameOver(isLevelClear, score, lines, combo, coinsEarned, hasNext = false) {
    const title = document.getElementById('gameover-title');
    if (title) title.textContent = isLevelClear ? '🎉 关卡通过！' : '游戏结束';
    this._setText('go-score', score.toLocaleString());
    this._setText('go-lines', lines);
    this._setText('go-combo', combo);
    this._setText('go-coins', `+${coinsEarned} 🪙`);

    const coinsRow = document.getElementById('go-coins-row');
    if (coinsRow) coinsRow.style.display = coinsEarned > 0 ? '' : 'none';

    const nextBtn = document.getElementById('btn-next-level');
    if (nextBtn) nextBtn.style.display = hasNext ? '' : 'none';

    this.showOverlay('gameover-overlay');
  }

  // ===== 消行Toast =====
  showClearToast(count, combo) {
    const labels = ['', '单消！', '双消！', '三消！', '俄罗斯方块！'];
    const label = labels[Math.min(count, 4)] || `消${count}行！`;
    const type = count >= 4 ? 'tetris' : 'level';
    this.showToast(label, type);
    if (combo > 0) {
      setTimeout(() => this.showToast(`${combo} 连击！`, 'combo'), 150);
    }
  }

  showToast(msg, type = '') {
    if (!this._toastContainer) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    this._toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 2100);
  }

  // ===== 关卡选择网格 =====
  _buildLevelGrid() {
    const grid = document.getElementById('level-grid');
    if (!grid || !this.engine.levelMgr) return;
    grid.innerHTML = '';
    const lm = this.engine.levelMgr;
    const levels = this.engine.levelConfig?.levels || [];
    const unlocked = lm.getUnlockedLevel();
    const current  = lm.getCurrentLevel();

    levels.forEach(lvl => {
      const card = document.createElement('div');
      const isUnlocked = lvl.level <= unlocked;
      const isCurrent  = lvl.level === current;
      const isCompleted= lvl.level < unlocked;

      card.className = 'level-card' +
        (isUnlocked  ? ' unlocked'  : ' locked') +
        (isCurrent   ? ' current'   : '') +
        (isCompleted ? ' completed' : '');

      card.innerHTML = isUnlocked
        ? `<div class="level-num">${lvl.level}</div>
           <div class="level-name">${lvl.name}</div>
           <div class="level-stars">${lvl.speedLabel || ''}</div>`
        : `<div class="level-lock">🔒</div>
           <div class="level-num" style="opacity:0.4">${lvl.level}</div>`;

      if (isUnlocked) {
        card.addEventListener('click', () => {
          this.engine.startGame(lvl.level);
        });
      }
      grid.appendChild(card);
    });

    this._setText('coins-in-levels', this.engine.storage.get('coins') || 0);
  }

  // ===== 设置同步 =====
  _applySettingsToUI() {
    const s = this.engine.storage;
    ['music','sfx','physics','touch','ghost'].forEach(k => {
      const el = document.getElementById(`setting-${k}`);
      if (el) el.checked = s.getSetting(k);
    });
  }

  _saveSettings() {
    const e = this.engine;
    ['music','sfx','physics','touch','ghost'].forEach(k => {
      const el = document.getElementById(`setting-${k}`);
      if (el) {
        e.storage.updateSetting(k, el.checked);
      }
    });
    // 应用设置
    e.physics.setEnabled(e.storage.getSetting('physics'));
    e.renderer.setShowGhost(e.storage.getSetting('ghost'));
    e.audio.setMusicEnabled(e.storage.getSetting('music'));
    e.audio.setSfxEnabled(e.storage.getSetting('sfx'));
    e.input.setTouchControlsVisible(e.storage.getSetting('touch'));
  }
}
