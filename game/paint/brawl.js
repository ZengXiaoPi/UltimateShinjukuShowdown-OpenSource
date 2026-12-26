// =============== §8.1 乱斗 HUD ===============
function bwRR(x, y, w, h, r, paint = ctx) {
  const rr2 = Math.min(r, w / 2, h / 2);
  paint.beginPath();
  paint.moveTo(x + rr2, y);
  paint.lineTo(x + w - rr2, y); paint.quadraticCurveTo(x + w, y, x + w, y + rr2);
  paint.lineTo(x + w, y + h - rr2); paint.quadraticCurveTo(x + w, y + h, x + w - rr2, y + h);
  paint.lineTo(x + rr2, y + h); paint.quadraticCurveTo(x, y + h, x, y + h - rr2);
  paint.lineTo(x, y + rr2); paint.quadraticCurveTo(x, y, x + rr2, y);
  paint.closePath();
}
function bwAvatar(key, x, y, size, modeState, accent) {
  if (!key) {
    // 随机编成里还没登场的角色：灰底 + 问号
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = 'rgba(120,122,140,.30)';
    bwRR(x, y, size, size, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,190,210,.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d8d8e4';
    ctx.font = 'bold ' + Math.round(size * 0.52) + 'px "Microsoft YaHei"';
    ctx.fillText('?', x + size / 2, y + size / 2 + 1);
    ctx.restore();
    return;
  }
  const c = CHARS[key] || CHARS.gojo;
  const col = accent || c.color;
  ctx.save();
  ctx.globalAlpha = modeState === 'wait' ? 0.34 : modeState === 'done' ? 0.6 : 1;
  ctx.fillStyle = hexA(col, modeState === 'now' ? 0.34 : 0.16);
  bwRR(x, y, size, size, 9);
  ctx.fill();
  ctx.strokeStyle = modeState === 'now' ? '#ffffff' : hexA(col, 0.8);
  ctx.lineWidth = modeState === 'now' ? 2.6 : 1.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = modeState === 'out' ? '#9a9aa6' : '#ffffff';
  let nm = c.name;
  if (nm.length > 3) nm = nm.slice(0, 3);
  ctx.font = 'bold ' + Math.round(size * 0.32) + 'px "Microsoft YaHei"';
  ctx.fillText(nm, x + size / 2, y + size / 2 + 1);
  if (modeState === 'out') {
    ctx.strokeStyle = 'rgba(255,70,70,.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 9, y + 9); ctx.lineTo(x + size - 9, y + size - 9);
    ctx.moveTo(x + size - 9, y + 9); ctx.lineTo(x + 9, y + size - 9);
    ctx.stroke();
  }
  ctx.restore();
}
function bwStateOf(side, i) {
  const cur = (side === 'A') ? BRAWL.myIdx : BRAWL.foeIdx;
  if (i === cur) return 'now';
  let lost = false;
  for (const h of BRAWL.history) {
    const idx = (side === 'A') ? h.myIdx : h.foeIdx;
    if (idx !== i) continue;
    if ((side === 'A' && h.winner === 'B') || (side === 'B' && h.winner === 'A')) lost = true;
  }
  if (lost) return 'out';
  return (i > cur) ? 'wait' : 'done';
}
// ---------- 训练场 HUD ----------
// ---------- 训练场：角色数值 ----------
// 故事模式里这些数字挂在「血条下方的计量条」上，训练场没有那套 HUD，就全丢了 ——
// 可练连段 / 攒层数时最需要的恰恰是它们：虎杖的黑闪概率、日车的罪证、鹿紫云的电荷、秤的大奖率……
// 所以按角色列成一张小表：左边是项目，右边是此刻的真实读数（数据源与故事模式完全同一份）。
const TRAIN_NUM_DIM = 'rgba(206,198,178,.66)';
function trainNumbers() {
  const g = gojo;
  const s = (typeof sukuna !== 'undefined' && sukuna) ? sukuna : null;
  const out = [];
  if (!g) return out;
  // 第 4 个参数 = 这一行有没有「进度」可显示（0~1）。没有就不画条，只出文字。
  const add = (label, val, col, pct) => out.push([
    label, String(val), col || '#e8f4ff',
    (pct === undefined || pct === null) ? null : clamp(pct, 0, 1),
  ]);
  const sec = (f) => (Math.max(0, f) / 60).toFixed(1) + 's';
  const pc = (v) => Math.round(clamp(v, 0, 1) * 100) + '%';
  const k = g.key;

  if (k === 'gojo') {
    // 无下限：10 格，消耗一格挡一次伤害，每 5 秒回一格（300 帧）
    add('无下限咒力', (g.limitless | 0) + ' / ' + (g.limitlessMax | 0), '#b06cff',
      (g.limitless || 0) / Math.max(1, g.limitlessMax | 0));
    add('下一格回充', g.limitless >= (g.limitlessMax | 0) ? '已 满' : sec(300 - (g.limitlessT || 0)), '#cdb6ff',
      g.limitless >= (g.limitlessMax | 0) ? 1 : (300 - (g.limitlessT || 0)) / 300);
  } else if (k === 'yuji') {
    // 黑闪：初始 20%，每触发一次 +1%；领域内的音游判定每打出一个完美再 +1%
    add('黑闪概率', pc(g.bfChance), '#ff5a6a', g.bfChance);
    add('每次黑闪', '+1%（上限 100%）', TRAIN_NUM_DIM);
    if (g.field > 0) add('领域剩余', sec(g.field), '#ffe9a8');
    if (YR.on && YR.owner === g) {
      add('领域判定', '完美 ' + YR.perfect + ' · 失误 ' + YR.miss, '#ffd2c8');
    }
  } else if (k === 'higuruma') {
    // 罪证：叠在木桩身上，上限 50，每层 +1% 伤害；10 / 20 / 50 是三档量刑线
    const cm = Math.min(CRIME_MAX, s ? (s.crime || 0) : 0);
    add('罪证（木桩）', cm + ' / ' + CRIME_MAX, '#ffd76a', cm / CRIME_MAX);
    add('正义增伤', '+' + cm + '%', '#ffe9a8');
    add('下一档量刑', cm >= 50 ? '死刑线' : (cm >= 20 ? '50 层' : (cm >= 10 ? '20 层' : '10 层')), TRAIN_NUM_DIM);
    if (g.execSword > 0) add('处刑人之剑', sec(g.execSword), '#ffd76a');
    else if (g.execArmed) add('处刑人之剑', '已备好', '#ffd76a');
  } else if (k === 'kashimo') {
    // 电荷：叠在木桩身上，10 层封顶，满层才解封 F「回授电击」
    const n = Math.min(CHARGE_MAX, s ? (s.chargeMark || 0) : 0);
    add('电荷（木桩）', n + ' / ' + CHARGE_MAX, n >= CHARGE_MAX ? CHARGE_COL : '#7fb8c8', n / CHARGE_MAX);
    add('回授电击 F', n >= CHARGE_MAX ? '可发动' : '还差 ' + (CHARGE_MAX - n) + ' 层', n >= CHARGE_MAX ? '#8affc0' : '#7fa8c8');
    if (g.amber > 0) add('幻兽琥珀', sec(g.amber) + '后崩溃', '#c8a0ff');
    else if (g.collapse > 0) add('肉体崩溃', sec(g.collapse), '#ff8a8a');
  } else if (k === 'hakari') {
    // 大奖率：基础一成 + 赌运（命中累积，上限 50%）+ 强运加成（30%）
    // 常规封顶 60%（10 + 50），强运触发时突破到 90%（再 +30）；训练场按新宿决战口径走
    const jp = jackRate(g);
    add('大奖率', Math.round(jp * 100) + '%' +
      (jackCapped(g) ? '（封顶 ' + Math.round(jackCap(g) * 100) + '%）' : ''), '#5aff9a', jp);
    add('赌运（命中累积）', Math.round((g.luck || 0) * 100) + '% / ' + Math.round(JACK_LUCK_MAX * 100) + '%', '#ffe27a',
      (g.luck || 0) / JACK_LUCK_MAX);
    if (g.jackBonus > 0) add('强运加成', '+' + Math.round(g.jackBonus * 100) + '%', '#ffe27a', (g.jackBonus || 0) / JACK_BONUS_MAX);
    if (g.jackpot > 0) add('大奖剩余', sec(g.jackpot), '#5aff9a');
    else if (g.jpWardT > 0) add('小奖无敌', sec(g.jpWardT), '#8affc0');
  } else if (k === 'toji') {
    add('天逆鉾（术式无效）', g.spear > 0 ? sec(g.spear) : '未展开', g.spear > 0 ? '#e8e8e8' : TRAIN_NUM_DIM);
    add('第六感闪避', '15%', '#f0f0f8', 0.15);
  } else if (k === 'yuta') {
    const n = g.yutaStore.length;
    add('储存术式', n + ' / ' + YUTA_STORE_MAX + (n ? '（' + yutaSpellName(g.yutaStore[0]) + '）' : ''), '#a8d8ff',
      n / Math.max(1, YUTA_STORE_MAX));
    if (n < YUTA_STORE_MAX) add('下一个术式', sec(g.yutaTimer), '#9fd8ff');
    add('里香庇护', g.shieldReady ? '就绪' : sec(g.shieldCd || 0), g.shieldReady ? '#dfefff' : '#6f8fa8');
  } else if (k === 'jogo') {
    const n = Math.min(JOGO.burnMax, s ? (s.jogoStacks || 0) : 0);
    add('灼烧（木桩）', n + ' / ' + JOGO.burnMax, '#ff7a3a', n / JOGO.burnMax);
    if (n > 0) add('燃烧剩余', sec(s.jogoBurnT || 0), '#ffb08a');
  } else if (k === 'mahito') {
    add('改造人储备', (g.mahitoStock | 0) + ' / ' + MAHITO.stockMax, '#c8d8e8',
      (g.mahitoStock | 0) / Math.max(1, MAHITO.stockMax));
    if (g.mahitoVoid > 0) add('虚血（待结算）', Math.round(g.mahitoVoid) + ' · ' + sec(g.mahitoVoidT), '#ff9aa8');
    add('下一个人类', sec(g.mahitoSpawnT), TRAIN_NUM_DIM);
  } else if (k === 'megumi') {
    add('魔虚罗', g.mahoSummoned ? '已召唤' : '未召唤', g.mahoSummoned ? '#c9c2d8' : TRAIN_NUM_DIM);
    add('闲置自爆倒计时', sec(TRAIN.idleMax - TRAIN.idle), '#ffb59a', TRAIN.idle / Math.max(1, TRAIN.idleMax));
  } else if (k === 'mahoraga') {
    const a = g.mahoAdapt, st = MAHO_ADAPT_STAGES;
    if (a) {
      add('适应 · 正在解析', '「' + a.type + '」' + Math.round(Math.min(1, a.t / st[2]) * 100) + '%', '#ffe28a',
        Math.min(1, a.t / st[2]));
    } else {
      const got = [];
      for (const key in MAHO_ADAPT_TYPES) if (g.mahoTypes[MAHO_ADAPT_TYPES[key]]) got.push(MAHO_ADAPT_TYPES[key]);
      add('适应 · 已解析', got.length ? '「' + got.join('」「') + '」' : '无', got.length ? '#ffe28a' : TRAIN_NUM_DIM);
    }
    add('完全适应 · 终焉', g.mahoR ? '已解禁' : '未解禁', g.mahoR ? '#ffd76a' : TRAIN_NUM_DIM);
  } else if (k === 'ryomen') {
    add('诅咒之王（免死）', g.ryoFatalUsed ? '已用' : '可用', g.ryoFatalUsed ? TRAIN_NUM_DIM : '#ffd76a');
    if (g.ryoAwakeT > 0) add('空间斩窗口', sec(g.ryoAwakeT), '#ff5a4a');
    if (g.cdPenalty > 0) add('空间斩代价', '冷却 +' + sec(g.cdPenalty), '#ff8a8a');
  } else if (k === 'geto') {
    add('咒灵玉', gtSlotsUsed(g) + ' / ' + GT.slots, '#b49cff', gtSlotsUsed(g) / Math.max(1, GT.slots));
    if (g.gtResonT > 0) add('百鬼夜行增幅', sec(g.gtResonT), '#c8a8ff');
    const sac = [];
    if (g.sacSealed) {
      if (g.sacSealed.q) sac.push('漩涡');
      if (g.sacSealed.e) sac.push('裂口女');
      if (g.sacSealed.f) sac.push('虹龙');
    }
    if (sac.length) add('已献祭（本局封禁）', sac.join(' / '), '#ff9a9a');
  }
  return out;
}
// 折叠三角：展开时朝下（▼），收起时朝右（▶）
function drawFoldMark(cx, cy, open, col) {
  ctx.save();
  // 收起时亮一点（提示「这里能展开」），展开时压暗（不跟画面抢注意力）
  ctx.fillStyle = col || (open ? 'rgba(255,215,106,.48)' : 'rgba(255,215,106,.95)');
  ctx.beginPath();
  if (open) {
    ctx.moveTo(cx - 5, cy - 2.5); ctx.lineTo(cx + 5, cy - 2.5); ctx.lineTo(cx, cy + 3.5);
  } else {
    ctx.moveTo(cx - 2.5, cy - 5); ctx.lineTo(cx + 3.5, cy); ctx.lineTo(cx - 2.5, cy + 5);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
/* 左上「角色数值」：不做外框，就是血条下方一列窄条 + 文字，和故事模式的计量条同一套语言。
   有进度可言的行走一条实心条（无下限 / 罪证 / 电荷 / 大奖率…），
   纯计时、纯状态的行只出文字 —— 给它们也画空条会让人误以为「进度是零」。 */
const TRAIN_ROW_H = 26;                // 有计量条的一行：12px 文字 + 5px 条 + 行距
const TRAIN_ROW_PLAIN = 19;            // 纯文字行（纯计时 / 纯状态）：不画条，就别留条的地儿
function trainNumsH() {
  let h = 0;
  for (const r of trainNumbers()) h += (r[3] === null || r[3] === undefined) ? TRAIN_ROW_PLAIN : TRAIN_ROW_H;
  return h;
}
function drawTrainNumbers(y0) {
  const rows = trainNumbers();
  const x = 20, y = (y0 === undefined ? 56 : y0), w = 300;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // 不铺底、不描框：一行 = 「名字 …… 数值」+ 正下方一根细条，就是原版血条那套语言
  // 暗影不走 strokeText —— 描边会吃掉小字的字腔，糊成一团
  const ring = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7],
  ];
  const shadowTxt = (txt, tx, ty) => {
    ctx.fillStyle = 'rgba(2,2,4,.85)';
    for (let i = 0; i < ring.length; i++) ctx.fillText(txt, tx + ring[i][0], ty + ring[i][1]);
  };
  // 数值往上提亮一档：角色色在浅色障子门上（尤其中黄）对比度不够，提亮后还认得出是谁的颜色
  const lift = (hex, t) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.round(c + (255 - c) * t);
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  };
  let ry = y;
  for (const r of rows) {
    const col = r[2], pct = r[3];
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    shadowTxt(r[0], x + 1, ry + 11);
    ctx.fillStyle = 'rgba(238,232,218,.98)';
    ctx.fillText(r[0], x + 1, ry + 11);
    ctx.textAlign = 'right';
    shadowTxt(r[1], x + w - 1, ry + 11);
    ctx.fillStyle = lift(col, 0.30);
    ctx.fillText(r[1], x + w - 1, ry + 11);
    if (pct !== null && pct !== undefined) {
      // 条永远画在自己这一行的文字正下方，跟上一行撇清关系
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      bwRR(x, ry + 16, w, 5, 2.5); ctx.fill();
      if (pct > 0) {
        const gr = ctx.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, col);
        gr.addColorStop(1, lift(col, 0.35));   // 实色，别再调透明度 —— 半透明压在亮障子门上会发白
        ctx.fillStyle = gr;
        bwRR(x, ry + 16, Math.max(3, w * pct), 5, 2.5); ctx.fill();
      }
    }
    ry += (pct === null || pct === undefined) ? TRAIN_ROW_PLAIN : TRAIN_ROW_H;
  }
  ctx.restore();
  return rows.length ? (ry - y) : 0;
}
function drawTrainHud() {
  if (!gojo) return;
  TRAIN_BTNS.length = 0;      // 本帧所有可点区域（折叠条 + 控制按钮）都从零开始登记
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // 左上：当前角色 + 血条（训练场里不会受伤，纯展示）
  const nm = curChar();
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(20, 18, 300, 22);
  const gp = Math.max(0, Math.min(1, gojo.hp / gojo.maxHp));
  const hpc = nm.hpBar || nm.color;      // 甚尔：灰色血条，别跟白色数值糊在一起
  ctx.fillStyle = hexA(hpc, 0.9);
  ctx.fillRect(20, 18, 300 * gp, 22);
  drawBlackFlashHp(gojo, 20, 18, 300 * gp, 22);
  ctx.strokeStyle = hpc;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 18, 300, 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.textAlign = 'left';
  ctx.fillText(matchDisplayName(charKey, 'A') + '　' + Math.max(0, Math.round(gojo.hp)) + ' / ' + gojo.maxHp, 26, 34);
  // 角色数值 → 实战训练控制：左列自上而下依次排（数值不做框，直接贴着血条下缘）
  let ly = 56;
  if(gojo.key==='choso'){
    const blood=chosoBloodGauge(gojo);
    ctx.fillStyle='#40172b';ctx.fillRect(20,42,300,4);
    ctx.fillStyle=blood.color;ctx.fillRect(20,42,300*blood.progress,4);
    ctx.font='bold 11px "Microsoft YaHei"';ctx.fillText('血液 · '+blood.label,26,ly);
    ly+=16;
  }
  if (drawPlayerDomainTime(gojo, 26, 56)) ly += 16;
  if (gojo.key === 'naoya' || gojo.key === 'yuki') {
    const yuki = gojo.key === 'yuki';
    const ward = yuki ? yukiWardGauge(gojo) : naoyaWardGauge(gojo);
    ctx.fillStyle = '#251b34';
    ctx.fillRect(20, 42, 300, 4);
    ctx.fillStyle = ward.color;
    ctx.fillRect(20, 42, 300 * ward.progress, 4);
    ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.fillText((yuki ? '凰轮庇护 · ' : '投射咒法 · ') + ward.label, 26, ly);
    ly += 16;
  }
  ly += drawTrainNumbers(ly) + 12;
  drawTrainControls(ly);
  if(trainLive()){
    const s=B,a=s.abyss,x=W-334,y=18,w=316;
    const phase=s.transforming?'受肉':s.spaceSlash?'终斩':Kamutoke.active(s)?'神武解':s.phase===2?'原身':a&&a.broken?'十影崩坏':mahoraga&&mahoraga.alive?'式神':a&&a.wheel?'法轮':'十影';
    ctx.save();ctx.fillStyle='#190b12e6';ctx.fillRect(x,y,w,23);
    ctx.fillStyle=s.phase===2?'#b72341':'#973b48';ctx.fillRect(x,y,w*clamp(s.hp/s.maxHp,0,1),23);
    ctx.strokeStyle='#ff9986';ctx.lineWidth=1;ctx.strokeRect(x,y,w,23);
    ctx.textAlign='left';ctx.font='bold 13px "Microsoft YaHei"';ctx.fillStyle='#fff';
    ctx.fillText('宿傩 · '+DIFF.name+'  /  '+phase,x+8,y+16);
    ctx.textAlign='right';ctx.fillText(Math.ceil(s.hp)+' / '+s.maxHp,x+w-8,y+16);ctx.restore();
  }

  // 顶部中央：伏黑惠的闲置自爆提示（变成魔虚罗后自动消失）
  // 位置避开左上角色条、右上统计面板与顶部的 DOM 工具条
  if (gojo.key === 'megumi') {
    const left = Math.max(0, (TRAIN.idleMax - Math.min(TRAIN.idle, TRAIN.idleMax)) / 60);
    const txt = (trainLive()&&B.abyss?'闲置召唤将被宿傩打断 · ':'闲置 10 秒 → 牢惠过于无聊所以自爆 倒计时 ') + left.toFixed(1) + 's';
    ctx.font = 'bold 12px "Microsoft YaHei"';
    const tw = ctx.measureText(txt).width;
    const bh = 28, bw = Math.min(292, tw + 36), bx = W / 2 - bw / 2, by = 76;
    ctx.fillStyle = 'rgba(8,7,14,.74)';
    bwRR(bx, by, bw, bh, bh / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,154,122,' + (0.4 + 0.35 * Math.abs(Math.sin(frame / 22))) + ')';
    ctx.lineWidth = 1.5;
    bwRR(bx, by, bw, bh, bh / 2); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb59a';
    ctx.fillText(txt, W / 2, by + 18);
    ctx.textAlign = 'left';
  }

  // 右上：统计面板（可收起）
  const px = W - 334, py = trainLive()?49:18, pw = 316;
  const statOpen = !TRAIN.fold.stat;
  const ph = statOpen ? 262 : 30;
  ctx.fillStyle = 'rgba(8,7,14,.7)';
  bwRR(px, py, pw, ph, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,.38)';
  ctx.lineWidth = 1.5;
  bwRR(px, py, pw, ph, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px "Microsoft YaHei"';
  ctx.fillText('训 练 场', px + 16, py + (statOpen ? 26 : 20));
  drawFoldMark(px + pw - 18, py + 15, statOpen);
  TRAIN_BTNS.push({ id: 'fold:stat', x: px, y: py, w: pw, h: 30, enabled: true });

  if (statOpen) {
  const total = Math.round(TRAIN.total);
  const allDps = trainDps(0);
  const winDps = trainDps(300);
  const combo = (TRAIN.combo > 0 && frame - TRAIN.comboEndFrame <= 90) ? TRAIN.combo : 0;
  const comboDmg = combo > 0 ? Math.round(TRAIN.comboDmg) : 0;

  ctx.strokeStyle = 'rgba(255,215,106,.22)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px + 14, py + 36); ctx.lineTo(px + pw - 14, py + 36); ctx.stroke();

  // 累计伤害（大号）
  ctx.font = '12px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(226,216,190,.78)';
  ctx.fillText('累计伤害', px + 16, py + 60);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px "Microsoft YaHei"';
  ctx.fillText(String(total), px + pw - 16, py + 66);

  // 明细行
  const rows = [
    ['命中次数', TRAIN.hits + ' 次', '#e8f4ff'],
    ['全程 DPS', Math.round(allDps) + '', '#9fd8ff'],
    ['近 5 秒 DPS', Math.round(winDps) + '', '#8affc0'],
    ['最高单次', Math.round(TRAIN.max) + '', '#ffcf8a'],
    ['当前连段', 'x' + combo + (combo > 0 ? '（' + comboDmg + '）' : ''), '#ff9a9a'],
    ['最高连段', 'x' + TRAIN.bestCombo + (TRAIN.bestComboDmg > 0 ? '（' + Math.round(TRAIN.bestComboDmg) + '）' : ''), '#c8b8ff'],
    // 实战训练：被打中多少 —— 名义值，血量其实一点没掉（玩家无敌）
    ['承受 / 挨打', TRAIN.live ? Math.round(TRAIN.taken) + ' · ' + TRAIN.got + ' 次' : '—', TRAIN.live ? '#ff9a9a' : 'rgba(206,198,178,.5)'],
  ];
  let ry = py + 92;
  for (const r of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(206,198,178,.72)';
    ctx.font = '13px "Microsoft YaHei"';
    ctx.fillText(r[0], px + 16, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = r[2];
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillText(r[1], px + pw - 16, ry);
    ry += 24;
  }
  }   // ← statOpen

  drawSkillBar();   // 与剧情模式一致：底部显示技能键位与冷却

  ctx.restore();
}
/* ---------- 训练场：实战训练控制条（开关 / 难度 / 暂停攻击） ----------
   按钮全部画在画布上，点击走 canvas 的坐标命中 —— 训练场没有 DOM 面板，
   而 PC 端点画布本身是「普攻」，所以命中的那一下必须把事件吞掉（见 trainHudTap）。 */
const TRAIN_BTNS = [];   // 每帧由 drawTrainControls 重建：[{ id, x, y, w, h, enabled }]
function trainUiBtn(id, x, y, w, h, label, on, enabled) {
  TRAIN_BTNS.push({ id, x, y, w, h, enabled: !!enabled });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px "Microsoft YaHei"';
  if (!enabled) {
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    bwRR(x, y, w, h, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.07)';
    ctx.lineWidth = 1;
    bwRR(x, y, w, h, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(200,190,180,.32)';
  } else if (on) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(90,255,154,.24)');
    g.addColorStop(1, 'rgba(90,255,154,.08)');
    ctx.fillStyle = g;
    bwRR(x, y, w, h, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,255,154,.75)';
    ctx.lineWidth = 1.5;
    bwRR(x, y, w, h, 7); ctx.stroke();
    ctx.fillStyle = '#8affc0';
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    bwRR(x, y, w, h, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,.26)';
    ctx.lineWidth = 1;
    bwRR(x, y, w, h, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(226,216,196,.85)';
  }
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
}
function drawTrainControls(y0) {
  // 放在左侧「角色数值」下方：右侧那块要留给宿傩站桩，控制面板压上去会把木桩盖掉半个身子
  const px = 20, py = (y0 === undefined ? 218 : y0), pw = 300;
  const open = !TRAIN.fold.ctrl;
  const ph = open ? (TRAIN.live?224:164) : 30;
  ctx.save();
  ctx.fillStyle = 'rgba(8,7,14,.7)';
  bwRR(px, py, pw, ph, 10); ctx.fill();
  ctx.strokeStyle = TRAIN.live ? 'rgba(255,154,122,.42)' : 'rgba(255,215,106,.30)';
  ctx.lineWidth = 1.5;
  bwRR(px, py, pw, ph, 10); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = TRAIN.live ? '#ff9a7a' : '#ffd76a';
  ctx.font = 'bold 14px "Microsoft YaHei"';
  ctx.fillText('实 战 训 练', px + 16, py + (open ? 22 : 20));
  // 标题右侧不再写「木桩 · 不还手」这类说明 —— 开关按钮本身就是状态
  drawFoldMark(px + pw - 18, py + 15, open);
  TRAIN_BTNS.push({ id: 'fold:ctrl', x: px, y: py, w: pw, h: 30, enabled: true });

  if (open) {
    // 敌人：木桩 / 宿傩 / 暴君甚尔（选暴君会把场地换成高专结界）
    const foes = [['dummy', '木桩'], ['sukuna', '宿傩'], ['toji', '暴君甚尔']];
    const gap0 = 6, bw0 = (pw - 28 - gap0 * 2) / 3;
    for (let i = 0; i < foes.length; i++) {
      trainUiBtn('e:' + foes[i][0], px + 14 + i * (bw0 + gap0), py + 32, bw0, 26,
        foes[i][1], TRAIN.enemy === foes[i][0], true);
    }

    const isSuk = TRAIN.enemy === 'sukuna';
    const keys = ['megumi', 'miwa', 'uraume', 'yorozu','abyss'];
    const gap = 4, bw2 = (pw - 28 - gap * 4) / 5;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      trainUiBtn('d:' + k, px + 14 + i * (bw2 + gap), py + 64, bw2, 24,
        DIFFICULTIES[k].name, DIFF === DIFFICULTIES[k], isSuk);
    }
    trainUiBtn('hold', px + 14, py + 96, pw - 28, 24,
      !isSuk ? '暂停攻击（先选宿傩）' : (TRAIN.aiHold ? '继续宿傩攻击' : '暂停宿傩攻击'),
      isSuk && TRAIN.aiHold, isSuk);
    // 玩家无敌：开着永远打不死；关掉后真的扣血，阵亡直接重开这一场
    const optionW = (pw - 28 - gap) / 2;
    trainUiBtn('god', px + 14, py + 124, optionW, 24,
      TRAIN.god ? '玩家无敌：开' : '玩家无敌：关', TRAIN.god, true);
    trainUiBtn('nocd', px + 14 + optionW + gap, py + 124, optionW, 24,
      TRAIN.noCd ? '技能无冷却：开' : '技能无冷却：关', TRAIN.noCd, true);
    if(isSuk){
      const drills=trainDrills();
      for(let i=0;i<drills.length;i++){
        const row=i<4?0:1,n=row?drills.length-4:4,bw=(pw-28-gap*(n-1))/n;
        trainUiBtn('stage:'+drills[i][0],px+14+(i%4)*(bw+gap),py+156+row*30,bw,25,drills[i][1],TRAIN.drill===drills[i][0],true);
      }
    }
  }
  ctx.restore();
  return ph;
}
// ===== 训练场 · 暴君甚尔（跑在乱斗引擎里）的 HUD 与点击 =====
const HY_TRAIN_BTNS = [];   // 每帧由 drawTrainTojiHud 重建
function hyTrainBtn(id, x, y, w, h, label, active) {
  ctx.fillStyle = active ? 'rgba(255,215,106,.16)' : 'rgba(8,7,14,.72)';
  bwRR(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = active ? 'rgba(255,215,106,.85)' : 'rgba(255,215,106,.4)';
  ctx.lineWidth = 1.5;
  bwRR(x, y, w, h, 8); ctx.stroke();
  ctx.fillStyle = active ? '#ffe9a8' : 'rgba(238,232,218,.92)';
  ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  HY_TRAIN_BTNS.push({ id, x, y, w, h });
}
function drawTrainTojiHud() {
  HY_TRAIN_BTNS.length = 0;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // 右上：统计（敌血条在 18~40，统计面板从 52 起，不打架）
  const px = W - 334, py = 52, pw = 316, ph = 196;
  ctx.fillStyle = 'rgba(8,7,14,.72)';
  bwRR(px, py, pw, ph, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,.38)';
  ctx.lineWidth = 1.5;
  bwRR(px, py, pw, ph, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px "Microsoft YaHei"';
  ctx.fillText('训 练 统 计 · 暴君甚尔', px + 16, py + 24);

  ctx.font = '12px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(226,216,190,.78)';
  ctx.fillText('累计伤害', px + 16, py + 54);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 28px "Microsoft YaHei"';
  ctx.fillText(String(Math.round(TRAIN.total)), px + pw - 16, py + 58);

  ctx.strokeStyle = 'rgba(255,215,106,.22)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px + 14, py + 70); ctx.lineTo(px + pw - 14, py + 70); ctx.stroke();

  const rows = [
    ['命中次数', TRAIN.hits + ' 次'],
    ['最高单发', Math.round(TRAIN.max) + ''],
    ['承受伤害', Math.round(TRAIN.taken) + ''],
    ['最高连段', TRAIN.bestCombo + ' 段'],
  ];
  let ry = py + 94;
  for (const r of rows) {
    ctx.font = '12px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226,216,190,.82)';
    ctx.fillText(r[0], px + 16, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(r[1], px + pw - 16, ry);
    ry += 24;
  }

  // 左上：暴君行动开关 + 切回训练场
  // —— 原来放在左下（H-164 / H-126），正好压在手机摇杆上，点不到；挪到血条下面
  hyTrainBtn('hyai', 20, 70, 206, 30,
    TRAIN.aiHold ? '暴君：已停手 · 点击继续' : '暴君：行动中 · 点击停手', TRAIN.aiHold);
  hyTrainBtn('hyback', 20, 108, 206, 30, '切 回 训 练 场', false);
  hyTrainBtn('nocd', 20, 146, 206, 30,
    TRAIN.noCd ? '技能无冷却：开' : '技能无冷却：关', TRAIN.noCd);
  ctx.restore();
}
// 怀玉篇剧情对战的 HUD：沿用剧情模式的窄血条（左上我方 / 右上敌方），
// 不画乱斗的头像、百分比与计时，保证和主线战斗是同一套视觉语言。
function drawHyDuelBars() {
  const maxA = brawlMaxOf(A), maxB = brawlMaxOf(B);
  const pa = clamp(A.hp / maxA, 0, 1), pb = clamp(B.hp / maxB, 0, 1);
  const cdefA = CHARS[A.key] || {};
  const cA = cdefA.hpBar || cdefA.color || '#7ecbff';
  // 我方（左上）—— 甚尔的血条用灰色，白色数值压在浅色条上才看得清
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(20, 18, 320, 22);
  const ga = ctx.createLinearGradient(20, 0, 340, 0);
  ga.addColorStop(0, cA);
  ga.addColorStop(1, cdefA.hpBar2 || '#e8f4ff');
  ctx.fillStyle = ga;
  ctx.fillRect(20, 18, 320 * pa, 22);
  ctx.strokeStyle = cA;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 18, 320, 22);

  // —— 敌方（右上）—— 肉鸽清房探索期不显示已倒下敌人的红条
  const hideRogueFoe = !!(HY_DUEL.on && HY_DUEL.rogue && (!B || B.hp <= 0 || B.rogueHidden));
  if (!hideRogueFoe) {
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(W - 340, 18, 320, 22);
    const gb = ctx.createLinearGradient(W - 340, 0, W - 20, 0);
    gb.addColorStop(0, '#ff5a4a');
    gb.addColorStop(1, '#b01a2a');
    ctx.fillStyle = gb;
    ctx.fillRect(W - 340, 18, 320 * pb, 22);
    ctx.strokeStyle = '#ff8a7a';
    ctx.strokeRect(W - 340, 18, 320, 22);
  }

  // —— 名字 + 数值（我方居左、敌方居右，与剧情模式一致）——
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(characterDisplayName(A.key) + '　' + Math.max(0, Math.round(A.hp)) + ' / ' + Math.round(maxA), 26, 34);
  if (!hideRogueFoe) {
    ctx.textAlign = 'right';
    const bTitle = (B && B.rogueTitle) ? B.rogueTitle : ((CHARS[B.key] && CHARS[B.key].name) || '');
    ctx.fillText(bTitle + '　' + Math.max(0, Math.round(B.hp)) + ' / ' + Math.round(maxB), W - 26, 34);
  }
  ctx.textBaseline = 'middle';

  // —— 被动指示条：五条悟用主线那套 10 格「无下限」条（紧贴血条下缘）——
  if (A.key === 'gojo') {
    const gx0 = 20, gy0 = 42, gw = 320, maxN = A.limitlessMax || 10;
    const seg = gw / maxN, gh = 6;
    for (let i = 0; i < maxN; i++) {
      const on = i < A.limitless;
      ctx.fillStyle = on
        ? (i < 3 ? 'rgba(138,92,255,.95)' : 'rgba(176,108,255,.92)')
        : 'rgba(38,28,58,.8)';
      ctx.fillRect(gx0 + i * seg + 1.5, gy0, seg - 3, gh);
    }
    ctx.strokeStyle = 'rgba(176,108,255,.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, gw, gh);
    // 三点刻度线（与主线同一处门槛标记）
    ctx.strokeStyle = 'rgba(226,196,255,.75)';
    ctx.beginPath();
    ctx.moveTo(gx0 + seg * 3, gy0 - 3); ctx.lineTo(gx0 + seg * 3, gy0 + gh + 3);
    ctx.stroke();
    ctx.fillStyle = '#c8a8ff'; ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('无下限 ' + (A.limitless | 0) + ' / ' + maxN, 26, 60);
    ctx.textBaseline = 'middle';
  } else {
    drawBrawlGauges(A, 'left', 50);
  }
  if (!hideRogueFoe) drawBrawlGauges(B, 'right', 50);
}

// 进场 3-2-1：跟着 BRAWL.introT 读秒，最后一秒走完才进入 fight。
// 这段时间局时与出招都由 brawlFrameTick 的 intro 分支挡着，这里只负责把它画出来。
function drawBrawlCountdown() {
  if (!brawl() || !A || !B) return;
  if (HY_DUEL.on || BRAWL.phase !== 'intro') return;
  const left = Math.max(0, BRAWL.introT);
  if (left <= 0) return;
  drawFightCountdown(left, '倒计时结束后开战');
  if(NETG.on && window.Dec24)Dec24.versus(ctx,W,(BW_INTRO_FRAMES-left)/60);
}
function drawFightCountdown(left, label) {
  const n = Math.ceil(left / 60);        // 3 → 2 → 1
  const p = (left - (n - 1) * 60) / 60;
  const cx = W / 2, cy = 250, R = 60;
  const pop = 1 + 0.32 * p * p;          // 新数字落下的瞬间弹一下，再慢慢收回去
  const col = n === 1 ? '#ffd76a' : '#8fd8ff';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 底盘
  ctx.fillStyle = 'rgba(6,8,18,.44)';
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  // 这一秒的进度弧：走完一圈就换下一个数字
  ctx.lineCap = 'round';
  ctx.strokeStyle = hexA(col, .30); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = col;
  ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke();
  // 数字
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, R);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, col);
  ctx.font = 'bold ' + Math.round(74 * pop) + 'px "Microsoft YaHei", serif';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.82)';
  ctx.strokeText(String(n), cx, cy + 2);
  ctx.fillStyle = g;
  ctx.fillText(String(n), cx, cy + 2);
  ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(214,228,255,.86)';
  ctx.fillText(label, cx, cy + R + 24);
  ctx.restore();
}

function drawBrawlHud() {
  if (!brawl() || !A || !B) return;
  ctx.save();
  ctx.textBaseline = 'middle';
  // 怀玉篇剧情对战：血条沿用新宿决战剧情模式的样式（左上我方 / 右上敌方，无头像、无百分比）
  if (HY_DUEL.on) {
    drawHyDuelBars();
    // 训练场 · 暴君甚尔：顶部提示 + 右上统计 + 左下控制按钮
    if (HY_DUEL.train) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(255,215,106,.86)';
      ctx.fillText('训练场 · 暴君甚尔　不会死亡', W / 2, 32);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      drawTrainTojiHud();
    }
  } else {
  // —— 我方三人头像（左上）/ 敌方（右上）——
  const sz = 40, gap = 6;
  for (let i = 0; i < 3; i++) {
    if (!BRAWL.myTeam[i]) continue;
    bwAvatar(brawlRevealKey('my', i), 16 + i * (sz + gap), 4, sz, bwStateOf('A', i), '#7ecbff');
  }
  for (let i = 0; i < 3; i++) {
    if (!BRAWL.foeTeam[i]) continue;
    bwAvatar(brawlRevealKey('foe', i), W - 16 - sz - i * (sz + gap), 4, sz, bwStateOf('B', i), '#ff6a6a');
  }
  // —— 双方血条 + 常显 HP% ——
  const barY = 66, barW = 300, barH = 14;
  const drawBar = (f, edgeX, col, align) => {
    const pct = clamp(f.hp / brawlMaxOf(f), 0, 1);
    const bx = (align === 'left') ? edgeX : edgeX - barW;
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillStyle = hexA('#ffffff', .92);
    ctx.textAlign = (align === 'left') ? 'left' : 'right';
    // 联机：按「你 / 对手」标，名字直接显示玩家昵称（角色是谁看头像就够了）
    const mine = NETG.on ? ((f === A) === (NETG.mySide === 'A')) : false;
    const who = NETG.on ? (mine ? '你 · ' : '对手 · ')
      : (humanP2() ? (f === A ? '1P · ' : '2P · ') : '');
    const nm = NETG.on
      ? (String(mine ? (netMyNick() || '你') : netPeerName()).slice(0, 8))
      : matchDisplayName(f.key, f === B ? 'B' : 'A');
    ctx.fillText(who + nm + (f.carryIn ? ' · 带伤' : ''), (align === 'left') ? bx : bx + barW, barY - 8);
    ctx.font = 'bold 13px "Microsoft YaHei"';
    ctx.fillStyle = pct <= 0.3 ? '#ff8a8a' : '#d8e8ff';
    ctx.textAlign = (align === 'left') ? 'right' : 'left';
    ctx.fillText((pct * 100).toFixed(1) + '%', (align === 'left') ? bx + barW : bx, barY - 8);
    // 轨道
    ctx.fillStyle = 'rgba(0,0,0,.62)';
    bwRR(bx, barY, barW, barH, 6);
    ctx.fill();
    ctx.strokeStyle = hexA(col, .8); ctx.lineWidth = 1.5;
    bwRR(bx, barY, barW, barH, 6);
    ctx.stroke();
    // 血量（左侧向右长、右侧向左长）
    const w2 = Math.max(0.1, barW * pct);
    const fx = (align === 'left') ? bx : bx + barW - w2;
    ctx.fillStyle = col;
    bwRR(fx, barY, w2, barH, 6);
    ctx.fill();
    if (f.bfRecoveredHp > 0 && f.hp > 0) {
      ctx.save();
      bwRR(fx, barY, w2, barH, 6);
      ctx.clip();
      drawBlackFlashHp(f, fx, barY, w2, barH, align === 'right');
      ctx.restore();
    }
    // 被真人缝掉的上限：灰段 + 缝合线（左长条形挂在右端，右长条形挂在左端）
    const cut = Math.min(barW, Math.max(0, f.maxCut || 0) / Math.max(1, brawlMaxOf(f)) * barW);
    if (cut > 0.8) {
      ctx.save();
      bwRR(bx, barY, barW, barH, 6);
      ctx.clip();
      drawHpCapScar((align === 'left') ? bx + barW - cut : bx, barY, cut, barH);
      ctx.restore();
    }
    ctx.fillStyle = hexA('#ffffff', .95);
    ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText(Math.max(0, Math.round(f.hp)) + ' / ' + Math.round(brawlMaxOf(f)), bx + barW / 2, barY + barH + 8);
  };
  drawBar(A, 18, '#7ecbff', 'left');
  drawBar(B, W - 18, '#ff6a6a', 'right');
  // —— 幻兽琥珀：紧贴生命栏下面单列一行（双方都画）；占了这行，被动条整体下移 ——
  const amberA = bwAmberRow(A, 'left');
  const amberB = bwAmberRow(B, 'right');
  // —— 被动指示条（无下限 / 黑闪 / 赌运 / 电荷 / 罪证…），挂在各自血条下面 ——
  drawBrawlGauges(A, 'left', amberA ? 118 : 100);
  drawBrawlGauges(B, 'right', amberB ? 118 : 100);
  }
  // 玩家侧被控提示（否则会让人以为「卡住了」）
  const myTags = [];
  if (A.bind > 0) myTags.push('束缚');
  if (A.kotodamaLock > 0) myTags.push('定身');
  if (A.paralyze > 0) myTags.push('麻痹');
  if (A.stun > 0) myTags.push(miwaLateCutActive(A) ? '迟断' : '硬直');
  if (A.redPin > 0) myTags.push('斥力压制');
  if (jutsuSealedNow(A)) myTags.push('术式封绝　' + (A.jutsuSealed / 60).toFixed(1) + 's');
  if (A.skillSeal > 0) myTags.push('术式没收');
  if (beamOf(A, 'amber')) myTags.push(beamClashing(A) ? '对波' : '冲击波');
  if (A.collapse > 0) myTags.push('力竭');
  if (myTags.length) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(255,214,120,.95)';
    ctx.fillText('被控 · ' + myTags.join(' / '), 18, HY_DUEL.on ? 104 : 148);
  }
  // —— 剧情对战：把本场的剧情规则挂在血条下面，方便看出「这一场和平时有什么不同」——
  if (HY_DUEL.on) {
    if (HY_DUEL.rogue) {
      // 涩谷肉鸽：不显示怀玉篇「反转术式·运转」，由肉鸽顶部 HUD 接管状态条
    } else {
      const R = HY_DUEL.rules || {};
      const dTags = [];
      if (HY_DUEL.hurt) dTags.push('被偷袭 · -30%');
      // 反转术式：只在「解禁」时才挂这条提示。
      // 高专期第一场（rules.reverse === false）整条【什么都不显示】—— 不许出现「封印」二字，
      // 也不要用「运转」去占位。战前 tip 里那一条同理（见 huaiyu-story.js battle1）。
      if (R.reverse !== false) dTags.push('反转术式 · 运转');
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillStyle = HY_DUEL.hurt ? 'rgba(255,150,150,.95)' : 'rgba(150,220,255,.9)';
      ctx.fillText(dTags.join('　'), 18, 104 + (myTags.length ? 18 : 0));
    }
  }
  // —— 中央计时器 + 比分点（剧情对战不计时不比分，整块不画）——
  if (!HY_DUEL.on) {
  const noTimer = brawlNoTimer();
  const secs = Math.ceil(Math.max(0, BRAWL.timerFrames) / 60);
  const urgent = !noTimer && secs <= 10 && BRAWL.phase === 'fight';
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px "Microsoft YaHei"';
  ctx.fillStyle = urgent ? '#ff5a5a' : '#ffffff';
  if (urgent) { ctx.shadowColor = 'rgba(255,70,70,.9)'; ctx.shadowBlur = 16; }
  if (!noTimer) ctx.fillText(String(secs), cx, 66);
  ctx.shadowBlur = 0;
  if (noTimer) {
    ctx.font = 'bold 10px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(255,215,106,.72)';
    ctx.fillText('NO LIMIT', cx + 77, 72);
  } else if (BRAWL.overtime > 0) {
    ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('SUDDEN DEATH ×' + BRAWL_RULES.sdDmgMult[Math.min(3, BRAWL.overtime) - 1], cx, 42);
  }
  // 比分点（胜 = 实心，负 = 空心）：点数 = 对方人数，1V1 只画 1 个点
  const pipR = 5;
  const myPips = Math.max(1, BRAWL.foeTeam.length);
  const foePips = Math.max(1, BRAWL.myTeam.length);
  for (let i = 0; i < myPips; i++) {
    const x = cx - 46 - i * 16;
    ctx.beginPath(); ctx.arc(x, 94, pipR, 0, Math.PI * 2);
    ctx.fillStyle = i < BRAWL.scoreMy ? '#7ecbff' : 'rgba(255,255,255,.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(126,203,255,.85)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  for (let i = 0; i < foePips; i++) {
    const x = cx + 46 + i * 16;
    ctx.beginPath(); ctx.arc(x, 94, pipR, 0, Math.PI * 2);
    ctx.fillStyle = i < BRAWL.scoreFoe ? '#ff6a6a' : 'rgba(255,255,255,.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,106,106,.85)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // 联机 BO3 / BO5 大比分：直接融进计时器下方圆点之间，沿用左右蓝/红阵营色
  if (NETG.on && typeof ROOM === 'object' && ROOM.rules && ROOM.rules.bo > 1 && ROOM.series) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 10px Consolas, "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(255,215,106,.86)';
    ctx.fillText('BO' + ROOM.rules.bo, cx, 94);
    ctx.font = 'bold 13px Consolas, "Microsoft YaHei"';
    ctx.fillStyle = '#7ecbff';
    ctx.textAlign = 'right';
    ctx.fillText(String(ROOM.series.A || 0), cx - 10, 112);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.textAlign = 'center';
    ctx.fillText(':', cx, 111);
    ctx.fillStyle = '#ff6a6a';
    ctx.textAlign = 'left';
    ctx.fillText(String(ROOM.series.B || 0), cx + 10, 112);
  }
  // —— AI 难度角标 ——
  const prof = AI_PROFILES[BRAWL.aiKey] || AI_PROFILES.miwa;
  ctx.textAlign = 'right';
  ctx.font = 'bold 12px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(255,150,150,.85)';
  ctx.fillText(NETG.on ? '联机对战 · 双机' : (P2.on ? '本地双人 · 2P 操作' : ('AI · ' + prof.label)), W - 16, 150);
  }   // end !HY_DUEL.on（计时 / 比分 / AI 角标）
  // —— 底部技能栏（手机模式隐藏，CD 显示在虚拟按键上）——
  if (!mobileCtl) {
    // 联机：两台设备各看各的 —— 只画「自己控制的那一方」这一排，居中，键位一律按 1P 表。
    // （手机模式下整条技能栏都不画，CD 长在虚拟键上，所以这条只影响键盘 / 桌面。）
    if (NETG.on) {
      const self = (NETG.mySide === 'B') ? B : A;
      const x0 = (W - (6 * 64 + 5 * 10)) / 2, y0 = H - 46 - 14;
      drawBrawlSkillRow(self, 'p1', x0, y0, 64, 46, 10);
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(126,203,255,.9)';
      ctx.textAlign = 'center';
      ctx.fillText('你 · ' + CHARS[self.key].name + '　'
        + keyLabelFor('p1', 'left') + '/' + keyLabelFor('p1', 'right') + ' 移动　'
        + keyLabelFor('p1', 'jump') + ' 跳', W / 2, y0 - 10);
    } else if (p2On()) {
      // 本地双人：一侧一套，左边 1P、右边 2P。键位标签与冷却各读各自的人，
      // 中间留一条分隔，谁是谁一眼能分清。
      const bw2 = 58, bh2 = 40, gp2 = 6;
      const total = 6 * bw2 + 5 * gp2;
      const y2 = H - bh2 - 8;
      drawBrawlSkillRow(A, 'p1', 14, y2, bw2, bh2, gp2);
      drawBrawlSkillRow(B, 'p2', W - 14 - total, y2, bw2, bh2, gp2);
      // 组标题：贴格子上沿（避开地面线），顺手把移动 / 跳跃键也写出来 ——
      // 技能栏只列了六个技能，两个人各按各的走位键时最需要的其实是这一行。
      const mv = (side) => keyLabelFor(side, 'left') + '/' + keyLabelFor(side, 'right') + ' 移动　'
        + keyLabelFor(side, 'jump') + ' 跳';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(126,203,255,.9)';
      ctx.textAlign = 'left';
      ctx.fillText('1P · ' + matchDisplayName(A.key, 'A') + '　' + mv('p1'), 14, y2 - 10);
      ctx.fillStyle = 'rgba(255,106,106,.9)';
      ctx.textAlign = 'right';
      ctx.fillText(mv('p2') + '　' + matchDisplayName(B.key, 'B') + ' · 2P', W - 14, y2 - 10);
      // 中间的分隔符（不写 VS —— 领域对抗那边已经在用这个词）
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(255,255,255,.30)';
      ctx.fillText('／', W / 2, y2 + bh2 / 2);
    } else {
      drawBrawlSkillRow(A, 'p1', (W - (6 * 64 + 5 * 10)) / 2, H - 46 - 14, 64, 46, 10);
    }
  }
  // —— 公告 ——
  drawSkillAnnouncements(150);
  ctx.restore();
}
// 角色代表色（技能格描边、转盘扇区都用它）。CHARS 里的代表色叫 accent ——
// 原来技能栏读的是 curChar().color（根本没有这个字段 → undefined，描边一直沿用上一个颜色）。
function charCol(f) {
  const c = f && CHARS[f.key];
  return (c && (c.color || c.accent)) || '#cfd6e2';
}

