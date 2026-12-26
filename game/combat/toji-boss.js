// ============================================================================
// ★ BOSS · 天与暴君「暴君甚尔」★
// ----------------------------------------------------------------------------
// 怀玉篇两场剧情对战（battle1 / battle2）里登场的 BOSS 形态。技能表 v2：
// （下面这段只讲「怎么打」；CD / 伤害一律以 TBOSS 表为准，文中数字只是当前手感参考）
//
//   ① 万里锁   CD 10s  先亮 0.6 秒红色锁线预警，再直线掷出锁链，距离 = 整个战场；
//                      整条链都算判定（撞到中段也算），勾到就「一帧一帧地拉回来」（不是瞬移），
//                      勾住即束缚 1.5 秒 —— 束缚期间他每 0.3 秒补一刀，这才是最痛的一手
//   ② 噬魂斩   CD 0.3s 只在近战距离用；同宿傩「捌」—— 白色刀光、无视无敌帧，
//                      但穿不过无下限（穿无敌 ≠ 穿不可侵）
//   ③ 噬魂突进 CD 10s  隐身 → 地面红色带预警（固定在地面，不再跟着玩家走）→ 贴地横穿全图。
//                      只要人在带里被扫到，就吃满 3 刀 × 30（90），刀光高度 = 预警带高度；
//                      跳起来、脚离地高过带顶就整段躲掉
//   ④ 暴君偷袭 CD 20s  红点红圈瞄准 3 秒 → 冻结 → 0.3 秒后落刀，200 伤害无视无下限、并打掉十层；
//                      另外 50% / 10% 两条血线仍然强制触发（那两次会锁血）
//   ⑤ 天逆鉾   CD 12s  甩出天逆鉾：红点红圈瞄准 1 秒 → 0.3 秒后出手，100 伤害 +
//                      无下限不分层数一律清零（不是扣十层）
//   ⑥ 咒具全解 CD 1s   玩家拉开距离时散射 5 把瞄准玩家的飞刀（角度间隔随机），
//                      穿透、飞出地图才消失
//   ＋ 看穿弹道：对面有弹道正朝自己飞过来时，六成概率起跳躲开（不是必跳）
//
// 只在 HY_DUEL.rules.boss 为真且敌方是甚尔时挂载（见 brawlResetWorld），
// 乱斗里的甚尔完全不受影响。
// ============================================================================
const TBOSS = {
  sprK: 1.36,            // 以高专五条（不是新宿五条）为参照，暴君渲染身高高约 16%
  platReach: 235,        // 上板「一跳够得着」的高度差（两段跳约 212）
  dodgeRate: 0.60,       // 看穿弹道起跳的概率（不是必跳，不然玩家什么都打不中）
  dodgeCd: 40,           // 跳一次之后这么多帧内不再判断（失败则 22 帧后重掷）

  // ① 万里锁
  chainCd: 720,          // 12 秒
  chainWind: 36,         // 出手预警 0.6 秒：红色锁线先亮出来
  chainSpd: 52,          // 锁头 52px/帧：全屏约 0.4 秒，快一倍
  chainHitR: 56,         // 链身判定半径（整条锁链都算，不只链头）
  chainPull: 0.44,       // 拉拽插值：每帧向暴君靠 44%（快一倍，仍有过程）
  chainPullDur: 13,      // 拉拽过程 13 帧（原来 26）
  chainBind: 90,         // 束缚 1.5 秒
  chainDmg: 20,
  chainNear: 76,         // 拉到身前 76px 处

  // ② 噬魂斩
  slashCd: 18,           // 0.3 秒
  slashFront: 150,       // 身前 150（与 BOSS 宿傩同规格）
  slashRear: 26,
  slashV: 170,
  slashDmg: 30,
  slashReach: 14,        // 起手向前垫一步：玩家看到抬手再后撤也走不掉

  // ③ 噬魂突进
  rushCd: 900,           // 15 秒
  rushWind: 54,          // 预警 0.9 秒
  rushBand: 74,          // 地面红色带的高度（从地面往上算，不再随玩家的高度漂）
  rushLen: 9999,         // 兜底值；实际长度 = 整张地图（一角冲到另一角），见 tbossRushStart
  rushSpd: 42,           // 突进速度（极快，看不见人）
  rushDmg: 30,           // 每一刀 30
  rushHits: 3,           // 被扫到就是 3 刀连击（同宿傩「捌」的连斩）= 90
  rushHitGap: 3,         // 3 刀之间隔 3 帧
  rushStun: 26,          // 命中后的短硬直，保证 3 刀砍完

  // ④ 暴君偷袭
  ambushCd: 1500,        // 25 秒（50% / 10% 两条血线仍然强制触发）
  ambushAim: 180,        // 瞄准 3 秒
  ambushLock: 18,        // 冻结后 0.3 秒落刀
  ambushR0: 268,         // 外圈起始半径
  ambushR: 78,           // 判定半径
  ambushDmg: 200,        // 无视无下限，另外打掉十层
  // 偷袭演出 · 聚光灯：全场压暗，只有玩家周身一圈保持原亮度
  ambushSpot: 1,         // 0 = 关掉这套演出（只留红圈）
  ambushSpotR0: 120,     // 起手光圈半径（之后跟着红圈一起收）
  ambushSpotR1: 60,     // 收拢后的半径（略大于判定圈 78，边缘留一点余量）
  ambushSpotDim: 1,   // 光斑之外的压暗程度（0 = 不压暗，1 = 全黑）
  ambushSpotIn: 12,      // 淡入帧数（0.2 秒，不做硬切）

  // ⑤ 天逆鉾
  spearCd: 720,          // 12 秒
  spearAim: 60,          // 瞄准 1 秒
  spearLock: 18,         // 0.3 秒后出手
  spearR0: 210,
  spearR: 74,
  spearSpd: 34,
  spearDmg: 100,

  // ⑥ 咒具全解
  toolsCd: 180,          // 3 秒
  toolsN: 5,             // 五把
  toolsDmg: 30,
  toolsSpd: 17,
  toolsFan: 0.09,        // 散射半角（比原来窄）：每把在瞄准线两侧随机取角，间隔不均
};
// BOSS 场地的平台（怀玉篇对战专用；其它模式完全不参与碰撞）
//   平台只认地图自己带的 platforms：坐标换算成对战世界坐标，画面里那块浮板
//   就是能站的那块，判定与美术严格重合；绘制交给 HuaiyuMaps.drawScene。
//   地图没写 platforms ＝ 这场没有平台，绝不在代码里凭空补石板。
let TBOSS_PLATS = [];
function tbossBuildPlats() {
  const HM = HY_DUEL.mapLib || window.HuaiyuMaps;
  const sm = HY_DUEL.mapScale;
  const hyG = (HM && ((HM.HY && HM.HY.GROUND) || (HM.SB && HM.SB.GROUND))) || 740;
  const oy = GROUND - hyG * sm;                 // 与 drawHyDuelMap 里同一个 oy
  const src = (HY_DUEL.map && HY_DUEL.map.platforms) || [];
  // 地图坐标 → 对战世界坐标：世界 x = 地图 x × mapScale；世界 y = 地图 y × mapScale + oy
  TBOSS_PLATS = src.map((p) => ({
    x: p.x * sm,
    y: p.y * sm + oy,
    w: p.w * sm,
    h: (p.h || 22) * sm,
    kind: 'map',
    style: p.style || 'ofuda',
  }));
}
function tbossClearPlats() { TBOSS_PLATS = []; }
// 某个横坐标下方的落脚面（平台优先，其次地面）
function tbGroundAt(x) {
  let y = GROUND;
  for (const p of TBOSS_PLATS) {
    if (x >= p.x - 4 && x <= p.x + p.w + 4 && p.y < y) y = p.y;
  }
  return y;
}
// 从 yTop 往下找第一个落脚面：传送 / 拉拽落地时用（不会被头顶那块板接住）
function tbStandY(x, yTop) {
  let y = GROUND;
  for (const p of TBOSS_PLATS) {
    if (x >= p.x - 4 && x <= p.x + p.w + 4 && p.y >= yTop - 8 && p.y < y) y = p.y;
  }
  return y;
}
// 头顶最近的一块浮板（用来「跳上去换高点」）
//   m = 左右留边：站上去之后脚要有地方放，默认 24px；查「这一跳落不落得下」时用 8px
function tbossPlatAbove(f, m) {
  const pad = m === undefined ? 24 : m;
  let best = null;
  for (const p of TBOSS_PLATS) {
    if (f.x < p.x + pad || f.x > p.x + p.w - pad) continue;
    if (p.y >= f.y - 10) continue;                   // 必须在头顶
    if (!best || p.y > best.y) best = p;             // 取最低的那块（一跳能上）
  }
  return best;
}
// 脚下踩着的那块板
function tbossPlatUnder(f) {
  if (f.platY === undefined) return null;
  for (const p of TBOSS_PLATS) if (Math.abs(p.y - f.platY) < 2) return p;
  return null;
}
// 站在板上时：找一块「顺着这块板走过去、再一跳够得着」的更高浮板
//   高位板常常只压在中层板的外侧边缘上（重叠 ~60px），不先走过去永远跳不上去。
function tbossPlatUpAlong(f) {
  const cur = tbossPlatUnder(f);
  if (!cur) return null;
  let best = null;
  for (const p of TBOSS_PLATS) {
    if (p === cur) continue;
    const gap = f.y - p.y;
    if (gap < 40 || gap > TBOSS.platReach) continue;
    const l = Math.max(p.x, cur.x), r = Math.min(p.x + p.w, cur.x + cur.w);
    if (r - l < 44) continue;                        // 重叠太窄，落不稳
    const tx = clamp(f.x, l + 12, r - 12);
    const dd = Math.abs(tx - f.x);
    if (!best || dd < best.d) best = { p, tx, d: dd };
  }
  return best;
}

