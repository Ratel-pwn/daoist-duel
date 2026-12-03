<div align="center">

# ☯️ 道法格斗 · Daoist Duel

**以手结印，以炁斗法 —— 基于摄像头实时手势识别的第一人称 3D 东方道法格斗游戏**

[![GitHub Repo](https://img.shields.io/badge/GitHub-Ratel--pwn%2Fdaoist--duel-1f2937?style=for-the-badge&logo=github)](https://github.com/Ratel-pwn/daoist-duel)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL%203D-049ef4?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-本地手势识别-0097A7?style=for-the-badge&logo=google&logoColor=white)](https://developers.google.com/mediapipe)
[![React 19](https://img.shields.io/badge/React-19-20232a?style=for-the-badge&logo=react&logoColor=61dafb)](https://react.dev/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-局域网联机-010101?style=for-the-badge&logo=socketdotio)](https://socket.io/)

> 🔗 **项目仓库地址（欢迎 Star & 分享传播）**：[https://github.com/Ratel-pwn/daoist-duel](https://github.com/Ratel-pwn/daoist-duel)

![道法格斗主界面](docs/screenshots/home.png)

</div>

---

## 🏮 灵感渊源：中国道学与传统志怪故事

在无数中国古典志怪笔记与道门传说中，真正令人心驰神往的，往往不是冰冷的数值碰撞，而是**「掐诀念咒、符箓破空、掌中雷火」**的那份东方玄奇与仪式感。

**《道法格斗 · Daoist Duel》**的创作灵感深植于两条文化脉络：

- **道学两仪与掐诀行法**
  取意道家「太极生两仪，两仪生四象，四象演八卦」的宇宙观，以及道门「手印诀目」传统。玩家立身于云雾缭绕的**栖云观**太极八卦演武坪上，不再只是敲击键盘，而是亲自在摄像头前**起势蓄炁、变印结诀**——剑指唤青霆、合掌引太阴、三角起离火，将身体动作化作道法流转的媒介。
- **传统志怪与山野斗法**
  受《山海经》《搜神记》《聊斋志异》等传统志怪故事的意象启发，游戏以中式古观、丹炉松烟、飞符流光与广袖道袍构筑出沉浸式第一人称演武空间。青岚道人与赤霞道人隔八卦台相望，符箓迎面袭来、术法半空相撞、破符反震激起金芒，力图在浏览器中再现志怪世界里的写意斗法体验。

<p align="center">
  <img src="public/media/ui/salute.webp" alt="栖云观演武坪礼敬对峙" width="88%" />
  <br />
  <sub>云山栖云观 · 演武坪作揖问礼，斗法一触即发</sub>
</p>

---

## 🖐️ 核心玩法：手印结诀 · 实机斗法

在浏览器中打开普通摄像头即可化身**青岚道人**。手势识别全程在**本机端侧（MediaPipe WASM + 本地模型）**运行，摄像头画面与手部关键点坐标完全留在各自设备本地，兼顾流畅响应与隐私安全。

### 实机画面一览

| 剑指结印 · 引雷诀破空 | 合掌催动 · 太阴诀「术法相迎」 |
| :---: | :---: |
| ![引雷诀实机截图](docs/screenshots/thunder-seal.png) | ![太阴诀实机截图](docs/screenshots/moon-seal.png) |
| **第一人称双掌结「剑指」印，青霆雷纹法阵直击赤霞道人** | **双手「合掌」引动太阴玄月，与敌方来符在半途对撞破符** |

<p align="center">
  <img src="docs/screenshots/spellbook.png" alt="青岚道人的印诀谱与对峙画面" width="88%" />
  <br />
  <sub>演武坪实战对峙与「青岚道人的印诀谱」——随时翻阅起手式与结印出招法门</sub>
</p>

<details>
<summary>🎬 点击展开：第一人称演武实机动态演示（GIF）</summary>
<br />
<p align="center">
  <img src="public/media/duel.gif" alt="两仪演武坪单机斗法演示" width="82%" />
</p>
</details>

### 战斗机制亮点

- **两段式手印博弈（起势 → 变印）**：每一式道法都由「起手蓄势」与「结印释放」两段手势衔接而成；蓄势时间越长的重招威力越猛，同时也更考验临场胆识与时机把握。
- **见招拆招 · 破符反震**：单人对战中，赤霞道人会交替凝结「离火符」「青霆符」「太阴符」向你袭来。看准对手抬手结印的瞬间抢先施法，可在半途触发**「术法相迎 · 破符反震」**，化解攻势并反伤对手。
- **第一人称沉浸视角**：支持鼠标滚轮或触屏上下滑动调节视线——低头可细观双掌结印与广袖拂动，抬眼可洞察对手起势。
- **零门槛键鼠试玩**：若暂时没有摄像头，单人模式同样支持按键 `1`–`6` 选招、`Space` 释放，完整体验 3D 演武与术法特效。

### 📜 青岚道人的印诀谱

目前实装六大道法印诀，覆盖**火、雷、星、月、风、岳**六大意象：

| 快捷键 | 术法名称 | 意象 | 起手式（蓄势） | 结印式（释放） | 结印要领 |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `1` | **离火诀** | 🔥 离火 | 合掌 (`2.0s`) | 三角印 | 双手合十蓄势 2 秒，再用双手围成三角释放烈焰 |
| `2` | **引雷诀** | ⚡ 青霆 | 握拳 (`0.5s`) | 剑指 | 握拳半秒即可起手，食指与中指并拢伸直瞬发破符 |
| `3` | **斗星诀** | 🌩️ 雷星 | 握拳 (`2.0s`) | 一拳一剑 | 握拳蓄力 2 秒，再一手握拳、一手出剑指重击 |
| `4` | **太阴诀** | 🌙 太阴 | 展掌 (`1.5s`) | 合掌 | 张开双掌蓄势 1.5 秒，再双手合十催动太阴玄月 |
| `5` | **巽风诀** | 🌪️ 巽风 | 握拳 (`1.25s`) | 展掌 | 握拳蓄势 1.25 秒，随即展掌唤起巽风 |
| `6` | **镇岳诀** | 🪨 镇岳 | 展掌 (`1.0s`) | 握拳 | 展掌蓄势 1 秒，变印握拳以山岳之势压境 |

---

## ⚔️ 当前对战模式

1. **电脑对战（单人演武）**：与赤霞道人一对一斗法，练就手印肌肉记忆、熟悉蓄势节奏与半途破符时机。
2. **局域网双人对战（同一 Wi-Fi）**：通过内置同源 Socket.IO 房间系统，支持「创建房间 / 加入房间」六位房间码联机。双方各 100 HP，每次命中扣 25 HP，全技能共用 1 秒冷却；结算后可直接「再战一局」在原房间重开。

---

## 🗺️ 后续规划（Roadmap）

《道法格斗》目前处于持续演化阶段，接下来将围绕**中国道学 × 传统志怪 × 体感结印格斗**逐步拓展以下核心玩法：

- [ ] **🎭 更多角色与流派设计**：打造多位性格与法脉迥异的可选角色（如符箓派、雷法派、剑修、狐仙/山灵等志怪客卿），赋予专属外观模型、特色手印招式与差异化战斗机制。
- [ ] **👹 PVE 志怪降妖模式**：取材传统志怪典故，加入山野精怪、古观邪祟与多阶段 Boss 战，设计「识破妖术 → 结印破阵 → 镇压收服」的沉浸式单人/合作历练玩法。
- [ ] **🏃 施法移动与身法走位**：突破当前站桩对决框架，引入步罡踏斗、御风闪避与**移动中结印施法**，结合弹道闪躲、距离拉扯与地形法阵，提升立体格斗深度。
- [ ] **✨ 手印扩展与联机深化**：扩充更多道门经典手诀与变招连携，优化摄像头手势识别鲁棒性，并逐步探索公网联机匹配、战绩观战与法宝系统。

> 💡 如果你对**志怪角色设定、道家手印创意或 PVE 机制**有任何灵感，欢迎在 [GitHub Issues](https://github.com/Ratel-pwn/daoist-duel/issues) 留言交流！

---

## 🚀 快速开始

### 环境要求

- [Node.js](https://nodejs.org/) 22+ 与 npm
- 现代桌面浏览器（推荐 Chrome / Edge），具备摄像头可获得完整结印体验

### 1. 克隆项目并本机试玩

```bash
git clone https://github.com/Ratel-pwn/daoist-duel.git
cd daoist-duel
npm ci
npm run dev
```

启动后在浏览器打开 `http://127.0.0.1:3100/`：

1. 在主界面选择**「电脑对战」**，按浏览器提示允许使用摄像头。
2. 握拳保持至少半秒，再伸出食指与中指并拢，即可施放**引雷诀**；点击界面右下角**「印诀谱」**可随时查看其余五式手印。
3. 单机模式也支持按 `1`–`6` 选招、`Space` 施放，使用鼠标滚轮或上下拖动调整视线。
4. 对局结算时可查看双方剩余生命，选择「再战一局」或「返回主界面」。

> **隐私与权限提示**：手势识别采用本地 MediaPipe 模型与 CPU 推理，所有画面仅在本机处理。右上角可查看相机状态；浏览器会按地址与端口分别保存摄像头权限。

### 2. 同一 Wi-Fi 双人对战

1. 房主完成依赖安装后，在 Windows PowerShell 7 中运行：
   ```powershell
   pwsh -File ./lan.ps1
   ```
   多网卡电脑可通过 `-Address` 指定 Wi-Fi 的实际 IPv4，例如：
   ```powershell
   pwsh -File ./lan.ps1 -Address 192.168.1.20
   ```
   保持终端打开，并允许 Node.js 在专用网络上接受连接。
2. 脚本会在 `.lan/` 目录生成有效期 60 天的本地证书。将 `handGame.cer` 发送给另一台设备，并在两台设备上信任它（Windows 可导入当前用户的「受信任的根证书颁发机构」）。私钥 `server.pfx` 仅留在房主电脑，请勿外传。
3. 房主打开 `https://localhost:3443`，在主界面点击**「创建房间」**；朋友打开终端显示的 Network 地址，点击**「加入房间」**并输入六位房间码。
4. 双方允许摄像头并点击**「准备」**后立即开战。

> **排错提示**：浏览器调用摄像头需要 `localhost` 或受信任的 HTTPS 证书。若能打开页面但画面黑屏，请依次检查证书信任状态、站点摄像头权限与系统摄像头权限。证书过期后删除 `.lan/server.pfx` 重新运行脚本即可。

### 3. 构建与预览

```bash
npm run build
npm start
```

构建产物输出至 `dist/`，默认在 `http://127.0.0.1:5000` 预览（可通过环境变量 `PORT` 自定义端口）。开发与预览服务均内置同源 Socket.IO 房间服务。

---

## 🛠️ 技术栈与项目结构

- **3D 演武场景与术法表现**：[Three.js](https://threejs.org/)（栖云观古建筑群、太极八卦地台、第一人称双掌骨骼动画、符箓与粒子特效）
- **实时手印识别**：[@mediapipe/tasks-vision](https://www.npmjs.com/package/@mediapipe/tasks-vision)（离线本地 WASM 与手部关键点模型，自定义手印几何识别）
- **前端界面与音频**：React 19 + TypeScript + Vite 6 + Web Audio 合成音效
- **实时联机对战**：Socket.IO 同源房间状态与回合判定

```text
daoist-duel/
├── docs/screenshots/        # README 实机展示截图
├── public/
│   ├── media/               # 3D 道人模型 (qinglan.glb)、界面美术与实机演示 GIF
│   ├── models/              # 本地 MediaPipe 手部识别模型 (hand_landmarker.task)
│   └── wasm/                # MediaPipe 本地 WASM 运行时
├── src/
│   ├── types.ts             # 手印枚举与六大技能蓄力/招式定义
│   ├── Match.tsx            # 蓄势状态机、单机/联机对局流程与印诀谱界面
│   ├── components/          # 3D 演武坪、道人模型、第一人称手印、术法特效与手势识别
│   ├── services/            # 音效合成服务与 Socket.IO 联机 Hook
│   └── server/battle.js     # 房间管理、施法校验与回合结算服务
└── lan.ps1                  # 局域网 HTTPS 证书生成与双人对战启动脚本
```

---

## 🌟 分享与参与共建

如果你喜欢这种**将中国传统文化、道家手印与现代 Web 3D 体感结合**的尝试，欢迎：

- ⭐ 点亮 Star 支持项目持续更新：[https://github.com/Ratel-pwn/daoist-duel](https://github.com/Ratel-pwn/daoist-duel)
- 📢 把仓库地址分享给喜欢国风志怪、创意交互或体感游戏的朋友：`https://github.com/Ratel-pwn/daoist-duel`
- 🐛 通过 [Issues](https://github.com/Ratel-pwn/daoist-duel/issues) 反馈手势识别体验、Bug，或提出新的角色 / 志怪 Boss / 手印招式构想
- 🤝 提交 Pull Request 一起完善《道法格斗》！
