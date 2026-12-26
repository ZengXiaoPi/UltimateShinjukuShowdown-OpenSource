// ---------- 训练场：木桩 ----------
// 木桩的一条肢体（带圆头的木梁）
function dummyLimb(x1, y1, x2, y2, th, cTop, cBot, paint = ctx) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  paint.save();
  paint.translate(x1, y1);
  paint.rotate(Math.atan2(dy, dx));
  const g = paint.createLinearGradient(0, -th / 2, 0, th / 2);
  g.addColorStop(0, cTop);
  g.addColorStop(1, cBot);
  paint.fillStyle = g;
  bwRR(0, -th / 2, len, th, th / 2, paint);
  paint.fill();
  paint.restore();
}
// 训练场木桩：加大版伏黑惠 —— 不还手、不移动、不会死
const DUMMY_SCALE = 1.5;      // 约常人身高的 1.5 倍
const DUMMY_H = 106;          // 视觉身高（脚底到头顶），用于飘字 / 受击闪光定位
let DUM_CV = null, DUM_CX = null;
const DUM_BOX = { w: 150, h: 170, foot: 0.88 };   // 离屏框：留够头顶与受击形变的余量
function drawDummy() {
  if (!sukuna) return;
  const x = sukuna.x, y = sukuna.y;   // 跟着受击位移 / 击飞一起走
  const hit = DUMMY.hitT;
  // 受击：缓慢衰减的果冻摆动（幅度小、节奏慢，不鬼畜）
  const k = hit > 0 ? Math.pow(hit / DUMMY_HIT_T, 1.15) : 0;
  const wob = Math.sin(hit * 0.85) * k;
  const ang = wob * 0.12;
  const sx = 1 + wob * 0.06;
  const sy = 1 - wob * 0.05;

  // 脚下红光：与乱斗模式一致，标明「敌方」（贴地，不跟着击飞飘）
  ctx.save();
  const g0 = ctx.createRadialGradient(x, GROUND, 2, x, GROUND, 52);
  g0.addColorStop(0, 'rgba(255,60,60,.17)');
  g0.addColorStop(1, 'rgba(255,60,60,0)');
  ctx.fillStyle = g0;
  ctx.beginPath(); ctx.ellipse(x, GROUND, 40, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 待机姿势：与选人界面同一套呼吸动画，平滑插值避免跳帧
  const key = 'megumi';
  const gs = (RIG.CHARS[key] && RIG.CHARS[key].gameScale) || RIG_SCALE;
  const pose = {...(DUMMY.pose || RIG.idleOf(key,frame*.016))};
  pose.noShadow = true;
  // 先画进离屏画布，再用 source-atop 只在人物像素上刷一层淡红（同乱斗敌方处理）
  const s = (cv.width / W) || SCALE || 1;
  const bw = Math.max(2, Math.ceil(DUM_BOX.w * s)), bh = Math.max(2, Math.ceil(DUM_BOX.h * s));
  if (ctx.device) {
    ctx.save();
    ctx.translate(x,y); ctx.rotate(ang); ctx.scale(sx,sy);
    GameRender.SkeletonRenderer.opponent(ctx,'DUM',DUM_BOX,s,key,pose,-DUMMY_SCALE*gs,gs,0,0,true,RIG.draw);
    ctx.restore();
  } else {
    if (!DUM_CV) { DUM_CV = document.createElement('canvas'); DUM_CX = DUM_CV.getContext('2d'); }
    if (DUM_CV.width !== bw || DUM_CV.height !== bh) { DUM_CV.width = bw; DUM_CV.height = bh; }
    const b = DUM_CX;
    const paint = () => {
      b.save();
      b.translate(DUM_BOX.w / 2, DUM_BOX.h * DUM_BOX.foot);
      b.scale(-DUMMY_SCALE * gs, DUMMY_SCALE * gs);     // 面朝左侧（玩家）
      RIG.draw(b, key, null, pose);
      b.restore();
    };
    b.setTransform(s, 0, 0, s, 0, 0);
    b.globalCompositeOperation = 'source-over';
    b.globalAlpha = 1;
    b.clearRect(0, 0, DUM_BOX.w, DUM_BOX.h);
    // 本体
    paint();
    // 很淡的红蒙版：只作用在人物像素上
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = 'rgba(255,52,52,0.14)';
    b.fillRect(0, 0, bw, bh);
    b.globalCompositeOperation = 'source-over';

    // 贴回主画布：受击的摇摆 / 形变作用在这一层
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(sx, sy);
    ctx.shadowColor='rgba(255,64,64,.7)'; ctx.shadowBlur=8;
    ctx.drawImage(DUM_CV, 0, 0, bw, bh,
      -DUM_BOX.w / 2, -DUM_BOX.h * DUM_BOX.foot, DUM_BOX.w, DUM_BOX.h);
    ctx.restore();

  }
  // 受击高光：胸腹位置闪一下暖白
  if (hit > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.45, hit / DUMMY_HIT_T);
    const ty = y - DUMMY_H * 0.52;
    const fg = ctx.createRadialGradient(x, ty, 2, x, ty, 30);
    fg.addColorStop(0, 'rgba(255,246,214,.9)');
    fg.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(x, ty, 30, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

const CLASSIC_BOSS_MODELS = {
  sukuna: {
    ...RIG.CHARS.sukuna, legacyKey:'sukuna',
    hair:'#15151f', hairDark:'#07070c', skin:'#e0bfa5',
    cloth:'#182238', clothDark:'#0c1220', lower:'#182238', marks:'#3c1014',
    pro:{headR:11,neck:1,torso:21,leg:19,chest:20,hip:18,armW:6.4,armL:15,legW:9.4,hipSpread:2.4}
  },
  sukunaTrue: { ...RIG.CHARS.sukunaTrue, legacyKey:'sukunaTrue' }
};
function drawBossAuraRing(x, y, scale) {
  ctx.save();
  ctx.strokeStyle = hexA(RIG.CHARS.sukuna.accent, .28);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y - 34 * scale, 42 * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function drawSukuna() {
  const s = sukuna;
  const shadow=s.abyss && Abyss.hidden(s);
  const rabbit=shadow && s.abyss.fx;
  if(shadow && (!rabbit || rabbit.id!=='rabbit' || (rabbit.age>=9 && rabbit.age<=15)))return;
  // 只移动绘制坐标。实际瞬移和无敌仍由兔脱的 veil 控制。
  const sinking=shadow && rabbit.age<9;
  const x=sinking?rabbit.sx:s.x;
  let y=s.y;
  if(shadow){
    const q=(sinking?rabbit.age:s.abyss.veil)/9;
    const depth=q*q*(3-2*q);
    const start=sinking?rabbit.sy+s.h/2:GROUND;
    y=start+(GROUND+102-start)*depth;
  }
  // 被冲击波顶着：全身小幅颤抖 —— 「艰难抵御」的底子
  const bracing = s.beamLock > 0 && !uraumeFallFrozen(s);
  const jx = bracing ? rand(-1.7, 1.7) : 0;
  const jy = bracing ? rand(-1.2, 1.2) : 0;
  // ===== 素体渲染 =====
  // 两个阶段是两套模型，各带一套走 / 砍：十影收着上身横斩，原身四臂分批出手
  const key = s.phase === 1 ? 'sukuna' : 'sukunaTrue';
  const ap = bossAttackProgress(s);
  const pose = sampledPose(s,key,ap);
  // 被冲击波顶着：站姿僵住，只抖不摆
  if (bracing) { pose.lean = 0.18; pose.legA = 0.12; pose.legB = -0.12; }
  const classic = settings.bossModel === 'classic';
  let sgs = RIG.CHARS[key].gameScale || RIG_SCALE;
  if (key === 'sukuna' && !classic) {
    // 经典受肉模型从脚底到发尖约 92 个战斗坐标单位。
    const vesselHeight = TODO_EDITOR_RIG.vesselHeight;
    sgs = 92 / vesselHeight;
  }
  ctx.save();
  if(shadow){
    ctx.beginPath();ctx.rect(x-96,-H,192,GROUND+H);ctx.clip();
  }
  const storm=Kamutoke.active(s);
  if(storm)Kamutoke.mantle(storm);
  ctx.translate(x + jx, y + jy);
  ctx.scale((sinking ? rabbit.dir : uraumeFallFrozen(s) ? s.uraumeFrozenFacing : s.facing) * sgs, sgs);
  let drawPose=pose;
  if(storm){
    drawPose=Kamutoke.pose(storm,classic);
  }else if(s.abyss&&s.abyss.black&&s.telegraph>0&&s.attackKind==='melee'&&key==='sukunaTrue'){
    drawPose=Object.assign({},pose,{fistFx(width,length){
      ctx.save();ctx.rotate(Math.PI/2);ctx.scale(1/sgs,1/sgs);
      AbyssArt.blackCharge(s,width*sgs,length*sgs);ctx.restore();
    }});
  }
  RIG.draw(ctx, classic ? CLASSIC_BOSS_MODELS[key] : key, null, drawPose);
  ctx.restore();

  if(shadow){
    ctx.save();ctx.fillStyle='#110e20';ctx.beginPath();
    ctx.ellipse(x,GROUND,30,3,0,0,Math.PI*2);ctx.fill();ctx.restore();
    return;
  }
  if (key === 'sukuna') drawBossAuraRing(x, y, 1);
  if(s.abyss && s.abyss.wheel && key==='sukuna' && !s.transforming){
    const wheel=s.abyss.wheel,left=Math.max(0,wheel.end-frame)/wheel.duration;
    const pendingTurns=Math.ceil(left),u=pendingTurns-left;
    const spin=adaptWheelSpin(wheel);
    ctx.save();ctx.translate(x,y-111);ctx.scale(.13,.13);
    TODO_EDITOR_RIG.drawRearWheel(ctx,0,0,left>0&&u<.6?'#fff1aa':'#d8bd66',spin);
    ctx.restore();
  }
  if (s.phase !== 1 && !storm) {
    // 原身鬼神气场
    ctx.strokeStyle = 'rgba(255,60,50,' + (0.2 + Math.sin(frame * 0.1) * 0.1) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 38, 48 + Math.sin(frame * 0.07) * 4, 0, Math.PI * 2); ctx.stroke();
  }

  // 变身黑雷气场
  if (s.transforming) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(255,60,60,.7)' : 'rgba(20,5,5,.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const bx = x + rand(-24, 24);
      ctx.moveTo(bx, y - s.h - 40);
      ctx.lineTo(bx + rand(-16, 16), y - s.h / 2);
      ctx.lineTo(bx + rand(-16, 16), y);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb0b0';
    ctx.font = 'bold 14px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('受 肉 中 …', x, y - s.h - 26);
    ctx.restore();
  }

  // 停滞特效
  if (s.domainStun > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(159,216,255,.8)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x, y - 40, 46 + i * 8 + Math.sin(frame * 0.15 + i) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('停 滞', x, y - s.h - 24);
    ctx.restore();
  }
  // 回血光环
  if (s.healPool > 0 && s.rctBlock <= 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(138,255,138,.5)';
    ctx.beginPath(); ctx.arc(x, y - 40, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // 反转术式封印（甚尔 · 咒具全装）
  if (s.rctBlock > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,90,90,.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 7]);
    ctx.beginPath(); ctx.arc(x, y - 40, 52 + Math.sin(frame * 0.12) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff8a8a';
    ctx.font = 'bold 13px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('反转术式 ✕', x, y - s.h - 44);
    ctx.restore();
  }
  // 束缚（甚尔 · 万里锁 / 天逆鉾）：无法行动与攻击
  // 细灰锁链：等宽、等距、左右严格对齐的横向细线
  if (s.bind > 0) {
    ctx.save();
    // 仅收尾 0.3 秒做淡出，避免突兀消失；期间位置完全静止
    const fade = s.bind < 18 ? s.bind / 18 : 1;
    const n = 5, gap = 14, top = -68, half = 40;
    ctx.lineCap = 'butt';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(158,160,168,' + (0.88 * fade).toFixed(3) + ')';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const yy = y + top + i * gap;      // 等距排布：-68 / -54 / -40 / -26 / -12
      ctx.moveTo(x - half, yy);          // 等宽：左右两端完全对齐
      ctx.lineTo(x + half, yy);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(190,192,200,' + fade.toFixed(3) + ')';
    ctx.font = 'bold 13px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('束 缚', x, y - s.h - 24);
    ctx.restore();
  }
  // 电荷条：与魔虚罗头顶那条同款 —— 只在玩家使用鹿紫云一的时候出现
  if (gojo.key === 'kashimo') {
    drawChargeBar(x - 32, y - s.h - 40, 64, 4, s.chargeMark || 0, false);
  }
  // 灼烧条（漏瑚被动）：放在电荷条上面一格，两条同时在场也不会叠在一起
  if ((s.jogoStacks || 0) > 0) {
    drawJogoBurnBar(x - 44, y - s.h - (gojo.key === 'kashimo' ? 52 : 40), 88, 4, s);
  }
  // 麻痹（鹿紫云 · 回授电击）：效果同束缚，表现是身上游走的细小电流
  if (s.paralyze > 0) drawParalyzeFx(s, s.paralyze);
  // 眩晕（满象）：头顶一转圈的螺旋纹
  if (s.stun > 0) drawStunFx(s, s.stun);
  // 赫「斥力压制」：残留的红色斥力波纹
  if (s.redPin > 0) drawRedPinFx(s, s.redPin);
}

// 电荷条：上限 10 层、逐层刻度（表现形式参考日车宽见的罪证条）
function drawChargeBar(bx, by, bw, bh, n, showText) {
  if(battleFilmOn())return;
  const v = clamp(n || 0, 0, CHARGE_MAX);
  const full = v >= CHARGE_MAX;
  const bc = boltCol(), bcore = boltCore();
  ctx.save();
  ctx.fillStyle = 'rgba(6,22,26,.85)';
  ctx.fillRect(bx, by, bw, bh);
  const cw = bw / CHARGE_MAX;
  for (let i = 0; i < CHARGE_MAX; i++) {
    if (i >= v) break;
    const pulse = full ? 0.7 + 0.3 * Math.abs(Math.sin(frame * 0.25 + i * 0.4)) : 1;
    ctx.fillStyle = hexA(full ? bcore : bc, pulse);
    ctx.fillRect(bx + i * cw + 0.5, by, cw - 1, bh);
  }
  for (let i = 1; i < CHARGE_MAX; i++) {          // 逐层刻度
    const tx = bx + bw * (i / CHARGE_MAX);
    ctx.strokeStyle = hexA(bc, 0.42); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx, by); ctx.lineTo(tx, by + bh); ctx.stroke();
  }
  ctx.strokeStyle = hexA(full ? bcore : bc, full ? 0.95 : 0.5);
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, bh);
  if (showText) {
    ctx.fillStyle = hexA(full ? bcore : bc, full ? 1 : 0.85);
    ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'left';
    ctx.fillText('电荷 ' + v + ' / ' + CHARGE_MAX + (full ? '　·　回授电击 解封' : ''), bx, by - 4);
  }
  ctx.restore();
}
// 灼烧条：和鹿紫云一的电荷条同款（深底 + 分段 + 刻度 + 描边），5 格 = 5 层。
// 差别只有颜色（橙红）和「每一格会随剩余时间暗下去」—— 一眼看出还能烧多久、还剩几层。
function drawJogoBurnBar(bx, by, bw, bh, e) {
  if(battleFilmOn())return;
  const n = Math.round(clamp((e && e.jogoStacks) || 0, 0, JOGO.burnMax));
  if (n <= 0) return;
  const left = clamp(((e && e.jogoBurnT) || 0) / JOGO.burnDur, 0, 1);
  const full = n >= JOGO.burnMax;
  const hot = full ? 0.72 + 0.28 * Math.abs(Math.sin(frame * 0.18)) : 1;   // 满层会呼吸
  const edge = '#ff6a1a', core = '#ffd08a';
  ctx.save();
  ctx.fillStyle = 'rgba(28,10,4,.86)';
  ctx.fillRect(bx, by, bw, bh);
  const cw = bw / JOGO.burnMax;
  for (let i = 0; i < n; i++) {
    const life = clamp(left * JOGO.burnMax - i, 0, 1);       // 这一格还剩多少余量
    // 熄灭的进度只压在最后一格上：前面的格子始终清楚，层数一眼能数出来
    const kAlpha = (i === n - 1) ? (0.40 + 0.60 * life) : (0.78 + 0.22 * life);
    ctx.fillStyle = hexA(i === n - 1 ? core : edge, kAlpha * hot);
    ctx.fillRect(bx + i * cw + 0.5, by, cw - 1, bh);
  }
  ctx.strokeStyle = hexA(edge, 0.45); ctx.lineWidth = 1;
  for (let i = 1; i < JOGO.burnMax; i++) {                   // 逐层刻度
    const tx = bx + cw * i;
    ctx.beginPath(); ctx.moveTo(tx, by); ctx.lineTo(tx, by + bh); ctx.stroke();
  }
  ctx.strokeStyle = hexA(full ? core : edge, full ? 0.95 : 0.55);
  ctx.strokeRect(bx, by, bw, bh);
  ctx.restore();
}
// 麻痹（回授电击）：效果同束缚，身上只留一点点细小的电流在游走 —— 刻意画得很轻，不抢画面。
// 术式解放后这几缕电丝同样转为紫色雷电。
// 麻痹（鹿紫云 · 回授电击）：效果同束缚，表现是「关节之间跳电弧」
// —— 不常驻：每 0.2 秒才闪一次，一次只亮 3 帧，位置每次重随机，像肌肉抽搐
function drawParalyzeFx(e, t) {
  const fade = t < 18 ? t / 18 : 1;
  const bc = boltCol(), bcore = boltCore();
  const cx = e.x, top = e.y - e.h, hh = e.h, w = hh * 0.17;
  const cyc = Math.floor(t / 12), p = t % 12;      // 每 12 帧一个周期，其中前 3 帧亮
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (p < 3) {
    const al = (1 - p * 0.24) * fade;
    const sd = cyc * 9.1 + 1;
    const J = [                                    // 颈 / 肩 / 肘 / 腰 / 膝
      [cx, top + hh * 0.15],
      [cx - w, top + hh * 0.25], [cx - w * 1.15, top + hh * 0.47],
      [cx - w * 0.72, top + hh * 0.58], [cx - w * 0.68, top + hh * 0.80],
      [cx + w, top + hh * 0.25], [cx + w * 1.15, top + hh * 0.47],
      [cx + w * 0.72, top + hh * 0.58], [cx + w * 0.68, top + hh * 0.80]
    ];
    const PAIRS = [[0, 1], [0, 5], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [1, 3], [5, 7]];
    const arc = (i, j, s2, lw) => {
      const a = J[i], b2 = J[j];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]);
      for (let k = 1; k < 4; k++) {
        const u = k / 4;
        ctx.lineTo(a[0] + (b2[0] - a[0]) * u + (stormNoise(s2 + k) - 0.5) * 9,
          a[1] + (b2[1] - a[1]) * u + (stormNoise(s2 + k * 3.7) - 0.5) * 7);
      }
      ctx.lineTo(b2[0], b2[1]);
      ctx.strokeStyle = hexA(bc, 0.85 * al); ctx.lineWidth = lw; ctx.stroke();
      ctx.strokeStyle = hexA(bcore, 0.95 * al); ctx.lineWidth = Math.max(0.5, lw * 0.42); ctx.stroke();
    };
    const a1 = PAIRS[Math.floor(stormNoise(sd) * PAIRS.length) % PAIRS.length];
    arc(a1[0], a1[1], sd, 1.5);
    if (stormNoise(sd + 7) > 0.42) {               // 偶尔多跳一条
      const a2 = PAIRS[Math.floor(stormNoise(sd + 3) * PAIRS.length) % PAIRS.length];
      arc(a2[0], a2[1], sd + 11, 1.2);
    }
  }
  ctx.fillStyle = hexA(bcore, 0.9 * fade);
  ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText('麻 痺', cx, e.y - e.h - 24);
  ctx.restore();
}