// 玩家主动下板：站在浮板上按 S / ↓ / 摇杆向下 → 直接穿过板面掉下去
//   （单向平台默认踩住，想下来只能走出边缘；加了这一条就能随时落地）
function tryPlatDrop(f) {
  if (!f || f.hp <= 0) return false;
  if (!hyDuelOn || !f.onGround || f.platY === undefined) return false;
  f.onGround = false;
  f.platY = undefined;
  f.dropThru = 14;          // 这几帧无视平台顶面，免得刚松开就又被同一块板接住
  f.y += 4;
  f.vy = 2;
  f.jumps = 0;
  burst(f.x, f.y - 4, 6, '#cfd6bd', 3, 14);
  sfx.blocked();
  return true;
}

function tbossInit(f) {
  f.tb = {
    // 冷却
    chainCd: 150, slashCd: 0, rushCd: 300, spearCd: 240, toolsCd: 120, ambushCd: 300,
    // 万里锁
    chain: null, pull: 0, chainWind: 0, chainDir: 1,
    // 突进（含留下在地面的「噬魂」带）
    rush: null, flurry: null,
    // 看穿弹道：起跳躲技能的冷却
    dodgeCd: 0,
    // 瞄准器（偷袭 / 天逆鉾 共用）
    aim: null,
    // 偷袭聚光灯：{ a: 当前强度 0~1, out: 1 = 正在收灯, cx/cy: 世界坐标, r: 光圈半径 }
    spot: null,
    // 咒具全解
    toolsLeft: 0,
    shots: [],
    // 近战刀光残影
    swings: [],
    // 隐身（1 = 完全不可见，连阵营倒三角一起收）
    hide: 0,
    // 上板
    platCd: 30, platWant: 0, platStay: 0, hopY: 0,
    // 偷袭阶段：0 = 还没到 50%，1 = 到过 50%，2 = 到过 10%
    stage: 0, hpFloor: 0, locks: 0,
    hurtFlash: 0,
  };
}
// 暴君隐身：偷袭（消失 → 红圈锁死 → 落刀前）与噬魂突进（预警 → 贴地穿场 → 现形）全程为真。
// 隐身 = 完全不可选中 —— 这一帧他「不在场上」：不结算伤害、不吃追踪、不触发碰撞与受击反应。
// 判定统一走这一个函数，弹道 / 刀光 / 突进 / 持续伤害各处都问它，免得漏一条路径就又挨打。
function tbossGhost(f) {
  return !!(f && f.tb && f.tb.hide > 0);
}
// 当前该扣到哪条线为止（0 = 没有任何保护）
function tbossDamageFloor(f) {
  const t = f && f.tb;
  if (!t) return 0;
  if (t.hpFloor > 0) return t.hpFloor;          // 偷袭演出期间：硬锁
  const max = brawlMaxOf(f);
  if (t.stage === 0) return Math.round(max * 0.5);
  if (t.stage === 1) return Math.round(max * 0.1);
  return 0;
}
// 暴君锁血：50% / 10% 两道线，伤害再高也压不过去（等偷袭演完才放开）
function tbossHpGuard(f) {
  const t = f.tb;
  if (!t) return;
  if (t.hpFloor > 0) {
    if (f.hp < t.hpFloor) f.hp = t.hpFloor;
    return;
  }
  const maxHp = brawlMaxOf(f);
  if (t.stage === 0 && f.hp < Math.round(maxHp * 0.5)) {
    f.hp = Math.round(maxHp * 0.5);
    floater(f.x, f.y - f.h - 40, '血 量 保 护 · 50%', '#ff6a6a', 16);
  } else if (t.stage === 1 && f.hp < Math.round(maxHp * 0.1)) {
    f.hp = Math.round(maxHp * 0.1);
    floater(f.x, f.y - f.h - 40, '血 量 保 护 · 10%', '#ff6a6a', 16);
  }
}

