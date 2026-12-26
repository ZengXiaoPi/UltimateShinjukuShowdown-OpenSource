# 离线版渲染验证记录

2026-12-26，Linux 无头 Chromium 159。测试机的 WebGL 2 由 SwiftShader 在 CPU 上模拟。默认使用 Canvas 2D。在「游戏设置 → 画面 → 渲染模式」可切换 CPU、GPU、自动。浏览器自行决定 Canvas 2D 是否使用硬件加速。

## 本轮结果

- [原始扫描](performance-scan.md)和[原始样本](performance-samples.csv)保留原文件。第一阶段沿用扫描脚本完成 [54 组 Canvas 复测](canvas-samples.csv)。高画质无量空处、九十九领域分别约 44.5、41.5 次绘制/秒，日车展开 rAF 间隔 P95 约 28.8 ms。这些是第一阶段数据，后续帧调度与资源策略有调整。
- [三种路径短测](render-short.json)使用原始版本 907d383、优化 Canvas 与强制 WebGL 2，1920×1080，各场景单次约 3 秒，从触发开始计时。普通战斗分别约 60.1、59.8、10.7 次绘制/秒。不同采样起点的领域数据不宜直接对比。浏览器未提供有效 GPU 计时，结果记为 null。
- [50 次进出训练场短测](render-cycles.json)共约 10 秒，采样均为 435 个监听器。最后一次记录了 14 张纹理、2 个 FBO，渲染器缓存估算约 64.6 MiB。该数值只含已登记的纹理与离屏附件。长测按要求中止，未完成 30 分钟或每场景 3 × 30 秒验收。
- 最后一次路由测试中首屏资源与导航 transferSize 合计约 5.20 MB。媒体请求统计受浏览器自动播放策略影响。
- 18 个角色均尝试训练场 R 技能，检查 WebGL 错误与回退，部分技能有触发条件。另测 8 个皮肤、领域对抗、单人与双人编成开局、怀玉战前和首战、战绩卡换背景和全屏展示、横竖屏、设置保存与恢复默认、暂停切换后端、上下文丢失与恢复、初始化失败、低预算回退和 file:// 兼容路径。
- 对比 180 个相同种子和输入的逻辑步，角色位置、生命、动作、弹道、领域、粒子数量和随机数状态一致。每 12 步重复绘制检查一次。模拟 2 秒内 30 FPS 档绘制 60 次、更新 120 次，暂停后时钟不变。

## 仍需验证和迁移的部分

WebGL 路径直接提交绘制命令，复杂路径和文字仍由 Canvas 栅格化后进入纹理图集。角色关节使用父子矩阵，魔虚罗裤脚有顶点加权形变。骨骼姿态混合和部分动态模型仍使用 CPU，未全部转换为多骨骼蒙皮。渲染快照目前只覆盖帧信息和部分姿态，绘制仍读取游戏对象。部分技能、阴影、滤镜、剪裁及过场需要逐帧对照。菜单文字、设置控件、触屏控件和部分剧情视觉仍使用 DOM，辅助画布通过 Canvas 显示 GPU 合成结果。未穷举全部技能、召唤物、结局及回放。需在硬件加速桌面、Android、iOS Safari 上复核性能、内存与画面，暂不默认启用 GPU。

## 复测

运行时无需 Node 或联网。开发测试需本机可用的 Playwright 与 Chromium。在仓库根目录启动 `python3 serve.py --port 8804`，另开终端执行短测。

```sh
node tests/quality.cjs
node tests/settings.cjs
node tests/routes.cjs
node tests/regression.cjs
SECONDS_PER_SAMPLE=3 REPEATS=1 BACKEND=canvas node tests/performance.cjs
SECONDS_PER_SAMPLE=3 REPEATS=1 BACKEND=webgl node tests/performance.cjs
SOAK_SECONDS=10 node tests/soak.cjs
```

用 GAME_URL 指定其他本地端口。原版需单独启动 907d383 的 HTTP 服务并指定 BACKEND=original。设置 SCREENSHOTS 为输出目录可保存角色与设置截图。性能测试默认每场景 3 次、每次 30 秒，稳定性测试默认 1800 秒。测试应在独立会话执行。
