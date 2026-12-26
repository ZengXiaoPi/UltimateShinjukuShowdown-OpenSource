# 宇宙无敌超级霹雳咒术回战 · 离线版

- 原始页面：<https://www.bilibili.com/toy/3avpeuj9fIhdehr3/index.html>
- 游戏页：<https://www.bilibilitoy.com/toy/3avpeuj9fIhdehr3/44557568041984-v149372/index.html>
- 游戏版本：2026.12.26.1
- 离线化日期：2026-12-26
- 主入口：[index.html](index.html)

本目录是原 B 站 Toy 页面内嵌游戏的离线版本。B 站壳页、Toy SDK、排行榜、联机大厅、局域网联机、活动/签到、表情商店、包月充电、关注/三连/充电解锁、云存档、更新公告、外部链接和启动时钟接口都已移除。页面运行时只使用本目录资源；角色、皮肤、表情、称号与特权全部改为默认解锁。

![离线版主界面](_meta/preview.png)

## GitHub Pages 在线游玩

部署成功后可在浏览器打开 [在线游戏](https://zengxiaopi.github.io/UltimateShinjukuShowdown-OpenSource/)。存档保存在当前浏览器，和本地离线版分开。

首次部署时，在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。将改动推送到 `main` 后，[部署工作流](.github/workflows/pages.yml) 会校验资源并发布游戏。也可以在 **Actions → Deploy game to GitHub Pages → Run workflow** 选择 `main` 手动发布。

发布包只包含 [资源清单](_meta/manifest.json) 中列出的文件。更新游戏资源时请同步更新清单并运行 `python3 verify.py`。Fork 的仓库请使用部署任务输出的站点地址。

## 快速开始

```bash
python3 serve.py
# 浏览器打开 http://127.0.0.1:8000/
```

也可以指定端口：

```bash
python3 serve.py --port 8080 --open
```

直接双击 [index.html](index.html) 也能进入游戏；自带服务器会让本地音效预载也走同源 HTTP。

## 渲染模式

在 **游戏设置 → 画面 → 渲染模式** 选择 CPU、GPU 或自动。切换即时生效，选择保存在本机，恢复默认设置会切回 CPU。

- **CPU** 使用 Canvas 2D，适合没有 GPU 加速的设备。浏览器仍可能加速部分 Canvas 操作。
- **GPU** 使用实验性 WebGL 2。设置面板会提示软件模拟或回退状态。部分浏览器限制直接从本地文件加载 WebGL 纹理，可使用上面的本地服务器。
- **自动** 在可用时选用 WebGL 2，检测到软件模拟、初始化失败或持续低帧时回退到 Canvas 2D。

画面上限可选 30、60 或 120 FPS，默认 60 FPS。战斗按 60 Hz 固定步长推进。120 FPS 模式在相邻逻辑帧间插值，实际帧率取决于屏幕刷新率和设备性能。详见[游戏模块与帧循环](game/README.md)及[渲染验证记录](_meta/render-report.md)。

## 默认解锁

| 内容 | 状态 | 说明 |
|---|---|---|
| 角色 | 18 / 18 | 含两面宿傩、夏油杰、禅院直哉等原先需要关注/三连解锁的角色 |
| 皮肤 | 8 / 8 | 五条悟「夏日闲游」「苍眸喵姬」「苍蓝所栖」；三轮霞「水色绮遇」「夏祭猫影」；东堂葵「豪腕猫武」；九十九由基「铃音喵语」；禅院直哉「全都是杂口」 |
| 表情 | 52 / 52 | 表情图库全部已拥有，表情商店入口已移除 |
| 称号 | 9 / 9 | 8 个成就称号 + 专属称号「唯我独尊」 |
| 难度 | 5 / 5 | 五条悟难度（abyss）默认开放 |
| 怀玉篇轮盘特权 | 全部 | 重掷、偏向、定命全部可用 |

故事通关记录、称号佩戴与本地存档继续保留；全部内容的解锁不依赖 B 站账号、关注状态、包月状态或在线接口。

## 已移除的联网功能

- B 站 Toy 壳页、iframe 容器、PWA 资源与 Service Worker。
- B 站 Toy SDK，账号、作者、视频、粉丝徽章与充电查询接口。
- 排行榜、月榜回放与成绩上传。
- 对战大厅、局域网联机、房间、WebSocket/UDP 同步与回滚联机。
- 活动总览、七日签到、活动商店与活动限定奖励。
- 表情商店、关注/徽章/充电表情权益验证。
- 云存档、云同步、档案同步。
- 作者主页、视频外链与分享上传。
- 启动时的服务器时钟请求与日期解锁门槛。
- 更新公告弹窗与其中的在线解锁文案。

上一版镜像中与在线功能相关的 67 个资源（16 个游戏/平台模块、49 个 B 站壳页文件、2 个原始页面）已移除，新增 2 个离线适配模块。`shell.html`、`_shell/`、`_source/`、`net/`、Toy SDK 与各类活动/排行脚本都已从目录中删除。

## 保留的本地玩法

- 开始游戏：人外魔境新宿决战、怀玉·玉折。
- 训练场。
- 死灭洄游：单人模式与本地双人编成。
- 游戏设置：键位、画质、音频、触屏布局。
- 表情管理与局内表情。
- 决战档案：角色记录、称号、重看开场。
- 战绩卡本地生成与全屏截图。
- 本机 localStorage 进度。

## 目录

| 路径 | 内容 |
|---|---|
| [index.html](index.html) | 离线游戏主入口 |
| `boot-loader.js`、`game.js`、`huaiyu-story.js` … | 游戏脚本 |
| [game/](game/README.md) | 战斗、技能、模式、场景与界面模块 |
| [offline-bridge.js](offline-bridge.js) | 离线兼容层、本地全权限对象、已移除联机模块的无网络占位实现 |
| [offline-emotes.js](offline-emotes.js) | 从原联机模块中拆分出的纯本地表情系统 |
| `bg/` | 标题图、篇章图、剧情 CG |
| `bgm/` | 26 首背景音乐 |
| `kard/` | 角色与皮肤立绘 |
| `npc/` | NPC 立绘 |
| `fx/`、`fx/emote/` | 特效、音效、表情图 |
| `sfx/` | 战斗与界面音效 |
| [serve.py](serve.py) | 本地 HTTP 服务器（带 CSP 响应头） |
| [verify.py](verify.py) | 清单校验脚本 |
| `_meta/` | 清单、CSV、SHA-256、验证报告、预览图 |

## 文件统计

| 范围 | 文件数 | 大小 | 说明 |
|---|---:|---:|---|
| 游戏静态资源 | 302 | 84.29 MB | JS 118 个、图片 141 个、音频 43 个 |
| 离线适配模块 | 2 | 0.07 MB | [offline-bridge.js](offline-bridge.js)、[offline-emotes.js](offline-emotes.js) |
| 游戏入口 | 1 | 0.30 MB | [index.html](index.html) |
| **合计** | **305** | **84.66 MB** | 305 个资源文件 |

## 验证

```bash
python3 verify.py
sha256sum -c _meta/SHA256SUMS
```

原离线版在 Chromium 无头浏览器中验证了标题界面、表情管理、决战档案、游戏设置、角色与皮肤选择、实战开局、死灭洄游编成（单人与本地双人）、训练场、怀玉篇入口以及 file:// 直接打开：

- 外部网络请求：0；本地 404：0；页面异常：0；控制台错误：0。
- 角色 18/18、皮肤 8/8、表情 52/52、称号 9/9 全部可用，角色与皮肤界面无锁定项。
- 原本需要联网的角色（如两面宿傩）与皮肤（如「苍眸喵姬」「全都是杂口」「苍蓝所栖」）可以正常装备并进入战斗。
- 详细结果见 [validation.json](_meta/validation.json)，逐文件清单见 [manifest.json](_meta/manifest.json) 与 [resources.csv](_meta/resources.csv)。

## 技术说明

- [index.html](index.html) 和 [serve.py](serve.py) 都发送内容安全策略：`default-src 'self'`、`connect-src 'self'`，并禁止 iframe、插件、表单提交与外部脚本。
- 运行时代码中已没有外部 URL；所有在线模块与 B 站 SDK 均已删除，页面内没有指向外站的链接。
- 唯一的请求 API 是 [audio.js](game/core/audio.js) 里对本机 `sfx/` 的 XHR 预取；`file://` 模式下会跳过它并使用本地 Audio 回退。
- 角色/皮肤门槛在 [selection.js](game/ui/selection.js) 中直接返回可用；称号门槛在 [fx/finale.js](fx/finale.js) 中全部放开；怀玉篇轮盘特权在 [huaiyu-story.js](huaiyu-story.js) 中直接使用完整特权。
- 未启用的涩谷章节脚本仍作为本地文件保留，页面当前不加载它们。

## 来源与版权

- 请求页：<https://www.bilibili.com/toy/3avpeuj9fIhdehr3/index.html>
- 游戏页：<https://www.bilibilitoy.com/toy/3avpeuj9fIhdehr3/44557568041984-v149372/index.html>
- 美术、音乐、角色与游戏内容版权归原作者知无邪及原平台所有；本目录是离线改造后的静态副本。
