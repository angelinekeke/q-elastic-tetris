/**
 * Renderer.js — Canvas绘制：果冻质感五层渲染
 */
class Renderer {
  constructor(gameCanvas, holdCanvas, nextCanvas, cellSize) {
    this.canvas    = gameCanvas;
    this.ctx       = gameCanvas.getContext('2d');
    this.holdCanvas = holdCanvas;
    this.holdCtx   = holdCanvas.getContext('2d');
    this.nextCanvas = nextCanvas;
    this.nextCtx   = nextCanvas.getContext('2d');
    this.cellSize  = cellSize;
    this.showGhost = true;
    this.cols = gameCanvas.width  / cellSize;
    this.rows = gameCanvas.height / cellSize;
    this.flashAlpha = 0; // 消行闪白
  }

  // ===== 主绘制入口 =====
  render(boardState, physics) {
    const ctx = this.ctx;
    const cs  = this.cellSize;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 背景网格
    this._drawGrid(ctx);

    // 幽灵方块
    if (this.showGhost && boardState.currentPiece) {
      const ghostY = boardState.getGhostY();
      this._drawGhost(ctx, boardState.currentPiece, ghostY, cs);
    }

    // 棋盘已落地方块
    this._drawBoard(ctx, boardState, physics, cs);

    // 消行闪光
    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flashAlpha})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.flashAlpha = Math.max(0, this.flashAlpha - 0.06);
    }

    // 当前方块（带物理弹性）
    if (boardState.currentPiece) {
      const physState = physics ? physics.getCurrentPieceState() : null;
      this._drawCurrentPiece(ctx, boardState.currentPiece, boardState, physState, cs);
    }
  }

  _drawGrid(ctx) {
    ctx.strokeStyle = 'rgba(168,85,247,0.06)';
    ctx.lineWidth = 0.5;
    const cs = this.cellSize;
    for (let c = 0; c <= this.cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cs, 0);
      ctx.lineTo(c * cs, this.canvas.height);
      ctx.stroke();
    }
    for (let r = 0; r <= this.rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cs);
      ctx.lineTo(this.canvas.width, r * cs);
      ctx.stroke();
    }
  }

  _drawBoard(ctx, boardState, physics, cs) {
    for (let r = 0; r < boardState.rows; r++) {
      for (let c = 0; c < boardState.cols; c++) {
        const cell = boardState.grid[r][c];
        if (!cell) continue;

        const physState = physics ? physics.getCellState(r, c) : null;
        const x = c * cs;
        const y = r * cs;

        ctx.save();
        if (physState) {
          const cx = x + cs / 2;
          const cy = y + cs / 2 + physState.offsetY;
          ctx.translate(cx, cy);
          ctx.scale(physState.scaleX, physState.scaleY);
          ctx.translate(-cx, -cy);
          // offsetY 平移整格
          if (physState.offsetY !== 0) {
            ctx.translate(physState.offsetX, physState.offsetY);
          }
        }

        this._drawJellyCell(ctx, x, y, cs, cell.color, cell.shadow, physState ? physState.glow : 0);
        ctx.restore();
      }
    }
  }

  _drawCurrentPiece(ctx, piece, boardState, physState, cs) {
    const shape = boardState.getShape(piece);
    ctx.save();

    if (physState) {
      // 以方块组中心为锚点
      const cells = [];
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (shape[r][c]) cells.push({ r, c });
        }
      }
      const avgCx = cells.reduce((s, v) => s + (piece.x + v.c + 0.5) * cs, 0) / cells.length;
      const avgCy = cells.reduce((s, v) => s + (piece.y + v.r + 0.5) * cs, 0) / cells.length;

      ctx.translate(avgCx + physState.offsetX, avgCy + physState.offsetY);
      ctx.rotate(physState.angle * Math.PI / 180);
      ctx.scale(physState.scaleX, physState.scaleY);
      ctx.translate(-avgCx, -avgCy);
    }

    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const x = (piece.x + c) * cs;
        const y = (piece.y + r) * cs;
        if (y + cs < 0) continue; // 超出顶部不绘制
        this._drawJellyCell(ctx, x, y, cs, piece.color, piece.shadow, physState ? physState.glow : 0);
      }
    }
    ctx.restore();
  }

  _drawGhost(ctx, piece, ghostY, cs) {
    // boardState.getShape 需要 boardState，但ghost共享piece的shape
    const def = BoardState.PIECES[piece.type];
    const shape = def.shapes[piece.rotation % def.shapes.length];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const x = (piece.x + c) * cs;
        const y = (ghostY + r) * cs;
        this._drawGhostCell(ctx, x, y, cs, piece.color);
      }
    }
  }

  // ===== 果冻质感五层渲染 =====
  _drawJellyCell(ctx, x, y, cs, color, shadow, glowIntensity = 0) {
    const r = Math.round(cs * 0.18);  // 圆角半径
    const pad = 1.5;                   // 内边距

    // ── 第1层：底色圆角矩形 ──
    ctx.fillStyle = color;
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.fill();

    // ── 发光（落地/消行触发） ──
    if (glowIntensity > 0.01) {
      ctx.save();
      ctx.shadowBlur  = 16 * glowIntensity;
      ctx.shadowColor = color;
      this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
      ctx.fill();
      ctx.restore();
    }

    // ── 第2层：半透明白色覆盖（通透感） ──
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.fill();

    // ── 第3层：径向渐变高光（左上角白色光斑） ──
    const hlSize = cs * 0.55;
    const hlX = x + cs * 0.28;
    const hlY = y + cs * 0.22;
    const radGrad = ctx.createRadialGradient(hlX, hlY, 0, hlX, hlY, hlSize);
    radGrad.addColorStop(0,   'rgba(255,255,255,0.55)');
    radGrad.addColorStop(0.5, 'rgba(255,255,255,0.10)');
    radGrad.addColorStop(1,   'rgba(255,255,255,0)');
    ctx.fillStyle = radGrad;
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.fill();

    // ── 第4层：线性渐变（上浅下深体积感） ──
    const linGrad = ctx.createLinearGradient(x, y, x, y + cs);
    linGrad.addColorStop(0,   'rgba(255,255,255,0.15)');
    linGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
    linGrad.addColorStop(1,   'rgba(0,0,0,0.30)');
    ctx.fillStyle = linGrad;
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.fill();

    // ── 第5层：细白边描边 ──
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.stroke();

    // 底部阴影边
    ctx.strokeStyle = shadow || 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    const rr = r;
    const bx = x + pad, by = y + pad;
    const bw = cs - pad * 2, bh = cs - pad * 2;
    ctx.beginPath();
    ctx.moveTo(bx + rr, by + bh);
    ctx.arcTo(bx, by + bh, bx, by + bh - rr, rr);
    ctx.moveTo(bx + rr, by + bh);
    ctx.lineTo(bx + bw - rr, by + bh);
    ctx.arcTo(bx + bw, by + bh, bx + bw, by + bh - rr, rr);
    ctx.stroke();
  }

  _drawGhostCell(ctx, x, y, cs, color) {
    const r = Math.round(cs * 0.18);
    const pad = 1.5;
    // Use globalAlpha for hex colors
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = color;
    this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, r);
    ctx.fill();
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  // ===== 预览面板 =====
  renderHold(heldType) {
    const ctx = this.holdCtx;
    const cs  = this.cellSize;
    ctx.clearRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);
    if (!heldType) return;
    this._renderMiniPiece(ctx, heldType, this.holdCanvas.width, this.holdCanvas.height, cs);
  }

  renderNext(nextQueue, count = 3) {
    const ctx = this.nextCtx;
    const cs  = this.cellSize;
    ctx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
    const slotH = Math.floor(this.nextCanvas.height / count);
    for (let i = 0; i < Math.min(count, nextQueue.length); i++) {
      this._renderMiniPiece(ctx, nextQueue[i], this.nextCanvas.width, slotH, cs, 0, i * slotH);
    }
  }

  _renderMiniPiece(ctx, type, panelW, panelH, cs, offX = 0, offY = 0) {
    const def = BoardState.PIECES[type];
    const shape = def.shapes[0];
    const miniCs = Math.floor(Math.min(panelW, panelH) / (shape.length + 1));
    const totalW = shape[0].length * miniCs;
    const totalH = shape.length    * miniCs;
    const sx = offX + Math.floor((panelW - totalW) / 2);
    const sy = offY + Math.floor((panelH - totalH) / 2);
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        this._drawJellyCell(ctx, sx + c * miniCs, sy + r * miniCs, miniCs, def.color, def.shadow, 0);
      }
    }
  }

  triggerClearFlash() {
    this.flashAlpha = 0.35;
  }

  setShowGhost(val) {
    this.showGhost = val;
  }
}