// ---- ① 万里锁：直线掷出 ----
function tbossChainCast(f, foe) {
  const t = f.tb;
  const dir = (foe.x >= f.x) ? 1 : -1;
  f.facing = dir;
  f.vx = 0;
  t.chainDir = dir;
  t.chainWind = TBOSS.chainWind;       // 先亮预警线，走完才真正甩出去
  t.chainCd = TBOSS.chainCd;
  t.pull = 0;
  f.swing = Math.max(f.swing | 0, 8);          // 甩链的抬手动作
  floater(f.x, f.y - f.h - 30, '万 里 锁', '#e8ecf6', 16);
  sfx.chainThrow();
}
// 预警结束 → 锁链出手
function tbossChainThrow(f) {
  const t = f.tb;
  const dir = t.chainDir || f.facing || 1;
  const hx = f.x + dir * 22, hy = f.y - f.h * 0.6;
  t.chain = {
    x: hx, y: hy, x0: hx, y0: hy,
    vx: dir * TBOSS.chainSpd, vy: 0,
    left: Math.max(660, hyDuelWide || W), dirX: dir, hit: false, tied: false,
  };
  f.facing = dir;
  f.swing = Math.max(f.swing | 0, 8);
}
// 勾住：只登记「被拴住」，位置由 pull 阶段一帧一帧拉回来
function tbossChainTie(f, foe) {
  const t = f.tb;
  if (!t.chain) return;
  t.chain.tied = true;
  t.pull = TBOSS.chainPullDur;
  foe.bind = Math.max(foe.bind || 0, TBOSS.chainPullDur + TBOSS.chainBind);
  foe.vx = 0; foe.vy = 0;
  foe.blinkInvuln = 0; foe.chainInv = 0;
  brawlStrike(foe, TBOSS.chainDmg, 'toji_chain', 0, { pierceInvuln: true });
  burst(foe.x, foe.y - foe.h * 0.55, 14, '#e8ecf6', 6, 22);
  floater(foe.x, foe.y - foe.h - 34, '勾 中', '#ffffff', 20);
  fxRings.push({ x: foe.x, y: foe.y - foe.h * 0.55, t: 0, dur: 12, r0: 6, r1: 54, color: '#dfe6f4', w: 3 });
  sfx.chainTaut();
  doShake(6);
}
// 拉拽：这一帧把人往暴君身前拽一点（看得见的位移，不是瞬移）
function tbossPullTick(f, foe) {
  const t = f.tb;
  if (t.pull <= 0) return;
  t.pull--;
  const dir = (f.x >= foe.x) ? 1 : -1;
  const tx = clamp(f.x - dir * TBOSS.chainNear, 30, duelRight(30));
  const ty = f.y;
  foe.x += (tx - foe.x) * TBOSS.chainPull;
  foe.y += (ty - foe.y) * TBOSS.chainPull;
  foe.vx = 0; foe.vy = 0;
  foe.onGround = false;
  foe.bind = Math.max(foe.bind || 0, t.pull + TBOSS.chainBind);
  foe.blinkInvuln = 0; foe.chainInv = 0;
  if (frame % 2 === 0) {
    particles.push({
      x: foe.x + rand(-8, 8), y: foe.y - foe.h * 0.55 + rand(-10, 10),
      vx: rand(-1.6, 1.6), vy: rand(-1.4, 0.6),
      t: 0, life: rand(8, 16), color: '#cfd6e6', size: rand(1.4, 2.6),
    });
  }
  if (t.pull <= 0) {
    // 到位：交给重力落地，束缚正式开始
    const sy = tbStandY(foe.x, foe.y);
    foe.y = sy;
    foe.vy = 0;
    foe.onGround = true;
    foe.platY = sy < GROUND - 0.5 ? sy : undefined;
    foe.bind = Math.max(foe.bind || 0, TBOSS.chainBind);
    t.chain = null;
    burst(foe.x, foe.y - 6, 16, '#cfc7bd', 5, 24);
    fxRings.push({ x: foe.x, y: foe.y - foe.h * 0.4, t: 0, dur: 14, r0: 6, r1: 62, color: '#dfe6f4', w: 3 });
    // 秒数直接读表，改 chainBind 不用再来改这行
    floater(foe.x, foe.y - foe.h - 30, '束 缚 ' + (TBOSS.chainBind / 60).toFixed(1) + 's', '#ffd76a', 17);
    sfx.chainTaut();
    doShake(7);
  }
}

