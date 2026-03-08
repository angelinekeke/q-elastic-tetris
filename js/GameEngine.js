/**
 * GameEngine.js — 主循环、状态机、模块协调
 */
class GameEngine {
  constructor() {
    this.config      = null;
    this.physConfig  = null;
    this.levelConfig = null;
    this.board       = null;
    this.renderer    = null;
    this.physics     = null;
    this.input       = null;
    this.levelMgr    = null;
    this.storage     = null;
    this.ui          = null;
    this.audio       = null;

    this.state = 'loading'; // loading | menu | playing | paused | gameover
    this.dropTimer  = 0;
    this.lastTime   = 0;
    this.rafId      = null;
    this.lockDelay  = 0;
    this.lockMax    = 500;
    this.lockTouching = false;

    this.softDropping = false;
    this._initialized = false;
  }

  async init() {
    // 配置内嵌（无需服务器，直接双击index.html可运行）
    const gameCfg = {
      "board": { "cols": 10, "rows": 20, "cellSize": 32 },
      "canvas": { "width": 320, "height": 640 },
      "touch": { "swipeThreshold": 30, "tapMaxDistance": 10, "doubleTapInterval": 300 },
      "das": { "delay": 170, "interval": 50 },
      "preview": { "count": 3 },
      "scoring": { "single": 100, "double": 300, "triple": 500, "tetris": 800, "softDrop": 1, "hardDrop": 2, "combo": 50 },
      "startingLevel": 1, "maxLevel": 20
    };
    const physCfg = {
      "spring": { "stiffness": 0.18, "damping": 0.72 },
      "landing": { "scaleYCompress": 0.18, "scaleXExpand": 0.11 },
      "rotation": { "scaleSwing": 0.08, "residualAngle": 5 },
      "wallBounce": { "offsetX": 4 },
      "stack": { "scaleYReduce": 0.06, "maxReduce": 0.12 },
      "glow": { "landingDuration": 500, "clearDuration": 800 }
    };
    const levelsCfg = {
      "coinRewardPerLevel": 100,
      "levels": [
        { "level": 1,  "dropInterval": 1000, "targetScore": 500,   "name": "初学者",   "speedLabel": "★☆☆☆" },
        { "level": 2,  "dropInterval": 950,  "targetScore": 1000,  "name": "热身",     "speedLabel": "★☆☆☆" },
        { "level": 3,  "dropInterval": 900,  "targetScore": 1700,  "name": "起步",     "speedLabel": "★☆☆☆" },
        { "level": 4,  "dropInterval": 850,  "targetScore": 2400,  "name": "进入状态", "speedLabel": "★☆☆☆" },
        { "level": 5,  "dropInterval": 800,  "targetScore": 3200,  "name": "稳定",     "speedLabel": "★★☆☆" },
        { "level": 6,  "dropInterval": 730,  "targetScore": 4200,  "name": "加速",     "speedLabel": "★★☆☆" },
        { "level": 7,  "dropInterval": 660,  "targetScore": 5500,  "name": "节奏感",   "speedLabel": "★★☆☆" },
        { "level": 8,  "dropInterval": 580,  "targetScore": 7000,  "name": "进阶",     "speedLabel": "★★☆☆" },
        { "level": 9,  "dropInterval": 520,  "targetScore": 8500,  "name": "熟练",     "speedLabel": "★★★☆" },
        { "level": 10, "dropInterval": 470,  "targetScore": 10200, "name": "高手",     "speedLabel": "★★★☆" },
        { "level": 11, "dropInterval": 420,  "targetScore": 12200, "name": "挑战",     "speedLabel": "★★★☆" },
        { "level": 12, "dropInterval": 380,  "targetScore": 14500, "name": "急速",     "speedLabel": "★★★☆" },
        { "level": 13, "dropInterval": 345,  "targetScore": 17000, "name": "精准",     "speedLabel": "★★★★" },
        { "level": 14, "dropInterval": 315,  "targetScore": 19500, "name": "极限",     "speedLabel": "★★★★" },
        { "level": 15, "dropInterval": 280,  "targetScore": 23000, "name": "大师前",   "speedLabel": "★★★★" },
        { "level": 16, "dropInterval": 255,  "targetScore": 26500, "name": "大师",     "speedLabel": "★★★★" },
        { "level": 17, "dropInterval": 230,  "targetScore": 30500, "name": "超越",     "speedLabel": "★★★★" },
        { "level": 18, "dropInterval": 205,  "targetScore": 35000, "name": "传说",     "speedLabel": "★★★★" },
        { "level": 19, "dropInterval": 185,  "targetScore": 40000, "name": "神话",     "speedLabel": "★★★★" },
        { "level": 20, "dropInterval": 165,  "targetScore": 46000, "name": "终极大师", "speedLabel": "★★★★" }
      ]
    };
    this.config      = gameCfg;
    this.physConfig  = physCfg;
    this.levelConfig = levelsCfg;

    // 初始化模块
    this.storage  = new StorageManager();
    this.audio    = new AudioManager();
    this.levelMgr = new LevelManager(levelsCfg, this.config, this.storage);
    this.ui       = new UIManager(this);

    const { cols = 10, rows = 20, cellSize = 32 } = this.config.board || {};
    const canvas     = document.getElementById('game-canvas');
    const holdCanvas = document.getElementById('hold-canvas');
    const nextCanvas = document.getElementById('next-canvas');

    // 确保canvas尺寸
    canvas.width  = cols * cellSize;
    canvas.height = rows * cellSize;

    this.board    = new BoardState(cols, rows);
    this.physics  = new Physics(physCfg.spring);
    this.physics.initBoard(rows, cols);

    this.renderer = new Renderer(canvas, holdCanvas, nextCanvas, cellSize);
    this.input    = new InputHandler(canvas, this.config);

    // 绑定输入
    this._bindInput();

    // 自动缩放适应屏幕
    this._scaleCanvas();
    window.addEventListener('resize', () => this._scaleCanvas());

    // 更新菜单UI
    this.ui.updateMenuStats();
    this._initialized = true;

    // 开始主循环（UIManager._simulateLoading 负责切换到主菜单）
    this._loop(0);
  }

