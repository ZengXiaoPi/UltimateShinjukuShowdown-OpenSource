function drawMiwaLateCut(target) {
  if (!miwaLateCutActive(target)) return;
  const { dir, festival } = target.miwaLateCut;
  const x = target.x, y = target.y - target.h * 0.52;
  const half = Math.max(16, target.w * 0.65 || 0);
  ctx.save();
  ctx.strokeStyle = festival ? '#fff0bc' : '#9ee8ff';
  ctx.shadowColor = festival ? '#ff56c9' : '#77cfff';
  ctx.shadowBlur = 9;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - dir * half, y + 10);
  ctx.lineTo(x + dir * half, y - 10);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.48;
  ctx.beginPath();
  ctx.moveTo(x - dir * half + 4, y + 14);
  ctx.lineTo(x + dir * half + 4, y - 6);
  ctx.stroke();
  ctx.restore();
}
function drawMiwaFx(actor) {
  if (!actor || actor.key !== 'miwa') return;
  if (miwaFestival(actor)) { drawMiwaFestivalStance(actor); return; }
  const stance = actor.miwaStance;
  const domain = stance && (stance.slot === 'r' ? stance : stance.domain);
  ctx.save();
  ctx.strokeStyle = '#aeefff';
  if (stance && stance.slot === 'e' && frame < stance.until) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(actor.x, actor.y, 26, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (miwaDomainActive(actor)) {
    const age = frame - domain.start;
    ctx.beginPath();
    ctx.ellipse(actor.x, actor.y, MIWA_DOMAIN_RADIUS, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(72,180,220,.19)';
    ctx.fill();
    ctx.strokeStyle = '#9ce6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#c1f6ff';
    for (let i = 0; i < 4; i++) {
      const travel = age * .0225 - i * .25;
      if (travel <= 0) continue;
      const radius = travel % 1;
      ctx.globalAlpha = Math.min(1, radius * 5) * (1 - radius) * .78;
      ctx.beginPath();
      ctx.ellipse(actor.x, actor.y, MIWA_DOMAIN_RADIUS * radius, 18 * radius, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const width = 58, x = actor.x - width / 2, y = actor.y - actor.h - 25;
    const progress = clamp((domain.until - frame) / (domain.until - domain.start), 0, 1);
    ctx.fillStyle = 'rgba(10,22,35,.85)';
    ctx.fillRect(x - 1, y - 1, width + 2, 7);
    ctx.fillStyle = '#aeefff';
    ctx.fillRect(x, y, width * progress, 5);
  }
  const pulse = actor.miwaDomainPulse;
  if (pulse && frame - pulse.frame < 12) {
    const progress = (frame - pulse.frame) / 12;
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = pulse.finalSlash ? '#e3f9ff' : '#aeefff';
    ctx.lineWidth = pulse.finalSlash ? 4 : 2;
    ctx.beginPath();
    ctx.ellipse(actor.x, actor.y - 18, MIWA_DOMAIN_RADIUS * (.4 + .6 * progress), 10 + 12 * progress, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function miwaFlashAge(cut) {
  return cut && frame >= cut.start && frame < cut.until ? frame - cut.start : Infinity;
}
function miwaSceneAge() {
  return Math.min(miwaFlashAge(A && A.miwaCutFx), miwaFlashAge(B && B.miwaCutFx));
}
function drawMiwaFlashBack() {
  const age = miwaSceneAge();
  if (age >= 11) return;
  ctx.save();
  const festival = [A, B].some(a => a && a.miwaCutFx && a.miwaCutFx.festival && miwaFlashAge(a.miwaCutFx) < 11);
  ctx.fillStyle = festival ? '#290d3a' : '#080b12';
  ctx.globalAlpha = .4 * Math.min(1, (11 - age) / 7);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
function drawMiwaFlashLine(actor) {
  const cut = actor && actor.miwaCutFx;
  if (!cut || frame < cut.start || frame >= cut.until) return;
  if (cut.festival) { drawMiwaFestivalLine(cut); return; }
  ctx.save();
  ctx.globalAlpha = Math.min(1, (cut.until - frame) / 9) * (cut.hit ? 1 : .62);
  ctx.lineWidth = cut.hit ? 2.5 : 1.5;
  ctx.strokeStyle = '#dceaf2';
  ctx.shadowColor = '#b4cbdc';
  ctx.shadowBlur = cut.hit ? 6 : 3;
  ctx.beginPath();
  ctx.moveTo(cut.from, cut.fromY);
  ctx.lineTo(cut.x, cut.y);
  ctx.stroke();
  ctx.restore();
}


// 夏祭猫影：花瓣、折扇刀芒和纸灯。所有运动都由现有视觉计时驱动。
function miwaFestivalPetal(x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-size, 0);
  ctx.quadraticCurveTo(-size * .1, -size * .85, size, 0);
  ctx.quadraticCurveTo(size * .12, size * .78, -size, 0); ctx.fill();
  ctx.restore();
}
function drawMiwaFestivalBloom(r) {
  const p = clamp(r.t / r.dur, 0, 1), rr = r.r1 * (.18 + .82 * (1 - (1 - p) * (1 - p)));
  const kind = r.miwaFestival, blade = kind === 'blade', guard = kind === 'guard';
  if (kind === 'parry') {
    ctx.save(); ctx.translate(r.x, r.y); ctx.scale(r.dir || 1, 1);
    ctx.globalAlpha *= (1 - p) * (1 - p);
    ctx.globalCompositeOperation = 'lighter';
    miwaFestivalPetal(0, 0, 22 * (1 - p), -.83, '#fff2ca');
    miwaFestivalPetal(0, 0, 12 * (1 - p), .57, '#ffb1dc');
    for (let i = 0; i < 7; i += FX_LOW ? 2 : 1) {
      const a = -1.18 + i * .39;
      const d = rr * (.36 + (i * 3 % 7) * .10);
      miwaFestivalPetal(Math.cos(a) * d, Math.sin(a) * d, 1.7 + i % 3, a, i % 2 ? '#ffa4d9' : '#ffe0a2');
    }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(r.x, r.y); ctx.scale(r.dir || 1, 1);
  ctx.globalAlpha *= (1 - p);
  ctx.globalCompositeOperation = 'lighter';
  if (blade || guard) {
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * (1 - j * .14), rr * (blade ? .64 : 1 - j * .1), -.55,
        blade ? -1.85 + j * .22 : 0, blade ? 1.1 - j * .14 : Math.PI * 2);
      ctx.strokeStyle = ['#9b55fa','#ff73ce','#ffeab4'][j]; ctx.lineWidth = [5,3,1.5][j]; ctx.stroke();
    }
  }
  const n = guard ? 16 : 9;
  for (let i = 0; i < n; i += FX_LOW ? 2 : 1) {
    const a = i * 2.399963 + p * .7, reach = rr * (.56 + (i % 5) * .12);
    const trail = kind === 'petals' ? p * (i % 4) * 15 : 0;
    miwaFestivalPetal(Math.cos(a) * reach + trail, Math.sin(a) * reach * .72 - p * 7,
      (i % 3 + 2) * (1 - p * .5), a + p * 3, ['#ffa5dc','#b581ff','#ffe3a0'][i % 3]);
  }
  ctx.restore();
}
function miwaFestivalGuardFront(actor) {
  const dir = actor.facing || 1;
  return { dir, x: actor.x + dir * 35, y: actor.y - actor.h * .49 };
}
function drawMiwaFestivalGuard(actor) {
  const stance = actor.miwaStance;
  if (!stance || stance.slot !== 'e' || frame >= stance.until) return;
  const { dir, x, y } = miwaFestivalGuardFront(actor);
  ctx.save(); ctx.translate(x,y); ctx.scale(dir,1);
  const age = frame - stance.start;
  ctx.globalAlpha *= .72 * Math.min(1, .72 + age / 4, (stance.until - frame) / 3);
  const edge = ctx.createLinearGradient(0,-30,0,30);
  edge.addColorStop(0, 'rgba(231,124,255,0)');
  edge.addColorStop(.23, '#ff9bdd');
  edge.addColorStop(.5, '#fff3cb');
  edge.addColorStop(.77, '#ff9bdd');
  edge.addColorStop(1, 'rgba(231,124,255,0)');
  ctx.beginPath(); ctx.moveTo(0,-30); ctx.quadraticCurveTo(24,0,0,30);
  ctx.strokeStyle = 'rgba(174,87,207,.28)'; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.55; ctx.stroke();
  ctx.restore();
}
function drawMiwaFestivalStance(actor) {
  const stance = actor.miwaStance;
  const domain = stance && (stance.slot === 'r' ? stance : stance.domain);
  if (miwaDomainActive(actor)) {
    const age = frame - domain.start, radius = MIWA_DOMAIN_RADIUS;
    const p = clamp((domain.until - frame) / (domain.until - domain.start), 0, 1);
    ctx.save(); ctx.translate(actor.x, actor.y);
    ctx.beginPath(); ctx.ellipse(0,0,radius,18,0,0,Math.PI * 2);
    ctx.fillStyle = 'rgba(143,53,186,.24)'; ctx.fill();
    ctx.strokeStyle = '#eea0f1'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0,0,radius * .89,14,0,0,Math.PI * 2);
    ctx.strokeStyle = '#ffe1a9'; ctx.lineWidth = 1; ctx.stroke();
    for (let i = 0; i < 10; i += FX_LOW ? 2 : 1) {
      const a = i * Math.PI / 5 + age * .015;
      const x = Math.cos(a) * radius * .95, y = Math.sin(a) * 16, height = 10 + 5 * Math.cos(a * 2 + age * .06);
      ctx.globalAlpha = .5 + .32 * (1 + Math.sin(a + age * .07)) / 2;
      ctx.fillStyle = '#c76bbe'; ctx.fillRect(x - 3, y - height - 3, 6, 8);
      ctx.fillStyle = '#ffeaad'; ctx.fillRect(x - 1.5, y - height - 2, 3, 6);
      miwaFestivalPetal(x * .73, y - 25 - 9 * Math.sin(a), 3, a, '#ffb0e4');
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(25,9,39,.92)'; ctx.fillRect(-30,-actor.h - 26,60,7);
    ctx.fillStyle = '#ffadf0'; ctx.fillRect(-29,-actor.h - 25,58 * p,5);
    ctx.restore();
  }
  const pulse = actor.miwaDomainPulse;
  if (pulse && frame >= pulse.frame && frame - pulse.frame < 12) {
    drawMiwaFestivalBloom({ x:actor.x, y:actor.y - 18, t:frame - pulse.frame, dur:12,
      r1:MIWA_DOMAIN_RADIUS, miwaFestival:'guard', dir:1 });
  }
}
function drawMiwaFestivalLine(cut) {
  const age = frame - cut.start, fade = Math.min(1, (cut.until - frame) / 10) * (cut.hit ? 1 : .68);
  const dx = cut.x - cut.from, dy = cut.y - cut.fromY, len = Math.hypot(dx,dy);
  if (len < 1) return;
  ctx.save(); ctx.translate(cut.from,cut.fromY); ctx.rotate(Math.atan2(dy,dx));
  ctx.globalAlpha *= fade;
  ctx.globalCompositeOperation = 'lighter';
  const wide = cut.festival === 2 ? 1.2 : 1;
  const baseAlpha = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = baseAlpha * [.35, .7, 1][i];
    ctx.strokeStyle = ['#924fff','#ff69cd','#fff0be'][i];
    ctx.lineWidth = [4.1,2,.95][i] * wide * (1 - age / 28);
    ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(len * .52, (i - 2) * 1.8, len,0); ctx.stroke();
  }
  ctx.globalAlpha = baseAlpha * .7;
  const petals = cut.festival === 2 ? 15 : 10;
  for (let i = 0; i < petals; i += FX_LOW ? 2 : 1) {
    const x = (i + 1) * len / (petals + 1), y = (i % 2 ? 1 : -1) * (3 + age * (.5 + (i % 3) * .19));
    miwaFestivalPetal(x, y, 1.5 + (i % 3) * .55, i + age * .14, i % 2 ? '#ff9fe2' : '#ffe3a0');
  }
  ctx.restore();
}