// ---- ② 噬魂斩 ----
function tbossSoulSlash(f, foe) {
  const t = f.tb;
  t.slashCd = TBOSS.slashCd;
  f.facing = foe.x >= f.x ? 1 : -1;
  const dir = f.facing;
  // 起手垫一步：玩家看到抬手就后撤，也会被这一步追上
  f.x = clamp(f.x + dir * TBOSS.slashReach, 30, duelRight(30));
  const cy = f.y - f.h / 2;
  // 抬手：真正播一次挥击动作（否则人站着不动、只有刀光在飘）
  f.swing = swingFrames(f.key);
  // 刀光用宿傩「捌」那套弧形扫掠，只把配色换成纯白；判定与弧面同一组 rx / ry
  slashes.push({
    type: 'enemyMelee', pal: 'white',
    x: f.x + dir * 8, y: cy, dir, t: 0, dur: 20,
    rx: TBOSS.slashFront, ry: TBOSS.slashV,
  });
  burst(f.x + dir * 92, f.y - f.h * 0.55, 12, '#ffffff', 6, 24);
  fxRings.push({ x: f.x + dir * 84, y: f.y - f.h * 0.55, t: 0, dur: 12, r0: 6, r1: 74, color: '#ffffff', w: 3 });
  const dx = (foe.x - f.x) * dir;
  const dy = Math.abs((foe.y - foe.h / 2) - cy);
  if (dx > -TBOSS.slashRear && dx < TBOSS.slashFront && dy < TBOSS.slashV) {
    // 同宿傩「捌」：刀光无视无敌帧；但无下限照常能挡（穿无敌 ≠ 穿不可侵）
    brawlStrike(foe, TBOSS.slashDmg, 'toji_soul_slash', 0, { pierceInvuln: true, limitlessBlocks: true });
    foe.vx += dir * 4;
    doShake(3);
    sfx.melee();
  } else {
    sfx.blocked();
  }
}

// ---- ③ 噬魂突进 ----
// 一角冲到另一角，贴地横穿整张地图；不再追玩家在哪 —— 只在地面那条线上留下「噬魂」，
// 站在带里会被连咬 rushHits 口（每口 rushDmg，现在是 3 口 × 30 = 90），
// 脚离地高过带顶（rushBand）就能整段躲掉。
function tbossRushStart(f, foe) {
  const t = f.tb;
  const dir = (foe.x >= f.x) ? 1 : -1;
  f.facing = dir;
  f.vx = 0;
  // 起手前落到「反向」的墙角 —— 隐身状态，玩家看不到这一步
  f.x = dir > 0 ? 30 : duelRight(30);
  f.y = GROUND;                 // 固定地面：不跟玩家的高度走
  f.vy = 0;
  f.onGround = true;
  f.platY = undefined;
  t.flurry = null;
  t.rush = {
    phase: 1, t: TBOSS.rushWind, dir, x0: f.x,
    // 贯穿距离 = 整张地图的可走宽度
    reach: Math.abs(duelRight(30) - 30) + 60, len: 0,
  };
  t.rushCd = TBOSS.rushCd;
  t.hide = 1;
  announce('噬 魂 突 进', '「贴地走 —— 别跳。」', '#ff5a5a', 96);
  sfx.chainThrow();
}
function tbossRushTick(f, foe) {
  const t = f.tb;
  const r = t.rush;
  if (!r) return;
  if (r.phase === 1) {
    // 预警：红色地面带彻底定死，不再跟着玩家上下漂
    f.vx = 0;
    f.y = GROUND;
    f.onGround = true;
    f.platY = undefined;
    t.hide = 1;
    r.t--;
    if (r.t <= 0) {
      r.phase = 2;
      doFlash('#ff2a2a', .20);
      doShake(7);
      sfx.clash();
    }
    return;
  }
  // 突进：人看不见，只有刀光
  const prevX = f.x;
  f.x = clamp(f.x + r.dir * TBOSS.rushSpd, 30, duelRight(30));
  f.y = GROUND;
  f.vx = 0;
  f.vy = 0;
  f.onGround = true;
  f.platY = undefined;
  t.hide = 1;
  r.len += Math.abs(f.x - prevX);
  if (frame % 2 === 0) {
    fxRings.push({ x: f.x - r.dir * 20, y: f.y - f.h * 0.55, t: 0, dur: 8, r0: 4, r1: 44, color: '#ffffff', w: 2 });
  }
  t.swings.push({
    x: f.x, y: GROUND - TBOSS.rushBand + (TBOSS.rushBand + 10) / 2, dir: r.dir,
    t: 0, dur: 8, reach: 96,
    // 刀光高度 = 预警带高度，看到多大就是打多大
    band: true, y0: GROUND - TBOSS.rushBand, h: TBOSS.rushBand + 10,
  });
  // 被扫到：带里、贴地的人吃 3 刀（同宿傩「捌」的连斩）
  if (!r.hit && foe.hp > 0 && foe.y > GROUND - TBOSS.rushBand) {
    const lo = Math.min(prevX, f.x) - 46, hi = Math.max(prevX, f.x) + 46;
    if (foe.x >= lo && foe.x <= hi) {
      r.hit = true;
      foe.stun = Math.max(foe.stun || 0, TBOSS.rushStun);
      foe.vx += r.dir * 6;
      t.flurry = { n: TBOSS.rushHits, t: 2 };
      doFlash('#ffffff', .16);
      doShake(10);
      slowmo = Math.min(slowmo, 0.4);
    }
  }
  if (r.len >= (r.reach || TBOSS.rushLen) || f.x <= 31 || f.x >= duelRight(31)) {
    t.rush = null;
    t.hide = 0;
    const sy = tbStandY(f.x, f.y);
    f.y = sy;
    f.vy = 0;
    f.onGround = true;
    f.platY = sy < GROUND - 0.5 ? sy : undefined;
    burst(f.x, f.y - f.h * 0.55, 18, '#ffffff', 7, 28);
    fxRings.push({ x: f.x, y: f.y - f.h * 0.55, t: 0, dur: 16, r0: 10, r1: 92, color: '#ffffff', w: 4 });
    floater(f.x, f.y - f.h - 26, '现 形', '#e8e8e8', 15);
    sfx.melee();
    doShake(9);
  }
}
// 突进命中后的 3 连斩：每 3 帧一刀、每刀 30 —— 刀光同样只有预警带那么高
function tbossFlurryTick(f, foe) {
  const t = f.tb;
  const fl = t.flurry;
  if (!fl) return;
  fl.t--;
  if (fl.t > 0) return;
  fl.t = TBOSS.rushHitGap;
  fl.n--;
  if (foe.hp > 0) {
    brawlStrike(foe, TBOSS.rushDmg, 'toji_rush', 0, { pierceInvuln: true });
    t.swings.push({
      x: foe.x, y: GROUND - TBOSS.rushBand + (TBOSS.rushBand + 10) / 2, dir: f.facing || 1,
      t: 0, dur: 9, reach: 96,
      band: true, y0: GROUND - TBOSS.rushBand, h: TBOSS.rushBand + 10,
    });
    burst(foe.x + rand(-10, 10), foe.y - 14, 7, '#ffffff', 5, 16);
    sfx.melee();
  }
  if (fl.n <= 0) t.flurry = null;
}