// 乱斗技能栏的「一组 6 格」：Q / E / F / R / 普攻 / 瞬移。
// 双人时画两组，所以 f 与 side 都要显式传 —— 冷却、封绝、锁招必须读 f 自己的状态；
// 键位标签必须按 side 取表（1P 是 Q/E/F/R，2P 是 1/2/3/4/5）。
function drawBrawlSkillRow(f, side, x0, y0, bw, bh, gp) {
  if (!f) return;
  // 皮肤 key（怀玉高专五条 = gojoHy）没有自己的技能表，回落到本体
  const csk = (CHARS[f.key] && CHARS[f.key].skills) || CHARS.gojo.skills;
  const ccol = charCol(f);
  const cdP = (f.key === 'ryomen') ? (f.cdPenalty || 0) : 0;
  const kb = (a) => (NETG.on && side === 'p2') ? '' : keyLabelFor(side, a);   // 联机 2P 的键在对面机器上，这里不写
  const skills = [
    { key: kb('q'), raw: 'q', name: miwaSkillName(f, 'q') || ryoSkillName(f, 'q') || csk.q.name, cd: (miwaFreeCut(f, 'q') || f.todoBroSequence) ? 0 : f.cds.q, max: f.cdMax.q + cdP, color: ryoSpaceUp(f) ? '#ff3a2a' : ccol },
    { key: kb('e'), raw: 'e', name: gtSkillName(f, 'e', csk.e.name), cd: f.cds.e, max: f.cdMax.e + cdP, color: ccol },
    {
      key: kb('f'), raw: 'f',
      name: miwaSkillName(f, 'f') || gtSkillName(f, 'f', (f.key === 'yuta' && f.yutaStore.length) ? yutaSpellName(f.yutaStore[0]) : csk.f.name),
      cd: miwaFreeCut(f, 'f') ? 0 : f.cds.f, max: f.cdMax.f + cdP, color: ccol
    },
    {
      key: kb('r'), raw: 'r',
      name: (f.key === 'kashimo' && f.amber > 0) ? '琥珀冲击波'
        : (f.key === 'yuta' && f.trueDomain > 0) ? '纯爱大炮'
          : (csk.r.short || csk.r.name),
      cd: ((f.key === 'yuta' && f.trueDomain > 0)) ? 0 : (uraumeFieldRemaining(f) || f.cds.r),
      max: f.cdMax.r + cdP, color: ccol
    },
    { key: kb('atk'), raw: 'atk', name: miwaSkillName(f, 'atk') || csk.atk.name, cd: f.cds.atk, max: miwaAttackCooldown(f), color: '#dddddd' },
    { key: kb('blink'), raw: 'blink', name: csk.blink.name, cd: f.cds.blink, max: f.cdMax.blink, color: '#8affd8' },
  ];
  let bx = x0;
  for (const sk of skills) {
    const by = y0;
    // 「术式封绝」：术式四格统一锁死，格子里倒着读剩余秒数（普攻 / 瞬移不受影响）
    const sealedHere = jutsuSealedNow(f) &&
      (sk.raw === 'q' || sk.raw === 'e' || sk.raw === 'f' || sk.raw === 'r');
    const sacSealed = !!(f.sacSealed && f.sacSealed[sk.raw]);
    // 怀玉篇：还没学会的术式直接显示「？」
    const hyLocked = HY_DUEL.on && ((HY_DUEL.rules || {}).locked || []).indexOf(sk.raw) >= 0;
    const locked = hyLocked || sealedHere || sacSealed || yutaCannonLocked(f, sk.raw)
      || mahitoSkillLocked(f, sk.raw)
      || mahoragaSkillLocked(f, sk.raw)
      || (f.key === 'higuruma' && sk.raw === 'f' && f.execSword <= 0 && !f.execArmed)
      || (f.key === 'kashimo' && sk.raw === 'f' && !kashiFReady(f))
      || (f.key === 'yuta' && sk.raw === 'f' && !yutaFReady(f));
    ctx.fillStyle = sealedHere ? 'rgba(24,16,40,.82)' : 'rgba(0,0,0,.6)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = locked ? (sealedHere ? 'rgba(206,186,255,.62)' : 'rgba(150,140,120,.6)') : sk.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    // 冷却遮罩先铺、文字后画 —— 原来遮罩压在文字上面，冷却一过半技能名就被涂黑了。
    // 遮罩高度仍代表「还剩多少没恢复」，只是不再吃字。
    const cdH = (!sealedHere && !sacSealed && !hyLocked && sk.cd > 0)
      ? bh * Math.min(1, sk.cd / Math.max(1, sk.max)) : 0;
    if (cdH > 0) {
      ctx.fillStyle = 'rgba(0,0,0,.58)';
      ctx.fillRect(bx, by, bw, cdH);
    }
    ctx.fillStyle = locked ? (sealedHere ? 'rgba(214,198,255,.72)' : 'rgba(180,172,150,.65)') : sk.color;
    ctx.textAlign = 'center';
    if (hyLocked) {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(188,180,158,.72)';
      ctx.font = 'bold 22px "Microsoft YaHei"';
      ctx.fillText('？', bx + bw / 2, by + bh / 2 + 3);
    } else {
      // 怀玉篇：五条的 R 不是领域，是「牵引苍」（涩谷肉鸽里五条悟用真实无量空处）
      const pullSlot = HY_DUEL.on && !HY_DUEL.rogue && f.key === 'gojo' && sk.raw === 'r';
      const label = sealedHere ? '封 绝' : sacSealed ? '已献祭'
        : locked ? '封 禁'
        : pullSlot ? '牵引·苍' : sk.name;
      let fs = label.length > 4 ? 11 : label.length > 2 ? 13 : 15;
      ctx.font = 'bold ' + fs + 'px "Microsoft YaHei"';
      while (fs > 8 && ctx.measureText(label).width > bw - 8) {
        fs -= 1;
        ctx.font = 'bold ' + fs + 'px "Microsoft YaHei"';
      }
      ctx.fillText(label, bx + bw / 2, by + 18);
      // 第二行：封绝 / 冷却倒计时 / 键位。冷却时显示秒数，键位让位（这时候也用不上）。
      const line2 = sealedHere ? (f.jutsuSealed / 60).toFixed(1) + 's'
        : (cdH > 0 ? (sk.cd / 60).toFixed(1) + 's' : sk.key);
      ctx.fillStyle = sealedHere ? 'rgba(216,200,255,.9)'
        : (cdH > 0 ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.7)');
      ctx.font = (sealedHere || cdH > 0) ? 'bold 12px sans-serif' : '11px sans-serif';
      ctx.fillText(line2, bx + bw / 2, by + 34);
    }
    bx += bw + gp;
  }
}

