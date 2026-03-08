/**
 * BoardState.js — 棋盘逻辑：方块定义、碰撞检测、消行、评分
 */
class BoardState {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.grid = this._emptyGrid();
    this.currentPiece = null;
    this.heldPiece = null;
    this.holdUsed = false;
    this.nextQueue = [];
    this.bag = [];
    this.score = 0;
    this.lines = 0;
    this.combo = -1;
    this.maxCombo = 0;
    this.totalLinesCleared = 0;
    this.lastClearCount = 0;
  }

  // ===== 七种方块定义（SRS标准旋转） =====
  static PIECES = {
    I: {
      color: '#22d3ee',
      shadow: '#0e7490',
      glow: 'rgba(34,211,238,0.6)',
      shapes: [
        [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
        [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
        [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
      ]
    },
    O: {
      color: '#fbbf24',
      shadow: '#92400e',
      glow: 'rgba(251,191,36,0.6)',
      shapes: [
        [[1,1],[1,1]],
        [[1,1],[1,1]],
        [[1,1],[1,1]],
        [[1,1],[1,1]],
      ]
    },
    T: {
      color: '#c084fc',
      shadow: '#6b21a8',
      glow: 'rgba(192,132,252,0.6)',
      shapes: [
        [[0,1,0],[1,1,1],[0,0,0]],
        [[0,1,0],[0,1,1],[0,1,0]],
        [[0,0,0],[1,1,1],[0,1,0]],
        [[0,1,0],[1,1,0],[0,1,0]],
      ]
    },
    S: {
      color: '#34d399',
      shadow: '#065f46',
      glow: 'rgba(52,211,153,0.6)',
      shapes: [
        [[0,1,1],[1,1,0],[0,0,0]],
        [[0,1,0],[0,1,1],[0,0,1]],
        [[0,0,0],[0,1,1],[1,1,0]],
        [[1,0,0],[1,1,0],[0,1,0]],
      ]
    },
    Z: {
      color: '#f87171',
      shadow: '#7f1d1d',
      glow: 'rgba(248,113,113,0.6)',
      shapes: [
        [[1,1,0],[0,1,1],[0,0,0]],
        [[0,0,1],[0,1,1],[0,1,0]],
        [[0,0,0],[1,1,0],[0,1,1]],
        [[0,1,0],[1,1,0],[1,0,0]],
      ]
    },
    J: {
      color: '#60a5fa',
      shadow: '#1e3a8a',
      glow: 'rgba(96,165,250,0.6)',
      shapes: [
        [[1,0,0],[1,1,1],[0,0,0]],
        [[0,1,1],[0,1,0],[0,1,0]],
        [[0,0,0],[1,1,1],[0,0,1]],
        [[0,1,0],[0,1,0],[1,1,0]],
      ]
    },
    L: {
      color: '#fb923c',
      shadow: '#7c2d12',
      glow: 'rgba(251,146,60,0.6)',
      shapes: [
        [[0,0,1],[1,1,1],[0,0,0]],
        [[0,1,0],[0,1,0],[0,1,1]],
        [[0,0,0],[1,1,1],[1,0,0]],
        [[1,1,0],[0,1,0],[0,1,0]],
      ]
    },
  };

  static PIECE_TYPES = ['I','O','T','S','Z','J','L'];

  // SRS壁踢偏移表
  static WALL_KICKS = {
    normal: [
      [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]], // 0→1
      [[0,0],[1,0],[1,-1],[0,2],[1,2]],       // 1→2
      [[0,0],[1,0],[1,1],[0,-2],[1,-2]],      // 2→3
      [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],   // 3→0
    ],
    I: [
      [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],    // 0→1
      [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],    // 1→2
      [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],    // 2→3
      [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],    // 3→0
    ]
  };

  _emptyGrid() {
    return Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
  }

  reset() {
    this.grid = this._emptyGrid();
    this.currentPiece = null;
    this.heldPiece = null;
    this.holdUsed = false;
    this.nextQueue = [];
    this.bag = [];
    this.score = 0;
    this.lines = 0;
    this.combo = -1;
    this.maxCombo = 0;
    this.totalLinesCleared = 0;
    this.lastClearCount = 0;
    this._refillQueue(6);
  }

  // ===== 7-bag随机生成 =====
  _drawFromBag() {
    if (this.bag.length === 0) {
      this.bag = [...BoardState.PIECE_TYPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop();
  }

  _refillQueue(count) {
    while (this.nextQueue.length < count) {
      this.nextQueue.push(this._drawFromBag());
    }
  }

  spawnPiece() {
    this._refillQueue(6);
    const type = this.nextQueue.shift();
    this._refillQueue(6);
    const def = BoardState.PIECES[type];
    const shape = def.shapes[0];
    const col = Math.floor((this.cols - shape[0].length) / 2);
    this.currentPiece = {
      type,
      rotation: 0,
      x: col,
      y: -1,
      color: def.color,
      shadow: def.shadow,
      glow: def.glow,
    };
    this.holdUsed = false;
    // 如果生成位置已被占用 → 游戏结束
    if (!this._isValidPosition(this.currentPiece)) {
      return false;
    }
    return true;
  }

  getShape(piece) {
    const def = BoardState.PIECES[piece.type];
    return def.shapes[piece.rotation % def.shapes.length];
  }

  _isValidPosition(piece, dx = 0, dy = 0, rot = null) {
    const rotation = rot !== null ? rot : piece.rotation;
    const def = BoardState.PIECES[piece.type];
    const shape = def.shapes[rotation % def.shapes.length];
    const nx = piece.x + dx;
    const ny = piece.y + dy;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const gx = nx + c;
        const gy = ny + r;
        if (gx < 0 || gx >= this.cols) return false;
        if (gy >= this.rows) return false;
        if (gy >= 0 && this.grid[gy][gx]) return false;
      }
    }
    return true;
  }

  // ===== 移动操作 =====
  moveLeft()  { return this._tryMove(-1, 0); }
  moveRight() { return this._tryMove(1, 0); }
  moveDown()  {
    if (this._tryMove(0, 1)) return true;
    this._lockPiece();
    return false;
  }

  _tryMove(dx, dy) {
    if (!this.currentPiece) return false;
    if (this._isValidPosition(this.currentPiece, dx, dy)) {
      this.currentPiece.x += dx;
      this.currentPiece.y += dy;
      return true;
    }
    return false;
  }

  hardDrop() {
    if (!this.currentPiece) return 0;
    let dropped = 0;
    while (this._isValidPosition(this.currentPiece, 0, 1)) {
      this.currentPiece.y++;
      dropped++;
    }
    // Note: locking is handled by GameEngine._lockAndSpawn()
    return dropped;
  }

  // SRS旋转
  rotate(dir = 1) {
    if (!this.currentPiece) return false;
    const p = this.currentPiece;
    const def = BoardState.PIECES[p.type];
    const numRots = def.shapes.length;
    const newRot = ((p.rotation + dir) % numRots + numRots) % numRots;
    const kickTable = (p.type === 'I') ? BoardState.WALL_KICKS.I : BoardState.WALL_KICKS.normal;
    const kickIndex = dir === 1 ? p.rotation : ((newRot));
    const kicks = kickTable[kickIndex % kickTable.length] || [[0,0]];

    for (const [kx, ky] of kicks) {
      if (this._isValidPosition(p, kx, ky, newRot)) {
        p.x += kx;
        p.y += ky;
        p.rotation = newRot;
        return { kicked: kx !== 0 || ky !== 0 };
      }
    }
    return false;
  }

  holdPiece() {
    if (!this.currentPiece || this.holdUsed) return false;
    const type = this.currentPiece.type;
    const prevHeld = this.heldPiece;
    this.heldPiece = type;

    if (prevHeld) {
      // 将存储的方块放回场上
      const def = BoardState.PIECES[prevHeld];
      const shape = def.shapes[0];
      const col = Math.floor((this.cols - shape[0].length) / 2);
      this.currentPiece = {
        type: prevHeld,
        rotation: 0,
        x: col,
        y: -1,
        color: def.color,
        shadow: def.shadow,
        glow: def.glow,
      };
    } else {
      // 没有存储方块，从队列取下一个
      this._refillQueue(6);
      const nextType = this.nextQueue.shift();
      this._refillQueue(6);
      const def = BoardState.PIECES[nextType];
      const shape = def.shapes[0];
      const col = Math.floor((this.cols - shape[0].length) / 2);
      this.currentPiece = {
        type: nextType,
        rotation: 0,
        x: col,
        y: -1,
        color: def.color,
        shadow: def.shadow,
        glow: def.glow,
      };
    }
    this.holdUsed = true;
    return true;
  }

  // ===== 锁定方块到棋盘 =====
  _lockPiece() {
    const p = this.currentPiece;
    const shape = this.getShape(p);
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const gy = p.y + r;
        const gx = p.x + c;
        if (gy >= 0 && gy < this.rows && gx >= 0 && gx < this.cols) {
          this.grid[gy][gx] = { color: p.color, shadow: p.shadow, glow: p.glow, type: p.type };
        }
      }
    }
    this.currentPiece = null;
  }

  // ===== 消行处理，返回消除的行索引 =====
  clearLines(scoring) {
    const clearedRows = [];
    for (let r = this.rows - 1; r >= 0; r--) {
      if (this.grid[r].every(cell => cell !== null)) {
        clearedRows.push(r);
      }
    }
    if (clearedRows.length === 0) {
      this.combo = -1;
      this.lastClearCount = 0;
      return { cleared: [], score: 0 };
    }

    // 移除行
    for (const r of clearedRows) {
      this.grid.splice(r, 1);
      this.grid.unshift(Array(this.cols).fill(null));
    }

    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.lines += clearedRows.length;
    this.totalLinesCleared += clearedRows.length;
    this.lastClearCount = clearedRows.length;

    // 计分
    const base = scoring[clearedRows.length] || 100;
    const comboBonus = this.combo > 0 ? this.combo * (scoring.combo || 50) : 0;
    const earned = base + comboBonus;
    this.score += earned;
    return { cleared: clearedRows, score: earned, combo: this.combo };
  }

  addSoftDropScore(rows, scoring) {
    this.score += rows * (scoring.softDrop || 1);
  }
  addHardDropScore(rows, scoring) {
    this.score += rows * (scoring.hardDrop || 2);
  }

  // 幽灵方块位置
  getGhostY() {
    if (!this.currentPiece) return null;
    let ghostY = this.currentPiece.y;
    while (this._isValidPosition(this.currentPiece, 0, ghostY - this.currentPiece.y + 1)) {
      ghostY++;
    }
    return ghostY;
  }

  // 棋盘是否溢出（游戏结束）
  isTopOut() {
    for (let c = 0; c < this.cols; c++) {
      if (this.grid[0][c] || this.grid[1][c]) return true;
    }
    return false;
  }
}
