function drawBattleFloaters(){
  for (const f of floaters) {
    const fadeStart = f.hold ? f.hold : 0;
    const fadeLen = f.hold ? (f.fade || 40) : 50;
    const a = f.t <= fadeStart ? 1 : Math.max(0, 1 - (f.t - fadeStart) / fadeLen);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.font = 'bold ' + f.size + 'px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    // 人物台词（带 hold 的）压一块极简底板：浅色背景（高专结界的石板路、雪地）上
    // 只靠描边是读不出来的。方角 + 1px 亮边，和人物 / HUD 是同一套矩形语言。
    // 伤害数字不加底板（一屏十几个会糊成一片）。
    if (f.hold) {
      const tw = ctx.measureText(f.text).width;
      const px = f.x - tw / 2 - 12, pw = tw + 24;
      const py = f.y - f.size - 2, ph = f.size + 14;
      ctx.save();
      ctx.globalAlpha = a * 0.78;
      ctx.fillStyle = '#05070d';
      ctx.fillRect(px, py, pw, ph);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = f.color;
      ctx.fillRect(px, py + ph - 1.5, pw, 1.5);
      ctx.globalAlpha = a * 0.30;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      ctx.restore();
      ctx.globalAlpha = a;
      ctx.font = 'bold ' + f.size + 'px "Microsoft YaHei", sans-serif';
    }
    ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// 被真人「无为转变」缝掉的生命上限：血条上留一段灰色缺口 + 缝合线
// 这段灰条不会再被任何回复填回（真正的上限已经降低，这里只是如实展示）
function drawBlackFlashHp(actor, x, y, filledWidth, height, fromRight = false) {
  const recovered = Math.min(Math.max(0, actor.hp), actor.bfRecoveredHp || 0);
  if (recovered <= 0) return;
  const width = filledWidth * recovered / actor.hp;
  const left = fromRight ? x : x + filledWidth - width;
  ctx.save();
  const base = ctx.createLinearGradient(left, y, left, y + height);
  base.addColorStop(0, '#69404d');
  base.addColorStop(.45, '#392530');
  base.addColorStop(1, '#51303d');
  ctx.fillStyle = base;
  ctx.fillRect(left, y, width, height);
  ctx.beginPath();
  ctx.rect(left, y, width, height);
  ctx.clip();
  ctx.shadowColor = '#ff143e';
  ctx.shadowBlur = 7;
  // 用帧号生成电弧，避免 HUD 绘制改变战斗随机序列。
  const sparkNoise = seed => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const elapsed = frame * (1000 / 60) * .25;
  const cycle = Math.floor(elapsed / 145);
  const phase = (elapsed % 145) / 145;
  const flicker = phase < .21 ? 1 : phase < .36 ? .25 : phase < .54 ? .8 : .12;
  const seed = cycle * 31 + 71;
  const scale = height / 39;
  for (let i = 0; i < 3; i++) {
    const start = left + width * (.08 + .84 * sparkNoise(seed + i * 5));
    const end = Math.max(left, Math.min(left + width, start + (sparkNoise(seed + i + 13) - .5) * 40 * scale));
    const brightness = flicker * (i === cycle % 3 ? 1 : .38);
    const points = [[start, y]];
    for (let point = 1; point < 5; point++) {
      const progress = point / 5;
      const jag = (sparkNoise(seed + i + point * 7) - .5) * 23 * scale;
      points.push([start + (end - start) * progress + jag, y + height * progress]);
    }
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let point = 1; point < points.length; point++) ctx.lineTo(...points[point]);
    ctx.lineTo(end, y + height);
    const [branchX, branchY] = points[1 + Math.floor(sparkNoise(seed + i + 24) * 4)];
    const branchDir = sparkNoise(seed + i + 34) < .5 ? -1 : 1;
    ctx.moveTo(branchX, branchY);
    ctx.lineTo(branchX + branchDir * 8 * scale, branchY + 5 * scale);
    ctx.lineTo(branchX + branchDir * 17 * scale, branchY + 12 * scale);
    ctx.strokeStyle = 'rgba(255,36,66,' + brightness + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,198,' + brightness * .78 + ')';
    ctx.lineWidth = .8;
    ctx.stroke();
  }
  ctx.restore();
}
function drawHpCapScar(x, y, w, h) {
  if (w <= 0.8) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = 'rgba(158,156,166,.66)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(88,86,96,.45)';
  ctx.fillRect(x, y, w, h * 0.42);
  const my = y + h * 0.5;
  ctx.strokeStyle = '#241c21'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 2, my); ctx.lineTo(x + w - 3, my); ctx.stroke();
  for (let sx = x + 8; sx < x + w - 4; sx += 9) {
    ctx.beginPath(); ctx.moveTo(sx - 3.2, my - 5); ctx.lineTo(sx + 3.2, my + 5); ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(36,28,33,.95)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 1, y + 1.5); ctx.lineTo(x + 1, y + h - 1.5); ctx.stroke();
  ctx.restore();
}
function chosoBloodGauge(actor) {
  const blood=actor.chosoLife||0;
  const label=Math.floor(blood)+' / '+CHOSO_BLOOD_CAP+
    (actor.chosoSurge>0?' · 赫鳞跃动 '+Math.ceil(actor.chosoSurge/60)+'s':'');
  return {progress:blood/CHOSO_BLOOD_CAP,color:'#ff7189',label};
}
function yukiWardGauge(actor) {
  const remaining = Math.max(0, (actor.yukiShieldAt || 0) - frame);
  const active = Math.max(0, (actor.yukiShieldInvulnUntil || 0) - frame);
  return {
    progress: 1 - clamp(remaining / YUKI_SHIELD_RECHARGE, 0, 1),
    color: active || !remaining ? '#ffe2a7' : '#d3a66b',
    label: active ? '无敌 ' + (Math.ceil(active / 6) / 10).toFixed(1) + ' 秒' :
      remaining ? '充能 ' + (Math.ceil(remaining / 6) / 10).toFixed(1) + ' 秒' : '已就绪',
  };
}
function naoyaWardGauge(actor) {
  const remaining = Math.max(0, (actor.naoyaWardReady || 0) - frame);
  const active = frame < (actor.naoyaWardUntil || 0);
  return {
    progress: 1 - clamp(remaining / naoyaWardRechargeFrames(), 0, 1),
    color: remaining && !active ? '#a78bd8' : '#ead6ff',
    label: active ? (remaining ? (naoyaWardSlowsCooldown(actor) ? '无敌 · 冷却减缓' : '无敌 · 免控') : '无敌 · 护盾已就绪') :
      remaining ? '充能 ' + (Math.ceil(remaining / 6) / 10).toFixed(1) + ' 秒' +
        (naoyaWardSlowsCooldown(actor) ? ' · 冷却减缓' : '') : '已就绪',
  };
}
function drawSkillAnnouncements(ay) {
  if(sukuna && sukuna.abyss && sukuna.spaceSlash)return;
  ctx.save();
  for (const a of announcements.slice(-2)) {
    const fadeIn = Math.min(1, a.t / 10);
    const fadeOut = Math.min(1, (a.dur - a.t) / 25);
    ctx.globalAlpha = Math.min(fadeIn, fadeOut);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px "Microsoft YaHei", serif';
    ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 5;
    ctx.strokeText(a.main, W / 2, ay);
    ctx.fillStyle = a.color;
    ctx.fillText(a.main, W / 2, ay);
    if (a.sub && !(settings.hideSubtitles && /^\s*「/.test(a.sub))) {
      ctx.font = '15px "Microsoft YaHei"';
      ctx.strokeText(a.sub, W / 2, ay + 26);
      ctx.fillStyle = '#e8e0ff';
      ctx.fillText(a.sub, W / 2, ay + 26);
    }
    ay += 62;
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
function playerDomainTimer(actor) {
  const style = DOMAIN_CLASH[actor.key];
  if (style) {
    const domain = domains.find(d => d.owner === actor && !d.collapsing && d.type !== 'clash');
    if (domain && domain.t < domain.dur)
      return { ...style, remaining: domain.dur - domain.t };
  }
  if (actor.key === 'miwa' && miwaDomainActive(actor)) {
    const stance = actor.miwaStance;
    const domain = stance.slot === 'r' ? stance : stance.domain;
    return { name:'简易领域', color:'#aeefff', remaining:domain.until-frame };
  }
  return null;
}
function drawPlayerDomainTime(actor, x, y) {
  const timer = playerDomainTimer(actor);
  if (!timer) return false;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  ctx.fillStyle = timer.color;
  ctx.fillText('「' + timer.name + '」展开中　' + Math.ceil(timer.remaining / 60) + 's', x, y);
  ctx.restore();
  return true;
}
function drawUI() {
  // 五条悟血条（左）
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(20, 18, 320, 22);
  const gp = gojo.hp / gojo.maxHp;
  const hpCol = curChar().hpBar || curChar().color;
  const gg = ctx.createLinearGradient(20, 0, 340, 0);
  // 单独配了血条色的角色（甚尔）：右端按血条色自己提亮，别串成白色，不然又是白底白字
  gg.addColorStop(0, hpCol); gg.addColorStop(1, curChar().hpBar2 || '#e8f4ff');
  ctx.fillStyle = gg;
  ctx.fillRect(20, 18, 320 * gp, 22);
  drawBlackFlashHp(gojo, 20, 18, 320 * gp, 22);
  ctx.strokeStyle = hpCol; ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 18, 320, 22);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.textAlign = 'left';
  ctx.fillText(matchDisplayName(charKey, 'A') + '　' + Math.max(0, Math.round(gojo.hp)) + ' / ' + gojo.maxHp, 26, 34);
  ctx.fillStyle = 'rgba(200,190,230,.75)'; ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText('难度 · ' + DIFF.name + ' · ' + curChar().tag, 26, 72);

  // —— 角色计量条：紧贴自己血条下缘，与右侧「罪证」条同一套语言 ——
  //   虎杖：黑闪概率　　秤：大奖率（含强运加成段与「小奖线」刻度）
  let gauge = null;
  if(gojo.key==='choso'){
    const blood=chosoBloodGauge(gojo);
    gauge={v:blood.progress,c1:'#9e2345',c2:blood.color,colr:blood.color,label:'血液 · '+blood.label};
  } else if (gojo.key === 'yuki') {
    const ward = yukiWardGauge(gojo);
    gauge = { v: ward.progress, c1: '#b17b47', c2: ward.color, colr: ward.color,
      label: '凰轮庇护 · ' + ward.label };
  } else if (gojo.key === 'naoya') {
    const ward = naoyaWardGauge(gojo);
    gauge = { v: ward.progress, c1: '#9472ca', c2: ward.color, colr: ward.color,
      label: '投射咒法 · ' + ward.label };
  } else if (gojo.key === 'yuji') {
    // 领域内不再「必定」，所以这里永远照实显示概率（领域里由音游判定往上加）
    const pct = Math.min(1, gojo.bfChance);
    gauge = {
      v: pct, c1: '#ff2a4a', c2: '#ffd0d0', colr: '#ff5a6a',
      label: '黑闪概率 ' + Math.round(pct * 100) + '%' + (gojo.field > 0 ? '（领域 · 判定中）' : ''),
    };
  } else if (gojo.key === 'hakari' && !slot) {
    const jp = jackRate(gojo);
    gauge = {
      v: jp, c1: '#ffe27a', c2: '#ffb03a', colr: '#ffe27a',
      smallTo: Math.min(1, jp + JACK_SMALL),    // 小奖区间的右端（大奖区间之后紧接 30%，超出 100% 就截断）
      label: '大奖率 ' + Math.round(jp * 100) + '%' +
        (gojo.jackBonus > 0 ? '（含强运 +' + Math.round(gojo.jackBonus * 100) + '%）' : '') +
        jackCapTxt(gojo),
    };
  }
  if (gauge) {
    const gx0 = 20, gw = 320, gy0 = 42, gh = 4;
    ctx.save();
    ctx.fillStyle = 'rgba(18,12,4,.8)';
    ctx.fillRect(gx0, gy0, gw, gh);
    if (gauge.v > 0) {
      const gg2 = ctx.createLinearGradient(gx0, 0, gx0 + gw, 0);
      gg2.addColorStop(0, gauge.c1); gg2.addColorStop(1, gauge.c2);
      ctx.fillStyle = gg2;
      ctx.fillRect(gx0, gy0, gw * gauge.v, gh);
    }
    if (gauge.smallTo !== undefined && gauge.smallTo > gauge.v) {
      // 小奖段：从大奖率一直铺到 +30%（到 1 就自然截断）—— 概率 90% 时这一段只剩 10%
      ctx.fillStyle = 'rgba(90,255,154,.45)';
      ctx.fillRect(gx0 + gw * gauge.v, gy0, gw * (gauge.smallTo - gauge.v), gh);
    }
    ctx.strokeStyle = 'rgba(255,215,106,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, gw, gh);
    ctx.restore();
    ctx.fillStyle = gauge.colr; ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.fillText(gauge.label, 26, 56);
  }

  // 魔虚罗：适应进度 —— 金色三格条，紧贴血条下缘；正在解析的术式名会随受击切换
  if (gojo.key === 'mahoraga') {
    const a = gojo.mahoAdapt;
    const gx0 = 20, gy0 = 42, gw = 320, gh = 6, seg = gw / 3;
    const st = MAHO_ADAPT_STAGES;
    let done = 0, part = 0;
    if (a) {
      while (done < 3 && a.t >= st[done]) done++;
      const prev = done > 0 ? st[done - 1] : 0;
      const next = st[Math.min(done, 2)];
      part = done >= 3 ? 0 : clamp((a.t - prev) / (next - prev), 0, 1);
    }
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const x = gx0 + i * seg + 1.5, w = seg - 3;
      ctx.fillStyle = 'rgba(32,24,10,.85)';
      ctx.fillRect(x, gy0, w, gh);
      const f = i < done ? 1 : (i === done ? part : 0);
      if (f > 0) {
        const cg = ctx.createLinearGradient(x, 0, x + w, 0);
        cg.addColorStop(0, '#c9a24a'); cg.addColorStop(1, '#ffe9a0');
        ctx.fillStyle = cg;
        ctx.fillRect(x, gy0, w * f, gh);
      }
    }
    ctx.strokeStyle = 'rgba(255,215,106,.6)'; ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, gw, gh);
    ctx.restore();
    // 文案：正在解析 → 显示术式名与百分比；没在解析 → 显示已解析完的术式
    ctx.fillStyle = '#ffe28a'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'left';
    let txt;
    if (a) {
      txt = '适应 · 解析「' + a.type + '」 ' + Math.round(Math.min(1, a.t / st[2]) * 100) + '%';
    } else {
      const got = [];
      for (const k in MAHO_ADAPT_TYPES) if (gojo.mahoTypes[MAHO_ADAPT_TYPES[k]]) got.push(MAHO_ADAPT_TYPES[k]);
      txt = got.length ? '适应 · 已解析「' + got.join('」「') + '」' : '适应 · 尚未解析';
    }
    if (gojo.mahoR) txt += ' · 终焉解禁';
    ctx.fillText(txt, 26, 56);
  }

  // 真人：虚血叠层 + 改造人储备格
  if (gojo.key === 'mahito') drawMahitoHud();

  // 五条悟：无下限条（10 格紫色，紧贴血条下缘）
  if (gojo.key === 'gojo') {
    const gx0 = 20, gy0 = 42, gw = 320, seg = gw / 10, gh = 6;
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const on = i < gojo.limitless;
      ctx.fillStyle = on
        ? (i < 3 ? 'rgba(138,92,255,.95)' : 'rgba(176,108,255,.92)')
        : 'rgba(38,28,58,.8)';
      ctx.fillRect(gx0 + i * seg + 1.5, gy0, seg - 3, gh);
    }
    ctx.strokeStyle = 'rgba(176,108,255,.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, gw, gh);
    // 三点刻度线：融合的门槛
    ctx.strokeStyle = 'rgba(226,196,255,.75)';
    ctx.beginPath();
    ctx.moveTo(gx0 + seg * 3, gy0 - 3); ctx.lineTo(gx0 + seg * 3, gy0 + gh + 3);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#c8a8ff'; ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.fillText('无下限 ' + gojo.limitless + ' / 10　·　茈需要 3 点', 26, 60);
  }

  // 夏油杰：咒灵玉（5 格）—— 虹龙占 3 格、裂口女占 2 格、漩涡 1 格
  if (gojo.key === 'geto') {
    const gx0 = 20, gy0 = 42, gw = 320, gh = 6, seg = gw / GT.slots;
    const colors = [];
    const slotColors = {dragon:'#8fd8ff', ripper:'#a9ded4', vortex:'#b49cff'};
    for (const kind of ['dragon','ripper','vortex']) {
      for (const u of gtUnits) {
        if (u.dead || u.owner !== gojo || u.kind !== kind) continue;
        const cost = gtSlotCost(u);
        for (let i = 0; i < cost; i++) colors.push(slotColors[kind]);
      }
    }
    ctx.save();
    for (let i = 0; i < GT.slots; i++) {
      const x = gx0 + i * seg + 1.5, w = seg - 3;
      ctx.fillStyle = 'rgba(28,20,44,.85)';
      ctx.fillRect(x, gy0, w, gh);
      if (colors[i]) {
        const cg = ctx.createLinearGradient(x, 0, x + w, 0);
        cg.addColorStop(0, colors[i]);
        cg.addColorStop(1, 'rgba(255,255,255,.92)');
        ctx.fillStyle = cg;
        ctx.fillRect(x, gy0, w, gh);
      }
    }
    ctx.strokeStyle = 'rgba(180,156,255,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, gw, gh);
    ctx.restore();
    let txt = '咒灵玉 ' + gtSlotsUsed(gojo) + ' / ' + GT.slots;
    if (gojo.gtResonT > 0) txt += '　·　百鬼夜行 ' + (gojo.gtResonT / 60).toFixed(1) + 's';
    ctx.fillStyle = '#c8b0e0'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'left';
    ctx.fillText(txt, 26, 56);
  }

  // 角色状态提示（计量条的数值已在血条下方单独显示，这里不再重复）
  let sy = 90;
  if (drawPlayerDomainTime(gojo, 26, sy)) sy += 14;
  const st = [];
  if (gojo.key === 'kashimo' && gojo.amber > 0) {
    st.push(['术式解放 · 咒力风暴　生命 ' + (gojo.amber / 60).toFixed(1) + 's', boltCol()]);
    st.push(['生命 × 2 · 移速 × 2 · 冷却 × 2 · 回复 20/秒', boltCol()]);
    st.push(['再按 ' + keyLabel('r') + ' —— 幻兽琥珀冲击波（第二形态）', '#c07aff']);
  }
  if (gojo.key === 'kashimo' && gojo.collapse > 0) st.push(['肉体崩溃 ' + (gojo.collapse / 60).toFixed(1) + 's', '#ff8a8a']);
  {
    const bb = beamOf(gojo, 'amber');
    if (bb) st.push(['冲击波 ' + ((BEAM_DUR - bb.t) / 60).toFixed(1) + 's　·　无敌', '#c07aff']);
  }
  if (gojo.key === 'hakari' && gojo.jackpot > 0) st.push(['无限咒力 · 不死身 ' + (gojo.jackpot / 60).toFixed(1) + 's', '#5aff9a']);
  if (gojo.key === 'hakari' && gojo.jpWardT > 0) st.push(['小当たり · 无敌免控 ' + (gojo.jpWardT / 60).toFixed(1) + 's', '#dff0ff']);
  if (gojo.key === 'hakari' && slot) st.push(['抽选中 · 无法操作', '#5aff9a']);
  if (gojo.key === 'hakari' && gojo.fateInvuln > 0) st.push(['强运 · 无敌 ' + (gojo.fateInvuln / 60).toFixed(1) + 's', '#5aff9a']);
  if (gojo.key === 'toji' && gojo.spear > 0) st.push(['天逆鉾 ' + (gojo.spear / 60).toFixed(1) + 's', '#ffffff']);
  if (gojo.key === 'yuta' && gojo.trueDomain > 0) st.push(['真赝相爱 ' + (gojo.trueDomain / 60).toFixed(1) + 's　·　储术速度 ×2', '#a8d8ff']);
  if (gojo.key === 'yuta' && beamOf(gojo, 'purity')) {
    const bp = beamOf(gojo, 'purity');
    st.push(['纯爱大炮 ' + ((PURITY_DUR - bp.t) / 60).toFixed(1) + 's　·　无敌', '#dff0ff']);
  }
  if (gojo.key === 'yuta' && !gojo.shieldReady && gojo.shieldCd > 0) st.push(['里香的庇护 · 重塑 ' + (gojo.shieldCd / 60).toFixed(1) + 's', '#7fa8c8']);
  if (gojo.key === 'yuta') {
    // 模仿者：队列里存着的术式 + 下一个还有多久
    const stored = gojo.yutaStore.length
      ? gojo.yutaStore.map(yutaSpellName).join(' / ')
      : '空 —— ' + keyLabel('f') + ' 封禁中';
    // 血条下方不再显示储存术式与填充提示（改由技能栏的 F 键反映）
  }
  if (gojo.key === 'ryomen' && gojo.ryoAwakeT > 0) st.push(['诅咒之王 · 空间斩 ' + (gojo.ryoAwakeT / 60).toFixed(1) + 's', '#ff5a4a']);
  if (gojo.key === 'ryomen' && gojo.cdPenalty > 0) st.push(['空间斩代价 · 全技能 +' + (gojo.cdPenalty / 60).toFixed(0) + 's', '#ff9a8a']);
  if (gojo.key === 'yuji' && gojo.field > 0) st.push(['仙台车站 ' + (gojo.field / 60).toFixed(1) + 's', '#ff8a8a']);
  if (gojo.key === 'kashimo' && gojo.amber <= 0) st.push(['被动：命中叠电荷（满 10 层解封 F）', boltCol()]);
  // 伏黑惠：降临茧的倒计时
  if (gojo.key === 'megumi' && gojo.mahoCocoon > 0) st.push(['十种影法术 · 魔虚罗降临 ' + (gojo.mahoCocoon / 60).toFixed(1) + 's', '#8e96a4']);
  // 魔虚罗：适应之轮的状态文字已并入血条下方的金色三格条（见 drawUI），这里不再重复
  // 夏油杰：场上咒灵 / 极之番是否可献祭
  if (gojo.key === 'geto') {
    const rReady = getoRReady(gojo);
    const drag = gtOnField(gojo, 'dragon');
    const rip = gtOnField(gojo, 'ripper');
    const fieldTxt = rip ? '裂口女（占 2 格）' + (drag ? ' + 虹龙' : '')
      : drag ? '虹龙（占 3 格）'
      : (gtSummonCount(gojo) ? '漩涡 ×' + gtSummonCount(gojo) : '无');
    st.push(['场上：' + fieldTxt, '#c8b0e0']);
    st.push([rReady ? '极之番 · 可献祭（' + (rip ? GT.rDmgRipper : GT.rDmgDragon) + ' 伤）'
                    : '极之番 · 需要裂口女或虹龙', rReady ? '#b49cff' : '#8a7a9e']);
  }
  // 日车：这里只保留处刑人之剑的状态 —— 罪证的进度统一显示在宿傩血条下方（见 drawUI 右侧）
  if (gojo.key === 'higuruma') {
    if (gojo.execSword > 0) st.push(['处刑人之剑　' + (gojo.execSword / 60).toFixed(1) + 's', '#ffe9a8']);
    else if (gojo.execArmed) st.push(['处刑人之剑 · 已备好（出剑后计时）', '#ffe9a8']);
  }
  for (const it of st) {
    ctx.fillStyle = it[1]; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText(it[0], 26, sy);
    sy += 14;
  }

  // 宿傩血条（右）
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(W - 340, 18, 320, 22);
  // 数字上不扣：分母恒为「未被真人缝合的原始上限」，被缝掉的部分在血条右端显示为灰段
  const sBase = Math.max(1, Math.round(sukuna.maxHpBase || sukuna.maxHp));
  const sCut = Math.min(sBase, Math.max(0, sukuna.maxCut || 0));
  const sp = clamp((sukuna.hp / sBase) || 0, 0, 1);
  const sCap = clamp((sBase - sCut) / sBase, 0, 1);
  const sg = ctx.createLinearGradient(W - 340, 0, W - 20, 0);
  sg.addColorStop(0, '#ff5a4a'); sg.addColorStop(1, '#b01a2a');
  ctx.fillStyle = sg;
  ctx.fillRect(W - 340, 18, 320 * sp, 22);
  if (sCut > 0) drawHpCapScar(W - 340 + 320 * sCap, 18, 320 * (1 - sCap), 22);
  ctx.strokeStyle = '#ff8a7a';
  ctx.strokeRect(W - 340, 18, 320, 22);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
  const sName = sukuna.phase === 1 ? '宿傩 · 伏黑惠（十影）' : '两面宿傩 · 原身';
  // 有灰段时把文字让到灰段左边，避免盖住缝合线
  const sTx = W - 26 - (sCut > 0 ? 320 * (1 - sCap) + 6 : 0);
  ctx.fillText(sName + '　' + Math.max(0, Math.round(sukuna.hp)) + ' / ' + sBase, sTx, 34);
  // —— 罪证进度：唯一显示位置 —— 紧贴宿傩血条下缘的细条 + 10 / 20 / 50 的量刑刻度 ——
  const crimeOn = gojo.key === 'higuruma' || sukuna.crime > 0;
  if (crimeOn) {
    const cm = Math.min(CRIME_MAX, sukuna.crime);
    const cbx = W - 340, cbw = 320, cby = 42, cbh = 4;
    ctx.save();
    ctx.fillStyle = 'rgba(18,12,4,.8)';
    ctx.fillRect(cbx, cby, cbw, cbh);
    if (cm > 0) {
      const cg = ctx.createLinearGradient(cbx, 0, cbx + cbw, 0);
      cg.addColorStop(0, '#ffd76a'); cg.addColorStop(1, cm >= 50 ? '#ff6a4a' : '#ffb03a');
      ctx.fillStyle = cg;
      ctx.fillRect(cbx, cby, cbw * (cm / CRIME_MAX), cbh);
    }
    for (const th of [10, 20, 50]) {                  // 量刑刻度：达到即变红
      const tx = cbx + cbw * (th / CRIME_MAX);
      ctx.strokeStyle = cm >= th ? 'rgba(255,140,90,.95)' : 'rgba(255,215,106,.5)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, cby - 2); ctx.lineTo(tx, cby + cbh + 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,215,106,.45)'; ctx.lineWidth = 1;
    ctx.strokeRect(cbx, cby, cbw, cbh);
    ctx.restore();
  }
  // —— 电荷进度：紧贴宿傩血条下缘（表现形式与罪证条一致，10 层封顶）——
  const chargeOn = gojo.key === 'kashimo' || (sukuna.chargeMark || 0) > 0;
  if (chargeOn) {
    drawChargeBar(W - 340, crimeOn ? 50 : 42, 320, 4, sukuna.chargeMark || 0, false);
  }
  // 宿傩的状态提示（自上而下依次排列）
  let syn = 58;
  const sline = (txt, colr) => {
    ctx.fillStyle = colr; ctx.font = 'bold 11px sans-serif';
    ctx.fillText(txt, W - 26, syn); syn += 14;
  };
  if (crimeOn) {                                     // 罪证层数放在最上面一行（紧接进度条）
    const cm = Math.min(CRIME_MAX, sukuna.crime);
    sline('罪证 ' + cm + ' / ' + CRIME_MAX +
      (cm >= 50 ? '　·　死刑线' : cm >= 20 ? '　·　可判「没收反转术式」' : cm >= 10 ? '　·　可判「攻击力 -50%」' : ''),
      cm >= 50 ? '#ff9a6a' : '#ffd76a');
  }
  if (sukuna.phase === 2) sline('原身解放 · 攻击力 × ' + (DIFF.dmg * 2) + '（难度 ×' + DIFF.dmg + '）', '#ff6a5a');
  if (sukuna.spaceLock&&!sukuna.abyss) sline('贷款大王 · 空间斩蓄势中', '#ff3a3a');
  if (sukuna.domainActive > 0) sline('「伏魔御厨子」展开中　' + Math.ceil(sukuna.domainActive / 60) + 's', '#ff9a6a');
  if (sukuna.jutsuSealed > 0) sline('术式封绝　' + (sukuna.jutsuSealed / 60).toFixed(1) + 's', '#e0d0ff');
  if (sukuna.kamutokeConfiscated) sline('咒具「神武解」已被没收' + (sukuna.atkDown > 0 ? '　·　攻击力 -50%（' + (sukuna.atkDown / 60).toFixed(0) + 's）' : ''), '#e0d0ff');
  else if (sukuna.atkDown > 0) sline('「没收」刑 · 攻击力 -50%　' + (sukuna.atkDown / 60).toFixed(0) + 's', '#e0d0ff');
  if (sukuna.dismantleSealed > 0) sline('术式「解」已被没收　' + (sukuna.dismantleSealed / 60).toFixed(0) + 's', '#ffd76a');
  if (sukuna.skillSeal > 0) sline('术式没收　' + (sukuna.skillSeal / 60).toFixed(0) + 's', '#ffd76a');
  if (chargeOn) {                                     // 电荷层数（紧接电荷条）
    const cg = Math.min(CHARGE_MAX, sukuna.chargeMark || 0);
    sline('电荷 ' + cg + ' / ' + CHARGE_MAX +
      (cg >= CHARGE_MAX ? '　·　可发动「回授电击」' : '　·　满 10 层解封'),
      cg >= CHARGE_MAX ? boltCore() : boltCol());
  }
  if (sukuna.paralyze > 0) sline('麻痹（无法行动 / 攻击）　' + (sukuna.paralyze / 60).toFixed(1) + 's', boltCol());
  if ((sukuna.slowT || 0) > 0) sline('电场缠身 · 移动速度减半', boltCol());
  if (sukuna.bleed > 0) sline('出血', '#ff8a8a');
  if (sukuna.bind > 0) sline('束缚（无法行动 / 攻击）　' + (sukuna.bind / 60).toFixed(1) + 's', '#e8e8f0');
  if (sukuna.kotodamaLock > 0) sline('咒言 · 定身　' + (sukuna.kotodamaLock / 60).toFixed(1) + 's', '#dfe6f0');
  if (sukuna.rctBlock > 0) sline('反转术式停止　' + (sukuna.rctBlock / 60).toFixed(0) + 's', '#8aff8a');

  // 技能栏（手机模式下隐藏，冷却显示在虚拟按钮上）
  drawSkillBar();
  ctx.restore();

  // 公告
  if(!sukuna.abyss || frame>=120 || sukuna.abyss.skip || sukuna.abyss.cast || sukuna.abyss.fx || sukuna.transforming || sukuna.spaceLock)drawSkillAnnouncements(100);
}

