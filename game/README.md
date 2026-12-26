# 游戏模块

从 [index.html](../index.html) 的脚本列表查看实际加载顺序。[game.js](../game.js) 负责启动、绑定后端切换和启动帧循环。脚本使用 ES2018 经典脚本语法，共享浏览器全局作用域，允许直接打开本地 HTML。添加模块时，顶层使用的依赖应先加载。技能注册表在各角色技能定义后加载。

| 目录 | 维护范围 |
|---|---|
| [core](core/) | 引擎初始化、随机流、固定步长、快照、浏览器调度、音频、诊断 |
| [combat](combat/) | 实体、AI、碰撞、伤害、状态、姿态和每步触发的特效 |
| [skills](skills/) | 角色技能、召唤物和技能注册表 |
| [modes](modes/) | 训练、死灭洄游、怀玉篇和回放 |
| [models](models/) | 角色模型与骨架库 |
| [paint](paint/) | 战斗场景、角色、特效、领域、演出和 HUD 的绘制 |
| [scenery](scenery/) | 背景绘制及缓存 |
| [ui](ui/) | 选人、菜单、输入、设置、视口与战绩卡 |

Canvas 和 WebGL 后端位于 [render](../render/)。新模块应减少全局名称，独立的组件可参照 [snapshots.js](core/snapshots.js) 用闭包管理状态。

## 从逻辑帧到画面

1. [loop.js](core/loop.js) 处理页面可见性、暂停和回放跳转，将实际经过的时间交给 [simulation.js](core/simulation.js)。每个逻辑步长固定为 1/60 秒。单次回调最多计入 150 毫秒，最多追赶 12 步。
2. 调用 `stepBattle()` 可在已初始化对局的浏览器中无绘制推进一步。[tick.js](combat/tick.js) 负责战斗和姿态更新，[visual-events.js](combat/visual-events.js) 按逻辑帧触发蓄力粒子、成剑顿帧等事件。回放快进时跳过中间画面。
3. 正常运行时，逻辑步完成后调用 `battleSnapshots.publish()`。只保留相邻两帧。快照复制实体关系、技能状态、相机和姿态，保留同一对象的别名与循环引用。静态难度配置、地图资源和设备缓存由各自模块持有。
4. 30 和 60 FPS 提交最新帧。120 FPS 使用累积时间比例插值位置、关节和镜头，最多增加一个逻辑帧的显示延迟。血量、判定和技能计时取当前帧。重开、换人、跳转和演出切换清除插值历史。单步位移超过 64 个逻辑像素时直接使用新坐标。
5. [view.js](paint/view.js) 在同步绘制期间将旧查询函数绑定到快照，退出时恢复现场。异常回退到 Canvas 时可再次提交同一帧。暂停、切换画质等即时重绘会单独采样，保留正常帧历史。

新增战斗数据时，同步检查 `battleBindings` 和 `bindBattleView` 两处字段。绘制代码按只读方式使用快照。持久化状态、技能触发、相机跟随和粒子生成都放在逻辑步中。设备缓存、画布和界面按钮留在绘制端。

## 短测与发布

在仓库根目录运行 `python3 serve.py --port 8804`，在可以加载 Playwright 与 Chromium 的环境中运行以下检查。

```sh
node tests/quality.cjs
node tests/simulation.cjs
node tests/settings.cjs
```

修改游戏入口或脚本后，运行 `python3 tools/sync-game-assets.py` 同步清单，再运行 `python3 verify.py`。Pages 工作流只打包清单列出的文件。新增脚本时记得在 HTML 中登记一次。
