function drawMiwaStepBlade(sl) {
  const actor = sl.follow;
  const age = frame - sl.start;
  const head = clamp(age / MIWA_STEP_SWING, 0, 1);
  if (head <= 0 || age >= sl.dur) return;
  const tail = Math.max(0, head - .86);
  const fade = 1 - clamp((age - 9) / (sl.dur - 9), 0, 1);
  const spec = RIG.CHARS.miwa, body = spec.pro;
  const point = (progress, reach) => {
    const pose = miwaStepPose(progress), arm = pose.armA;
    const angle = arm - (.55 - .85 * pose.strike);
    const armLength = body.armL != null ? body.armL : 14;
    const x = body.chest * .5 + body.armW * .30 + Math.sin(arm) * armLength + Math.sin(angle) * (35 + reach);
    const y = 3 - body.torso + Math.cos(arm) * armLength + Math.cos(angle) * (35 + reach);
    const cos = Math.cos(pose.lean), sin = Math.sin(pose.lean);
    return [x * cos - y * sin, x * sin + y * cos - body.leg + pose.bob];
  };
  const n = 18, extension = 20;
  const samples = Array.from({ length: n + 1 }, (_, i) => tail + (head - tail) * i / n);
  const edge = samples.map(p => point(p, extension));
  if (Math.hypot(edge[n][0] - edge[0][0], edge[n][1] - edge[0][1]) < .1) return;
  const scale = (spec.gameScale || RIG_SCALE) * hySprScale();
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(actor.x, actor.y);
  ctx.scale(scale * (actor.facing || sl.dir), scale);
  const ribbon = (width, color, opacity) => {
    const gradient = ctx.createLinearGradient(...edge[0], ...edge[n]);
    gradient.addColorStop(0, 'rgba(' + color + ',0)');
    gradient.addColorStop(.38, 'rgba(' + color + ',.33)');
    gradient.addColorStop(1, 'rgba(' + color + ',' + opacity + ')');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(...edge[0]);
    for (let i = 1; i <= n; i++) ctx.lineTo(...edge[i]);
    for (let i = n; i >= 0; i--) {
      ctx.lineTo(...point(samples[i], extension - width * Math.pow(i / n, 1.8)));
    }
    ctx.closePath();
    ctx.fill();
  };
  if (miwaFestival(actor)) {
    ribbon(42, '160,72,247', .39);
    ribbon(23, '255,77,188', .56);
    ribbon(6, '255,152,218', .95);
    ribbon(2, '255,241,191', 1);
    for (let i = 2; i < n; i += 2) {
      const pt = point(samples[i], extension + age * .62 + i % 5);
      miwaFestivalPetal(pt[0], pt[1], 2.3 + i % 3, i * .35 + age * .1, i % 4 ? '#ffafde' : '#ffe9ac');
    }
  } else {
    ribbon(33, '145,225,255', .27);
    ribbon(3, '145,225,255', .86);
    ribbon(1.5, '255,255,255', 1);
  }
  ctx.restore();
}
function drawSlashArc(sl) {
  if (sl.pal === 'blue') {
    drawMiwaStepBlade(sl);
    return;
  }
  const a = 1 - sl.t / sl.dur;
  if (a <= 0) return;
  const white = sl.pal === 'white';
  const { x, y } = sl;
  const mirror = sl.dir < 0;
  const start = mirror ? Math.PI * 1.5 : -Math.PI / 2;   // 从头顶那一侧起刀
  const sgn = mirror ? -1 : 1;
  const p = Math.min(1, sl.t / 6);                       // 6 帧扫完，剩下吃余辉
  const HEAD_SWEEP = Math.PI * 0.62;                     // 只扫 112°：再往下就是地面和底部 UI
  const head = start + sgn * HEAD_SWEEP * p;
  const tail = start + sgn * HEAD_SWEEP * Math.max(0, p - 0.45);
  const N = 14;
  const path = (wb) => {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const ang = tail + (head - tail) * (i / N);
      const X = x + Math.cos(ang) * sl.rx, Y = y + Math.sin(ang) * sl.ry;
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    }
    for (let i = N; i >= 0; i--) {
      const u = i / N, ang = tail + (head - tail) * u;
      const k = 1 - wb * Math.pow(u, 1.8) / sl.rx;
      ctx.lineTo(x + Math.cos(ang) * sl.rx * k, y + Math.sin(ang) * sl.ry * k);
    }
    ctx.closePath();
  };
  const c1 = white ? '206,220,246' : '255,44,38';
  const c2 = white ? '236,244,255' : '255,74,56';
  const c3 = white ? '255,255,255' : '255,132,106';
  // 白光在浅米色战场上会被背景吃掉：先垫一层暗色，白刃才有轮廓
  if (white) {
    path(64); ctx.fillStyle = 'rgba(24,28,42,' + (0.42 * a).toFixed(3) + ')'; ctx.fill();
  }
  path(white ? 56 : 50); ctx.fillStyle = 'rgba(' + c1 + ',' + ((white ? 0.58 : 0.14) * a) + ')'; ctx.fill();
  path(white ? 30 : 26); ctx.fillStyle = 'rgba(' + c2 + ',' + ((white ? 0.82 : 0.22) * a) + ')'; ctx.fill();
  path(white ? 12 : 10); ctx.fillStyle = 'rgba(' + c3 + ',' + ((white ? 1 : 0.45) * a) + ')'; ctx.fill();
  // 白色刀光再补一条贴着外缘的细亮线，浅色战场上才看得出「刀锋在哪」
  if (white) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * a).toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const ang = tail + (head - tail) * (i / N);
      const X = x + Math.cos(ang) * sl.rx, Y = y + Math.sin(ang) * sl.ry;
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    }
    ctx.stroke();
  }
}