  // canvas缩放：用CSS缩放显示尺寸，保持内部分辨率
  _scaleCanvas() {
    const wrapper = document.getElementById('canvas-wrapper');
    const canvas  = document.getElementById('game-canvas');
    if (!wrapper || !canvas) return;

    const hud    = document.getElementById('game-hud');
    const hudH   = hud ? hud.offsetHeight : 56;
    const availH = window.innerHeight - hudH - 16; // 16px底部余量
    const availW = window.innerWidth - 120;         // 120px留给两侧面板

    const scaleH = availH / canvas.height;
    const scaleW = availW / canvas.width;
    const scale  = Math.min(1, scaleH, scaleW);

    // 用CSS尺寸缩放，内部分辨率不变，视觉正确缩小
    canvas.style.width  = Math.floor(canvas.width  * scale) + 'px';
    canvas.style.height = Math.floor(canvas.height * scale) + 'px';
    wrapper.style.width  = canvas.style.width;
    wrapper.style.height = canvas.style.height;
    wrapper.style.transform = '';
  }

  async _loadJSON(path) {
    try {
      const res = await fetch(path);
      return await res.json();
    } catch (e) {
      console.warn(`Failed to load ${path}, using default`);
      return {};
    }
  }

  // ===== 主循环 =====
  _loop(timestamp) {
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    const dt = Math.min(timestamp - this.lastTime, 50); // 最大50ms防跳帧
    this.lastTime = timestamp;

    if (this.state === 'playing') {
      this._update(dt);
    }
    if (this.state === 'playing' || this.state === 'paused') {
      if (this.board && this.renderer) {
        this.physics.update();
        this.renderer.render(this.board, this.physics);
        this.renderer.renderHold(this.board.heldPiece);
        this.renderer.renderNext(this.board.nextQueue, this.config.preview?.count || 3);
      }
    }
  }