// ---- ④ 暴君偷袭 / ⑤ 天逆鉾：共用的「红点 + 收缩红圈」瞄准器 ----
function tbossAimStart(f, foe, kind) {
  const t = f.tb;
  t.aim = { kind, t: 0, tx: foe.x, ty: foe.y - foe.h / 2, lock: 0 };
  f.vx = 0;
  f.facing = foe.x >= f.x ? 1 : -1;
}
function tbossAmbushStart(f, foe, frac, stage) {
  const t = f.tb;
  t.ambushCd = TBOSS.ambushCd;
  // stage >= 0：50% / 10% 的强制那两次 —— 到位前锁血
  // stage < 0 ：靠冷却（ambushCd，25 秒）主动放的，不锁血、不动阶段
  if (stage >= 0) {
    t.stage = stage;
    const cap = Math.round(brawlMaxOf(f) * frac);
    t.hpFloor = cap;                 // 偷袭演完之前，血量锁死在这里
    if (f.hp > cap) f.hp = cap;
  } else {
    t.hpFloor = 0;
  }
  t.hide = 1;
  t.rush = null;
  t.chain = null;
  t.pull = 0;
  t.toolsLeft = 0;
  t.flurry = null;
  tbossAimStart(f, foe, 'ambush');
  // 聚光灯起手：先罩在玩家身上，随后跟着红圈一起收
  t.spot = TBOSS.ambushSpot
    ? { a: 0, out: 0, cx: foe.x, cy: foe.y - foe.h / 2, r: TBOSS.ambushSpotR0 }
    : null;
  burst(f.x, f.y - f.h * 0.55, 20, '#2a0a12', 6, 26);
  floater(f.x, f.y - f.h - 30, '暴君 · 消 失', '#ff5a5a', 17);
  announce('暴 君 偷 袭', '「—— 别回头。」', '#ff4a4a', 150);
  sfx.clash();
}
function tbossAimTick(f, foe) {
  const t = f.tb;
  const a = t.aim;
  if (!a) return;
  const ambush = a.kind === 'ambush';
  const total = ambush ? TBOSS.ambushAim : TBOSS.spearAim;
  const lockN = ambush ? TBOSS.ambushLock : TBOSS.spearLock;
  f.vx = 0;
  if (a.t < total) {
    a.t++;
    // 追踪：红点一直咬在玩家身上
    a.tx = foe.x;
    a.ty = foe.y - foe.h / 2;
    if (a.t >= total) {
      // 红圈收到红点上 → 停止追踪，冻结这一刻的坐标
      a.lock = lockN;
      fxRings.push({ x: a.tx, y: a.ty, t: 0, dur: 10, r0: 4, r1: 30, color: '#ff5a5a', w: 2 });
      sfx.chainTaut();
    }
  } else {
    a.lock--;
    if (a.lock <= 0) {
      t.aim = null;
      if (ambush) tbossAmbushStrike(f, foe, a);
      else tbossSpearFire(f, foe, a);
    }
  }
}
function tbossAmbushStrike(f, foe, a) {
  const t = f.tb;
  t.hide = 0;
  f.swing = swingFrames(f.key);                // 现身那一刀要有动作
  t.hpFloor = 0;                   // 锁血解除，接下来该怎么掉血就怎么掉
  // 落刀＝灯灭：黑暗先一步掉到 42%，白光 / 刀光才压得住，再 7 帧散干净
  if (t.spot) {
    t.spot.out = 1;
    t.spot.a = Math.min(t.spot.a, 0.42);
    t.spot.step = t.spot.a / 7;        // 从这个亮度起步，固定 7 帧收完（不是按 1.0 步长跳掉）
    t.spot.cx = a.tx;
    t.spot.cy = a.ty;
    t.spot.r = TBOSS.ambushSpotR1;
  }
  const dir = (foe.x >= f.x) ? 1 : -1;
  f.x = clamp(a.tx - dir * 86, 30, duelRight(30));
  const sy = tbStandY(f.x, a.ty + 60);
  f.y = sy;
  f.vy = 0;
  f.onGround = true;
  f.platY = sy < GROUND - 0.5 ? sy : undefined;
  f.facing = dir;
  t.swings.push({ x: a.tx, y: a.ty, dir, t: 0, dur: 18, reach: 150 });
  t.swings.push({ x: a.tx, y: a.ty, dir: -dir, t: 0, dur: 18, reach: 150 });
  burst(a.tx, a.ty, 26, '#ffffff', 8, 34);
  fxRings.push({ x: a.tx, y: a.ty, t: 0, dur: 18, r0: 8, r1: TBOSS.ambushR + 46, color: '#ffffff', w: 5 });
  fxRings.push({ x: a.tx, y: a.ty, t: 0, dur: 22, r0: 4, r1: TBOSS.ambushR + 90, color: '#ff5a5a', w: 3 });
  const hit = foe.hp > 0 && Math.hypot(foe.x - a.tx, (foe.y - foe.h / 2) - a.ty) < TBOSS.ambushR;
  if (hit) {
    brawlStrike(foe, TBOSS.ambushDmg, 'toji_ambush', 0, { pierceInvuln: true });
    foe.vx += dir * 5;
    if (foe.key === 'gojo' && foe.limitless > 0) {
      const had = foe.limitless;
      if (foe.limitlessT !== undefined) foe.limitlessT = 0;
      foe.limitless = Math.max(0, foe.limitless - 10);
      floater(foe.x, foe.y - foe.h - 48, '无下限 · 十 层 尽 破（' + had + '→' + foe.limitless + '）', '#c08cff', 17);
    }
    doFlash('#ffffff', .32);
    doShake(16);
    slowmo = Math.min(slowmo, 0.35);
  } else {
    floater(a.tx, a.ty - 26, '落 空', '#8f98ac', 15);
    doShake(5);
  }
  announce('暴 君 偷 袭', '「—— 转过身来。」', '#ff4a4a', 90);
  sfx.clash();
}
function tbossSpearStart(f, foe) {
  const t = f.tb;
  t.spearCd = TBOSS.spearCd;
  f.swing = Math.max(f.swing | 0, 10);          // 掷矛的抬手动作
  tbossAimStart(f, foe, 'spear');
  announce('天 逆 鉾', '「术式，一并抹掉。」', '#e8e8e8', 96);
  sfx.chainThrow();
}
function tbossSpearFire(f, foe, a) {
  const t = f.tb;
  const hx = f.x + (f.facing || 1) * 22, hy = f.y - f.h * 0.6;
  const dx = a.tx - hx, dy = a.ty - hy;
  const L = Math.max(1, Math.hypot(dx, dy));
  t.shots.push({
    kind: 'spear', x: hx, y: hy, x0: hx, y0: hy,
    vx: (dx / L) * TBOSS.spearSpd, vy: (dy / L) * TBOSS.spearSpd,
    left: L, tx: a.tx, ty: a.ty, hit: false,
  });
  burst(hx, hy, 10, '#e8ecf6', 5, 18);
  sfx.chainThrow();
}