function drawShrineSlashLayer() {
  for (const sl of slashes) {
    if (sl.type === 'shrineSlash' || sl.type === 'ryomenShrine') {
      const R = sl.r;
      if (sl.t < sl.triggerAt) {
        // 预警：朱红术式阵 —— 外符环 + 内外双层反向旋转的骨纹 + 收紧的刃圈
        const p = sl.t / sl.triggerAt;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.globalAlpha = 0.35 + 0.55 * p;
        ctx.strokeStyle = 'rgba(43,12,28,.76)';
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,86,44,' + (0.5 + 0.45 * p) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.rotate(frame * 0.05);
        ctx.strokeStyle = 'rgba(255,150,90,.75)'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 8; i++) {
          ctx.beginPath(); ctx.arc(0, 0, R * 0.78, i * 0.7854 + 0.12, i * 0.7854 + 0.62); ctx.stroke();
        }
        ctx.restore();
        ctx.save(); ctx.rotate(-frame * 0.08);
        ctx.strokeStyle = 'rgba(255,210,170,.6)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath(); ctx.arc(0, 0, R * 0.5, i * 1.047 + 0.15, i * 1.047 + 0.75); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,240,225,' + (0.35 + 0.6 * p) + ')';
        ctx.lineWidth = 1.6 + p * 1.8;
        ctx.beginPath(); ctx.arc(0, 0, R * (1.15 - p * 0.75), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else {
        // 命中：十字白刃 + 冲击环 + 网格状切割
        const a = 1 - (sl.t - sl.triggerAt) / (sl.dur - sl.triggerAt);
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate((sl.x % 90) * 0.017);          // 每道斩的切痕朝向不同
        ctx.strokeStyle = 'rgba(255,255,255,' + a + ')';
        ctx.lineWidth = 3 + a * 4;
        const L = R * (1.25 + (1 - a) * 0.5);
        ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -L * 0.8); ctx.lineTo(0, L * 0.8); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,235,220,' + (a * 0.55) + ')';
        ctx.lineWidth = 1.2;
        for (let i = -2; i <= 2; i++) {
          const o = i * R * 0.42;
          ctx.beginPath(); ctx.moveTo(o, -R * 0.9); ctx.lineTo(o, R * 0.9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-R * 0.9, o); ctx.lineTo(R * 0.9, o); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,190,140,' + (a * 0.8) + ')';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, R * (0.5 + (1 - a) * 1.3), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  }
}
function drawEffects(hideDomains = false) {
  // 空间斩的蓄力预警和斩击不在这里画 —— 领域背景会铺满全屏把它盖掉。
  // 已抽到 drawSpaceSlashTop()，由 render() 在所有图层（含领域前景、UI、闪白）之后调用。
  // 领域背景
  for (const domain of (hideDomains ? [] : domains)) {
    const d = clashDomainVisual(domain);
    // 通用领域对撞（除无量空处外）：结界碎裂的冲击环，颜色跟随角色主题色
    if (d.type === 'clash' && !d.voidFx) {
      const a = Math.max(0, 1 - d.t / d.dur);
      const ccx = W / 2, ccy = H / 2 - 40;
      ctx.save();
      ctx.fillStyle = 'rgba(8,8,18,' + (0.28 * a) + ')';
      ctx.fillRect(0, 0, W, H);
      // 结界碎片裂纹
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * a) + ')';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const ang = i * 0.628 + d.t * 0.004;
        const r0 = 40 + d.t * 2.2, r1 = r0 + 60 + (1 - a) * 60;
        ctx.beginPath();
        ctx.moveTo(ccx + Math.cos(ang) * r0, ccy + Math.sin(ang) * r0);
        ctx.lineTo(ccx + Math.cos(ang) * r1 + rand(-8, 8), ccy + Math.sin(ang) * r1 + rand(-8, 8));
        ctx.stroke();
      }
      // 角色主题色冲击环
      for (let i = 0; i < 3; i++) {
        const rr = 50 + d.t * 3.2 + i * 48;
        ctx.strokeStyle = hexA(curChar().color, 0.5 * a / (i + 1));
        ctx.lineWidth = 4 - i;
        ctx.beginPath(); ctx.arc(ccx, ccy, rr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    } else if (d.type === 'void' || d.type === 'clash') {
      drawVoidDomain(d);        // 无量空处（五条悟专属）：无限递归的虚空
    }
    if (d.type === 'shrine') {
      drawShrineDomain(d);      // 伏魔御厨子（宿傩专属）：中央升起的巨大神龛
    }
    // 日车宽见：领域展开 · 诛伏赐死 —— 法庭景象
    if (d.type === 'court') {
      drawCourt(d);
    }
    // 虎杖悠仁：仙台车站（无名领域）—— 一列长编组列车持续驶过
    if (d.type === 'yuji') {
      drawYujiStation(d);
    }
    // 乙骨忧太：真赝相爱 —— 古战场之上，刀剑自地面缓缓升起
    if (d.type === 'yuta') {
      drawYutaDomain(d);
    }
    // 秤金次：坐杀博徒 —— 整个战场被改写成一座精致的赌场
    // 落成演出的三层偏移由 casinoPhases() 提供；这一层始终画在角色之下，人物永远在最上层
    if (d.type === 'pachinko') {
      drawHakariCasino(d);
      drawSlotMachine(slotIntro ? casinoPhases().machDy : 0);
    }
    // 漏瑚：盖棺铁围山 —— 火山熔岩场景
    if (d.type === 'jogo') {
      drawJogoDomain(d);
    }
    // 真人：自闭圆顿裹 —— 灵魂手掌构成的空间
    if (d.type === 'mahito') {
      drawMahitoDomain(d);
    }
    // 伏黑惠：嵌合暗翳庭 —— 影子铺满地面，式神从影中浮出
    if (d.type === 'megumi') {
      drawMgDomain(d);
    }
    if (d.type === 'yuki') drawYukiSky(d);
  }
  drawUraumeIce(true);
  if (train() && !TRAIN.live) drawDummy();

  // BOSS 宿傩「灶·开」：横贯全屏的粗红线 —— 纵向全程跟着魔虚罗，发射前 0.5 秒钉死
  if (fugaBoss && state === 'play') {
    const f = fugaBoss;
    const pulse = f.locked ? 0.95 : 0.45 + 0.25 * Math.sin(frame * 0.3);
    ctx.save();
    ctx.strokeStyle = '#ff2a1a';
    ctx.globalAlpha = pulse * 0.16; ctx.lineWidth = 40;          // 外层晕
    ctx.beginPath(); ctx.moveTo(-20, f.y); ctx.lineTo(W + 20, f.y); ctx.stroke();
    ctx.globalAlpha = pulse * 0.42; ctx.lineWidth = 16;          // 主体
    ctx.beginPath(); ctx.moveTo(-20, f.y); ctx.lineTo(W + 20, f.y); ctx.stroke();
    ctx.globalAlpha = pulse; ctx.lineWidth = 5;                  // 线芯
    ctx.beginPath(); ctx.moveTo(-20, f.y); ctx.lineTo(W + 20, f.y); ctx.stroke();
    if (f.locked) {                     // 锁定：白热细芯 + 上下两道边界，读作「已经咬死了」
      ctx.globalAlpha = 0.85; ctx.strokeStyle = '#ffd9b0'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-20, f.y); ctx.lineTo(W + 20, f.y); ctx.stroke();
      ctx.globalAlpha = 0.45; ctx.strokeStyle = '#ff6a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-20, f.y - FUGA_BOSS.band); ctx.lineTo(W + 20, f.y - FUGA_BOSS.band); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, f.y + FUGA_BOSS.band); ctx.lineTo(W + 20, f.y + FUGA_BOSS.band); ctx.stroke();
    }
    ctx.restore();
  }

  // 漏瑚：地面火海 / 熔岩喷口 / 下落的陨石（都画在人物之前）
  drawJogoFires();
  drawJogoVents();
  drawJogoMeteors();

  // 两面宿傩「开」留下的地面火海（画在人物之前：站进火里会被火舌盖住脚）
  for (const fr of fugaFires) {
    const life = Math.max(0, Math.min(1, 1 - fr.t / fr.dur));
    const fade = Math.min(1, fr.t / 6) * Math.min(1, life * 2.4);   // 起燃渐入 + 熄灭渐出
    if (fade <= 0.01) continue;
    const hh = 34 + Math.sin(frame * 0.2 + fr.x * 0.05) * 8;
    ctx.save();
    // 加法混合：一片火叠在另一片上会自然烧成一条连续的带，不会糊成橙色方块
    ctx.globalCompositeOperation = 'lighter';
    // 1) 贴地的热区：横向径向渐变，边缘自己散掉，不需要切开
    const hr = ctx.createRadialGradient(fr.x, GROUND - 6, 2, fr.x, GROUND - 6, 92);
    hr.addColorStop(0, 'rgba(255,214,148,' + (0.36 * fade) + ')');
    hr.addColorStop(0.45, 'rgba(255,120,30,' + (0.26 * fade) + ')');
    hr.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = hr;
    ctx.beginPath(); ctx.ellipse(fr.x, GROUND - 6, 92, 20, 0, 0, Math.PI * 2); ctx.fill();
    // 2) 火舌：四缕高低错落，顶端收尖并带一点白热
    for (let i = 0; i < 4; i++) {
      const ph = frame * 0.19 + i * 1.9 + fr.x * 0.04;
      const ox = (i - 1.5) * 21 + Math.sin(frame * 0.09 + i * 1.7 + fr.x * 0.03) * 5;
      const h2 = hh * (0.5 + 0.5 * Math.abs(Math.sin(ph)));
      const w = 14 + (i % 2) * 3;
      const tipX = fr.x + ox + Math.sin(ph * 1.6) * 5;
      const tipY = GROUND - h2 * 1.75;
      const gt = ctx.createLinearGradient(0, tipY, 0, GROUND);
      gt.addColorStop(0, 'rgba(255,236,190,' + (0.30 * fade) + ')');
      gt.addColorStop(0.4, 'rgba(255,158,52,' + (0.34 * fade) + ')');
      gt.addColorStop(1, 'rgba(255,104,24,' + (0.30 * fade) + ')');
      ctx.fillStyle = gt;
      ctx.beginPath();
      ctx.moveTo(fr.x + ox - w, GROUND);
      ctx.quadraticCurveTo(fr.x + ox - w * 0.5, GROUND - h2 * 1.15, tipX, tipY);
      ctx.quadraticCurveTo(fr.x + ox + w * 0.5, GROUND - h2 * 1.15, fr.x + ox + w, GROUND);
      ctx.closePath(); ctx.fill();
    }
    // 3) 火星：纯绘制（不占数组），每簇三颗沿火苗往上飘
    for (let i = 0; i < 3; i++) {
      const seed = fr.x * 0.37 + i * 7.3;
      const tt = (frame * 0.018 + i * 0.34 + (seed - Math.floor(seed))) % 1;
      ctx.globalAlpha = (1 - tt) * 0.75 * fade;
      ctx.fillStyle = i === 1 ? '#ffffff' : '#ffd08a';
      ctx.beginPath();
      ctx.arc(fr.x + Math.sin(seed + tt * 6.2) * 34, GROUND - 4 - tt * hh * 2.4, 1.5 + (1 - tt), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 斩击特效
  for (const sl of slashes) {
    if (sl.centi) { drawGetoCentiSlash(sl); continue; }   // 夏油杰普攻：蜈蚣刺击（纯绘制）
    if (sl.type === 'punch' || sl.type === 'enemyMelee' || sl.type === 'mahoPunch') {
      const a = 1 - sl.t / sl.dur;
      ctx.strokeStyle = sl.type === 'punch'
        ? (sl.color ? hexA(sl.color, a) : 'rgba(126,203,255,' + a + ')')
        : sl.type === 'mahoPunch' ? 'rgba(255,255,255,' + a + ')'
        : (sl.color ? hexA(sl.color, a) : 'rgba(255,90,90,' + a + ')');
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (sl.type === 'punch') {
        // 拳风弧跟着判定走：乱斗模式判定半径 56，弧也放大到 ~50，并按朝向镜像，
        // 免得出现「朝左挥拳、弧却画在右边」的错位。
        const rad = (brawl() ? 30 : 24) * (sl.wide || 1) + sl.t * 2;
        const c = (sl.dir < 0) ? Math.PI : 0;
        ctx.arc(sl.x, sl.y, rad, c - 0.8, c + 0.8);
      } else if (sl.type === 'enemyMelee') {
        // 捌 / 噬魂斩：弧形刀光（几何与配色统一在 drawSlashArc 里）
        drawSlashArc(sl);
        continue;
      } else {
        ctx.arc(sl.x, sl.y, 24 + sl.t * 2, -0.8, 0.8);
      }
      ctx.stroke();
      if(sl.type==='punch'&&sl.color==='#7ecbff'&&catEffectsOn(gojoFxSide(sl))){
        GojoCatVFX.paint(ctx,'punch',{x:sl.x,y:sl.y,t:sl.t,dur:sl.dur,dir:sl.dir,radius:(brawl()?30:24)*(sl.wide||1)+sl.t*2});
      }
    }
    // 御厨子·解：贯穿全场的裁剪线（斩开瞬间的白刃 + 残留的虚线）
    if (sl.type === 'yujiLine') {
      const a = 1 - sl.t / sl.dur;
      const flash = Math.max(0, 1 - sl.t / 11);
      const bw = sl.x2 - sl.x;
      ctx.save();
      if (flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * flash) + ')';
        ctx.fillRect(sl.x, sl.y - 11 - flash * 12, bw, 22 + flash * 24);
        ctx.fillStyle = 'rgba(255,90,120,' + (0.55 * flash) + ')';
        ctx.fillRect(sl.x, sl.y - 30, bw, 5);
        ctx.fillRect(sl.x, sl.y + 26, bw, 5);
        ctx.fillStyle = 'rgba(8,0,4,' + (0.5 * flash) + ')';
        ctx.fillRect(sl.x, sl.y - 2, bw, 4);
      }
      ctx.strokeStyle = 'rgba(255,120,140,' + (0.3 + a * 0.5) + ')';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([15, 9]);
      ctx.beginPath(); ctx.moveTo(sl.x, sl.y); ctx.lineTo(sl.x2, sl.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.2 + a * 0.35) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sl.x, sl.y - 24); ctx.lineTo(sl.x2, sl.y - 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sl.x, sl.y + 24); ctx.lineTo(sl.x2, sl.y + 24); ctx.stroke();
      ctx.restore();
    }
    // 释魂刀 斩魂
    if (sl.type === 'tojiSlash') {
      const a = 1 - sl.t / sl.dur;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.strokeStyle = 'rgba(255,255,255,' + a + ')';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 30 + sl.t * 3, -1.3, 1.3); ctx.stroke();
      ctx.strokeStyle = 'rgba(180,200,255,' + a * 0.8 + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 40 + sl.t * 3, -1.0, 1.0); ctx.stroke();
      ctx.restore();
    }
    // 捌 · 十二道近身刀光：已抽到 drawRyoCutLayer()，画在人物之上（见 render()）
    // 两面宿傩 · 世界斩：连空间一起斩断 —— 一道贯穿画面的白刃 + 被切开的黑缝
    if (sl.type === 'worldCut') {
      const k = sl.t / sl.dur;
      const a = Math.max(0, 1 - k * 1.35);
      const bw = W * (0.55 + k * 0.9);
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(-0.42 * (sl.dir || 1));
      // 裂开的黑缝
      ctx.strokeStyle = 'rgba(6,2,8,' + (0.85 * a) + ')';
      ctx.lineWidth = 26 * (1 - k * 0.5);
      ctx.beginPath(); ctx.moveTo(-bw, 0); ctx.lineTo(bw, 0); ctx.stroke();
      // 白刃
      ctx.strokeStyle = 'rgba(255,255,255,' + a + ')';
      ctx.lineWidth = 9 * (1 - k * 0.45);
      ctx.beginPath(); ctx.moveTo(-bw, 0); ctx.lineTo(bw, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,140,110,' + (a * 0.7) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-bw, -7); ctx.lineTo(bw, -7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-bw, 7); ctx.lineTo(bw, 7); ctx.stroke();
      ctx.restore();
      // 交点处炸开的十字
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      const gain = 18 + k * 90;
      ctx.beginPath(); ctx.moveTo(-gain, -gain); ctx.lineTo(gain, gain); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-gain, gain); ctx.lineTo(gain, -gain); ctx.stroke();
      ctx.restore();
    }
    // spaceSlash 不在这里画，见 drawRyoDimCut()
  }

  // 弹幕
  for (const projectile of projectiles) {
    const reflected = projectile.type === 'miwaReflect';
    const appearance = projectile.appearance;
    const p = reflected ? { ...appearance, x: projectile.x, y: projectile.y,
      vx: projectile.vx, vy: projectile.vy, dir: Math.sign(projectile.vx) || appearance.dir } : projectile;
    if (reflected) {
      ctx.save();
      ctx.fillStyle = 'rgba(135,207,255,.16)';
      ctx.strokeStyle = 'rgba(202,239,255,.38)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (p.type === 'jogoBug') drawJogoBug(p);
    if (p.type === 'mahitoMass') drawMahitoChunk(p);
    if (p.type === 'blue'||p.type === 'redOrb'||p.type === 'purpleOrb') {
      drawGojoSkillOrb(p,frame);
      if(catEffectsOn(gojoFxSide(p)))GojoCatVFX.paint(ctx,'orb',p);
    }
    if (p.type === 'mahoAir') {
      // 气压冲击：灰白气团 + 身后的两道锥形冲击环 + 高速拖线
      const adir = p.dir || Math.sign(p.vx) || 1;
      drawOrb(p.x, p.y, p.r, '#e9e4f2', 'rgba(70,76,92,0)');
      ctx.save();
      ctx.strokeStyle = 'rgba(227,220,238,' + (0.42 + Math.sin(frame * 0.45) * 0.14) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x - adir * p.r * 1.5, p.y, p.r * 1.25, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(200,196,216,.42)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x - adir * p.r * 2.9, p.y, p.r * 0.92, 0, Math.PI * 2); ctx.stroke();
      // 高速拖线
      ctx.strokeStyle = 'rgba(255,255,255,.30)';
      for (let i2 = 0; i2 < 5; i2++) {
        const ly = p.y + rand(-20, 20), len = rand(30, 84), off = rand(0, 26);
        ctx.lineWidth = rand(1, 2.4);
        ctx.beginPath();
        ctx.moveTo(p.x - adir * (p.r + off), ly);
        ctx.lineTo(p.x - adir * (p.r + off + len), ly);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (p.type === 'voidPurple') {
      // 无指向虚式·茈：预警圈 + 由内向外收拢的蓄爆
      const k = clamp(p.t / p.fuse, 0, 1);
      ctx.save();
      // 范围预警：虚线圆 + 逐渐变亮的底
      ctx.strokeStyle = 'rgba(192,122,255,' + (0.22 + 0.62 * k).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([13, 10]);
      ctx.lineDashOffset = -frame * 1.8;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.blastR, 0, 6.2832); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(192,122,255,' + (0.05 + 0.16 * k).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.blastR, 0, 6.2832); ctx.fill();
      // 内圈：越接近爆炸越满
      ctx.strokeStyle = 'rgba(226,200,255,' + (0.30 + 0.60 * k).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.blastR * k, 0, 6.2832); ctx.stroke();
      // 收束线：从预警圈边缘往中心吸
      for (let i2 = 0; i2 < 8; i2++) {
        const a2 = i2 * 0.785 + frame * 0.05;
        const r2 = p.blastR * (1 - ((frame * 0.012 + i2 * 0.125) % 1));
        ctx.strokeStyle = 'rgba(214,170,255,' + (0.35 * (1 - r2 / p.blastR)).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a2) * r2, p.y + Math.sin(a2) * r2);
        ctx.lineTo(p.x + Math.cos(a2) * (r2 - 26), p.y + Math.sin(a2) * (r2 - 26));
        ctx.stroke();
      }
      ctx.restore();
      // 球体
      drawOrb(p.x, p.y, p.r * (0.55 + k * 0.75), '#c07aff', 'rgba(90,20,160,0)');
      ctx.save();
      ctx.strokeStyle = 'rgba(226,196,255,.8)';
      ctx.lineWidth = 2.5;
      for (let i2 = 0; i2 < 3; i2++) {
        const a2 = frame * 0.34 + i2 * 2.1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.55 + k * 0.75) + 8, a2, a2 + 1.3);
        ctx.stroke();
      }
      ctx.restore();
      if(catEffectsOn(gojoFxSide(p)))GojoCatVFX.paint(ctx,'fusion',p);
    }
    if (p.type === 'gavelFly') {
      // 日车 Q「法槌」：直线弹道 —— 轨迹带 + 旋转残影 + 极限处回旋 + 旋转锤体
      const back = p.phase === 'back';
      const vy = p.y;                       // 直线飞行：高度恒定
      // —— 弹道轨迹带：真实飞过的路径，越靠近法槌越亮越粗 ——
      // 先铺一层柔和的金雾，再压一条明亮的芯线，读起来才像"划破空气的轨迹"
      const tr = p.trail || [];
      if (tr.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let k = 1; k < tr.length; k++) {
          const a = k / tr.length;
          ctx.strokeStyle = (tr[k].back ? 'rgba(255,248,220,' : 'rgba(255,206,96,') + (0.10 + 0.34 * a) + ')';
          ctx.lineWidth = 1.6 + 9 * a;
          ctx.beginPath();
          ctx.moveTo(tr[k - 1].x, tr[k - 1].y);
          ctx.lineTo(tr[k].x, tr[k].y);
          ctx.stroke();
        }
        ctx.shadowColor = tr[tr.length - 1].back ? 'rgba(255,252,235,.9)' : 'rgba(255,214,110,.9)';
        for (let k = 1; k < tr.length; k++) {
          const a = k / tr.length;
          // 只给靠近法槌的末尾几段加发光，避免整条轨迹都吃阴影模糊的性能
          ctx.shadowBlur = k >= tr.length - 8 ? 10 : 0;
          ctx.strokeStyle = (tr[k].back ? 'rgba(255,255,255,' : 'rgba(255,236,168,') + (0.22 + 0.75 * a) + ')';
          ctx.lineWidth = 0.6 + 2.6 * a;
          ctx.beginPath();
          ctx.moveTo(tr[k - 1].x, tr[k - 1].y);
          ctx.lineTo(tr[k].x, tr[k].y);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.restore();
      }
      // —— 极限处的「原地旋转」：环绕光弧 + 旋转光环，进出各淡入淡出一次 ——
      if (p.phase === 'turn') {
        const tp = 1 - p.turnT / GAVEL_TURN;               // 0 → 1
        ctx.save();
        ctx.translate(p.x, vy);
        ctx.globalAlpha = Math.sin(clamp(tp, 0, 1) * Math.PI) * 0.95;
        // 飞掠的三道回旋光弧
        ctx.strokeStyle = 'rgba(255,242,200,.95)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a0 = p.spin * 1.8 + i * 2.0944;
          ctx.beginPath(); ctx.arc(0, 0, 27 + i * 4.5, a0, a0 + 2.0); ctx.stroke();
        }
        // 外圈收束光环
        ctx.strokeStyle = 'rgba(255,215,106,.7)'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.arc(0, 0, 22 + (1 - tp) * 19, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      // —— 运动残影：越旧越小越淡，做成暖金的一抹拖影而不是"脏块" ——
      for (let gi = 0; gi < (p.ghosts || []).length; gi++) {
        const gh = p.ghosts[gi];
        if (gh.a <= 0.05) continue;
        const f = 0.55 + 0.45 * (gi / Math.max(1, p.ghosts.length - 1));
        ctx.save();
        ctx.globalAlpha = gh.a * 0.5 * f;
        ctx.translate(gh.x, gh.y); ctx.rotate(gh.rot);
        ctx.fillStyle = '#ffe6a0';
        ctx.fillRect(-3 * f, -6 * f, 12 * f, 12 * f);
        ctx.fillStyle = 'rgba(255,244,214,.9)';
        ctx.fillRect(-16 * f, -1.4 * f, 13 * f, 2.8 * f);
        ctx.restore();
      }
      // —— 法槌本体（缩小版）：锤头 + 柄，飞行中高速旋转 ——
      ctx.save();
      ctx.translate(p.x, vy);
      ctx.rotate(p.spin * p.dir);
      // 破空弧（缩小）
      ctx.strokeStyle = back ? 'rgba(255,248,220,.35)' : 'rgba(255,215,106,.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0.45, 2.05); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 22, 3.59, 5.19); ctx.stroke();
      // 柄（缩短）
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(-19, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-3, -1.2); ctx.lineTo(-17, -1.2); ctx.stroke();
      // 锤头（缩小）
      ctx.fillStyle = back ? '#fff2c8' : '#ffd76a';
      ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 1.9;
      ctx.fillRect(-3.5, -8, 16, 16);
      ctx.strokeRect(-3.5, -8, 16, 16);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fillRect(0.5, -5, 3.5, 10);
      ctx.fillStyle = '#8a6a2a';
      ctx.fillRect(9.5, -8, 3, 16);
      ctx.restore();
      // 核心高光（缩小）
      ctx.save();
      ctx.fillStyle = back ? 'rgba(255,255,255,.5)' : 'rgba(255,230,150,.5)';
      ctx.beginPath(); ctx.arc(p.x, vy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // ---- 各角色技能的弹道外观 ----
    if (SIMPLE_PROJ[p.type]) {
      if (p.type === 'uraumeSpike') {
        ctx.save();
        ctx.translate(p.x,p.y);
        ctx.rotate(Math.atan2(p.vy,p.vx)+Math.PI/2);
        const growth = p.spawnWait > 0 ? Math.max(.06,Math.min(1,1-(p.spawnWait-p.stagger)/URAUME_SPIKE_FORM)) : 1;
        ctx.scale(.34+.66*growth,growth);
        drawUraumeIceFace([[-4.5,24],[-3.6,-6],[0,-31],[2.7,-12],[4.4,14],[2.3,24]],
          '#a3def3','rgba(225,249,255,.9)');
        drawUraumeIceFace([[0,-31],[2.7,-12],[4.4,14],[2.3,24],[.7,13]],
          'rgba(52,124,176,.63)');
        drawUraumeIceFace([[0,-31],[-2.9,-4],[-1.4,18],[.7,13]],'#ecfcff');
        ctx.restore();
        continue;
      }
      if (p.type === 'blood') {
        // 虎杖 E：贯穿血箭 —— 暗红血柱 + 猩红核心 + 白热前端
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(138,0,24,.85)';
        ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 3.2, p.y - p.vy * 3.2); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(220,20,60,.95)';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 2.1, p.y - p.vy * 2.1); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,225,230,.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.9, p.y - p.vy * 0.9); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = '#ff2a4a';
        ctx.beginPath();
        ctx.moveTo(p.x + Math.sign(p.vx) * 13, p.y);
        ctx.lineTo(p.x - Math.sign(p.vx) * 7, p.y - 8);
        ctx.lineTo(p.x - Math.sign(p.vx) * 7, p.y + 8);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.type === 'chain') {
        drawTojiChain(p);        // 一条连着手、勾在敌人身上的铁链（见 drawTojiChain）
      } else if (p.type === 'tojiVolley') {
        // 咒具全装：横贯全场的一束特级咒具
        ctx.save();
        ctx.globalAlpha = .95;
        ctx.strokeStyle = 'rgba(235,235,245,.9)';
        ctx.lineWidth = p.sub === 1 ? 9 : 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillStyle = p.sub === 1 ? '#ffffff' : '#d8d8e8';
        ctx.beginPath();
        ctx.moveTo(p.x + Math.sign(p.vx) * (p.sub === 1 ? 17 : 12), p.y);
        ctx.lineTo(p.x - Math.sign(p.vx) * 4, p.y - 6);
        ctx.lineTo(p.x - Math.sign(p.vx) * 4, p.y + 6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.type === 'thunderSpear') {
        // 鹿紫云 Q「雷枪」：整杆枪就是一条每帧重随机走向的锯齿电光 —— 抖得最凶的形态
        // 术式解放之后整杆枪连同外晕一起转为紫色雷电
        const ang = Math.atan2(p.vy, p.vx);
        const bc = boltCol(), bcore = boltCore();
        const L = 60, seg = 9;
        const pts = [];
        for (let k = 0; k <= seg; k++) {
          pts.push([-L + (L + 16) * k / seg, (k === 0 || k === seg) ? 0 : rand(-7, 7)]);
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const path = () => {
          ctx.beginPath();
          for (let k = 0; k <= seg; k++) {
            if (k === 0) ctx.moveTo(pts[k][0], pts[k][1]); else ctx.lineTo(pts[k][0], pts[k][1]);
          }
        };
        ctx.globalAlpha = 0.32; ctx.strokeStyle = bc; ctx.lineWidth = 12; path(); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = bc; ctx.lineWidth = 2.8; path(); ctx.stroke();
        ctx.strokeStyle = bcore; ctx.lineWidth = 1.2; path(); ctx.stroke();
        // 枪尖的亮点
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(16, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.type === 'bolt' || p.type === 'photon') {
        const col2 = p.type === 'photon' ? '#d0b0ff' : '#c8a0ff';
        ctx.save();
        ctx.strokeStyle = col2; ctx.lineWidth = p.type === 'photon' ? 8 : 4;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 2, p.y - p.vy * 2);
        ctx.lineTo(p.x - p.vx, p.y - p.vy + rand(-8, 8));
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        drawOrb(p.x, p.y, p.r * (p.type === 'photon' ? 1.1 : 0.7), col2, 'rgba(0,0,0,0)');
        ctx.restore();
      } else if (p.type === 'pachinko') {
        // 秤 Q「小钢珠」：与一掷千金的钢珠雨同款钢珠 + 身后的速度线尾迹
        // （画得比判定半径略小：视觉约 7px，与钢珠雨的 5~8px 一致）
        const dir = Math.sign(p.vx) || 1;
        const spd = Math.min(1.7, Math.abs(p.vx) / 9);
        ctx.save();
        ctx.translate(p.x, p.y);
        // 速度线：三条长短不一，越靠外越淡
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 4.5;
          const len = (20 + i * 9) * spd;
          ctx.strokeStyle = 'rgba(223,232,239,' + (0.5 - i * 0.13).toFixed(2) + ')';
          ctx.lineWidth = 2 - i * 0.5;
          ctx.beginPath();
          ctx.moveTo(-dir * len, off);
          ctx.lineTo(-dir * 3, off);
          ctx.stroke();
        }
        // 残影（拖出两颗越来越淡的钢珠）
        ctx.globalAlpha = 0.3;
        drawBallSprite(-dir * 9, 0, p.r * 0.7);
        ctx.globalAlpha = 0.14;
        drawBallSprite(-dir * 17, 0, p.r * 0.56);
        ctx.globalAlpha = 1;
        // 钢珠本体（外面留一圈很淡的绿光，保留秤金次的识别色）
        ctx.strokeStyle = 'rgba(90,255,154,.4)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, p.r * 1.08, 0, Math.PI * 2); ctx.stroke();
        drawBallSprite(0, 0, p.r * 0.88);
        ctx.restore();
      } else if (p.type === 'chip') {
        // 一掷千金：飞出去的筹码（巨型筹码外面还绕着一圈小筹码，像锯片）
        const dir = Math.sign(p.vx) || 1;
        const R = p.big ? 26 : 13;
        ctx.save();
        ctx.translate(p.x, p.y);
        // 拖尾光带
        ctx.strokeStyle = p.big ? 'rgba(255,226,122,.34)' : 'rgba(90,255,154,.32)';
        ctx.lineWidth = p.big ? 8 : 3; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-dir * (p.big ? 56 : 26), 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        if (p.big) {
          // 环绕的小筹码
          for (let i = 0; i < 5; i++) {
            const a = frame * 0.2 * dir + i * Math.PI * 2 / 5;
            drawChipSprite(Math.cos(a) * 40, Math.sin(a) * 32, 6.5,
              i % 2 ? '#5aff9a' : '#fdfdf5', frame * 0.3);
          }
        }
        drawChipSprite(0, 0, R, p.tint || '#ffe27a', p.big ? frame * 0.12 * dir : 0);
        ctx.restore();
      } else if (p.type === 'yutaUsorodan') {
        // 宇守罗弹：弹体本身看不见 —— 只有一片被顶出来的「凹进去的空间」，全部白色，无色相
        const R = p.r || YUTA_ORB_R;
        const pd = p.dir || Math.sign(p.vx) || 1;
        const spin = p.t * 0.045;
        ctx.save();
        ctx.translate(p.x, p.y);

        // ① 球内：比周围暗一点的凹陷，靠边迅速泛白（透镜的厚度）
        const dent = ctx.createRadialGradient(-pd * R * 0.12, 0, R * 0.10, 0, 0, R);
        dent.addColorStop(0, 'rgba(6,8,16,0.50)');
        dent.addColorStop(0.55, 'rgba(10,13,22,0.34)');
        dent.addColorStop(0.84, 'rgba(120,132,158,0.12)');
        dent.addColorStop(0.96, 'rgba(238,244,255,0.30)');
        dent.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = dent;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

        // ② 球面本身：两条旋转的折射弧 + 一道前缘月牙
        for (let i = 0; i < 2; i++) {
          ctx.strokeStyle = 'rgba(246,250,255,' + (0.24 - i * 0.09).toFixed(3) + ')';
          ctx.lineWidth = 1.5 - i * 0.4;
          ctx.beginPath();
          ctx.arc(0, 0, R * (0.80 + i * 0.13), spin + i * 2.1, spin + i * 2.1 + 2.0);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.97, -0.9 + (pd > 0 ? 0 : Math.PI), 0.9 + (pd > 0 ? 0 : Math.PI));
        ctx.stroke();

        // ④ 被吸进去的尘
        for (let i = 0; i < 7; i++) {
          const ang = spin * 2.2 + i * 0.9;
          const rr = R * (1.05 + 0.22 * Math.sin(spin * 1.7 + i));
          ctx.fillStyle = 'rgba(255,255,255,' + (0.10 + 0.06 * Math.sin(spin * 2 + i)).toFixed(3) + ')';
          ctx.fillRect(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.85, 1.5, 1.5);
        }
        ctx.restore();

      }
    }
    if (p.type === 'dismantle' || p.type === 'ryoDismantle') {
      const mine = p.type === 'ryoDismantle';
      const rgb = mine ? '255,86,60' : '255,140,90';
      const RR = mine ? 28 : 24;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      // 刀光 ×2
      ctx.strokeStyle = 'rgba(' + rgb + ',.28)';
      ctx.lineWidth = mine ? 11 : 9;
      ctx.beginPath(); ctx.arc(0, 0, RR, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(' + rgb + ',.9)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, RR, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, RR * 0.66, -1.2, 1.2); ctx.stroke();
      ctx.restore();
    }
    // 两面宿傩「灶·开」：巨大的火焰箭 —— 外焰 + 白热核心 + 拖尾
    if (p.type === 'fugaArrow') {
      const dir = Math.sign(p.vx) || 1;
      const wob = Math.sin(frame * 0.42), wob2 = Math.sin(frame * 0.71 + 1.7);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      // 1) 身后拖尾：一条越靠后越淡的火带，末端收成尖
      const g2 = ctx.createLinearGradient(-150, 0, 20, 0);
      g2.addColorStop(0, 'rgba(255,50,10,0)');
      g2.addColorStop(0.42, 'rgba(255,96,20,.30)');
      g2.addColorStop(0.78, 'rgba(255,150,50,.62)');
      g2.addColorStop(1, 'rgba(255,238,190,.9)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(-150, 0);
      ctx.quadraticCurveTo(-74, -26 + wob * 4, 6, -20);
      ctx.lineTo(30, 0);
      ctx.lineTo(6, 20);
      ctx.quadraticCurveTo(-74, 26 + wob2 * 4, -150, 0);
      ctx.closePath(); ctx.fill();
      // 2) 三缕火舌：跟着尾部上下翻卷，让「巨大的火」有体积
      for (let i = 0; i < 3; i++) {
        const ph = frame * 0.30 + i * 2.1;
        const len = 118 - i * 26 + Math.sin(ph) * 16;
        const th = 15 - i * 3;
        const off = Math.sin(ph * 1.27) * 12;
        const gg = ctx.createLinearGradient(-len, off, 10, off);
        gg.addColorStop(0, 'rgba(255,70,20,0)');
        gg.addColorStop(0.55, i === 1 ? 'rgba(255,140,40,.42)' : 'rgba(255,100,25,.34)');
        gg.addColorStop(1, 'rgba(255,214,150,.62)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.moveTo(-len, off);
        ctx.quadraticCurveTo(-len * 0.45, off - th, 8, off * 0.2 - th * 0.35);
        ctx.quadraticCurveTo(-len * 0.45, off + th, -len, off);
        ctx.closePath(); ctx.fill();
      }
      // 3) 箭头本体：外焰包裹
      ctx.fillStyle = 'rgba(255,104,26,.60)';
      ctx.beginPath();
      ctx.moveTo(-26, -24 + wob * 2);
      ctx.quadraticCurveTo(20, -30, 52, 0);
      ctx.quadraticCurveTo(20, 30, -26, 24 + wob2 * 2);
      ctx.quadraticCurveTo(-6, 0, -26, -24 + wob * 2);
      ctx.closePath(); ctx.fill();
      // 4) 白热箭芯：前段收成锋，一眼读得出「箭」
      const gc = ctx.createLinearGradient(-20, 0, 54, 0);
      gc.addColorStop(0, 'rgba(255,196,96,.55)');
      gc.addColorStop(0.55, 'rgba(255,246,214,.96)');
      gc.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = gc;
      ctx.beginPath();
      ctx.moveTo(-18, -11);
      ctx.quadraticCurveTo(16, -14, 52, 0);
      ctx.quadraticCurveTo(16, 14, -18, 11);
      ctx.quadraticCurveTo(-4, 0, -18, -11);
      ctx.closePath(); ctx.fill();
      // 5) 箭尖一点过曝
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.ellipse(46, 0, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 6) 地面被烤亮的一段（跟着箭走，落点更清楚）
      const gyy = ctx.createLinearGradient(p.x - 90, 0, p.x + 60, 0);
      gyy.addColorStop(0, 'rgba(255,110,30,0)');
      gyy.addColorStop(0.5, 'rgba(255,130,40,.20)');
      gyy.addColorStop(1, 'rgba(255,180,70,0)');
      ctx.fillStyle = gyy;
      ctx.fillRect(p.x - 90, GROUND - 16, 150, 16);
    }
  }

  // 魔虚罗「退魔之刃」：与冲拳同一套速度线 + 残影，颜色走魔虚罗的灰白
  if (gojo.key === 'mahoraga' && gojo.mDash > 0) {
    const g2 = gojo, dir = g2.mDashDir;
    ctx.save();
    ctx.strokeStyle = 'rgba(227,220,238,.55)';
    for (let i = 0; i < 9; i++) {
      const ly = g2.y - rand(10, 112);
      const len = rand(40, 130), off = rand(-8, 46);
      ctx.lineWidth = rand(1, 3.2);
      ctx.beginPath();
      ctx.moveTo(g2.x - dir * (10 + off), ly);
      ctx.lineTo(g2.x - dir * (10 + off + len), ly);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#c9c2d8';
    ctx.fillRect(g2.x - dir * 30 - 15, g2.y - 96, 30, 96);
    ctx.globalAlpha = 0.12;
    ctx.fillRect(g2.x - dir * 62 - 15, g2.y - 96, 30, 96);
    ctx.globalAlpha = 0.06;
    ctx.fillRect(g2.x - dir * 96 - 15, g2.y - 96, 30, 96);
    ctx.restore();
  }

  // 东堂冲拳与黑闪踢：冲刺速度线沿移动方向向后拉开。
  for (const fighter of brawl() ? [A, B] : [A]) {
    if (!fighter || fighter.key !== 'todo') continue;
    const kickDash = fighter.todoSequence && fighter.todoSequence.dash;
    if (!kickDash && fighter.dash <= 0) continue;
    const dir = kickDash ? fighter.todoSequence.dir : fighter.dashDir;
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const phase = (frame * 9 + i * 19) % 64;
      const x = fighter.x - dir * (phase - 18);
      const y = fighter.y - fighter.h * (.22 + i * .085);
      ctx.globalAlpha = .65 * (1 - phase / 80);
      ctx.strokeStyle = kickDash ? (i % 3 === 0 ? '#ff3454' : '#290915')
        : (i % 3 === 0 ? '#fff6e6' : '#efbc89');
      ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dir * (36 + i % 4 * 13), y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 虎杖冲拳：身前压缩的速度线与残影
  if (gojo.key === 'yuji' && gojo.dash > 0) {
    const g2 = gojo, dir = g2.dashDir;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,150,170,.5)';
    for (let i = 0; i < 7; i++) {
      const ly = g2.y - rand(10, 70);
      const len = rand(30, 92), off = rand(-8, 42);
      ctx.lineWidth = rand(1, 3);
      ctx.beginPath();
      ctx.moveTo(g2.x - dir * (10 + off), ly);
      ctx.lineTo(g2.x - dir * (10 + off + len), ly);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#ff8a8a';
    ctx.fillRect(g2.x - dir * 26 - 13, g2.y - 50, 26, 50);
    ctx.globalAlpha = 0.13;
    ctx.fillRect(g2.x - dir * 50 - 13, g2.y - 50, 26, 50);
    ctx.restore();
  }

  // 通用扩散冲击环
  for (const r of fxRings) {
    if (r.miwaFestival) { drawMiwaFestivalBloom(r); continue; }
    if(r.gojoBlock&&catEffectsOn(r.gojoBlock))GojoCatVFX.paint(ctx,'block',r);
    if(r.gojoBurst&&catEffectsOn(r.gojoBurst))GojoCatVFX.paint(ctx,'blast',r);
    const k = r.t / r.dur;
    const rr = r.r0 + (r.r1 - r.r0) * k;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.w * (1 - k * 0.55);
    ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // 黑闪：黑色闪电
  if (bfBurst && !bfBurst.foreground) drawBlackLightning(bfBurst);

  // 秤「一掷千金」大奖追加打击 / 乙骨「雅各布天梯」：从天而降的光柱（颜色随各自的主题色）
  for (const pl of pillars) {
    const k = pl.t / pl.dur;
    const a = Math.sin(Math.PI * Math.min(1, k * 1.25));
    const w = pl.w * (1 + 0.5 * (1 - k));
    const col = pl.color || '#5aff9a';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createLinearGradient(pl.x - w, 0, pl.x + w, 0);
    lg.addColorStop(0, hexA(col, 0));
    lg.addColorStop(0.5, hexA(col, 0.85 * a));
    lg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = lg;
    ctx.fillRect(pl.x - w, pl.y, w * 2, pl.h);
    if (pl.core !== null) {                       // core === null：这一层只画柔光，不画实心芯
      ctx.globalAlpha = 0.9 * a;
      ctx.fillStyle = pl.core || '#f2fff7';
      ctx.fillRect(pl.x - w * 0.16, pl.y, w * 0.32, pl.h);
    }
    ctx.restore();
  }

  // 只跳过在当前镜头外的普通方块粒子。精灵形状与旋转镜头沿用完整绘制。
  const transform = particles.length >= 32 && ctx.getTransform ? ctx.getTransform() : null;
  const view = transform && !transform.b && !transform.c && transform.a > 0 && transform.d > 0
    ? {
        left: -transform.e / transform.a, right: (cv.width - transform.e) / transform.a,
        top: -transform.f / transform.d, bottom: (cv.height - transform.f) / transform.d
      }
    : null;
  let visualIndex=0;
  for (const p of particles) {
    if (p.burstOnly && !p.gojoBurst && (Q_AUTO.level>=1 || settings.effects==='low') && visualIndex++%2) continue;
    if(p.gojoBlink||p.gojoBurst){
      ctx.globalAlpha=1;
      if(p.gojoBlink&&catEffectsOn(p.gojoBlink))GojoCatVFX.paint(ctx,'blink',{x:p.x,y:p.y-.04*p.t*(p.t-1),t:p.t});
      if(p.gojoBurst&&catEffectsOn(p.gojoBurst.side))GojoCatVFX.paint(ctx,'blast',{...p.gojoBurst,t:p.t});
    }
    if (view && p.shape !== 'chip' && p.shape !== 'ball') {
      const margin = p.size / 2 + 2;
      if (p.x + margin < view.left || p.x - margin > view.right ||
          p.y + margin < view.top || p.y - margin > view.bottom) continue;
    }
    let a = 1 - p.t / p.life;
    if (p.shape === 'ball') a = Math.min(1, (p.life - p.t) / 16);   // 钢珠：落地阶段保持清晰
    ctx.globalAlpha = a < 0 ? 0 : a;
    if (ctx.device && p.burstOnly) { GameRender.EffectRenderer.particle(ctx,p); continue; }
    if (p.shape === 'chip') { drawChipSprite(p.x, p.y, p.size * 0.62, p.color, (p.spin || 0.3) * p.t); continue; }
    if (p.shape === 'ball') { drawBallSprite(p.x, p.y, p.size); continue; }
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // 浮字
  if(!battleFilmOn()&&!capturePurityWorld)drawBattleFloaters();
}
