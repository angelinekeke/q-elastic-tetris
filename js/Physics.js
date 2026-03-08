/**
 * Physics.js — 弹簧阻尼弹性物理模型（视觉效果）
 * 落地：压扁 + offsetY向上弹起再回落（真实Q弹感）
 */
class Physics {
  constructor(config = {}) {
    this.stiffness = config.stiffness || 0.22;
    this.damping   = config.damping   || 0.68;
    this.enabled   = true;

    this.pieceStates     = new Map();
    this.boardCellStates = [];
    this.landingGlow     = [];
  }

  _makeState() {
    return {
      scaleX: 1, scaleXTarget: 1, scaleXVel: 0,
      scaleY: 1, scaleYTarget: 1, scaleYVel: 0,
      offsetX: 0, offsetXTarget: 0, offsetXVel: 0,
      offsetY: 0, offsetYTarget: 0, offsetYVel: 0,
      angle: 0,  angleTarget: 0,  angleVel: 0,
      glow: 0,   glowTarget: 0,   glowVel: 0,
    };
  }

  initBoard(rows, cols) {
    this.boardCellStates = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => this._makeState())
    );
    this.landingGlow = Array.from({ length: rows }, () => Array(cols).fill(0));
  }

  update() {
    if (!this.enabled) return;

    for (const [, state] of this.pieceStates) {
      this._step(state);
    }
    for (const row of this.boardCellStates) {
      for (const state of row) {
        this._step(state);
      }
    }
  }

  _step(s) {
    s.scaleXVel  = this._spring(s.scaleXTarget,  s.scaleX,  s.scaleXVel);  s.scaleX  += s.scaleXVel;
    s.scaleYVel  = this._spring(s.scaleYTarget,  s.scaleY,  s.scaleYVel);  s.scaleY  += s.scaleYVel;
    s.offsetXVel = this._spring(s.offsetXTarget, s.offsetX, s.offsetXVel); s.offsetX += s.offsetXVel;
    s.offsetYVel = this._spring(s.offsetYTarget, s.offsetY, s.offsetYVel); s.offsetY += s.offsetYVel;
    s.angleVel   = this._spring(s.angleTarget,   s.angle,   s.angleVel);   s.angle   += s.angleVel;
    s.glowVel    = this._spring(s.glowTarget,    s.glow,    s.glowVel);    s.glow    += s.glowVel;
  }

  _spring(target, current, vel) {
    return (vel + (target - current) * this.stiffness) * this.damping;
  }

  getCurrentPieceState() {
    if (!this.pieceStates.has('current')) {
      this.pieceStates.set('current', this._makeState());
    }
    return this.pieceStates.get('current');
  }

  resetCurrentPiece() {
    this.pieceStates.set('current', this._makeState());
  }

  // ===== 落地：压扁 + 向上弹起 =====
  onLanding(piece, boardCellStates, config) {
    if (!this.enabled) return;
    const land = config.landing || {};
    const squishY  = land.scaleYCompress || 0.30;  // 更强压扁
    const squishX  = land.scaleXExpand   || 0.18;  // 更强膨胀
    const bounceUp = 10;                             // 向上弹起像素

    const state = this.getCurrentPieceState();

    // 1. 立即压扁
    state.scaleY       = 1 - squishY;
    state.scaleX       = 1 + squishX;
    state.scaleYTarget = 1;
    state.scaleXTarget = 1;
    state.scaleYVel    = 0;
    state.scaleXVel    = 0;

    // 2. 同时向上弹起
    state.offsetY       = -bounceUp;
    state.offsetYTarget = 0;
    state.offsetYVel    = 1.5; // 给一个初始向下速度，制造弹跳感

    // 3. 发光
    state.glow       = 1;
    state.glowTarget = 0;

    // 棋盘格子也压扁
    if (piece && boardCellStates) {
      const shape = piece.shape;
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const gy = piece.y + r;
          const gx = piece.x + c;
          if (gy >= 0 && gy < boardCellStates.length && gx >= 0 && gx < boardCellStates[0].length) {
            const s = boardCellStates[gy][gx];
            s.scaleY    = 1 - squishY;
            s.scaleX    = 1 + squishX;
            s.scaleYTarget = 1;
            s.scaleXTarget = 1;
            s.scaleYVel = 0;
            s.scaleXVel = 0;
            s.offsetY       = -bounceUp * 0.5;
            s.offsetYTarget = 0;
            s.offsetYVel    = 0.8;
            s.glow       = 1;
            s.glowTarget = 0;
          }
        }
      }
    }
  }

  // ===== 旋转摆动 =====
  onRotate(dir, config) {
    if (!this.enabled) return;
    const rot   = config.rotation || {};
    const swing = rot.scaleSwing    || 0.12;
    const angle = (rot.residualAngle || 8) * dir;

    const state = this.getCurrentPieceState();
    state.scaleX    = 1 + swing;
    state.scaleY    = 1 - swing * 0.6;
    state.scaleXTarget = 1;
    state.scaleYTarget = 1;
    state.scaleXVel = 0;
    state.scaleYVel = 0;
    state.angle       = angle;
    state.angleTarget = 0;
    state.angleVel    = 0;
  }

  // ===== 碰墙震动 =====
  onWallBounce(dir, config) {
    if (!this.enabled) return;
    const wall = config.wallBounce || {};
    const off  = (wall.offsetX || 5) * dir;

    const state = this.getCurrentPieceState();
    state.offsetX       = off;
    state.offsetXTarget = 0;
    state.offsetXVel    = 0;
  }

  // ===== 消行压缩 =====
  onLinesClear(clearedRows, boardCellStates, config) {
    if (!this.enabled || !clearedRows.length) return;
    const stack  = config.stack || {};
    const reduce = stack.scaleYReduce || 0.10;
    const maxRed = stack.maxReduce    || 0.18;

    for (const clearedRow of clearedRows) {
      for (let r = Math.max(0, clearedRow - 3); r <= Math.min(boardCellStates.length - 1, clearedRow + 1); r++) {
        for (let c = 0; c < boardCellStates[0].length; c++) {
          const s = boardCellStates[r][c];
          s.scaleY    = Math.max(1 - maxRed, s.scaleY - reduce);
          s.scaleYTarget = 1;
          s.scaleYVel = 0;
          s.glow       = 0.8;
          s.glowTarget = 0;
        }
      }
    }
  }

  getCellState(r, c) {
    if (this.boardCellStates[r] && this.boardCellStates[r][c]) {
      return this.boardCellStates[r][c];
    }
    return null;
  }

  setEnabled(val) {
    this.enabled = val;
  }
}