// ---- ⑥ 咒具全解：五把扇形穿透飞刀 ----
function tbossTools(f, foe) {
  const t = f.tb;
  t.toolsCd = TBOSS.toolsCd;
  f.swing = Math.max(f.swing | 0, 9);           // 撒咒具的抬手动作
  f.facing = foe.x >= f.x ? 1 : -1;
  t.toolsLeft = TBOSS.toolsN;
  floater(f.x, f.y - f.h - 26, '咒 具 全 解', '#e8ecf6', 15);
}

// ---- 每帧推进（在 brawlFoeTick 的 withCast 里调用）----
function tbossTick(f, foe) {
  const t = f.tb;
  if (!t || !foe) return;
  if (f.hp <= 0) {
    t.aim = null; t.chain = null; t.rush = null; t.hide = 0;
    t.pull = 0; t.hpFloor = 0; t.chainWind = 0; t.flurry = null; t.spot = null;
    return;
  }
  // 冷却
  for (const k of ['chainCd', 'slashCd', 'rushCd', 'spearCd', 'toolsCd', 'platCd', 'ambushCd', 'dodgeCd']) {
    if (t[k] > 0) t[k]--;
  }
  // 血量阈值：50% / 10% 各强制触发一次偷袭（不看冷却）
  const pct = (f.hp / brawlMaxOf(f)) * 100;
  if (t.stage === 0 && pct <= 50 && !t.aim) tbossAmbushStart(f, foe, 0.50, 1);
  else if (t.stage === 1 && pct <= 10 && !t.aim) tbossAmbushStart(f, foe, 0.10, 2);

  // 看穿弹道：有弹道正朝自己飞来时按 dodgeRate（六成）起跳（不是必跳，否则玩家什么都打不中）
  if (t.dodgeCd <= 0 && f.onGround && !t.hide && !t.aim && !t.rush &&
      t.pull <= 0 && t.chainWind <= 0 && brawlDangerNear(f, 16) > 0) {
    if (rnd() < TBOSS.dodgeRate) {
      brawlJump(f);
      t.hopY = 0;                       // 这是躲弹道，不是要上板
      t.dodgeCd = TBOSS.dodgeCd;
      floater(f.x, f.y - f.h - 24, '暴君 · 看 穿', '#ffd76a', 14);
    } else {
      t.dodgeCd = 22;                   // 没跳：过一会儿再掷，别每帧都掷成必跳
    }
  }

  // 瞄准器（偷袭 / 天逆鉾）
  tbossAimTick(f, foe);

  // 偷袭聚光灯：淡入 → 跟着红圈一起收（红圈冻住之后光也就不动了）→ 落刀那一下放掉
  // 位置/半径直接读瞄准器，所以玩家往哪跑光就跟到哪，冻结的瞬间「灯不跟了」本身就是预告
  if (t.spot) {
    const s = t.spot;
    if (s.out) {
      s.a -= (s.step || 1 / 7);
      if (s.a <= 0) t.spot = null;
    } else {
      if (s.a < 1) s.a = Math.min(1, s.a + 1 / Math.max(1, TBOSS.ambushSpotIn));
      if (t.aim && t.aim.kind === 'ambush') {
        const k = clamp(t.aim.t / TBOSS.ambushAim, 0, 1);
        s.cx = t.aim.tx;
        s.cy = t.aim.ty;
        s.r = TBOSS.ambushSpotR1 + (TBOSS.ambushSpotR0 - TBOSS.ambushSpotR1) * (1 - k);
      }
    }
  }

  // 万里锁：预警走完才真正甩出去
  if (t.chainWind > 0) {
    f.vx = 0;
    t.chainWind--;
    if (t.chainWind <= 0) tbossChainThrow(f);
  }
  // 锁链飞行
  if (t.chain && !t.chain.tied) {
    const c = t.chain;
    c.x += c.vx;
    c.left -= Math.abs(c.vx);
    if (frame % 2 === 0) {
      particles.push({
        x: c.x - Math.sign(c.vx || 1) * rand(2, 10), y: c.y + rand(-4, 4),
        vx: -c.vx * rand(0.1, 0.3), vy: rand(-1.1, 1.1),
        t: 0, life: rand(8, 16), color: rnd() < 0.5 ? '#e8ecf6' : '#9aa4b8', size: rand(1.2, 2.4),
      });
    }
    if (!c.hit && foe.hp > 0) {
      // 整条锁链都是判定：从链根（c.x0）到当前链头连成一条线段，
      // 敌人的身体碰到「顶端还是中间」都算勾中 —— 不再只有链头那个圆能勾人。
      const fy = foe.y - foe.h * 0.55;
      const sx = clamp(foe.x, Math.min(c.x0, c.x), Math.max(c.x0, c.x));
      if (Math.hypot(foe.x - sx, fy - c.y) < TBOSS.chainHitR) {
        c.hit = true;
        tbossChainTie(f, foe);
      }
    }
    if (!c.hit && c.left <= 0) {
      burst(c.x, c.y, 12, '#9aa4b8', 5, 18);
      fxRings.push({ x: c.x, y: c.y, t: 0, dur: 12, r0: 4, r1: 30, color: '#8f98ac', w: 2 });
      floater(c.x, c.y - 14, '空 挥', '#8f98ac', 14);
      sfx.blocked();
      t.chain = null;
    }
  }
  // 被勾住 → 一帧一帧拽回来
  tbossPullTick(f, foe);
  // 突进
  if (t.rush) tbossRushTick(f, foe);
  // 突进扫过的地面「噬魂」：rushHits 口连斩（现在 3 口），跳起来能躲
  tbossFlurryTick(f, foe);
  // 咒具全解：一次性散射五把，全部瞄准玩家
  if (t.toolsLeft > 0) {
    f.vx = 0;
    t.toolsLeft = 0;
    const sx = f.x + (f.facing || 1) * 26, sy = f.y - f.h * 0.6;
    const aim = Math.atan2((foe.y - foe.h / 2) - sy, foe.x - sx);
    for (let i = 0; i < TBOSS.toolsN; i++) {
      const a = aim + rand(-TBOSS.toolsFan, TBOSS.toolsFan);   // 角度随机，间距不均匀
      t.shots.push({
        kind: 'knife',
        x: sx, y: sy,
        vx: Math.cos(a) * TBOSS.toolsSpd,
        vy: Math.sin(a) * TBOSS.toolsSpd,
        hit: false,
      });
    }
    burst(sx, sy, 8, '#e8ecf6', 6, 16);
  }
  // 投掷物：飞刀穿透 / 天逆鉾命中
  for (let i = t.shots.length - 1; i >= 0; i--) {
    const s = t.shots[i];
    s.x += s.vx;
    s.y += s.vy;
    if (s.kind === 'spear') {
      s.left -= Math.hypot(s.vx, s.vy);
      if (!s.hit && foe.hp > 0 && Math.hypot(foe.x - s.x, (foe.y - foe.h / 2) - s.y) < 40) {
        s.hit = true;
      }
      if (s.left <= 0 || Math.abs(s.x - s.x0) > 1e4) {
        // 落点结算
        const hit = foe.hp > 0 && Math.hypot(foe.x - s.tx, (foe.y - foe.h / 2) - s.ty) < TBOSS.spearR;
        burst(s.tx, s.ty, 18, '#e8ecf6', 7, 28);
        fxRings.push({ x: s.tx, y: s.ty, t: 0, dur: 16, r0: 8, r1: TBOSS.spearR + 40, color: '#dfe6f4', w: 4 });
        if (hit) {
          // 天逆鉾：一刀打破十层无下限
          if (foe.key === 'gojo' && foe.limitless > 0) {
            const had = foe.limitless;
            foe.limitless = 0;
            foe.limitlessT = 0;
            floater(foe.x, foe.y - foe.h - 48, '无下限 · 十 层 尽 破（' + had + '→0）', '#c08cff', 18);
            fxRings.push({ x: foe.x, y: foe.y - foe.h / 2, t: 0, dur: 22, r0: 12, r1: 104, color: '#b06cff', w: 4 });
          }
          brawlStrike(foe, TBOSS.spearDmg, 'toji_spear', 0, { pierceInvuln: true });
          foe.stun = Math.max(foe.stun || 0, 24);
          doFlash('#ffffff', .34);
          doShake(16);
          slowmo = Math.min(slowmo, 0.45);
        } else {
          floater(s.tx, s.ty - 22, '落 空', '#8f98ac', 14);
          doShake(4);
        }
        t.shots.splice(i, 1);
      }
      continue;
    }
    // 飞刀：穿透，命中一次后继续飞
    if (!s.hit && foe.hp > 0 && Math.hypot(foe.x - s.x, (foe.y - foe.h / 2) - s.y) < 42) {
      s.hit = true;
      brawlStrike(foe, TBOSS.toolsDmg, 'toji_knife');
      burst(s.x, s.y, 8, '#ffffff', 5, 16);
    }
    // 飞出地图才消失
    if (s.x < -80 || s.x > (hyDuelWide || W) + 80 || s.y < -120 || s.y > 700) t.shots.splice(i, 1);
  }
  // 挥砍残影
  for (let i = t.swings.length - 1; i >= 0; i--) {
    t.swings[i].t++;
    if (t.swings[i].t >= t.swings[i].dur) t.swings.splice(i, 1);
  }
  // 上板：上升途中接近顶点就再补一段跳（只补到脚高过板面为止）
  if (t.hopY > 0) {
    if (f.hp <= 0 || f.onGround) t.hopY = 0;
    else if (f.vy > -2.5 && f.vy < 1 && f.y > t.hopY - 20 && f.jumps < 3) brawlJump(f);
  }
  if (f.onGround && f.platY !== undefined) t.platStay++;
  else t.platStay = 0;
}

