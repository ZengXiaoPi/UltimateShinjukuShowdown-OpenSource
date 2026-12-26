let particles = [], projectiles = [], floaters = [], slashes = [], domains = [];
// 漏瑚：熔岩喷口 / 陨石 / 火海（原来只在开局时隐式赋值，第一帧就用到会 ReferenceError）
let jogoVents = [], jogoMeteors = [], jogoFires = [];
let announcements = [];
// 真人：场上游走的「人类」与召唤中的「多魂异性体」
let mahitoHumans = [];     // { x, y, vx, dir, t, nextTurn, _rig }
let mahitoCharas = [];     // Q 召唤的改造人：{ x, y, color, facing, t, life, hits, atkAcc, walkT, _rig }
let mahitoKikons = [];     // F 召唤的多魂异性体：{ x, y, facing, t, life, hits, pass, lastHitPass, walkT, _rig, alive }
let mahitoShatters = [];   // 几魂崩解后的碎块：{ x, y, vx, vy, rot, vr, size, seed, color, landed, t, life }
// 伏黑惠：十种影法术的式神实体（玉犬 / 鵺 / 满象），逐帧由 megumiTickAll 推进
let mgUnits = [];
let fxRings = [], bfBurst = null;   // 通用扩散冲击环 / 虎杖「黑闪」的放射爆发
let pillars = [];                   // 秤「一掷千金」大奖追加打击：从天而降的霓虹柱
let shake = 0, flashAlpha = 0, flashColor = '#fff';
// 天逆鉾竖影：剩余帧数（0 = 未播放）。素材在 fx/toji_spear.png。
let tojiSpearT = 0;
let slowmo = 1;
/* 作弊「慢放」的喂帧乘数（1 = 正常，0.5 = 半速）。
   独立于 slowmo：slowmo 是命中演出的短暂顿帧、每帧被 +0.05 拉回 1，拿它当开关会被演出冲掉。
   这里只乘在 loopBody 的 acc 上（喂帧节奏），不改 update 内部逻辑步长 —— 于是每帧的随机数 /
   battleFrame / 判定与常速逐帧一致，录像的事件流与 HP 校验点照样对得上，回放倍速同理。 */
let cheatSlow = 1;
// 魔虚罗降临演出（方案 C）：非空时世界定格、画面交给 drawMahoIntroC
const MAHO_INTRO_FRAMES=580;
let mahoCine = null;
let duelFilm = null;
let frame = 0;
let battleFrame = 0;   // 局内帧号：resetGame 归零、update 递增。随机播种 / 录制 / 回放都按它对齐（全局 frame 跨局单调，不能用作回放时间轴）
let camZoom = 1, camZX = W / 2, camZY = H / 2;   // 领域对抗时的镜头推近