// 底部技能栏（剧情模式与训练场共用）
function drawSkillBar() {
  if (mobileCtl) return;             // 手机模式：冷却显示在虚拟按钮上
  if (!gojo) return;
  ctx.save();
  const csk = curChar().skills, ccol = curChar().color;
  // 空间斩的永久代价也要算进「总冷却」里，否则冷却条会一直顶满 3 秒才动
  const cdP = (gojo.key === 'ryomen') ? (gojo.cdPenalty || 0) : 0;
  const skills = [
    { key: keyLabel('q'), raw: 'q', name: miwaSkillName(gojo, 'q') || ryoSkillName(gojo, 'q') || csk.q.name, cd: (miwaFreeCut(gojo, 'q') || gojo.todoBroSequence) ? 0 : gojo.cds.q, max: gojo.cdMax.q + cdP, color: ryoSpaceUp(gojo) ? '#ff3a2a' : ccol },
    { key: keyLabel('e'), raw: 'e', name: gtSkillName(gojo, 'e', csk.e.name), cd: gojo.cds.e, max: gojo.cdMax.e + cdP, color: ccol },
    { key: keyLabel('f'), raw: 'f',
      name: miwaSkillName(gojo, 'f') || gtSkillName(gojo, 'f', (gojo.key === 'yuta' && gojo.yutaStore.length) ? yutaSpellName(gojo.yutaStore[0]) : csk.f.name),
      cd: miwaFreeCut(gojo, 'f') ? 0 : gojo.cds.f, max: gojo.cdMax.f + cdP, color: ccol },
    { key: keyLabel('r'), raw: 'r',
      name: (gojo.key === 'kashimo' && gojo.amber > 0) ? '琥珀冲击波'
          : (gojo.key === 'yuta' && gojo.trueDomain > 0) ? '纯爱大炮'
          : (csk.r.short || csk.r.name),
      // 真赝相爱期间再按 R 就是纯爱大炮：不看冷却
      cd: ((gojo.key === 'yuta' && gojo.trueDomain > 0)) ? 0 : (uraumeFieldRemaining(gojo) || gojo.cds.r),
      max: gojo.cdMax.r + cdP, color: ccol },
    { key: keyLabel('atk'), raw: 'atk', name: miwaSkillName(gojo, 'atk') || csk.atk.name, cd: gojo.cds.atk, max: miwaAttackCooldown(gojo), color: '#dddddd' },
    { key: keyLabel('blink'), raw: 'blink', name: csk.blink.name, cd: gojo.cds.blink, max: gojo.cdMax.blink, color: '#8affd8' },
  ];
  const bw = 64, bh = 46, gap = 10;
  const totalW = skills.length * bw + (skills.length - 1) * gap;
  let bx = (W - totalW) / 2;
  for (const sk of skills) {
    const by = H - bh - 14;
    // 日车「处刑人之剑」：未判处死刑（未解放）时，技能格显示为锁定
    // 鹿紫云「回授电击」：电荷未满 10 层时封禁
    // 「术式封绝」：术式四格统一锁死（普攻 / 瞬移不受影响）
    const sealedHere = jutsuSealedNow(gojo) &&
      (sk.raw === 'q' || sk.raw === 'e' || sk.raw === 'f' || sk.raw === 'r');
    const sacSealed = !!(gojo.sacSealed && gojo.sacSealed[sk.raw]);
    const cannonLocked = yutaCannonLocked(gojo, sk.raw);
    const stormLocked=stormSkillLocked(gojo,sk.raw);
    const locked = stormLocked || sealedHere || sacSealed || cannonLocked
                || mahitoSkillLocked(gojo, sk.raw)
                || mahoragaSkillLocked(gojo, sk.raw)
                || (gojo.key === 'higuruma' && sk.raw === 'f' && gojo.execSword <= 0 && !gojo.execArmed)
                || (gojo.key === 'kashimo' && sk.raw === 'f' && !kashiFReady())
                || (gojo.key === 'yuta' && sk.raw === 'f' && !yutaFReady())
                || (gojo.key === 'geto' && sk.raw === 'r' && !getoRReady(gojo));
    const lockLabel = stormLocked ? '封 禁' : sealedHere ? '封 绝'
                    : sacSealed ? '已献祭'
                    : mahitoSkillLocked(gojo, sk.raw) ? '封 禁'
                    : mahoragaSkillLocked(gojo, sk.raw) ? '未 解 析'
                    : (gojo.key === 'kashimo' && sk.raw === 'f') ? '需 10 层'
                    : (gojo.key === 'yuta' && sk.raw === 'f') ? '封 禁'
                    : (gojo.key === 'geto' && sk.raw === 'r' && !getoRReady(gojo)) ? '封 禁' : '需判死刑';
    const lockCol = sealedHere ? 'rgba(206,186,255,.62)' : 'rgba(150,140,120,.6)';
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = locked ? lockCol : sk.color; ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = locked ? (sealedHere ? 'rgba(214,198,255,.72)' : 'rgba(180,172,150,.65)') : sk.color;
    ctx.textAlign = 'center';
    const label = stormLocked ? sk.name : sealedHere ? '封 绝'
                : sacSealed ? '已献祭'
                : (cannonLocked || mahitoSkillLocked(gojo, sk.raw)) ? '封 禁'
                : locked ? ((gojo.key === 'kashimo' && sk.raw === 'f') ? '封 禁' : (gojo.key === 'yuta' && sk.raw === 'f') ? '封 禁' : (gojo.key === 'geto' && sk.raw === 'r') ? '封 禁' : mahoragaSkillLocked(gojo, sk.raw) ? '未 解 析' : '未解放') : sk.name;
    // 技能名自动缩到格子里（长名字不会再撑出边框）
    let fs = sk.name.length > 4 ? 11 : sk.name.length > 2 ? 13 : 15;
    ctx.font = 'bold ' + fs + 'px "Microsoft YaHei"';
    while (fs > 8 && ctx.measureText(label).width > bw - 8) {
      fs -= 1;
      ctx.font = 'bold ' + fs + 'px "Microsoft YaHei"';
    }
    ctx.fillText(label, bx + bw / 2, by + 20);
    ctx.fillStyle = sealedHere ? 'rgba(216,200,255,.9)' : 'rgba(255,255,255,.7)';
    ctx.font = sealedHere ? 'bold 12px sans-serif' : '11px sans-serif';
    ctx.fillText(sealedHere ? (gojo.jutsuSealed / 60).toFixed(1) + 's' : sk.key, bx + bw / 2, by + 36);
    if (locked && !sealedHere) {   // 封绝已经在格内写好了，不再盖黑幕
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#c9b98a'; ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillText(lockLabel, bx + bw / 2, by + 27);
    } else if (sk.cd > 0 && !sealedHere && !sacSealed) {
      ctx.fillStyle = 'rgba(0,0,0,.72)';
      ctx.fillRect(bx, by, bw, bh * Math.min(1, sk.cd / Math.max(1, sk.max)));
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText((sk.cd / 60).toFixed(1), bx + bw / 2, by + 27);
    }
    bx += bw + gap;
  }
  ctx.restore();
}
