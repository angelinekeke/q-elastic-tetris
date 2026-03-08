# Q弹俄罗斯方块

一款具有果冻/QQ糖质感方块、弹性物理效果和20关卡系统的网页俄罗斯方块游戏。

## 快速开始

```bash
# 使用本地服务器启动（推荐，避免CORS问题）
npx serve .

# 或使用 Python
python -m http.server 8080

# 然后在浏览器打开 http://localhost:8080
```

也可直接用 VS Code Live Server 插件打开 `index.html`。

> **注意**：直接双击打开 `index.html` 在某些浏览器下会因 CORS 策略无法加载 JSON 配置文件。建议使用本地服务器。

## 游戏特色

- **果冻质感渲染**：五层叠加绘制（底色、半透明覆盖、径向高光、线性渐变、白边描边）
- **弹性物理系统**：基于弹簧阻尼模型的视觉效果
  - 落地：scaleY 压缩 + scaleX 膨胀
  - 旋转：摆动动画 + 残留角度
  - 碰墙：水平震动
  - 消行：堆叠压缩效果
- **20关卡渐进式难度**：从 1000ms 下落间隔到 165ms，目标分从 500 到 46000
- **Web Audio API 音效**：纯 JS 合成，无需音频资源文件
- **移动端优先**：触控手势 + 底部控制按钮，支持 DAS（延迟自动移位）

## 操作方式

### 键盘
| 按键 | 操作 |
|------|------|
| ← → / A D | 左右移动（支持DAS） |
| ↓ / S | 软降 |
| 空格 | 硬降 |
| ↑ / W / X | 顺时针旋转 |
| Z / Ctrl | 逆时针旋转 |
| C / Shift | 存储方块 |
| Esc / P | 暂停 |

### 触控
| 手势 | 操作 |
|------|------|
| 左/右滑 | 左右移动 |
| 下滑 | 软降 |
| 上滑 | 硬降 |
| 单击 | 顺时针旋转 |
| 双击 | 逆时针旋转 |

## 文件结构

```
q-elastic-tetris/
├── index.html
├── js/
│   ├── GameEngine.js      主循环、状态机
│   ├── BoardState.js      棋盘逻辑、SRS旋转、消行
│   ├── Physics.js         弹簧阻尼物理模型
│   ├── Renderer.js        Canvas果冻质感渲染
│   ├── InputHandler.js    键盘+触控统一输入
│   ├── LevelManager.js    关卡管理
│   ├── UIManager.js       DOM更新、弹窗
│   ├── StorageManager.js  localStorage持久化
│   └── AudioManager.js    Web Audio音效合成
├── css/
│   └── style.css
├── config/
│   ├── physics.json       弹性参数
│   ├── levels.json        20关卡配置
│   └── game-config.json   游戏参数
└── assets/
    ├── sounds/
    ├── textures/
    └── icons/
```

## 关卡设计

| 阶段 | 关卡 | 速度 | 目标分 |
|------|------|------|--------|
| 新手 | 1-5 | 1000→800ms | 500→3200 |
| 进阶 | 6-10 | 730→470ms | 4200→10200 |
| 挑战 | 11-15 | 420→280ms | 12200→23000 |
| 大师 | 16-20 | 255→165ms | 26500→46000 |

每关通过奖励 100 金币。

## 技术细节

- **无依赖**：纯原生 JS（ES6+），无框架，无构建工具
- **60fps**：requestAnimationFrame 主循环
- **SRS 旋转**：标准俄罗斯方块旋转系统，含壁踢偏移表
- **7-bag 随机**：标准七连包随机生成算法
- **持久化**：localStorage 保存金币、最高分、关卡进度、设置