  _update(dt) {
    const interval = this.levelMgr.getDropInterval();
    const actualInterval = this.softDropping ? Math.min(interval, 50) : interval;

    this.dropTimer += dt;
    if (this.dropTimer >= actualInterval) {
      this.dropTimer -= actualInterval;
      this._tryGravityDrop(dt);
    }

    // 锁定延迟计时（每帧更新）
    if (this.board.currentPiece && !this.board._isValidPosition(this.board.currentPiece, 0, 1)) {
      this.lockDelay += dt;
      if (this.lockDelay >= this.lockMax) {
        this.lockDelay = 0;
        this._lockAndSpawn();
      }
    } else {
      this.lockDelay = 0;
    }
  }

  _tryGravityDrop() {
    if (!this.board.currentPiece) return;
    const moved = this.board._tryMove(0, 1);
    if (!moved) {
      // 落地但尚未超时，重置下落计时器
      this.dropTimer = 0;
    } else {
      this.lockDelay = 0;
    }
  }

  _lockAndSpawn() {
    const piece = this.board.currentPiece;
    if (!piece) return;

    // 落地物理
    const shape = this.board.getShape(piece);
    if (this.physics.enabled) {
      this.physics.onLanding(
        { shape, x: piece.x, y: piece.y },
        this.physics.boardCellStates,
        this.physConfig
      );
    }
    this.audio.play('land');

    // 锁定
    this.board._lockPiece();

    // 消行
    const scoring = this.config.scoring || {};
    const result = this.board.clearLines({
      1: scoring.single || 100,
      2: scoring.double || 300,
      3: scoring.triple || 500,
      4: scoring.tetris || 800,
      combo: scoring.combo || 50,
    });

    if (result.cleared.length > 0) {
      this.renderer.triggerClearFlash();
      this.physics.onLinesClear(result.cleared, this.physics.boardCellStates, this.physConfig);
      this.audio.play(result.cleared.length >= 4 ? 'tetris' : 'clear');
      this.ui.showClearToast(result.cleared.length, result.combo);
    }

    // 更新UI
    this.ui.updateHUD();

    // 检查关卡通过
    if (this.board.score >= this.levelMgr.getTargetScore()) {
      this._levelClear();
      return;
    }

    // 生成新方块
    const ok = this.board.spawnPiece();
    this.physics.resetCurrentPiece();
    this.lockDelay = 0;
    this.lockTouching = false;

    if (!ok) {
      this._gameOver(false);
    }
    this.renderer.renderHold(this.board.heldPiece);
    this.renderer.renderNext(this.board.nextQueue, this.config.preview?.count || 3);
  }

  // ===== 输入绑定 =====
  _bindInput() {
    this.input
      .on('moveLeft', () => {
        if (this.state !== 'playing') return;
        const moved = this.board.moveLeft();
        if (!moved) this.physics.onWallBounce(-1, this.physConfig);
        else { this.lockDelay = 0; this.ui.updateHUD(); }
      })
      .on('moveRight', () => {
        if (this.state !== 'playing') return;
        const moved = this.board.moveRight();
        if (!moved) this.physics.onWallBounce(1, this.physConfig);
        else { this.lockDelay = 0; this.ui.updateHUD(); }
      })
      .on('softDrop', () => {
        if (this.state !== 'playing') return;
        const moved = this.board._tryMove(0, 1);
        if (moved) {
          this.board.addSoftDropScore(1, this.config.scoring || {});
          this.dropTimer = 0;
          this.lockDelay = 0;
          this.ui.updateHUD();
        }
      })
      .on('hardDrop', () => {
        if (this.state !== 'playing') return;
        const rows = this.board.hardDrop();
        this.board.addHardDropScore(rows, this.config.scoring || {});
        this.audio.play('drop');
        this._lockAndSpawn();
      })
      .on('rotateCW', () => {
        if (this.state !== 'playing') return;
        const res = this.board.rotate(1);
        if (res) {
          this.physics.onRotate(1, this.physConfig);
          this.lockDelay = 0;
          this.audio.play('rotate');
        }
      })
      .on('rotateCCW', () => {
        if (this.state !== 'playing') return;
        const res = this.board.rotate(-1);
        if (res) {
          this.physics.onRotate(-1, this.physConfig);
          this.lockDelay = 0;
          this.audio.play('rotate');
        }
      })
      .on('hold', () => {
        if (this.state !== 'playing') return;
        const ok = this.board.holdPiece();
        if (ok) {
          this.physics.resetCurrentPiece();
          this.audio.play('hold');
          this.renderer.renderHold(this.board.heldPiece);
        }
      })
      .on('pause', () => {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      });
  }