// 眩晕（满象 · 踏平）：头顶悬一圈旋转的螺旋纹 —— 纯点阵拼出来，不描边。
// 内圈密、外圈疏，整条纹绕自己的中心转；椭圆前后半边的点亮度不同，做出前后层次。
// 被打飞浮空时跟着人一起走；最后 20 帧淡出。
function drawStunFx(e, t) {
  if (!(t > 0) || miwaLateCutActive(e)) return;
  const fade = t < 20 ? t / 20 : 1;
  const cx = e.x;
  const cy = e.y - e.h - 18 + Math.sin(frame * 0.10) * 2;
  const rx = Math.max(15, e.h * 0.26), ry = rx * 0.82;
  const ph = frame * 0.155;
  const N = 96;
  ctx.save();
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);                      // 0 = 漩涡心，1 = 最外圈
    const ang = ph + s * Math.PI * 5;           // 两圈半的蚊香纹
    const rr = 0.14 + 0.86 * s;
    const px = cx + Math.cos(ang) * rx * rr;
    const py = cy + Math.sin(ang) * ry * rr;
    ctx.globalAlpha = fade * (0.62 + 0.38 * s) * Math.min(1, (1 - s) * 8); // 螺旋尾端渐隐，不留硬断口
    ctx.fillStyle = s > 0.66 ? '#fff3c8' : '#e8c86a';
    ctx.beginPath();
    ctx.arc(px, py, 0.7 + 0.95 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = fade * 0.9;
  ctx.fillStyle = '#fff3c8';
  ctx.beginPath(); ctx.arc(cx, cy, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// 赫「斥力压制」的视觉：贴身扩散的红色斥力波纹 + 身体泛红
function drawRedPinFx(e, t) {
  if (!(t > 0)) return;
  const fade = t < 16 ? t / 16 : 1;
  const cy = e.y - e.h * 0.5;
  ctx.save();
  ctx.strokeStyle = '#ff7a5e';
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    const p = ((frame * 0.05 + k / 3) % 1);
    const rr = 10 + p * 26;
    ctx.globalAlpha = 0.5 * fade * (1 - p);
    ctx.beginPath();
    ctx.ellipse(e.x, cy, rr, rr * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.16 * fade;
  ctx.fillStyle = '#ff4030';
  ctx.beginPath();
  ctx.ellipse(e.x, cy, e.w * 0.55, e.h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 只画模型本体 —— 虎杖领域里的果冻缩放只套这一段（血条 / 名字跟文字一起拉伸会很怪）
function drawMahoBody(m) {
  // 新版的下劈落点对齐原有的 24 帧命中时刻，之后继续播放短暂收势。
  const ap = mahoWorkshopOn() ? MAHORAGA_MODEL.bossProgress(m, frame)
    : (m.telegraph > 0 ? 1 - m.telegraph / 24 : null);
  const duel = todoActiveDuel();
  const pose = (duel && duel.target !== m && duel.mahoPose) || sampledPose(m,'mahoraga',ap);
  const mgs = RIG.CHARS.mahoraga.gameScale || RIG_SCALE;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(m.facing * mgs, mgs);
  RIG.draw(ctx, 'mahoraga', null, Object.assign({},pose,{wheel:adaptWheelSpin(m.adaptWheel)}));
  ctx.restore();
}
// 血条 / 电荷条 / 状态特效：这些留在果冻外面（文字跟着拉伸会很怪），
// 但要跟着起跳抬起来 —— 不然人一跳就整颗头穿过血条
function drawMahoOverlay(m, lift) {
  // 血条：挂在法轮上方。模型 120px 高、法轮还探出去一截，位置按实机高度算
  const top = m.y - (lift || 0) - rigTop('mahoraga') - 14;
  drawSummonBar(m,top,'魔虚罗');
  drawMahoStatus(m,top);
}
function drawSummonBar(m,top,name) {
  if(battleFilmOn())return;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.fillRect(m.x - 30, top, 60, 6);
  ctx.fillStyle = '#d8c8ff';
  ctx.fillRect(m.x - 30, top, 60 * (m.hp / m.maxHp), 6);
  ctx.fillStyle = '#c8b8ff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(name, m.x, top - 4);
  ctx.restore();
}
function drawMahoStatus(m,top) {
  // 电荷条（与宿傩头顶那条同款）：只在玩家使用鹿紫云一的时候出现
  if (gojo.key === 'kashimo') drawChargeBar(m.x - 32, top + 8, 64, 4, m.chargeMark || 0, false);
  if ((m.jogoStacks || 0) > 0) drawJogoBurnBar(m.x - 44, top + (gojo.key === 'kashimo' ? 16 : 8), 88, 4, m);
  // 麻痹（回授电击）：青色电流缠身 + 高频抖动
  if (m.paralyze > 0) drawParalyzeFx(m, m.paralyze);
  if (m.stun > 0) drawStunFx(m, m.stun);
}
function drawMahoraga() {
  const m = mahoraga;
  if (!m || !m.alive) return;
  const j = (YR.on && YR.maho === m) ? yrJelly(m) : null;
  if (j) yrJellyWrap(m, function () { drawMahoBody(m); });
  else drawMahoBody(m);
  drawMahoOverlay(m, j ? j.lift : 0);
}
