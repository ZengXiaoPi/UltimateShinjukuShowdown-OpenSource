var hyDuelSprK = 1;
function hySprScale() { return hyDuelSprK; }
// 怀玉篇的「高专造型」对照表：本体 key → 外观 key。
// 只有这里列出的角色会换衣服，别的一律照旧（外观 key 没有自己的技能表，见 hyBgmKey 附近那条回落）
const HY_LOOK = { gojo: 'gojoHy', geto: 'getoHy' };
// 一个角色的实机像素高度（单位 × 缩放）
function rigPx(key) {
  const c = RIG.CHARS[key];
  return RIG.heightOf(c) * (c.gameScale || RIG_SCALE);
}
// 连头顶的法轮一起算的“最高点”，血条和名字得挂在它上面
function rigTop(key) {
  const c = RIG.CHARS[key], m = RIG.rigOf(c);
  const top = key === 'mahoraga' && mahoWorkshopOn() ? MAHORAGA_MODEL.top
    : RIG.heightOf(c) + (c.wheel ? m.headR * 0.82 : 0);
  return top * (c.gameScale || RIG_SCALE) * hySprScale();
}
// 在任意 2D 上下文里画一个角色（游戏内 drawPlayer 与主菜单立绘共用）
const RIG_ERR = {};            // 每个角色只报一次绘制异常，免得刷屏
function drawNaokoGlass(foe) {
  const g = foe && naokoGlassFx.get(foe);
  if (!g) return;
  const hit = g.broken, live = naoyaFrozen(foe) && g.until === foe.naoyaFreezeUntil;
  const age = frame - (hit ? hit.frame : g.until);
  if ((live && foe.hp <= 0) || (!live && (!(hit || g.released) || age < 0 || age >= 17))) return;
  const h = Math.max(88, (foe.h || 66) + 20), w = Math.max(30, (foe.w || 34) * .64);
  const top = -h, bottom = -2, p = clamp(age / 17, 0, 1);
  const shape = (points, fill, stroke, width = 1) => {
    ctx.beginPath();ctx.moveTo(points[0][0], points[0][1]);
    for (let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
    if (fill) { ctx.closePath();ctx.fillStyle=fill;ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(); }
  };
  ctx.save();ctx.translate(hit ? hit.x : foe.x, hit ? hit.y : foe.y);
  ctx.globalAlpha *= 1-p;
  if (hit) {
    const rim=[[-w,top],[-w*.36,top],[w*.83,top],[w,bottom-24],[w,bottom],[-w*.56,bottom],[-w,bottom-27]];
    for (let i=0;i<rim.length;i++) {
      const a=rim[i], b=rim[(i+1)%rim.length], cy=-h*.46, mx=(a[0]+b[0])/3, my=(a[1]+b[1]+cy)/3;
      ctx.save();ctx.translate(mx+Math.sign(mx)*p*(17+i%3*8),my+(my-cy)*p*.36+p*p*14);ctx.rotate((i%2?1:-1)*p*.39);ctx.translate(-mx,-my);
      shape([a,[0,cy],b],'rgba(232,217,165,.21)',i%2?'#fff0cf':'#e3c681',.85);ctx.restore();
    }
  } else {
    const lock=clamp((age+NAOYA_FREEZE_FRAMES+1)/5,0,1), s=.69+.31*lock;
    ctx.scale(s*(1-p*.08),1+.14*(1-lock));
    shape([[-w,top],[-w+7,top-5],[w+7,top-5],[w,top]],'rgba(252,231,173,.23)');
    shape([[w,top],[w+7,top-5],[w+7,bottom-5],[w,bottom]],'rgba(158,192,191,.19)');
    const wash=ctx.createLinearGradient(-w,top,w,bottom);
    wash.addColorStop(0,'rgba(255,236,165,.22)');wash.addColorStop(.46,'rgba(218,230,217,.035)');wash.addColorStop(1,'rgba(146,184,186,.15)');
    shape([[-w,top],[w,top],[w,bottom],[-w,bottom],[-w,top]],wash,'#e5ca83',1.25);
    shape([[-w+1,top+22],[-w+1,top+14],[-w+16,top+1],[-w+23,top+1]],'rgba(255,250,224,.22)');
    shape([[-w,top+14],[-w,top],[-w+16,top]],null,'#fff4d2',2);
    shape([[w,bottom],[w+7,bottom-5],[w+7,top-5],[-w+7,top-5],[-w,top]],null,'rgba(236,231,193,.67)',.8);
    if (p>0) shape([[-w+2,bottom+(top-bottom)*p],[w-2,bottom+(top-bottom)*p]],null,'rgba(255,244,213,.48)');
    if (live) {
      const width=clamp(w*1.56,40,84), left=-width/2;
      ctx.fillStyle='rgba(10,25,40,.85)';ctx.fillRect(left-1,top-14,width+2,5);
      ctx.fillStyle='#e5ca83';ctx.fillRect(left,top-13,width*clamp(-age/NAOYA_FREEZE_FRAMES,0,1),3);
    }
  }
  ctx.restore();
}
function drawNaoyaImpact(foe) {
  const hit = foe && foe.naoyaImpactFx;
  if (!hit) return;
  const age = frame - hit.frame, duration = hit.beat === 2 ? 9 : 6;
  if (age < 0 || age >= duration) return;
  const progress = age / duration;
  const x = foe.x, y = foe.y - foe.h * hit.height;
  if (naokoRushFx.has(hit)) {
    const r=[9,17,31][hit.beat]*(.7+.7*progress);
    ctx.save();ctx.globalAlpha*=1-progress;ctx.strokeStyle='#fff0c9';ctx.lineWidth=hit.beat===2?3:1.55;
    for (const n of [-1,0,1]) { ctx.beginPath();ctx.moveTo(x-hit.dir*r*.43,y+n*r*.15);ctx.lineTo(x+hit.dir*r,y+n*r*.67);ctx.stroke(); }
    ctx.restore();return;
  }
  const radius = [11,19,26][hit.beat] * (.65 + progress * .85);
  ctx.save();
  ctx.globalAlpha *= .9 * (1 - progress);
  ctx.strokeStyle = '#f4d17c';ctx.lineWidth = hit.beat === 2 ? 2 : 1;
  ctx.beginPath();ctx.ellipse(x,y,radius,radius*.70,0,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle = '#fff2bf';
  ctx.beginPath();ctx.moveTo(x-radius,y);
  ctx.lineTo(x-3,y-3);ctx.lineTo(x,y-radius*.72);ctx.lineTo(x+3,y-3);
  ctx.lineTo(x+radius,y);ctx.lineTo(x+3,y+3);ctx.lineTo(x,y+radius*.72);
  ctx.lineTo(x-3,y+3);ctx.closePath();ctx.fill();
  if (hit.beat) {
    ctx.strokeStyle = '#ffe3a2';ctx.lineWidth = hit.beat === 2 ? 3 : 2;
    ctx.beginPath();ctx.ellipse(x,y,radius*1.45,radius*.95,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}
function drawNaoyaContactMarks(foe) {
  if (!foe) return;
  const sweep = foe.naoyaSweepFx, glass = foe.naoyaGlassBreakFx;
  const y = foe.y - foe.h * .54;
  ctx.save();
  if (sweep) {
    for (const slot of ['e', 'echo']) {
      const age = frame - sweep[slot], echo = slot === 'echo', duration = echo ? 11 : 7;
      if (!(age >= 0 && age < duration)) continue;
      const alt = (naokoSweepFx.get(foe) || {})[slot];
      if (alt && alt.frame === sweep[slot]) {
        const p=age/duration, x=foe.x+alt.dir*13*p;
        ctx.save();ctx.translate(x,y);ctx.scale(alt.dir,1);ctx.globalAlpha=1-p;
        ctx.beginPath();ctx.moveTo(-28,8);
        if (echo) { ctx.lineTo(-4,3);ctx.lineTo(31,-5);ctx.strokeStyle='#e6cc87';ctx.lineWidth=2.2;ctx.stroke(); }
        else { ctx.quadraticCurveTo(-7,-16,28,-10);ctx.quadraticCurveTo(5,-8,-28,8);ctx.fillStyle='#fff0c9';ctx.fill(); }
        ctx.restore();continue;
      }
      const length = (echo ? 51 : 30) + age * 2;
      ctx.globalAlpha = 1 - age / duration;
      ctx.strokeStyle = echo ? '#e6d5ff' : '#ffd789';
      ctx.lineWidth = echo ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(foe.x - length, y + (echo ? -16 : 9));
      ctx.lineTo(foe.x + length, y + (echo ? 16 : -9));
      if (echo) {
        ctx.moveTo(foe.x - length * .77, y - 29);
        ctx.lineTo(foe.x + length * .82, y + 1);
      }
      ctx.stroke();
    }
  }
  const age = glass ? frame - glass.frame : Infinity;
  const pane = naokoGlassFx.get(foe);
  if (age >= 0 && age < 16 && !(pane && pane.broken && pane.broken.frame === glass.frame)) {
    ctx.globalAlpha = 1 - age / 16;
    ctx.fillStyle = '#bfeeff';
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9;
      const x = foe.x + Math.cos(angle) * (20 + age * 4) + glass.dir * age * 1.4;
      const cy = y + Math.sin(angle) * (32 + age * 2.6);
      ctx.beginPath();ctx.moveTo(x-5,cy-6);ctx.lineTo(x+7,cy-2);ctx.lineTo(x+1,cy+9);ctx.closePath();ctx.fill();
    }
  }
  ctx.restore();
}
function drawNaoyaRecoil(target, draw) {
  const hit = target && target.naoyaImpactFx;
  const age = hit ? frame - hit.frame : Infinity;
  if (!hit || age < 0 || age >= 5) { draw(); return; }
  ctx.save();
  ctx.translate(hit.dir * [3,6,9][hit.beat] * (1 - age / 5), 0);
  try { draw(); } finally { ctx.restore(); }
}
function naoyaRushCameraKick() {
  let latest = null;
  for (const target of [A, B, mahoraga]) {
    const hit = target && target.naoyaImpactFx;
    if (hit && (!latest || hit.frame > latest.frame)) latest = hit;
  }
  const age = latest ? frame - latest.frame : Infinity;
  if (age < 0 || age >= 6) return 0;
  return latest.dir * (naokoRushFx.has(latest)?[4.4,7.3,12]:[3.2,5.6,9])[latest.beat] * (1 - age / 6) ** 2;
}
function drawNaoyaGlass(foe) {
  if (foe.hp <= 0 || !naoyaFrozen(foe)) return;
  const pane = naokoGlassFx.get(foe);
  if (pane && pane.until === foe.naoyaFreezeUntil) return;
  const bodyH = foe.h || 66;
  const w = Math.max((foe.w || 34) + 32, bodyH * .65);
  const h = Math.max(bodyH + Math.max(28,bodyH * .30), w + 20);
  const x = foe.x - w/2, y = foe.y - bodyH/2 - h/2 - 4;
  ctx.save();
  const barW = clamp(w * .78, 40, 84), barH = 5;
  const barX = foe.x - barW / 2, barY = y - 10;
  const remaining = clamp((foe.naoyaFreezeUntil - frame) / NAOYA_FREEZE_FRAMES, 0, 1);
  const lockFlash = clamp(1 - (1 - remaining) * NAOYA_FREEZE_FRAMES / 8, 0, 1);
  ctx.fillStyle = 'rgba(10,25,40,.85)';
  ctx.fillRect(barX-1,barY-1,barW+2,barH+2);
  ctx.fillStyle = '#aeeeff';
  ctx.fillRect(barX,barY,barW*remaining,barH);
  const tint = ctx.createLinearGradient(x,y,x+w,y+h);
  tint.addColorStop(0,'rgba(215,253,255,.30)');
  tint.addColorStop(.43,'rgba(112,197,242,.08)');
  tint.addColorStop(1,'rgba(162,220,255,.24)');
  ctx.fillStyle = tint; ctx.fillRect(x,y,w,h);
  ctx.shadowColor='#8bdcff';ctx.shadowBlur=7+5*lockFlash;
  ctx.strokeStyle=lockFlash>.45?'#eefcff':'#bdeaff';ctx.lineWidth=2+lockFlash;ctx.strokeRect(x,y,w,h);
  ctx.shadowBlur=0;
  if (lockFlash > 0) {
    const gap = (1-lockFlash)*9;
    ctx.globalAlpha = lockFlash*.85;
    ctx.lineWidth=2.5;
    ctx.strokeRect(x-5-gap,y-5-gap,w+10+gap*2,h+10+gap*2);
    ctx.globalAlpha=1;
  }
  ctx.strokeStyle='rgba(244,255,255,.72)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(x+4,y+h*.44);ctx.lineTo(x+4,y+4);
  ctx.lineTo(x+w*.55,y+4);ctx.stroke();
  ctx.beginPath();ctx.rect(x+2,y+2,w-4,h-4);ctx.clip();
  ctx.fillStyle='rgba(235,254,255,.16)';
  ctx.beginPath();ctx.moveTo(x,y+h*.52);ctx.lineTo(x+w*.54,y);
  ctx.lineTo(x+w*.68,y);ctx.lineTo(x,y+h*.65);ctx.closePath();ctx.fill();
  ctx.restore();
}
const naoyaGhostSprites = new Map();
function drawNaoyaCachedGhost(cx, x, y, facing, scale, alpha, skin, swing = 0, lavender = true) {
  if (alpha <= 0) return;
  const key = (skin ? skin.model : 'naoya') + ':' + swing + ':' + lavender;
  let canvas = naoyaGhostSprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 144;
    const sprite = canvas.getContext('2d');
    const warm = lavender && skin && skin.model === 'naoko';
    drawCharBody(sprite, { key:'naoya', facing:1, swing }, 96, 128, 1, false, warm ? 'naoko-gold' : lavender ? 'naoya-lavender' : true, skin);
    if (lavender && !('filter' in sprite)) {
      sprite.globalCompositeOperation = 'source-atop';
      sprite.fillStyle = warm ? 'rgba(225,198,129,.75)' : 'rgba(199,174,255,.75)';
      sprite.fillRect(0, 0, canvas.width, canvas.height);
    }
    naoyaGhostSprites.set(key, canvas);
  }
  cx.save();
  cx.globalAlpha *= alpha;
  cx.translate(x, y);
  cx.scale((facing || 1) * scale, scale);
  cx.drawImage(canvas, -96, -128);
  cx.restore();
}
function drawNaoyaFx(cx, g, ox, oy, sc) {
  const skin = matchCharacterSkin('naoya', g === B ? 'B' : 'A');
  if (g.naoyaFilmFrames) for (const stamp of g.naoyaFilmFrames) {
    const fade = clamp(1 - (frame - stamp.frame) / 12, 0, 1);
    cx.save();
    cx.globalAlpha *= fade * .58;
    cx.fillStyle = 'rgba(168,137,218,0.141176)';
    cx.fillRect(stamp.x - 18 * sc, stamp.y - 80 * sc, 36 * sc, 76 * sc);
    cx.strokeStyle = '#d8bbff';
    cx.lineWidth = 1.25 * sc;
    cx.strokeRect(stamp.x - 18 * sc, stamp.y - 80 * sc, 36 * sc, 76 * sc);
    cx.restore();
    drawNaoyaCachedGhost(cx, stamp.x, stamp.y, stamp.dir, sc, fade * .36, skin);
  }
  const wardTrail = g.naoyaWardTrail;
  if (wardTrail && frame >= (g.naoyaWardReady || 0)) {
    for (const after of wardTrail.ghosts) {
      const alpha = .34 * Math.max(0, 1 - (frame - after.frame)/16);
      if (!alpha) continue;
      drawNaoyaCachedGhost(cx, after.x, after.y, after.facing, sc, alpha, skin);
    }
  }
  const dash = g.naoyaDashFx, run = g.naoyaRun;
  if (dash) {
    cx.save();
    cx.globalAlpha *= dash.t / 12;
    cx.lineCap='round';
    for (const [offset,color,width] of (skin && skin.model === 'naoko' ? [[-5,'#d9b966',4],[3,'#fff5d7',2.6]] : [[-6,'#b99fff',4],[6,'#fff4ff',2.6]])) {
      cx.strokeStyle=color;cx.lineWidth=width;
      cx.beginPath();cx.moveTo(dash.from,dash.y+offset);
      cx.lineTo(dash.to,dash.y+offset);cx.stroke();
    }
    cx.restore();
  }
  if (run && run.slot === 'e') {
    for (const [delay,strength] of [[0,.37],[8,.54]]) {
      const phase = run.tick-delay;
      if (phase <= 0 || phase > 17) continue;
      for (let stamp=3;stamp>=1;stamp--) {
        const step = Math.min(14,Math.floor((phase-stamp*2)/2)*2);
        if (step < 0) continue;
        const alpha = strength*(4-stamp)/3*clamp(1-(phase-14)/4,0,1);
        drawNaoyaCachedGhost(cx, run.start+(run.end-run.start)*step/14, run.y+g.h/2,
          run.dir, sc, alpha, skin, 6, delay > 0);
      }
    }
  }
  const ghost = g.naoyaGhost;
  const age = 60 - (g.naoyaWardUntil - frame);
  if (ghost && age >= 0 && age < 48) {
    const spread = Math.min(1, age / 14);
    const fade = 1 - Math.max(0, (age - 10) / 38);
    for (const side of [-1,1]) {
      drawNaoyaCachedGhost(cx, g.x + side * (8 + 32 * spread), g.y,
        g.facing, sc, .65 * fade, skin);
    }
  }
}

function naoyaWardBodyAlpha(actor) {
  const remaining = (actor.naoyaWardUntil || 0) - frame;
  return actor.key === 'naoya' && remaining > 0 && remaining % 10 >= 5 ? .26 : 1;
}
// 仅渲染缓存，不进角色状态；同一帧画本体与残影时不重复推进。
function drawCharBody(cx, g, ox, oy, sc, withAura, lookOverride, previewSkin) {
  if (g.key === 'naoya' && withAura && !lookOverride) drawNaoyaFx(cx, g, ox, oy, sc);
  // 怀玉篇：主角换高专造型（高专制服 + 各自的发型）。
  // 只换绘制用的外观 key，操作 / 技能 / 血条仍然走本体那一套；pose 也仍然按本体 key 取
  // （两套造型共用同一具骨架，比例完全一致，不需要另做插值）
  const hyKey = hyDuelOn ? HY_LOOK[g.key] : null;
  const hyLook = !!(hyKey && RIG.CHARS[hyKey]);
  const skin = g === A || g === B ? matchCharacterSkin(g.key, g === B ? 'B' : 'A') : previewSkin;
  const skinModel = characterSkinField(skin, 'model');
  const key = hyLook ? hyKey : (skinModel || (RIG.CHARS[g.key] ? g.key : 'gojo'));
  const accent = RIG.CHARS[key].accent || (RIG.CHARS[g.key] && RIG.CHARS[g.key].accent);
  const gs = (RIG.CHARS[key].gameScale || RIG_SCALE) * hySprScale();
  let pose = sampledPose(g);
  if(key==='gojoCat' && !uraumeFallFrozen(g) && !naoyaFrozen(g) && !miwaLateCutActive(g) && !g.todoDuelSwing){
    // 仅替换绘制姿态；保留五条悟原有的挥击帧、技能和判定。
    pose=catBattlePose(g);
  }
  if(g.key==='megumi'&&mahoCine&&mahoCine.owner===g&&!lookOverride){
    const lift=1-Math.pow(1-clamp(mahoCine.t/28,0,1),3);
    pose=Object.assign(RIG.blank(),{armA:-.84*lift,armB:1.05*lift,summonFacing:g.facing||1});
  }
  const finish = key === 'naoko' && !lookOverride ? naokoRushFinish.get(g) : null;
  const rush = key === 'naoko' && !lookOverride && (g.naoyaRush || (finish && frame<finish.until && finish.rush));
  let flipRush = false;
  if (rush) {
    const strike=rush.target && rush.target.naoyaImpactFx;
    const beat=Math.min(23,Math.floor(rush.elapsed*24/180));
    const alt=beat%4===3;
    const age=strike && naokoRushFx.has(strike) ? frame-strike.frame : Infinity;
    const phase=(rush.elapsed*24/180)%1;
    // Same punch and blend as the standalone preview; match facing to the rendered side.
    const p=!g.naoyaRush || (age>=0&&age<2) ? .041/.107 : phase;
    const idle=TODO_EDITOR_RIG.idleOf('naoya',frame*.016);
    pose=TODO_EDITOR_RIG.atkOf('naoya',p);
    const weight=clamp(p/.12,0,1)*clamp((1-p)/.16,0,1);
    for (const k of ['armA','armB','legA','legB','lean','lunge','bob'])
      pose[k]=(idle[k]||0)+((pose[k]||0)-(idle[k]||0))*weight;
    ox=clamp(alt?2*rush.foeX-ox:ox,30,duelRight(30));
    flipRush = (Math.sign(rush.foeX-ox) || -rush.dir) !== (g.facing||1);
  }
  pose.chosoBlood = g.chosoSurge > 0 ? .22+.43*(g.chosoLife||0)/300 : 0;
  if (lookOverride) pose.noShadow = true;            // 电光残影不落影
  cx.save();
  if (withAura && !lookOverride) cx.globalAlpha *= naoyaWardBodyAlpha(g);
  cx.translate(ox, oy);
  cx.scale((uraumeFallFrozen(g) ? g.uraumeFrozenFacing : g.facing || 1) * (flipRush?-1:1) * sc * gs, sc * gs);
  if (lookOverride && 'filter' in cx) cx.filter = lookOverride === 'naoya-lavender'
    ? 'grayscale(1) brightness(2) sepia(.48) hue-rotate(218deg) saturate(2.1)'
    : lookOverride === 'naoko-gold' ? 'grayscale(1) brightness(2) sepia(.72) saturate(1.45)' : 'grayscale(1) brightness(2.6)';
  try {
    RIG.draw(cx, key, null, pose);
  } catch (e) {
    if (cx.device) throw e;
    // 老内核缺某个 canvas API 时，把真实错因抖出来（只报一次），
    // 顺便保证下面的 restore 一定执行，不让整个人形把画布状态带歪
    if (!RIG_ERR[key]) {
      RIG_ERR[key] = 1;
      try { showRuntimeError('角色绘制失败（' + key + '）：' + ((e && e.message) || e), 'rig'); } catch (_) { }
    }
  }
  if (lookOverride && 'filter' in cx) cx.filter = 'none';
  cx.restore();
  if (lookOverride) delete pose.noShadow;
  if (withAura && accent) {
    cx.save();
    cx.strokeStyle = hexA(accent, 0.28);
    cx.lineWidth = 2 / sc;
    cx.beginPath(); cx.arc(ox, oy - 34 * sc, 42 * sc, 0, Math.PI * 2); cx.stroke();
    cx.restore();
  }
}
// 主菜单角色立绘：彩色光晕 + 角色全身像
function drawCharPortrait(cvEl, key, skin) {
  if (!cvEl) return;
  renderer.ui.paint(cvEl, pctx=>{
    const PW = cvEl.width, PH = cvEl.height;
    const c = CHARS[key] || CHARS.gojo;
    pctx.clearRect(0, 0, PW, PH);
    // 角色专属色光晕
    pctx.save();
    pctx.globalAlpha = 0.32;
    pctx.fillStyle = c.color;
    pctx.beginPath(); pctx.arc(PW / 2, PH * 0.55, PH * 0.36, 0, Math.PI * 2); pctx.fill();
    pctx.restore();
    // 底部地面阴影
    pctx.save();
    pctx.globalAlpha = 0.35;
    pctx.fillStyle = '#000';
    pctx.beginPath(); pctx.ellipse(PW / 2, PH * 0.93, PW * 0.3, 7, 0, 0, Math.PI * 2); pctx.fill();
    pctx.restore();
    const sc = PH / 180;
    drawCharBody(pctx, { key: key, facing: 1 }, PW / 2, PH * 0.92, sc, true, null, skin);
  });
}
/* 角色渲染自检：老内核最怕「画了但一个像素都没有」这种静默失败 ——
   背景正常、人物全空，还不报错。开局 3 秒后在离屏画布上试画一次五条悟，
   像素数异常就把错因和 UA 一起弹出来（正常设备不会看到任何东西）。 */
setTimeout(function rigSelfTest() {
  try {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 320;
    const x = c.getContext('2d');
    if (!x) { showRuntimeError('角色自检：拿不到 2D 上下文', 'rigtest'); return; }
    x.translate(120, 300); x.scale(1.2, 1.2);
    RIG.draw(x, 'gojo', null, {});
    const d = x.getImageData(0, 0, 240, 320).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    if (n < 60) showRuntimeError('角色自检：试画五条悟只有 ' + n + ' 个像素（canvas 兼容问题）', 'rigtest');
  } catch (e) {
    showRuntimeError('角色自检异常：' + ((e && e.message) || e), 'rigtest');
  }
}, 3000);
function drawHiguSmashWindup(g, x, y) {
  if (g.key !== 'higuruma' || !(g.eWind > 0)) return;
  const p = 1 - g.eWind / E_WINDUP;               // 0 → 1：越接近抡砸越大
  const gx = x + g.facing * 6, gy = y - g.h - 40 - p * 46;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(g.facing * (-0.9 + p * 1.5));
  const s = 1 + p * 1.05;
  ctx.fillStyle = '#c9a86a'; ctx.fillRect(-4, 0, 8, 44 * s);          // 柄
  ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2;
  ctx.fillRect(-15, -24 * s, 30 * s, 26 * s);                        // 锤头
  ctx.strokeRect(-15, -24 * s, 30 * s, 26 * s);
  ctx.restore();
  // 咒力汇聚
  ctx.save();
  ctx.strokeStyle = 'rgba(255,215,106,' + (0.35 + p * 0.5) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(gx, gy - 12 * s, 34 + p * 30, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawPlayer() {
  const g = gojo;
  // 真人：先画场上的人类与多魂异性体（压在真人之下）
  drawMahitoActors();
  const x = g.x, y = g.y;
  // 伏黑惠 → 魔虚罗的降临过场：茧化与破屏飞出期间不画人形本体（剪影改由 drawMgUnits 画）
  if (g.mahoCocoon > 0 || g.mahoWarp > 0) return;
  // 伏黑惠「潜影」：人沉在影子里 —— 本帧不画人形，只画地上一潭影子
  if (g.mgShadow > 0) { drawMgShadowPool(g); return; }
  // 乙骨「真爱」：庇护存在时，里香的半透明虚影始终跟在他身边
  // （蓄力/开炮时她会彻底显形；两种状态都由 rikaAnim 状态机驱动，人物压在她上面）
  // 新模型通高约 360 单位，乘 0.59 约 210px —— 约乙骨的 3 倍，站在他侧后方。
  // 锚点取蛇身盘绕处（模型原点），所以 y 要落在脚下再往下一点点。
  if (g.key === 'yuta') {
    // 里香：平时半透明虚影（挡伤时显形、纯爱炮时全显）
    // 允许她出画：贴墙时触须被裁掉就裁掉，不再夹边
    drawRika(rikaAnchorX(), rikaAnchorY(), RIKA_SCALE, rikaAnim.st, g);
  }
  drawCharBody(ctx, g, x, y, 1, true);
  // 鹿紫云：幻兽琥珀形态（肉体咒力风暴化）—— 自身缠绕青色火焰
  if (g.key === 'kashimo' && g.amber > 0) drawAmberFlames(x, y);
  // 鹿紫云「一生一次」：抵住致命伤时附带的 1 秒无敌 —— 环身旋转的防护电环
  if (g.key === 'kashimo' && g.amberWardT > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wbc = boltCol(), wcore = boltCore();
    for (let i = 0; i < 2; i++) {
      const rr = (i === 0 ? 46 : 34) + Math.sin(frame * 0.25 + i * 1.3) * 3;
      const a0 = frame * 0.07 + i * 1.2;
      ctx.strokeStyle = i === 0 ? hexA(wbc, .6) : hexA(wcore, .85);
      ctx.lineWidth = i === 0 ? 2.4 : 1.6;
      ctx.beginPath(); ctx.arc(x, y - g.h * 0.5, rr, a0, a0 + Math.PI * 1.35); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y - g.h * 0.5, rr, a0 + Math.PI, a0 + Math.PI * 1.72); ctx.stroke();
    }
    ctx.fillStyle = wcore; ctx.font = 'bold 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText('无 敌 ' + (g.amberWardT / 60).toFixed(1) + 's', x, y - g.h - 24);
    ctx.restore();
  }
  // 秤：大奖光环
  if (g.key === 'hakari' && g.jackpot > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(90,255,154,.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 34, 46 + Math.sin(frame * 0.2) * 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(90,255,154,.9)'; ctx.font = 'bold 15px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText('大 当 た り', x, y - g.h - 24);
    ctx.restore();
  }
  // 秤：老虎机摇奖中（无法操作）
  if (g.key === 'hakari' && g.rolling > 0 && slot) {
    ctx.save();
    ctx.fillStyle = '#5aff9a'; ctx.font = 'bold 13px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText('抽 选 中 … 无法操作', x, y - g.h - 24);
    ctx.restore();
  }
  // 甚尔：天逆鉾
  // 以前这里斜着画了一道白线当「鉾」，结果和手里那把刀并排看就是身上插了第二把刀。
  // 现在只留文字提示，武器交给素体自己画（weapon:'blade'）
  if (g.key === 'toji' && g.spear > 0) {
    ctx.save();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText('天逆鉾 · 术式无效', x, y - g.h - 24);
    ctx.restore();
  }
  // 乙骨：里香的庇护 / 储存术式的提示 / 庇护重塑倒计时
  if (g.key === 'yuta') {
    // 庇护：一层裹在身周的里香护盾
    if (g.shieldReady) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.5 + 0.5 * Math.sin(frame * 0.1);
      const rr = 44 + pulse * 3;
      // 极淡的一层内光，绝不能把人糊成一团白
      const sg = ctx.createRadialGradient(x, y - 34, rr * 0.55, x, y - 34, rr * 1.15);
      sg.addColorStop(0, 'rgba(168,216,255,0)');
      sg.addColorStop(0.72, 'rgba(168,216,255,' + (0.05 + 0.04 * pulse).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(x, y - 34, rr * 1.15, 0, Math.PI * 2); ctx.fill();
      // 外层咒力环
      ctx.setLineDash([13, 8]);
      ctx.lineDashOffset = -frame * 0.5;
      ctx.strokeStyle = 'rgba(168,216,255,' + (0.34 + 0.18 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(x, y - 34, rr * 0.84, rr, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // 内层实环
      ctx.strokeStyle = 'rgba(226,242,255,' + (0.18 + 0.12 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(x, y - 34, rr * 0.70, rr * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (g.shieldCd > 0 && g.hp > 0 && g.shieldCd < 90) {
      // 即将重塑：脚下先亮起一圈咒力
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const k = 1 - g.shieldCd / 90;
      ctx.strokeStyle = 'rgba(168,216,255,' + (0.5 * k) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(x, GROUND - 2, 34 * k + 6, 10 * k + 3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // 储存术式：周身环绕的光球（数量 = 队列长度，颜色 = 各自的术式：白 / 紫 / 金）
    // 队首那一个（下一发要放的）外面罩一圈淡淡的红色光晕，表示「已选定」
    for (let i = 0; i < g.yutaStore.length; i++) {
      const kind = g.yutaStore[i];
      const col = yutaOrbCol(kind), core = yutaOrbCore(kind);
      const ang = frame * 0.045 + i * (Math.PI * 2 / YUTA_STORE_MAX);
      const ox = x + Math.cos(ang) * 38;
      const oy = y - 40 + Math.sin(ang) * 22;
      const pulse = 0.85 + 0.15 * Math.sin(frame * 0.12 + i * 1.7);

      // ① 队首：淡淡的红色选定光晕
      if (i === 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rr = 26 * pulse;
        const rg = ctx.createRadialGradient(ox, oy, 9, ox, oy, rr);
        rg.addColorStop(0, 'rgba(255,60,80,0)');
        rg.addColorStop(0.52, 'rgba(255,74,96,.20)');
        rg.addColorStop(0.78, 'rgba(255,96,116,.34)');
        rg.addColorStop(0.90, 'rgba(255,64,84,.20)');
        rg.addColorStop(1, 'rgba(255,90,110,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.fill();
        // 一圈明显的细红环：套在球的外面，别被球自己的光晕盖住
        ctx.strokeStyle = 'rgba(255,86,108,' + (0.55 + 0.25 * Math.sin(frame * 0.16)).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ox, oy, 18.5 * pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // ② 光晕
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, 20 * pulse);
      glow.addColorStop(0, hexA(core, .95));
      glow.addColorStop(0.34, hexA(col, .72));
      glow.addColorStop(0.66, hexA(col, .26));
      glow.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(ox, oy, 20 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // ③ 实心球 + 暗描边 + 亮核：浅色球在亮背景上也分得清
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(ox, oy, 6.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(8,8,16,.62)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ox, oy, 6.6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = core;
      ctx.beginPath(); ctx.arc(ox, oy, 3.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // 日车：法槌「甩臂投掷」起手 —— 后摆蓄势 → 猛地前甩，法槌在这一段末尾脱手
  if (g.key === 'higuruma' && g.qWind > 0) {
    const p = 1 - g.qWind / Q_WIND;                  // 0 → 1
    const sx = x + g.facing * 10, sy = y - g.h + 10; // 肩关节
    // 挥臂残影弧
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,106,.5)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(sx, sy, 42, g.facing > 0 ? 0.9 : -0.3, g.facing > 0 ? 3.45 : 2.25);
    ctx.stroke();
    ctx.restore();
    // 法槌：后摆 → 前甩
    const swing = p < 0.55 ? 1.9 * (p / 0.55) : 1.9 - 2.6 * ((p - 0.55) / 0.45);
    const ang = g.facing > 0 ? swing : -swing;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.strokeStyle = '#e6d6b8'; ctx.lineWidth = 7; ctx.lineCap = 'round';   // 前臂
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 32); ctx.stroke();
    ctx.save();
    ctx.translate(0, 32);
    ctx.rotate(p < 0.55 ? -0.55 : 0.7);
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;                          // 槌柄
    ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-22, 0); ctx.stroke();
    ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2; // 槌头
    ctx.fillRect(-5, -9, 18, 18);
    ctx.strokeRect(-5, -9, 18, 18);
    ctx.restore();
    ctx.restore();
  }
  drawHiguSmashWindup(g, x, y);
  // 日车：处刑人之剑解放期间 —— 剑不常驻在手上。
  // 平时只留一圈金色咒力与头顶倒计时（表示「已解放、随时可唤」），
  // 剑本体只在按下 F 之后凝聚显现：蓄力时由 drawCharging 逐臂凝出，刺击与消散由这里画。
  // 注意：刺击/消散的判定只看 execShow —— 解放时间可能在蓄力途中走完，剑仍要打完这一击。
  if (g.key === 'higuruma' && (g.execSword > 0 || g.execArmed || g.execShow > 0)) {
    const stab = g.dash > 0;                    // 冲刺刺击时：剑前刺、更长更亮
    // 角色周身的金色咒力（已备好 / 解放中都会亮；比持剑时淡，避免误以为手上一直握着剑）
    if (g.execSword > 0 || g.execArmed) {
      const armed = g.execArmed && g.execSword <= 0;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,233,168,' +
        (armed ? 0.3 + Math.sin(frame * 0.32) * 0.18 : 0.22 + Math.sin(frame * 0.2) * 0.1) + ')';
      ctx.lineWidth = armed ? 2.6 : 2.2;
      ctx.beginPath(); ctx.arc(x, y - g.h / 2, 42 + Math.sin(frame * 0.18) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // 冲刺时：身前的金色速度残影
    if (stab) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.22 / i;
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(x - g.dashDir * (i * 26) - 6, y - g.h + 6, 12, g.h - 12);
      }
      ctx.restore();
    }
    // 剑：仅在刺击期间 + 消散的 14 帧内出现，消散时会缩小并淡出
    if (g.execShow > 0) {
      const fade = Math.min(1, g.execShow / 14);
      const scl = (stab ? 1.12 : 1) * (0.7 + 0.3 * fade);
      ctx.save();
      ctx.globalAlpha = fade;
      drawExecSword(x + g.facing * (stab ? 34 : 22), y - g.h / 2, g.facing, scl, stab);
      ctx.restore();
    }
    // 状态：未计时显示「已备好」，计时中显示剩余秒数
    ctx.save();
    ctx.font = 'bold 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
    if (g.execSword > 0) {
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('处刑人之剑　' + (g.execSword / 60).toFixed(1) + 's', x, y - g.h - 38);
    } else if (g.execArmed) {
      ctx.fillStyle = 'rgba(255,233,168,' + (0.7 + Math.sin(frame * 0.22) * 0.3) + ')';
      ctx.fillText('处刑人之剑 · 已备好（出剑后开始计时）', x, y - g.h - 38);
    }
    ctx.restore();
  }
  if (g.charging > 0) drawCharging(x, y, g);
}

// 处刑人之剑：金色十字星长剑（中心十字护手 + 四臂剑刃，主刃朝前）
// 形状还原参考图：细长的四角星 —— 前方主刃最长、上下两刃次之、后方短刃；
// 中心是一枚深棕色 X 形护手。持剑期间剑身有一道流光自后向前滑过。
// 剑形几何集中在 SW_GEO：蓄力动画要沿同样的四条臂「逐笔点亮」，必须共用同一份数据，
// 否则以后调整剑形时两处会不同步。
const SW_GEO = { MAIN: 106, MAIN_STAB: 118, SIDE: 40, BACK: 30, GA: 3, GB: 6 };
// 四臂折线（剑身局部坐标）。数组顺序＝蓄力时的点亮顺序：主刃 → 上刃 → 下刃 → 后刃
function execSwordArms(stab) {
  const MAIN = stab ? SW_GEO.MAIN_STAB : SW_GEO.MAIN;
  const SIDE = SW_GEO.SIDE, BACK = SW_GEO.BACK, GA = SW_GEO.GA, GB = SW_GEO.GB;
  const f = GA + 3, b = -(GA + 2);
  const seg = (p0, p1) => Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const arms = [
    { pts: [[f, GB], [MAIN, 0], [f, -GB]], tip: [MAIN, 0] },
    { pts: [[f, -GB], [0, -SIDE], [b, -GB]], tip: [0, -SIDE] },
    { pts: [[b, GB], [0, SIDE], [f, GB]], tip: [0, SIDE] },
    { pts: [[b, -GB], [-BACK, 0], [b, GB]], tip: [-BACK, 0] }
  ];
  for (const a of arms) a.len = seg(a.pts[0], a.pts[1]) + seg(a.pts[1], a.pts[2]);
  return arms;
}
// 取折线上 t(0..1) 处的点：蓄力时描笔头沿这一臂走，靠它定位光点位置
function armPoint(a, t) {
  const target = a.len * t;
  let acc = 0;
  for (let k = 1; k < a.pts.length; k++) {
    const p0 = a.pts[k - 1], p1 = a.pts[k];
    const sg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (acc + sg >= target) {
      const r = sg <= 0 ? 0 : (target - acc) / sg;
      return [p0[0] + (p1[0] - p0[0]) * r, p0[1] + (p1[1] - p0[1]) * r];
    }
    acc += sg;
  }
  const last = a.pts[a.pts.length - 1];
  return [last[0], last[1]];
}
function drawExecSword(cx, cy, dir, scale, stab) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir < 0 ? -s : s, s);           // 朝向：dir<0 时水平镜像
  const MAIN = stab ? SW_GEO.MAIN_STAB : SW_GEO.MAIN;  // 主刃（前）长度
  const SIDE = SW_GEO.SIDE;                 // 上下刃长度
  const BACK = SW_GEO.BACK;                 // 后刃长度
  const GA = SW_GEO.GA, GB = SW_GEO.GB;     // 凹谷分量：决定各臂的粗细（越小越细长）

  // 外层柔光晕
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 62);
  halo.addColorStop(0, 'rgba(255,246,210,' + (stab ? 0.5 : 0.28) + ')');
  halo.addColorStop(0.5, 'rgba(255,233,168,' + (stab ? 0.22 : 0.12) + ')');
  halo.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 四角星剑身：一个连续的内凹多边形 —— 前主刃最长、上下两刃次之、后方短刃
  // （臂与臂之间向内凹，形成参考图那种细长的四角星）
  const star = () => {
    ctx.beginPath();
    ctx.moveTo(MAIN, 0);
    ctx.lineTo(GA + 3, -GB);
    ctx.lineTo(0, -SIDE);
    ctx.lineTo(-(GA + 2), -GB);
    ctx.lineTo(-BACK, 0);
    ctx.lineTo(-(GA + 2), GB);
    ctx.lineTo(0, SIDE);
    ctx.lineTo(GA + 3, GB);
    ctx.closePath();
  };
  const blade = ctx.createLinearGradient(-BACK, 0, MAIN, 0);
  blade.addColorStop(0, 'rgba(255,246,210,.92)');
  blade.addColorStop(0.4, 'rgba(255,252,238,.99)');
  blade.addColorStop(1, 'rgba(255,240,190,.85)');
  ctx.save();
  ctx.shadowColor = 'rgba(255,232,150,.95)';
  ctx.shadowBlur = stab ? 24 : 12;
  ctx.fillStyle = blade;
  star(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,206,96,.9)';
  ctx.lineWidth = 1.4;
  star(); ctx.stroke();
  ctx.restore();

  // 流光：裁剪在剑身内，一道亮带自后向前滑过 + 中线亮筋
  ctx.save();
  star(); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const flow = (frame * 0.03) % 1;
  const fx0 = -BACK + flow * (MAIN + BACK);
  const fg = ctx.createLinearGradient(fx0 - 26, 0, fx0 + 26, 0);
  fg.addColorStop(0, 'rgba(255,255,255,0)');
  fg.addColorStop(0.5, 'rgba(255,255,255,.95)');
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fg;
  ctx.fillRect(fx0 - 26, -SIDE, 52, SIDE * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-BACK + 4, 0); ctx.lineTo(MAIN - 8, 0); ctx.stroke();
  ctx.restore();

  // 中心 X 形护手（深色，还原参考图中心的深棕十字）
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b4a1e'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, -7.5); ctx.lineTo(9, 7.5);
  ctx.moveTo(-9, 7.5); ctx.lineTo(9, -7.5);
  ctx.stroke();
  ctx.strokeStyle = '#2e2109'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, -7.5); ctx.lineTo(9, 7.5);
  ctx.moveTo(-9, 7.5); ctx.lineTo(9, -7.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,250,230,.95)';
  ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 剑尖十字星闪（缓慢旋转 + 呼吸）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(MAIN, 0);
  ctx.rotate(frame * 0.03);
  const SS = stab ? 22 : 13;
  ctx.strokeStyle = 'rgba(255,250,226,' + (0.65 + Math.sin(frame * 0.32) * 0.25) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-SS, 0); ctx.lineTo(SS, 0);
  ctx.moveTo(0, -SS); ctx.lineTo(0, SS);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
function drawCharging(x, y, g) {
  const prog = 1 - g.charging / (g.chargeMax || 85);
  const cx0 = x + g.facing * 56, cy0 = y - g.h / 2;
  // ---------- 乙骨忧太：按当前蓄的术式给不同的聚气演出 ----------
  if (g.key === 'yuta') {
    const dir = g.facing;
    const mx = x + dir * 46, my = y - g.h * 0.55;
    // 终结技「纯爱大炮」：咒力向环抱的掌心聚拢，凝成一发炮
    if (g.chargeSkill === 'r') {
      drawOrb(mx, my, 5 + prog * 16, '#c07aff', 'rgba(60,16,130,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const rr = (30 + i * 20) * (0.6 + prog * 0.9);
        const a0 = frame * (0.05 + i * 0.03) * (i ? -1 : 1);
        ctx.strokeStyle = hexA('#c07aff', 0.35 + prog * 0.5);
        ctx.lineWidth = 2.4 - i * 0.6;
        ctx.beginPath(); ctx.arc(x, y - g.h * 0.55, rr, a0, a0 + Math.PI * 1.4); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y - g.h * 0.55, rr, a0 + Math.PI, a0 + Math.PI * 1.7); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const kind = g.yutaCast;
    const col = yutaSpellCol(kind);
    // 咒言（白）：蓄力只做「吸气」—— 空气向内收，一个字都不出现
    if (kind === 'kotodama') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const rr = 150 - prog * 108 + i * 16;                 // 由外向内收
        ctx.strokeStyle = hexA(col, (0.30 - i * 0.05) * (0.25 + prog * 0.75));
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(mx, my, rr, -0.75, 0.75); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx, my, rr, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
      }
      const aura = ctx.createRadialGradient(mx, my, 0, mx, my, 20 + prog * 34);
      aura.addColorStop(0, hexA(col, 0.30 * prog));
      aura.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(mx, my, 20 + prog * 34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // 宇守罗弹：掌心里那一点空气开始弯 —— 没有颜色，只看得到光线被扭
    if (kind === 'usorodan') {
      const r = 8 + prog * (YUTA_ORB_R - 12);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(mx, my, r * 0.35, mx, my, r);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.72, 'rgba(230,238,255,' + (0.03 + prog * 0.05).toFixed(3) + ')');
      lg.addColorStop(0.93, 'rgba(245,248,255,' + (0.07 + prog * 0.16).toFixed(3) + ')');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.06 + prog * 0.16).toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mx, my, r * 0.92, 0.4, 2.6); ctx.stroke();
      ctx.restore();
      return;
    }
    // 雅各布天梯：吟唱 —— 天顶聚起一团金光，六颗光点绕着它转，光索还没落下来
    // 场上有魔虚罗时，它头顶也会同步出现同样的聚光
    if (kind === 'jaki') {
      const gy = 44;
      const spots = [];
      if (sukuna && isFinite(sukuna.x)) spots.push(sukuna.x);
      if (mahoraga && mahoraga.alive && isFinite(mahoraga.x)) spots.push(mahoraga.x);
      if(agitoTarget())spots.push(agitoTarget().x);
      if (!spots.length) spots.push(x);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const tx of spots) {
        const cg = ctx.createRadialGradient(tx, gy, 0, tx, gy, 40 + prog * 90);
        cg.addColorStop(0, 'rgba(255,248,214,' + (0.30 + prog * 0.50).toFixed(3) + ')');
        cg.addColorStop(0.45, 'rgba(255,214,120,' + (0.16 + prog * 0.30).toFixed(3) + ')');
        cg.addColorStop(1, 'rgba(255,214,120,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(tx, gy, 40 + prog * 90, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 6; i++) {
          const a = frame * 0.045 + i * Math.PI / 3;
          const rr = 56 + prog * 34;
          const px2 = tx + Math.cos(a) * rr * 1.35, py2 = gy + Math.sin(a) * rr * 0.42;
          ctx.fillStyle = 'rgba(255,246,214,' + (0.55 + 0.35 * Math.sin(frame * 0.2 + i)).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(px2, py2, 2.2 + prog * 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,226,150,' + (0.18 + prog * 0.20).toFixed(3) + ')';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px2, py2);
          ctx.lineTo(tx + Math.cos(a - 0.28) * rr * 1.35, gy + Math.sin(a - 0.28) * rr * 0.42);
          ctx.stroke();
        }
        const lg = ctx.createLinearGradient(0, gy, 0, GROUND);
        lg.addColorStop(0, 'rgba(255,243,196,' + (0.10 + prog * 0.22).toFixed(3) + ')');
        lg.addColorStop(1, 'rgba(255,243,196,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(tx - 2 - prog * 3, gy, 4 + prog * 6, GROUND - gy);
      }
      ctx.restore();
      return;
    }
    // 兜底（理论上不会走到）：一颗中性光球
    drawOrb(mx, my, 6 + prog * 12, '#a8d8ff', 'rgba(0,40,110,0)');
    return;
  }
  if (g.key === 'gojo') {
    // 五条悟：上「苍」下「赫」双球螺旋融合
    const conv = Math.min(1, prog / 0.78);
    const swx = Math.sin(prog * 16) * 30 * (1 - conv);
    const swy = Math.cos(prog * 16) * 16 * (1 - conv);
    if (conv < 1) {
      const blueX = cx0 + swx, blueY = cy0 - 72 * (1 - conv) + swy;
      const redX = cx0 - swx, redY = cy0 + 44 * (1 - conv) - swy;
      drawOrb(blueX, blueY, 13 + conv * 4, '#4aa8ff', 'rgba(30,80,220,0)');
      drawOrb(redX, redY, 13 + conv * 4, '#ff6a4a', 'rgba(220,60,30,0)');
      if(catEffectsOn(g===B?'B':'A')){
        GojoCatVFX.paint(ctx,'charge',{x:blueX,y:blueY,r:13+conv*4,t:frame,type:'blue'});
        GojoCatVFX.paint(ctx,'charge',{x:redX,y:redY,r:13+conv*4,t:frame,type:'redOrb'});
      }
      ctx.save();
      ctx.strokeStyle = 'rgba(200,160,255,' + (0.25 + conv * 0.5) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(blueX, blueY);
      ctx.lineTo((blueX + redX) / 2 + rand(-8, 8), (blueY + redY) / 2 + rand(-8, 8));
      ctx.lineTo(redX, redY);
      ctx.stroke();
      ctx.restore();
    } else {
      const grow = (prog - 0.78) / 0.22;
      drawOrb(cx0, cy0, 16 + grow * 18, '#c07aff', 'rgba(90,20,160,0)');
      if(catEffectsOn(g===B?'B':'A'))GojoCatVFX.paint(ctx,'charge',{x:cx0,y:cy0,r:16+grow*18,t:frame,type:'purpleOrb'});
      ctx.save();
      ctx.strokeStyle = 'rgba(220,180,255,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx0, cy0, 26 + grow * 18 + Math.sin(frame * 0.4) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    return;
  }
  // ---------- 虎杖悠仁：横跨整个屏幕的白色虚线裁剪线（无红线、无光点） ----------
  if (g.key === 'yuji') {
    const ly = y - g.h / 2;
    const grow = Math.min(1, prog / 0.65);
    const cx = W / 2;                        // 以屏幕中心为基准展开
    const half = grow * (W / 2 + 60);        // 展开完毕必定超出屏幕两端，与玩家站位无关
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.2 + prog * 0.7) + ')';
    ctx.lineWidth = 1.4 + prog * 1.6;
    ctx.setLineDash([13, 9]);
    ctx.beginPath();
    ctx.moveTo(cx - half, ly);
    ctx.lineTo(cx + half, ly);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }
  // ---------- 日车宽见：处刑人之剑「凝聚成形」 ----------
  // 平时手上没有剑。按下 F 之后：手心先聚出咒力核心 → 金色咒力从四面八方汇入 →
  // 四条剑臂由暗到亮依次凝出 → 全部凝成的一瞬间成剑（闪光 + 震屏），随即冲刺刺击。
  if (g.key === 'higuruma') {
    const dir = g.facing;
    const swx = x + dir * 22, swy = y - g.h / 2;   // 与刺击时的持剑位置一致
    // 1) 手心的咒力核心（剑的「种子」）
    drawOrb(swx, swy, 4 + prog * 7, '#ffd76a', 'rgba(120,80,0,0)');

    // 3) 剑身凝聚：整体由小到大、由虚到实，四臂逐笔凝出
    const arms = execSwordArms(false);
    const growK = Math.min(1, prog / 0.34);        // 形体长出来
    const alphaK = Math.min(1, prog / 0.16);       // 从虚到实
    const armK = Math.max(0, Math.min(4, ((prog - 0.2) / 0.72) * 4));
    const sc = 0.5 + 0.5 * growK;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.78 * alphaK;
    ctx.translate(swx, swy);
    ctx.scale(dir < 0 ? -sc : sc, sc);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < arms.length; i++) {
      const a = arms[i];
      const t = Math.max(0, Math.min(1, armK - i));
      ctx.beginPath();
      ctx.moveTo(a.pts[0][0], a.pts[0][1]);
      for (let k = 1; k < a.pts.length; k++) ctx.lineTo(a.pts[k][0], a.pts[k][1]);
      ctx.closePath();                             // 每条臂本身是一个闭合三角，可以填充
      if (t <= 0) {
        // 还没凝出：只留一层随成形进度加深的暗影，边缘流动虚线暗示「待凝聚」
        ctx.fillStyle = 'rgba(46,33,9,' + (0.62 * growK * alphaK).toFixed(3) + ')';
        ctx.fill();
        ctx.setLineDash([6, 7]);
        ctx.lineDashOffset = -frame * 0.4;
        ctx.strokeStyle = 'rgba(255,215,106,' + (0.3 * alphaK).toFixed(3) + ')';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      } else if (t < 1) {
        ctx.fillStyle = 'rgba(46,33,9,' + (0.62 * growK * (1 - t)).toFixed(3) + ')';
        ctx.fill();
        ctx.setLineDash([a.len * t, 9999]);        // 只画出这一臂的前 t 段＝正在凝出
        ctx.strokeStyle = 'rgba(255,250,226,.95)';
        ctx.lineWidth = 3;
        ctx.shadowColor = 'rgba(255,196,64,.95)';
        ctx.shadowBlur = 13;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;
        const hp = armPoint(a, t);                 // 凝聚笔头
        ctx.fillStyle = 'rgba(255,255,242,.98)';
        ctx.beginPath(); ctx.arc(hp[0], hp[1], 3.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(255,238,160,' + (0.72 + Math.sin(frame * 0.3 + i) * 0.24) + ')';
        ctx.lineWidth = 3;
        ctx.shadowColor = 'rgba(255,196,64,.95)';
        ctx.shadowBlur = 14;
        ctx.stroke();                              // 已凝出：金色轮廓光呼吸
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();

    return;
  }
  // ---------- 鹿紫云一 ----------
  if (g.key === 'kashimo') {
    // F「回授电击」蓄力（演出第一段）：
    // 十道电环绕身浮现、逐个点亮、随蓄力越收越紧 —— 它们马上会一环环飞出去箍住目标
    if (g.chargeSkill === 'f') {
      const bc = boltCol(), bcore = boltCore();
      const tgt = ((sukuna && sukuna.hp > 0 && (sukuna.chargeMark || 0) >= CHARGE_MAX)
                ? sukuna
                : (mahoraga && mahoraga.alive && (mahoraga.chargeMark || 0) >= CHARGE_MAX) ? mahoraga : null);
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // ---- 十道环：绕身旋转、逐个点亮、越蓄越紧 ----
      const bx = x, by0 = y - g.h * 0.62;
      const lit = Math.floor(prog * CHARGE_MAX + 1e-6);
      for (let i = 0; i < CHARGE_MAX; i++) {
        const a = i * (Math.PI * 2 / CHARGE_MAX) + frame * 0.03;
        const rr = 44 * (1 - prog * 0.4);
        const gx = bx + Math.cos(a) * rr, gy = by0 + Math.sin(a) * rr * 0.74;
        ctx.strokeStyle = i < lit ? hexA(bcore, 0.95) : 'rgba(130,170,185,0.28)';
        ctx.lineWidth = i < lit ? 2.2 : 1.2;
        ctx.beginPath(); ctx.arc(gx, gy, 5.5 * (1 - prog * 0.2), 0, Math.PI * 2); ctx.stroke();
      }
      // 掌心的引信：小小一颗，不抢戏
      ctx.fillStyle = hexA(bcore, 0.4 + prog * 0.5);
      ctx.beginPath(); ctx.arc(cx0, cy0, 3 + prog * 5, 0, Math.PI * 2); ctx.fill();
      // ---- 目标身上：十点还挂着，正是待会儿要被箍住的位置 ----
      if (tgt) {
        const tx = tgt.x, ty = tgt.y - tgt.h / 2;
        for (let i = 0; i < CHARGE_MAX; i++) {
          const a = i * (Math.PI * 2 / CHARGE_MAX) - 1.5 + Math.sin(frame * 0.03 + i) * 0.12;
          const rr = 24 + Math.sin(frame * 0.08 + i * 1.3) * 3;
          ctx.fillStyle = hexA(i % 2 ? bcore : bc, 0.28 + prog * 0.5);
          ctx.beginPath();
          ctx.arc(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr * 1.15, 2.4 + prog * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        // 还没拉起来的那条连线：虚弱、断续
        ctx.strokeStyle = hexA(bc, 0.10 + prog * 0.22);
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.quadraticCurveTo((cx0 + tx) / 2, (cy0 + ty) / 2 - 18, tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      return;
    }
    // R 第二形态：幻兽琥珀冲击波 —— 身前凝聚的紫色炮口
    const mzx = x + g.facing * (34 + prog * 26), mzy = cy0;
    ctx.save();
    // 汇聚中的紫色咒力球
    drawOrb(cx0, cy0, 7 + prog * 12, '#c07aff', 'rgba(50,0,110,0)');
    // 炮口：一圈圈收缩的能量环
    for (let i = 0; i < 4; i++) {
      const rr = 14 + (1 - prog) * (46 + i * 14);
      ctx.strokeStyle = 'rgba(192,122,255,' + (0.25 + prog * 0.55) + ')';
      ctx.lineWidth = 2.5 - i * 0.4;
      ctx.beginPath(); ctx.arc(mzx, mzy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    // 炮口核心：越蓄越亮
    ctx.fillStyle = 'rgba(226,196,255,' + (0.35 + prog * 0.6) + ')';
    ctx.beginPath(); ctx.arc(mzx, mzy, 8 + prog * 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + prog * 0.6) + ')';
    ctx.beginPath(); ctx.arc(mzx, mzy, 3 + prog * 12, 0, Math.PI * 2); ctx.fill();
    // 前方预告的炮口指向线
    ctx.strokeStyle = 'rgba(226,196,255,' + (0.18 + prog * 0.5) + ')';
    ctx.lineWidth = 2 + prog * 8;
    ctx.beginPath(); ctx.moveTo(mzx, mzy); ctx.lineTo(g.facing > 0 ? W : 0, mzy); ctx.stroke();
    // 周身缠绕的青色火焰 + 招来的雷电
    ctx.strokeStyle = 'rgba(216,180,255,' + (0.5 + prog * 0.5) + ')';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a0 = i * 1.257 + frame * 0.12;
      const r0 = 26 + 78 * (1 - prog);
      let px = cx0 + Math.cos(a0) * r0, py = cy0 + Math.sin(a0) * r0;
      ctx.beginPath(); ctx.moveTo(px, py);
      for (let k = 1; k <= 3; k++) {
        const tt = k / 3;
        px = cx0 + Math.cos(a0) * r0 * (1 - tt) + rand(-6, 6);
        py = cy0 + Math.sin(a0) * r0 * (1 - tt) + rand(-6, 6);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(180,140,255,' + (0.3 + prog * 0.5) + ')';
    ctx.beginPath(); ctx.arc(cx0, cy0, 20 + Math.sin(frame * 0.3) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    return;
  }
  // ---------- 伏黑甚尔：从体内咒灵取出咒具 ----------
  if (g.key === 'toji') {
    ctx.save();
    ctx.strokeStyle = 'rgba(244,244,252,' + (0.4 + prog * 0.55) + ')';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a0 = -1.25 + i * 0.62;
      const r0 = 26 + prog * 52 + i * 3;
      const bx = x + g.facing * Math.cos(a0) * r0 * 0.92;
      const by = cy0 + Math.sin(a0) * r0 * 0.62;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(g.facing * a0 * 0.55);
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-17, -4); ctx.lineTo(-17, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(7, -3); ctx.moveTo(15, 0); ctx.lineTo(7, 3); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.15 + prog * 0.3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx0, cy0, 22 + prog * 26, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    return;
  }
  // ---------- 秤金次：一掷千金 —— 身前的筹码柱 ----------
  // 不画老虎机（那是领域的事）：这里是赌注一摞摞码起来，蓄力越久堆得越高
  if (g.key === 'hakari') {
    // 1) 头顶的「押注」进度环
    ctx.save();
    ctx.strokeStyle = 'rgba(255,226,122,.26)'; ctx.lineWidth = 5; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(x, y - g.h - 32, 21, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
    ctx.strokeStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(x, y - g.h - 32, 21, Math.PI * 0.85, Math.PI * 0.85 + Math.PI * 1.3 * prog); ctx.stroke();
    ctx.restore();
    // 2) 三摞筹码：随进度一层层码高（位置固定，不抖动）
    const base = Math.round(prog * 9);
    const cols = [
      { ox: 14,  n: Math.max(0, base - 2) },
      { ox: 40,  n: base },
      { ox: 66,  n: Math.max(0, base - 1) },
    ];
    ctx.save();
    for (const c of cols) {
      const cx0 = x + g.facing * c.ox;
      for (let k = 0; k < c.n; k++) {
        const cy0 = y - 4 - k * 6;
        const tint = k % 2 ? '#5aff9a' : '#ffe27a';
        // 每一枚：侧看的椭圆盘 + 底缘暗边（做出厚度）
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath(); ctx.ellipse(cx0, cy0 + 2, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = tint;
        ctx.beginPath(); ctx.ellipse(cx0, cy0, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(cx0, cy0, 12, 5, 0, 0, Math.PI * 2); ctx.stroke();
        // 盘面上的白圈（筹码的识别特征）
        ctx.strokeStyle = 'rgba(253,253,245,.85)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(cx0, cy0, 6, 2.5, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
    // 3) 汇聚中的赌金（粒子在 update 里由 hakariChargeFx 生成）
    return;
  }
  // ---------- 两面宿傩 ----------
  // F「开」：掌心拢起一点火种，火舌绕着打转（真正的火箭要蓄满才发）
  if (g.key === 'ryomen' && g.chargeSkill === 'f') {
    const mx = x + g.facing * 46, my = y - g.h * 0.52;
    const R = 6 + prog * 15;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(mx, my, 0, mx, my, R * 2.6);
    fg.addColorStop(0, 'rgba(255,244,208,' + (0.5 + prog * 0.45).toFixed(3) + ')');
    fg.addColorStop(0.34, 'rgba(255,150,60,' + (0.30 + prog * 0.40).toFixed(3) + ')');
    fg.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(mx, my, R * 2.6, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) {                        // 绕掌心的三圈火舌
      const a0 = frame * (0.16 + i * 0.05) + i * 2.1;
      const rr = R * (1.5 + i * 0.55);
      ctx.strokeStyle = 'rgba(255,' + (150 + i * 30) + ',60,' + (0.22 + prog * 0.45).toFixed(3) + ')';
      ctx.lineWidth = 2.2 - i * 0.3;
      ctx.beginPath(); ctx.arc(mx, my, rr, a0, a0 + 1.05); ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // Q「解」：只蓄气，不提前露线 —— 手里拢一团越来越亮的白光，头顶报「解 × N」
  if (g.key === 'ryomen') {
    const nCut = ryoQCutCount(g);
    // 掌心的聚合点 + 进度环（三段刻度＝三秒，一眼看出还能不能再蓄）
    const hx1 = x + g.facing * 40, hy1 = y - g.h * 0.55;
    const rr0 = 15;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(hx1, hy1, 0, hx1, hy1, 16 + prog * 14);
    cg.addColorStop(0, 'rgba(255,255,255,' + (0.30 + prog * 0.52).toFixed(3) + ')');
    cg.addColorStop(0.5, 'rgba(255,150,120,' + (0.10 + prog * 0.22).toFixed(3) + ')');
    cg.addColorStop(1, 'rgba(255,120,90,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(hx1, hy1, 16 + prog * 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 3; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(hx1, hy1, rr0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,238,230,.95)';
    ctx.beginPath(); ctx.arc(hx1, hy1, rr0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); ctx.stroke();
    for (let i = 1; i <= 3; i++) {                        // 三秒刻度：蓄满一道就亮一道
      const a3 = -Math.PI / 2 + (Math.PI * 2 * i) / 3;
      ctx.strokeStyle = i <= nCut - 1 ? 'rgba(255,110,86,.95)' : 'rgba(255,255,255,.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx1 + Math.cos(a3) * (rr0 - 3), hy1 + Math.sin(a3) * (rr0 - 3));
      ctx.lineTo(hx1 + Math.cos(a3) * (rr0 + 4), hy1 + Math.sin(a3) * (rr0 + 4));
      ctx.stroke();
    }
    ctx.restore();
    // 斩击数：直接在头顶写出来，不用玩家自己数
    ctx.save();
    ctx.font = 'bold 14px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,232,224,.92)';
    ctx.fillText('解 × ' + nCut, x, y - g.h - 26);
    ctx.restore();
    return;
  }
}
function hexA(hex, a) {
  if (!hex || typeof hex !== 'string' || hex.length < 7) hex = '#ff3a3a';
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}
function gojoFxSide(fx){return ((fx.cast&&fx.cast.caster)||fx.owner||A)===B?'B':'A'}
function catEffectsOn(side){
  if(hyDuelOn||!window.GojoCatVFX)return false;
  const skin=matchCharacterSkin('gojo',side);
  return !!skin&&skin.id==='gojoCat';
}
// 实战弹体和终斩反击共用材质。演出只传局部时钟，不创建碰撞实体。
function drawGojoSkillOrb(p,clock){
  const x=p.x,y=p.y,r=p.r,tau=2*Math.PI;
  ctx.save();
  if(p.type==='blue'){
    const prog=p.t/p.life,pulse=1+Math.sin(clock*.25)*(.10+prog*.10),k=r/16;
    if(p.pullR){
      ctx.strokeStyle='rgba(126,203,255,'+(.10+prog*.14)+')';ctx.lineWidth=2;
      ctx.setLineDash([10,12]);ctx.beginPath();ctx.arc(x,y,p.pullR,0,tau);ctx.stroke();ctx.setLineDash([]);
    }
    for(let i=0;i<3;i++){
      const ph=(clock*.02+i/3)%1;
      ctx.strokeStyle='rgba(126,203,255,'+(.55*(1-ph))+')';ctx.lineWidth=2.5*k;
      ctx.beginPath();ctx.arc(x,y,(20+ph*90)*k,0,tau);ctx.stroke();
    }
    drawOrb(x,y,r*pulse,'#4aa8ff','rgba(30,80,220,0)');
    ctx.strokeStyle='rgba(200,230,255,.8)';ctx.lineWidth=2;
    for(let i=0;i<2;i++){
      const a=clock*.35+i*Math.PI;
      ctx.beginPath();ctx.arc(x,y,r*pulse+8,a,a+1.4);ctx.stroke();
    }
  }else if(p.type==='redOrb'){
    drawOrb(x,y,r,'#ff5a3a','rgba(200,30,10,0)');
    const dir=Math.sign(p.vx);
    ctx.strokeStyle='rgba(255,150,110,'+(.35+Math.sin(clock*.3)*.15)+')';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(x-dir*r*1.4,y,r*1.2,0,tau);ctx.stroke();
    ctx.strokeStyle='rgba(255,90,60,.5)';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x-dir*r*2.6,y,r*.9,0,tau);ctx.stroke();
  }else if(p.type==='purpleOrb'){
    drawOrb(x,y,r,'#c07aff','rgba(90,20,160,0)');
    ctx.strokeStyle='rgba(220,180,255,.75)';ctx.lineWidth=2.5;
    for(let i=0;i<3;i++){
      const a=clock*.3+i*2.1;
      ctx.beginPath();ctx.arc(x,y,r+7,a,a+1.2);ctx.stroke();
    }
  }
  ctx.restore();
}
function drawOrb(ox, oy, r, core, edge) {
  const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r * 2.2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, core);
  grad.addColorStop(1, edge);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(ox, oy, r * 2.2, 0, Math.PI * 2); ctx.fill();
}
// 玻璃球：乙骨「宇守罗弹」的光弹（蓄力预览与飞行中的弹体共用同一套材质）
// 关键三层：① 球外一圈柔光 ② 几乎透明的玻璃体 + 内部流动的纹路 ③ 上缘反光 / 右下折射光与高光点
function drawGlassOrb(ox, oy, r, col, core) {
  if (!(r > 0.6)) return;
  col = col || yutaSpellCol('usorodan');
  core = core || yutaSpellCore('usorodan');
  // ① 球外的紫色柔光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(ox, oy, r * 0.7, ox, oy, r * 1.9);
  halo.addColorStop(0, hexA(col, .30));
  halo.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(ox, oy, r * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  // ② 玻璃体：中心几乎透明，边缘略厚（越靠边越像玻璃壳）
  const body = ctx.createRadialGradient(ox - r * 0.30, oy - r * 0.36, r * 0.08, ox, oy, r * 1.02);
  body.addColorStop(0, hexA(core, .26));
  body.addColorStop(0.5, hexA(col, .10));
  body.addColorStop(0.85, hexA(col, .20));
  body.addColorStop(1, hexA(col, .05));
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
  // 玻璃内部缓慢流动的两道纹路
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = hexA(core, .34);
  ctx.lineWidth = Math.max(1, r * 0.07);
  const a1 = frame * 0.045;
  ctx.beginPath(); ctx.arc(ox, oy, r * 0.66, a1, a1 + 1.5); ctx.stroke();
  ctx.strokeStyle = hexA(col, .28);
  const a2 = -frame * 0.065;
  ctx.beginPath(); ctx.arc(ox, oy, r * 0.42, a2, a2 + 2.0); ctx.stroke();
  // 上缘反光（主）+ 下缘折射光（次）：玻璃的两条亮边
  ctx.strokeStyle = 'rgba(255,255,255,.72)';
  ctx.lineWidth = Math.max(1.3, r * 0.085);
  ctx.beginPath(); ctx.arc(ox, oy, r * 0.95, Math.PI * 1.04, Math.PI * 1.92); ctx.stroke();
  ctx.strokeStyle = hexA(col, .55);
  ctx.lineWidth = Math.max(1, r * 0.065);
  ctx.beginPath(); ctx.arc(ox, oy, r * 0.95, Math.PI * 0.06, Math.PI * 0.86); ctx.stroke();
  // ③ 左上的柔光高光 + 一点硬高光 + 右下的反射光点
  const sp = ctx.createRadialGradient(ox - r * 0.34, oy - r * 0.40, 0, ox - r * 0.34, oy - r * 0.40, r * 0.54);
  sp.addColorStop(0, 'rgba(255,255,255,.92)');
  sp.addColorStop(0.35, 'rgba(255,255,255,.45)');
  sp.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sp;
  ctx.beginPath(); ctx.arc(ox - r * 0.34, oy - r * 0.40, r * 0.54, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.96)';
  ctx.beginPath(); ctx.ellipse(ox - r * 0.36, oy - r * 0.46, r * 0.145, r * 0.085, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hexA(core, .5);
  ctx.beginPath(); ctx.arc(ox + r * 0.42, oy + r * 0.44, r * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTodoBro() {
  for (const actor of (brawl() ? [A, B] : [A])) {
    if (!actor) continue;
    const bro = actor.todoBro;
    if (!bro) continue;
    if (frame >= bro.until || actor.hp <= 0) continue;
    const age = frame - bro.born, life = bro.until - frame;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, age / 4) * Math.min(1, life / (bro.key === 'yuji' ? 18 : 9));
    drawCharBody(ctx, bro, bro.x, bro.y, 1, true);
    ctx.restore();
  }
}