// 阵营指示：头顶的倒三角（我方蓝 / 敌方红），替代重色描边
function bwTriMarker(f, col) {
  if (!f || f.hp <= 0) return;
  const bob = Math.sin(frame * 0.11) * 3;
  const x = f.x;
  const y = f.y - rigTop(f.key) - 15 + bob;
  ctx.save();
  ctx.shadowColor = col;
  ctx.shadowBlur = 12;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 11);
  ctx.lineTo(x + 8, y - 11);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}
function drawBrawlMarkers() {
  if (!brawl()) return;
  if (A && A.hp > 0) { bwTriMarker(A, '#4fb3ff'); bwBurnBar(A); }
  // BOSS 隐身期间连阵营倒三角一起收起来 —— 否则「不可锁定」等于白说，
  // 玩家只要盯着那个红三角就能读出他在哪
  const hideFoe = !!(B && B.tb && B.tb.hide > 0);
  if (B && B.hp > 0 && !hideFoe) { bwTriMarker(B, '#ff4d4d'); bwBurnBar(B); }
}
// 乱斗里贴在角色头顶的灼烧条：比倒三角再高一格，不挡阵营标记
function bwBurnBar(f) {
  if (!f || (f.jogoStacks || 0) <= 0) return;
  drawJogoBurnBar(f.x - 36, f.y - rigTop(f.key) - 40, 72, 4, f);
}
// 敌方乙骨背后的里香（原来完全没有被绘制：drawPlayer 只管 A 侧）
// 用 B 自己的状态机 rikaAnimB，锚点按 B 的位置换算；脚下一圈淡红光标明阵营。
function drawBrawlRika(f) {
  if (!f || f.hp <= 0 || f.key !== 'yuta') return;
  const ra = rikaAnimB;
  if (!ra.st) return;
  const ax = rikaAnchorXOf(f), ay = rikaAnchorYOf(f);
  ctx.save();
  const g0 = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, 76);
  g0.addColorStop(0, 'rgba(255,70,70,.16)');
  g0.addColorStop(1, 'rgba(255,70,70,0)');
  ctx.fillStyle = g0;
  ctx.beginPath(); ctx.ellipse(f.x, f.y, 62, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawRika(ax, ay, RIKA_SCALE, ra.st, f);
}
// AI 侧的角色专属特效（鹿紫云「穿雷」残留电流 / 残影、乙骨的咒言与定身）
// 走「敌方车道 + 敌方上下文」，画在人物之前（地面层），不会盖住玩家
function drawBrawlFoeFx() {
  const f = B;
  if (!f || f.hp <= 0) return;
  drawBrawlRika(f);
  withFoeLane(() => withCast({ caster: f, target: A }, () => {
    drawKashiGhosts();
    drawKashiTrails();
    drawYutaFx();
  }));
}
// 被动指示条：挂在各自血条下面（无下限 / 黑闪 / 赌运 / 处刑剑 / 天逆鉾 / 储术 / 罪证 / 电荷 / 流血）
// 起始高度可调：幻兽琥珀会占掉紧贴血条的那一整行（见 bwAmberRow）
let BW_GAUGE_TOP = 100;
function bwGaugeLabel(align, label, y) {
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 10px "Microsoft YaHei"';
  ctx.textAlign = (align === 'left') ? 'left' : 'right';
  ctx.fillStyle = 'rgba(255,255,255,.60)';
  ctx.fillText(label, (align === 'left') ? 18 : W - 18, y);
}
function bwGaugeBar(align, row, label, frac, col, txt) {
  const y = BW_GAUGE_TOP + row * 11, w = 92, h = 5;
  const bx = (align === 'left') ? 60 : W - 60 - w;
  ctx.save();
  bwGaugeLabel(align, label, y);
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  bwRR(bx, y - h / 2, w, h, 2.5); ctx.fill();
  ctx.fillStyle = col;
  bwRR(bx, y - h / 2, Math.max(0.1, w * clamp(frac, 0, 1)), h, 2.5); ctx.fill();
  if (txt) {
    ctx.textAlign = (align === 'left') ? 'left' : 'right';
    ctx.font = 'bold 10px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(255,255,255,.78)';
    ctx.fillText(txt, (align === 'left') ? bx + w + 5 : bx - 5, y);
  }
  ctx.restore();
}
function bwGaugeSeg(align, row, label, cur, max, col) {
  const y = BW_GAUGE_TOP + row * 11, w = 92, gap = 2;
  const n = Math.max(1, max | 0);
  const seg = (w - gap * (n - 1)) / n;
  const bx = (align === 'left') ? 60 : W - 60 - w;
  ctx.save();
  bwGaugeLabel(align, label, y);
  for (let i = 0; i < n; i++) {
    const x = (align === 'left') ? bx + i * (seg + gap) : bx + w - seg - i * (seg + gap);
    ctx.fillStyle = i < cur ? col : 'rgba(255,255,255,.14)';
    ctx.fillRect(x, y - 3, seg, 6);
  }
  ctx.restore();
}
function drawBrawlGauges(f, align, top) {
  if (!f) return;
  BW_GAUGE_TOP = top || 100;
  let row = 0;
  const timer = playerDomainTimer(f);
  if (timer) bwGaugeBar(align, row++, timer.name, 0, timer.color, Math.ceil(timer.remaining / 60) + 's');
  const k = f.key;
  if(k==='choso'){
    const blood=chosoBloodGauge(f);
    bwGaugeBar(align,row++,'血液',blood.progress,blood.color,blood.label);
  } else if (k === 'yuki') {
    const ward = yukiWardGauge(f);
    bwGaugeBar(align, row++, '凰轮庇护', ward.progress, ward.color, ward.label);
  } else if (k === 'naoya') {
    const ward = naoyaWardGauge(f);
    bwGaugeBar(align, row++, '投射咒法', ward.progress, ward.color, ward.label);
  } else if (k === 'gojo') {
    bwGaugeSeg(align, row++, '无下限', f.limitless, f.limitlessMax || 8, '#b06cff');
  } else if (k === 'yuji') {
    const inField = f.field > 0;
    bwGaugeBar(align, row++, '黑闪', f.bfChance / 0.6,
      inField ? '#ffd0d0' : '#ff9a9a',
      Math.round(f.bfChance * 100) + '%' + (inField && YR.owner === f ? ' · 判定中' : ''));
  } else if (k === 'hakari') {
    if (f.jackpot > 0) bwGaugeBar(align, row++, '大奖', Math.min(1, f.jackpot / JP_DUR), '#5aff9a', (f.jackpot / 60).toFixed(0) + 's');
    else bwGaugeBar(align, row++, '赌运', (f.luck || 0) / 0.5, '#ffe27a', Math.round((f.luck || 0) * 100) + '%');
  } else if (k === 'kashimo') {
    // 幻兽琥珀 / 肉体崩溃都在生命栏下方单独占一行（bwAmberRow），这里不再重复
  } else if (k === 'yuta') {
    bwGaugeBar(align, row++, '储术', f.yutaStore.length / 3, '#a8d8ff',
      f.yutaStore.length ? yutaSpellName(f.yutaStore[0]) : '空');
    if (f.shieldReady) bwGaugeBar(align, row++, '庇护', 1, '#dfefff', '就绪');
    else if (f.shieldCd > 0) bwGaugeBar(align, row++, '庇护', 1 - f.shieldCd / YUTA_SHIELD_CD, '#6f8fa8', (f.shieldCd / 60).toFixed(1) + 's');
  } else if (k === 'higuruma') {
    if (f.execSword > 0) bwGaugeBar(align, row++, '处刑剑', f.execSword / (brawl() ? BRAWL_EXEC_SWORD_DUR : EXEC_SWORD_DUR), '#ffd76a', (f.execSword / 60).toFixed(1) + 's');
    else if (f.execArmed) bwGaugeBar(align, row++, '处刑剑', 1, '#ffd76a', '已备');
  } else if (k === 'mahito') {
    // 乱斗里人类不再从天上掉下来（改成每 3 秒自动补一格储备），场上已经没有能数的人了 ——
    // 储备必须常驻写在血条下面，否则玩家完全看不到还剩几格。
    const st = f.mahitoStock | 0, cap = MAHITO.stockMax;
    bwGaugeBar(align, row++, '改造人', st / cap, st >= cap ? '#8ff0d8' : '#6fd8d0',
      st + ' / ' + cap + (st >= cap ? ' · 满' : ''));
  } else if (k === 'toji') {
    if (f.spear > 0) bwGaugeBar(align, row++, '天逆鉾', f.spear / 600, '#e8e8e8', (f.spear / 60).toFixed(1) + 's');
  }
  // 被对方叠在自己身上的层数（乱斗：30 层即死刑线）
  if (f.crime > 0) bwGaugeBar(align, row++, '罪证', f.crime / (brawl() ? BRAWL_CRIME_MAX : CRIME_MAX), '#ffd76a', Math.round(f.crime) + ' 层');
  if (f.chargeMark > 0) bwGaugeBar(align, row++, '电荷', f.chargeMark / CHARGE_MAX, CHARGE_COL, Math.round(f.chargeMark) + ' 层');
  if (f.jogoStacks > 0) bwGaugeBar(align, row++, '灼烧', f.jogoStacks / JOGO.burnMax, '#ff7a3a',
    Math.round(f.jogoStacks) + ' 层 · ' + Math.max(0, Math.round((f.jogoBurnT || 0) / 60)) + 's');
  if (f.bleedTicks > 0) bwGaugeBar(align, row++, '流血', f.bleedTicks / YUTA_BLEED_TICKS, '#ff5a6a', '');
}
// 幻兽琥珀：紧贴生命栏下面单独占一整行 —— 这是「时间到了就死」的状态，
// 只在被动细条里混着一条很容易被忽略；AI 侧尤其要看得到（双方都画）。
// 返回 true 表示占用了这一行，后面的被动条整体往下让 18px。
function bwAmberRow(f, align) {
  if (!f || f.key !== 'kashimo') return false;
  const pending = !!f.amberPendingDeath;                 // 倒计时已归零、冲击波还在放
  const active = f.amber > 0 || pending;
  const collapse = !active && f.collapse > 0;
  if (!active && !collapse) return false;
  const w = 300, h = 12, y = 98;
  const bx = (align === 'left') ? 18 : W - 18 - w;
  const leftFrames = pending ? 0 : (active ? f.amber : f.collapse);
  const maxFrames = active ? Math.max(1, f.amberMax || AMBER_DUR)
    : Math.max(1, BRAWL_RULES.kashimoCollapseSecs * 60);
  const urgent = collapse || pending || (active && f.amber <= AMBER_WARN);
  const col = collapse ? '#ff8a8a' : (urgent ? '#ff6a8a' : '#c8a0ff');
  ctx.save();
  ctx.textBaseline = 'middle';
  // 轨道（加一圈淡描边，让「还剩多少」的整条范围看得见）
  ctx.fillStyle = 'rgba(0,0,0,.66)';
  bwRR(bx, y, w, h, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(200,160,255,.28)'; ctx.lineWidth = 1;
  bwRR(bx + .5, y + .5, w - 1, h - 1, 5); ctx.stroke();
  // 剩余量（左侧向右、右侧向左，与血条同向）
  const fw = Math.max(1.5, w * clamp(leftFrames / maxFrames, 0, 1));
  const fx = (align === 'left') ? bx : bx + w - fw;
  ctx.fillStyle = col;
  bwRR(fx, y, fw, h, 5); ctx.fill();
  // 最后 5 秒：底色一跳一跳地闪白，和背景的大数字节奏一致
  if (urgent && Math.sin(frame * 0.42) > 0.35) {
    ctx.globalAlpha = .3; ctx.fillStyle = '#ffffff';
    bwRR(fx, y, fw, h, 5); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 文字居中写在条里（两侧完全一致的读法）：状态名 + 剩余秒数
  const label = collapse ? '肉体崩溃 · 力竭'
    : pending ? '幻兽琥珀 · 冲击波释放中'
      : '幻兽琥珀 · 咒力风暴';
  const txt = label + '　' + (leftFrames / 60).toFixed(1) + 's';
  ctx.font = 'bold 10px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 3;
  ctx.fillStyle = urgent ? '#ffe6ea' : '#f6eeff';
  ctx.fillText(txt, bx + w / 2, y + h / 2 + .5);
  ctx.shadowBlur = 0;
  ctx.restore();
  return true;
}
// 阵营色（C13）：AI 侧只留一层很淡的红 + 头顶红色倒三角，不用重色蒙版 ——
// 否则认不出角色本体（原版配色也是角色的一部分）。
// 做法：先把人物画进一张离屏画布，用 source-atop 只在人物像素上刷一层淡红，
// 再整张贴回主画布（drawImage 会跟着当前变换走，镜头推近也没问题）。
let FOE_CV = null, FOE_CX = null;
const FOE_BOX = { w: 190, h: 190, foot: 0.78 };
// BOSS 甚尔：模型放大一圈，并且**完全去掉泛红**（贴图本体就是角色配色，不该被阵营色污染）。
// 放大后 190 的离屏框装不下，单独给一个更大的框，脚底锚点保持不变。
const FOE_BOX_BOSS = { w: 248, h: 248, foot: 0.78 };
const FOE_BOX_TOJI = { w: 300, h: 320, foot: 0.80 };
const FOE_BOX_TOJI_BOSS = { w: 360, h: 390, foot: 0.80 };
function drawBrawlFoe() {
  const f = B;
  if (!f || f.hp <= 0 || f.rogueHidden) return;
  if (f.tb && f.tb.hide > 0) return;      // 暴君隐身 / 突进途中：整个人都不画
  // 伏黑惠「潜影」：B 侧同样只画地上的影子池，不画人形（与 A 侧 drawPlayer 一致）
  if (f.mgShadow > 0) { drawMgShadowPool(f); return; }
  const x = f.x, y = f.y;
  if (f.key === 'naoya') drawNaoyaFx(ctx, f, x, y, 1);
  const skinModel = characterSkinField(matchCharacterSkin(f.key, 'B'), 'model');
  const key = skinModel || (RIG.CHARS[f.key] ? f.key : 'gojo');
  const boss = !!f.tb;                                   // 「天与暴君」BOSS 形态
  const gs = (RIG.CHARS[key].gameScale || RIG_SCALE) * hySprScale() * (boss ? TBOSS.sprK : 1);
  const box = key === 'toji' ? (boss ? FOE_BOX_TOJI_BOSS : FOE_BOX_TOJI) : (boss ? FOE_BOX_BOSS : FOE_BOX);
  // 地面红光（很淡，代替人物自带的影子）—— BOSS 形态不用红色
  ctx.save();
  if (boss) {
    const gb = ctx.createRadialGradient(x, y, 2, x, y, 70);
    gb.addColorStop(0, 'rgba(10,10,16,.55)');
    gb.addColorStop(1, 'rgba(10,10,16,0)');
    ctx.fillStyle = gb;
    ctx.beginPath(); ctx.ellipse(x, y, 62, 16, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const g0 = ctx.createRadialGradient(x, y, 2, x, y, 64);
    g0.addColorStop(0, 'rgba(255,60,60,.17)');
    g0.addColorStop(1, 'rgba(255,60,60,0)');
    ctx.fillStyle = g0;
    ctx.beginPath(); ctx.ellipse(x, y, 54, 14, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // 姿势只推进一次，离屏里重复绘制不会让动画加速
  const basePose = sampledPose(f);
  const pose = key==='gojoCat' && !uraumeFallFrozen(f) && !naoyaFrozen(f) && !miwaLateCutActive(f) && !f.todoDuelSwing
    ? catBattlePose(f) : basePose;
  pose.chosoBlood = f.chosoSurge > 0 ? .22+.43*(f.chosoLife||0)/300 : 0;
  pose.noShadow = true;
  const s = (cv.width / W) || SCALE || 1;
  const bw = Math.max(2, Math.ceil(box.w * s)), bh = Math.max(2, Math.ceil(box.h * s));
  if (ctx.device) {
    ctx.save();
    ctx.globalAlpha*=naoyaWardBodyAlpha(f);
    GameRender.SkeletonRenderer.opponent(ctx,'FOE',box,s,key,pose,(f.facing||1)*gs,gs,x,y,!boss,RIG.draw);
    ctx.restore();
  } else {
    if (!FOE_CV) { FOE_CV = document.createElement('canvas'); FOE_CX = FOE_CV.getContext('2d'); }
    if (FOE_CV.width !== bw || FOE_CV.height !== bh) { FOE_CV.width = bw; FOE_CV.height = bh; }
    const b = FOE_CX;
    const paint = () => {
      b.save();
      b.translate(box.w / 2, box.h * box.foot);
      b.scale((f.facing || 1) * gs, gs);
      RIG.draw(b, key, null, pose);
      b.restore();
    };
    b.setTransform(s, 0, 0, s, 0, 0);
    b.globalCompositeOperation = 'source-over';
    b.globalAlpha = 1;
    b.clearRect(0, 0, box.w, box.h);
    // 本体
    paint();
    if (!boss) {
      // 很淡的红蒙版：只作用在人物像素上
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.globalCompositeOperation = 'source-atop';
      b.fillStyle = 'rgba(255,52,52,0.14)';
      b.fillRect(0, 0, bw, bh);
      b.globalCompositeOperation = 'source-over';
    }
    // 贴回主画布（BOSS 隐身 / 突进期间整个人都不画）
    ctx.save();
    ctx.globalAlpha *= naoyaWardBodyAlpha(f);
    if (!boss) { ctx.shadowColor='rgba(255,64,64,.7)'; ctx.shadowBlur=8; }
    ctx.drawImage(FOE_CV, 0, 0, bw, bh,
      x - box.w / 2, y - box.h * box.foot, box.w, box.h);
    ctx.restore();
  }
  if (boss) drawBossAuraRing(x, y, hySprScale() * 1.23);
  delete pose.noShadow;
  // 状态特效
  if (f.key === 'kashimo' && f.amber > 0) drawAmberFlames(x, y);
  if (f.charging > 0) withCast({ caster: f, target: A }, () => drawCharging(x, y, f));
  if (f.paralyze > 0) drawParalyzeFx(f, f.paralyze);
  if (f.stun > 0) drawStunFx(f, f.stun);
  if (f.bind > 0 || f.kotodamaLock > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,220,120,.9)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x, y - f.h / 2, 26 + i * 9, frame * 0.08 + i, frame * 0.08 + i + 2.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  drawHiguSmashWindup(f, x, y);
  // 头顶状态字
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  let tagY = y - f.h - 14;
  const tags = [];
  if (f.bind > 0) tags.push('束缚');
  if (f.kotodamaLock > 0) tags.push('定身');
  if (f.paralyze > 0) tags.push('麻痹');
  if (f.stun > 0) tags.push(miwaLateCutActive(f) ? '迟断' : '硬直');
  if (f.redPin > 0) tags.push('斥力压制');
  if (jutsuSealedNow(f)) tags.push('术式封绝');
  if (f.skillSeal > 0) tags.push('术式没收');
  if (beamOf(f, 'amber')) tags.push(beamClashing(f) ? '对波' : '冲击波');
  if (f.collapse > 0) tags.push('力竭');
  if (tags.length) {
    ctx.fillStyle = 'rgba(255,220,140,.92)';
    ctx.fillText(tags.join(' · '), x, tagY);
  }
  ctx.restore();
  bwLaserWarn(f);          // 激光蓄力 / 释放的头顶文字预警
}
// 敌方激光的头顶预警横幅。原来 AI 蓄力只有聚气光效，玩家很难判断「他要放什么、还有多久」，
// 而这两种激光都是能一发带走半条血的东西，所以给个明确的文字预警。
const BW_LASER_TAG = {
  kashimo: { name: '幻兽琥珀 · 冲击波', col: '#c07aff' },
  yuta: { name: '纯 爱 大 炮', col: '#a8d8ff' },
  geto: { name: '极之番 · 漩 涡', col: '#b49cff' },
};
function bwLaserWarn(f) {
  if (!f || f.hp <= 0) return;
  const cfg = BW_LASER_TAG[f.key];
  if (!cfg) return;
  const beamKind = f.key === 'kashimo' ? 'amber' : (f.key === 'geto' ? 'geto' : 'purity');
  const beam = beamOf(f, beamKind);
  const charging = f.charging > 0 && f.chargeSkill === 'r';
  // 鹿紫云：琥珀只剩 1.5 秒时 AI 必定开炮 —— 提前把预警挂出来，给玩家留反应时间
  // （A 侧是玩家自己，什么时候按由他决定，不替玩家「预告」）
  const aboutTo = f !== A && f.key === 'kashimo' && !beam && !charging
    && f.amber > 0 && f.amber <= (BW_FIN_AMBER + 30);
  // 后撤期（还没走到「即将释放」）：也挂一条横幅，说明它为什么突然冲向场地边缘
  const retreat = !beam && !charging && !aboutTo && f !== A && brawlBeamPrep(f);
  if (!beam && !charging && !aboutTo && !retreat) return;
  const urgent = (charging && f.charging <= 24) || (aboutTo && f.amber <= 30) || !!beam;
  const label = beam ? (beamClashing(f) ? '⚡ 对 波' : '⚡ 激 光 释 放 中')
    : charging ? '⚠ ' + cfg.name + ' · 蓄 力 中'
      : retreat ? '◇ 拉 开 距 离 · 蓄 势'
        : '⚠ ' + cfg.name + ' · 即 将 释 放';
  // 最后半秒快闪（0.15 秒一个亮/暗循环），其余常亮；后撤期压暗，读作提示而非警告
  const dim = charging && f.charging <= 14 && (frame % 18 < 9);
  const alpha = retreat ? 0.74 : (dim ? 0.32 : 1);
  const x = f.x;
  // 乙骨头顶还有里香（约 210px 高），横幅要抬到她的头饰之上，否则会挡住她的脸
  const cy = f.y - f.h - (f.key === 'yuta' ? 108 : 48);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Microsoft YaHei"';
  const tw = Math.max(ctx.measureText(label).width, 168);
  const bw = tw + 28, bh = 27;
  const bx = clamp(x - bw / 2, 6, W - 6 - bw);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10,5,20,.82)';
  bwRR(bx, cy - bh / 2, bw, bh, 7); ctx.fill();
  ctx.strokeStyle = urgent ? '#ff5a5a' : cfg.col;
  ctx.lineWidth = urgent ? 2.2 : 1.6;
  bwRR(bx, cy - bh / 2, bw, bh, 7); ctx.stroke();
  // 横幅下端的小三角，指向角色本体
  ctx.fillStyle = urgent ? '#ff5a5a' : cfg.col;
  ctx.beginPath();
  ctx.moveTo(x - 6, cy + bh / 2 - 0.5);
  ctx.lineTo(x + 6, cy + bh / 2 - 0.5);
  ctx.lineTo(x, cy + bh / 2 + 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = urgent ? '#ffdede' : cfg.col;
  ctx.fillText(label, bx + bw / 2, cy + (charging ? -3 : 0));
  // 蓄力进度：贴在横幅底部
  if (charging) {
    const p = clamp(1 - f.charging / Math.max(1, f.chargeMax || 1), 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fillRect(bx + 9, cy + bh / 2 - 6, bw - 18, 3);
    ctx.fillStyle = urgent ? '#ff6a6a' : cfg.col;
    ctx.fillRect(bx + 9, cy + bh / 2 - 6, (bw - 18) * p, 3);
  }
  ctx.restore();
}

function drawBrawlHyMapTo(targetCtx, mapId, tSec, useCache) {
  const HM = window.HuaiyuMaps;
  const map = brawlHyMapObj(mapId);
  if (!HM || !map) return false;
  const camX = (HM.HY.W - W) / 2;       // 1440 -> 960，左右各裁 240，取正中段
  const oy = GROUND - HM.HY.GROUND;     // 470 - 740 = -270，地面线严丝合缝对齐 GROUND，底边对齐 H
  targetCtx.save();
  targetCtx.fillStyle = '#08070c';
  targetCtx.fillRect(0, 0, W, H);
  targetCtx.translate(0, oy);
  HM.drawScene(targetCtx, map, { x: camX, y: 0 }, tSec, { w: W, h: HM.HY.H, cacheStatic: !!useCache });
  targetCtx.restore();
  return true;
}
function drawBrawlHyMap(mapId) {
  if (!drawBrawlHyMapTo(ctx, mapId, frame / 60, true)) return false;
  // 亮色怀玉地图在 HUD 顶栏加一层柔和压暗渐层，保证白色血条字、计时器与队伍名清晰可读
  const topA = mapId === 'bousei-2' ? 0.48 : 0.24;
  const g = ctx.createLinearGradient(0, 0, 0, 126);
  g.addColorStop(0, 'rgba(12,10,22,' + topA + ')');
  g.addColorStop(0.68, 'rgba(12,10,22,' + (topA * 0.45) + ')');
  g.addColorStop(1, 'rgba(12,10,22,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 126);
  return true;
}

// =============== 通用小工具 ===============

function drawBrawlClashUI() {
  const c = clash;
  if (!c) return;
  if (c.wheel) { drawBrawlClashWheel(); return; }   // 本地双人：转盘判定
  const leftF = (c.side === 'A') ? A : B;
  const rightF = (c.side === 'A') ? B : A;
  const lcol = DOMAIN_CLASH[leftF.key] ? DOMAIN_CLASH[leftF.key].color : '#9fd8ff';
  const rcol = DOMAIN_CLASH[rightF.key] ? DOMAIN_CLASH[rightF.key].color : '#ff5a3a';
  const cx = W / 2;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4,3,9,0.5)';
  ctx.fillRect(0, 0, W, H);
  const gl = ctx.createLinearGradient(0, 0, cx, 0);
  gl.addColorStop(0, hexA(lcol, 0.42)); gl.addColorStop(1, hexA(lcol, 0));
  ctx.fillStyle = gl; ctx.fillRect(0, 0, cx, H);
  const gr = ctx.createLinearGradient(W, 0, cx, 0);
  gr.addColorStop(0, hexA(rcol, 0.42)); gr.addColorStop(1, hexA(rcol, 0));
  ctx.fillStyle = gr; ctx.fillRect(cx, 0, W - cx, H);
  if (!c.resolved || c.shatter < 30) {
    const bx = 150, bw = W - 300, by = H / 2 - 22, bh = 38;
    // 接缝位置：val 恒表示「我方占优程度」，按 side 换算成画面上的左右
    const k = (c.side === 'A') ? c.val / 100 : 1 - c.val / 100;
    const seam = bx + bw * k;
    const fade = c.resolved ? clamp(1 - c.shatter / 30, 0, 1) : 1;
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 5, by - 5, bw + 10, bh + 10);
    ctx.fillStyle = lcol; ctx.fillRect(bx, by, Math.max(0, seam - bx), bh);
    ctx.fillStyle = rcol; ctx.fillRect(seam, by, Math.max(0, bx + bw - seam), bh);
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 16 + 10 * c.pulse;
    ctx.beginPath();
    for (let y = by - 12; y <= by + bh + 12; y += 7) ctx.lineTo(seam + rand(-3, 3), y);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.font = 'bold 18px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    ctx.fillStyle = lcol;
    ctx.fillText(CHARS[leftF.key].name + ' · ' + (DOMAIN_CLASH[leftF.key] ? DOMAIN_CLASH[leftF.key].name : ''), bx, by - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = rcol;
    ctx.fillText(CHARS[rightF.key].name + ' · ' + (DOMAIN_CLASH[rightF.key] ? DOMAIN_CLASH[rightF.key].name : '无领域'), bx + bw, by - 22);
    ctx.textAlign = 'center';
    // 标题与说明交给「公告」去显示（避免和 HUD 的计时器 / 公告叠字）
    const tr = clamp(1 - c.t / CLASH_DUR, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(cx - 200, by - 52, 400, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 200, by - 52, 400 * tr, 6);
    ctx.font = 'bold 22px "Microsoft YaHei"';
    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(frame * 0.16));
    ctx.fillStyle = hexA('#ffffff', pulse);
    ctx.fillText(settings.simpleClash
      ? ('长按压制！　按住 ' + keyLabel('blink') + '（手机长按屏幕）')
      : ('连点压制！　' + keyLabel('blink') + ' / 领域展开'), cx, by + bh + 46);
  }
  ctx.restore();
}
// —— 本地双人 · 领域对抗轮盘 ——
// 一个圆盘切成两半：上半 1P、下半 2P，各用自己的角色色，扇区里写角色名。
// 顶部指针不动、盘在转（逆时针 4 圈 + 停位角），停下时指针指着谁就是谁。
// 名字的「位置」跟着扇区绕圈、但字始终正立 —— 所以停下时胜者的名字正好在正上方、
// 不会出现倒着念的情况。
function drawBrawlClashWheel(scene) {
  const c = clash, w = c.wheel;
  const cx = W / 2, cy = H / 2 + 4, R = 138;
  const c1 = charCol(A);
  let c2 = charCol(B);
  // 两个人选了同一个角色（代表色一样）：2P 强制换红，否则两半根本分不出来
  if (c2.toLowerCase() === c1.toLowerCase()) c2 = '#ff6a6a';
  const done = !!c.resolved;
  const fade = done ? clamp(1 - c.shatter / (w.close ? 46 : 26), 0, 1) : 1;
  if (fade <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textBaseline = 'middle';

  // ① 压暗 + 两侧角色色渗透
  if (!scene) {
    ctx.fillStyle = 'rgba(4,3,9,0.62)';
    ctx.fillRect(0, 0, W, H);
    const gl = ctx.createLinearGradient(0, 0, cx, 0);
    gl.addColorStop(0, hexA(c1, 0.30)); gl.addColorStop(1, hexA(c1, 0));
    ctx.fillStyle = gl; ctx.fillRect(0, 0, cx, H);
    const gr = ctx.createLinearGradient(W, 0, cx, 0);
    gr.addColorStop(0, hexA(c2, 0.30)); gr.addColorStop(1, hexA(c2, 0));
    ctx.fillStyle = gr; ctx.fillRect(cx, 0, W - cx, H);
  }
  const halo = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 1.6);
  halo.addColorStop(0, 'rgba(255,255,255,.10)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.6, 0, Math.PI * 2); ctx.fill();

  // ② 盘体（跟着 w.rot 转）：上半 1P、下半 2P
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(w.rot);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -Math.PI, 0); ctx.closePath();
  ctx.fillStyle = hexA(c1, 0.84); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, Math.PI); ctx.closePath();
  ctx.fillStyle = hexA(c2, 0.84); ctx.fill();
  // 放射纹：转起来才有速度感
  ctx.strokeStyle = 'rgba(255,255,255,.13)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * R * 0.32, Math.sin(a) * R * 0.32);
    ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    ctx.stroke();
  }
  // 分界线（上下两半之间那条直径）
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.stroke();
  ctx.restore();

  // ③ 外圈
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R - 7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 2; ctx.stroke();

  // ④ 扇区里的名字：位置绕圈、字始终正立
  const rMid = R * 0.58;
  const drawName = (ang, tag, f) => {
    const nx = cx + Math.cos(ang) * rMid;
    const ny = cy + Math.sin(ang) * rMid;
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.strokeText(tag, nx, ny - 16);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText(tag, nx, ny - 16);
    ctx.font = 'bold 21px "Microsoft YaHei"';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    ctx.strokeText(matchDisplayName(f.key, f === B ? 'B' : 'A'), nx, ny + 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(matchDisplayName(f.key, f === B ? 'B' : 'A'), nx, ny + 8);
  };
  // 1P 扇区中点本地角 -π/2，2P 扇区中点 π/2；转多少，名字就转到多少
  drawName(-Math.PI / 2 + w.rot, '1P', A);
  drawName(Math.PI / 2 + w.rot, '2P', B);

  // ⑤ 中心轴
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,6,14,.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "Microsoft YaHei"';
  ctx.fillStyle = done ? '#ffd76a' : 'rgba(255,255,255,.8)';
  ctx.fillText(done ? (w.win ? '1P' : '2P') : 'VS', cx, cy + 1);

  // ⑥ 12 点的指针（不转）
  ctx.save();
  ctx.translate(cx, cy - R - 2);
  ctx.beginPath();
  ctx.moveTo(-15, -24); ctx.lineTo(15, -24); ctx.lineTo(0, 10); ctx.closePath();
  ctx.fillStyle = '#ffd76a';
  ctx.shadowColor = 'rgba(255,215,106,.9)';
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();

  // ⑦ 停住的一瞬：胜者那边一圈白光往外扩
  if (done && c.shatter < 14) {
    const k = c.shatter / 14;
    ctx.globalAlpha = fade * (1 - k);
    ctx.beginPath(); ctx.arc(cx, cy, R * (0.25 + k * 0.95), 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8 * (1 - k) + 1;
    ctx.stroke();
    ctx.globalAlpha = fade;
  }

  // ⑧ 底部说明（标题交给报幕那张大字，画布上再写一行会压到血条）
  ctx.textAlign = 'center';
  // 转动中就一句话：等它停；贴线停下才多一句「险胜」（结果藏在动画里，不提前剧透）
  if (done && w.close) {
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillStyle = '#ffe27a';
    ctx.shadowColor = 'rgba(255,215,106,.95)';
    ctx.shadowBlur = 18;
    ctx.fillText('险 胜 · 只 差 一 线', cx, cy + R + 40);
    ctx.shadowBlur = 0;
  } else {
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(255,215,106,.82)';
    ctx.fillText(done ? (w.win ? '1P 压住了 —— 2P 的结界碎裂' : '2P 压住了 —— 1P 的结界碎裂')
      : '等 它 停 下 来', cx, cy + R + 40);
  }
  ctx.restore();
}
