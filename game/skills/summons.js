// ---------- 技能表 ----------
// 真人（Mahito）：无为转变 / 改造人 / 多魂异性体 / 自闭圆顿裹
const MAHITO = {
  stockMax: 10, humanMax: 5, humanEvery: 180,    // 每 3 秒一个「人类」，最多同时 5 个；储备上限 10 格
  atkRange: 72, atkDmg: 35,                      // J · 变形（削生命上限）
  // Q · 改造人：召唤出来的自爆改造体（无血量 / 无碰撞 / 贴近就炸）
  charaDmg: 80, charaLife: 180, charaHeight: 80, // 追满 3 秒自爆；引爆和伤害按脚底离地高度判断
  charaSpeed: 3.6, charaRange: 46, charaBlast: 92,   // 移速快；贴近即自爆，波及半径 92
  charaStun: 30,                                 // 自爆炸到的人眩晕 0.5 秒
  // E · 拨体：吃掉当前全部储备（0 格也能放），抛出一块缓慢弹跳的肉块
  // 基础伤害 0 —— 空手放出去的肉块只是「拾取器」，伤害全靠吃掉的储备
  eBaseDmg: 0, ePerStock: 80, eDmgMax: 860,      // 每 1 格储备 +80（10 格 = 800，封顶 860）
  eSpeed: 3.0, eLife: 300,                       // 缓慢前滚：横向 3 像素/帧，最多存活 5 秒
  eGrav: 0.14, eBounce: 0.62,                    // 弹跳：重力 0.14 / 触地保留 62% 反弹速度（多次缓慢弹跳）
  kikonDmg: 180, kikonLife: 900, kikonHits: 2,   // 多魂异性体：每撞一次 180（最多两趟共 360，不再结算）；最长存在 15 秒
  kikonSpeed: 6.2, kikonRange: 56, kikonBounce: 30,  // 冲锋 6.2 像素/帧（原 7，略降）；撞到屏幕边缘折返，返程撞边（没碰到真人）即消失
  domainDps: 20, domDur: 480,                    // 领域：每秒 20 点削上限，持续 8 秒
  domHumanEvery: 90,                             // 领域期间掉落速度翻倍（180 → 90）= 储备恢复翻倍
  domStockMax: 10,                               // 储备上限 10 格（领域不再额外提升，只负责自动吸收）
  domAbsorbEvery: 10,                            // 领域内自动无为转变的间隔：每 10 帧吸一个人类
  voidDur: 180,                                  // 虚血：3 秒后结算
};
const MAHITO_COST = { q: 1, e: 0, f: 3, r: 0, atk: 0, blink: 0 };   // E 不再需要储备，但会吃光全部储备
// 伏黑惠 · 十种影法术的数值表
const MG = {
  dogDmg: 40, dogSpeed: 14.69, dogLife: 300, dogRange: 52,     // Q · 玉犬：直线冲刺穿透，一黑一白各 40（合计两段）｜移速 +30%
  dogTall: 48,                                                 // 纵向判定半高：贴地跑，跳起来的人不该被咬到
  dogAccel: 0.40, dogSlow: 0.75, dogKnock: 8.5,                // 起步加速度 / 白犬最高速（黑犬的 75%）/ 击飞推力
  nueDmg: 30, nueParalyze: 30,                                // E · 鵺：每次雷击 30 + 麻痹 30 帧（0.5s）
  nueSummon: 72, nueFirst: 40, nueGap: 45, nueStrikes: 3,     // 1.2s 坠落 → 0.65s 后首击 → 每 0.75s 一击 ×3
  nueLeave: 56, nueY: 150, nueScale: 0.62, nueBoltDur: 18,    // 飞离 56 帧 / 盘旋高度 / 体型 / 雷击持续
  nueRideHang: 58, nueRideSpeed: 10,                           // 抓着鵺飞行：吊在鸟腹下方的距离 / 上下移动速度
  elephDmg: 320, elephStun: 180, elephR: 234,                   // F · 满象：320 伤害 + 眩晕 180 帧（3s）｜命中半径 180 → 234（+30%，落地图与预警环一起放大，模型尺寸不变）
  elephCharge: 30,                                            // 蓄力 0.5 秒后才开始坠落（落点预警先亮起来）
  elephFall: 50, elephHold: 26, elephFade: 22, elephScale: 0.95, // 坠落 50 帧 → 仰躺挣扎 26 帧 → 溃散成尘 22 帧
  rDur: 480, rSlow: 0.5, rBuff: 1.5,                            // R · 嵌合暗翳庭：8 秒 / 敌移速·攻速 50% / 式神伤害 ×1.5
  blinkDist: 190, blinkInv: 22,                               // 潜影 · 空中：瞬移距离 / 无敌帧
  shadowDur: 120, shadowExitInv: 60,                           // 潜影 · 地面：潜伏 2 秒 / 出影后 1 秒无敌
  shadowCdExtra: 30,                                          // 潜影 · 代价：入影后出影时冷却额外 +0.5 秒
};
// 魔虚罗 · 适应之轮：受击类型 → 解析名；5 / 10 / 15 秒三阶段
const MAHO_ADAPT_TYPES = { ryomen_q: '解', ryomen_e: '捌', domain: '伏魔御厨子' };
const MAHO_ADAPT_STAGES = [300, 600, 900];