// ---- BOSS 专属 AI ----
function tbossAI(f, foe) {
  const t = f.tb;
  if (!t || f.hp <= 0 || foe.hp <= 0) return;
  // 训练场：面板上的「停手」开关 —— 只停决策，飞行中的锁链 / 突进照常收尾
  if (HY_DUEL.on && HY_DUEL.train && TRAIN.aiHold) { f.vx = 0; return; }
  if (brawlDisabled(f)) return;
  // 演出 / 控制期间不出新招
  if (t.hide > 0 || t.aim || t.rush) { f.vx = 0; return; }
  if (t.pull > 0 || t.chain || t.chainWind > 0) { f.vx = 0; return; }
  if (t.toolsLeft > 0) { f.vx = 0; return; }
  // 起跳上板途中（hopY 还没清）：保持垂直上升，别让走位把起跳点带偏 ——
  // 否则人到空中还在往玩家方向平移，会从板边擦过去直接掉回地面。
  if (t.hopY > 0 && !f.onGround) { f.vx = 0; return; }
  const d = Math.abs(f.x - foe.x);
  const dir = (foe.x >= f.x) ? 1 : -1;

  // ① 噬魂斩：出手距离放宽到刀光边缘 —— 玩家后撤也还是在他的攻击范围内
  if (t.slashCd <= 0 && d <= TBOSS.slashFront + 14 && Math.abs(f.y - foe.y) < TBOSS.slashV) {
    tbossSoulSlash(f, foe);
    return;
  }
  // ② 暴君偷袭：冷却 20 秒一次（50% / 10% 另外强制）。
  //    这里的 rnd() 是每帧都掷 —— 等于「冷却一到就放」，不是五成概率永远不出手
  if (t.ambushCd <= 0 && d > 80 && rnd() < 0.5) { tbossAmbushStart(f, foe, 0, -1); return; }
  // ③ 万里锁：远了就甩，勾回来接着打
  if (t.chainCd <= 0 && d > 150) { tbossChainCast(f, foe); return; }
  // ④ 天逆鉾：有盾（无下限）时必掏；没盾时每帧掷 30%，等于冷却一到基本也会放
  if (t.spearCd <= 0 && (foe.limitless > 0 || rnd() < 0.3)) { tbossSpearStart(f, foe); return; }
  // ⑤ 噬魂突进
  if (t.rushCd <= 0 && d > 120) { tbossRushStart(f, foe); return; }
  // ⑥ 咒具全解：拉开距离时划水
  if (t.toolsCd <= 0 && d > 300) { tbossTools(f, foe); return; }

  // （当前不生效）上板：换高点 / 躲技能 —— 两张 BOSS 图的 platforms 都是空的，
  //  TBOSS_PLATS.length === 0，这一整段进不来；地图要恢复浮板就会自动复活
  if (f.onGround && TBOSS_PLATS.length) {
    if (t.platCd <= 0 && t.platWant <= 0) {
      if (foe.charging > 0) t.platWant = 150;
      else if (d > 250) t.platWant = 90;
      else if (rnd() < 0.003) t.platWant = 70;
    }
    if (t.platWant > 0) {
      t.platWant--;
      const onPlat = f.platY !== undefined;
      const up = tbossPlatAbove(f, onPlat ? 8 : 24);
      const gap = up ? f.y - up.y : -1;
      if (up && gap >= 40 && gap <= TBOSS.platReach) {
        t.hopY = up.y;
        f.vx = 0;
        brawlJump(f);
        t.platWant = 0;
        t.platCd = 80;
        return;
      }
      if (onPlat) {
        const climb = tbossPlatUpAlong(f);
        if (climb && t.hopY <= 0) {
          if (climb.d > 6) { f.vx = Math.sign(climb.tx - f.x) * CHARS[f.key].speed; return; }
          t.hopY = climb.p.y;
          f.vx = 0;
          brawlJump(f);
          t.platWant = 0;
          t.platCd = 80;
          return;
        }
        t.platWant = 0;
        t.platCd = 60;
      } else {
        let best = null, bd = 1e9;
        for (const p of TBOSS_PLATS) {
          const gp = f.y - p.y;
          if (gp < 40 || gp > TBOSS.platReach) continue;
          const dd = Math.abs((p.x + p.w / 2) - f.x);
          if (dd < bd) { bd = dd; best = p; }
        }
        if (best) {
          const cx = best.x + best.w / 2;
          if (Math.abs(cx - f.x) > 18) { f.vx = Math.sign(cx - f.x) * CHARS[f.key].speed; return; }
        } else {
          t.platWant = 0;
          t.platCd = 150;
        }
      }
    }
  }
  // ⑦（当前不生效）站在浮板上、玩家在下方 → 蹲高处压制；赖太久就下来
  //    没有平台就永远不会 platY !== undefined，同样随地图数据复活
  if (f.onGround && f.platY !== undefined && f.y < foe.y - 110) {
    if (t.platStay > 300) { f.vx = Math.sign(foe.x - f.x) * CHARS[f.key].speed; return; }
    if (Math.abs(foe.x - f.x) < 150) {
      const p = TBOSS_PLATS.find((q) => Math.abs(q.y - f.y) < 2 && f.x >= q.x - 8 && f.x <= q.x + q.w + 8);
      if (p) {
        const leftDist = f.x - p.x, rightDist = p.x + p.w - f.x;
        f.vx = (leftDist < rightDist ? -1 : 1) * CHARS[f.key].speed;
        return;
      }
    }
    f.vx = 0;
    return;
  }
  // ⑧ 走位：贴到近战距离
  const sp = CHARS[f.key].speed;
  if (d > 130) f.vx = dir * sp;
  else if (d < 70) f.vx = -dir * sp * 0.5;
  else f.vx = dir * sp * 0.25;
}

// ---- 绘制：地面层（预警带，压在人物之下）----