  // ===== 游戏流程 =====
  startGame(level = null) {
    const startLevel = level !== null ? level : this.levelMgr.getCurrentLevel();
    this.levelMgr.setLevel(startLevel);
    this.board.reset();
    this.physics.initBoard(this.config.board.rows, this.config.board.cols);
    this.physics.setEnabled(this.storage.get('settings')?.physics !== false);
    this.renderer.setShowGhost(this.storage.get('settings')?.ghost !== false);

    this.board.spawnPiece();
    this.physics.resetCurrentPiece();
    this.dropTimer  = 0;
    this.lockDelay  = 0;
    this.softDropping = false;
    this.state = 'playing';
    this.ui.showScreen('game-screen');
    this.ui.updateHUD();
    this.audio.startBGM();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.pauseBGM();
    this.ui.showOverlay('pause-overlay');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.audio.resumeBGM();
    this.ui.hideOverlay('pause-overlay');
  }

  restart() {
    this.ui.hideOverlay('pause-overlay');
    this.ui.hideOverlay('gameover-overlay');
    this.startGame(this.levelMgr.getCurrentLevel());
  }

  _gameOver(isTopOut = true) {
    this.state = 'gameover';
    this.audio.stopBGM();
    this.audio.play('gameover');

    // 更新最高分
    const hs = this.storage.get('highscore') || 0;
    if (this.board.score > hs) {
      this.storage.set('highscore', this.board.score);
    }
    this.ui.showGameOver(false, this.board.score, this.board.lines, this.board.maxCombo, 0);
  }

  _levelClear() {
    this.state = 'gameover';
    this.audio.stopBGM();
    this.audio.play('levelup');

    // 发放金币
    const coinsEarned = this.levelConfig.coinRewardPerLevel || 100;
    const coins = (this.storage.get('coins') || 0) + coinsEarned;
    this.storage.set('coins', coins);

    // 解锁下一关
    const nextLevel = this.levelMgr.getCurrentLevel() + 1;
    const unlocked = this.storage.get('unlockedLevel') || 1;
    if (nextLevel > unlocked && nextLevel <= this.config.maxLevel) {
      this.storage.set('unlockedLevel', nextLevel);
    }
    this.storage.set('currentLevel', nextLevel <= this.config.maxLevel ? nextLevel : this.config.maxLevel);

    // 更新最高分
    const hs = this.storage.get('highscore') || 0;
    if (this.board.score > hs) {
      this.storage.set('highscore', this.board.score);
    }

    this.ui.showGameOver(true, this.board.score, this.board.lines, this.board.maxCombo, coinsEarned,
      nextLevel <= this.config.maxLevel);
  }

  goToMenu() {
    this.state = 'menu';
    this.audio.stopBGM();
    this.ui.hideOverlay('pause-overlay');
    this.ui.hideOverlay('gameover-overlay');
    this.ui.showScreen('main-menu');
    this.ui.updateMenuStats();
  }

  nextLevel() {
    this.ui.hideOverlay('gameover-overlay');
    const next = Math.min(this.levelMgr.getCurrentLevel() + 1, this.config.maxLevel);
    this.startGame(next);
  }
}

// ===== 启动 =====
window.addEventListener('DOMContentLoaded', async () => {
  const engine = new GameEngine();
  window.engine = engine; // 便于调试
  await engine.init();
});
