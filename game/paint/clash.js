let battleClockText = '';
function syncBattleClock() {
  const text = !duelFilm && state === 'play' && (!brawl() || HY_DUEL.on || brawlNoTimer()) ? fmtTime(battleSecs()) : '';
  if (text === battleClockText) return;
  battleClockText = text;
  const clock = document.getElementById('battleClock');
  if (!clock) return;
  clock.style.display = text ? 'flex' : 'none';
  if (text) clock.textContent = text;
}
// 领域对抗的画面独立于技能状态。挑战方尚未正式展开时，也能用原领域绘制器预演。
const clashSceneLayers = [];
let clashSceneSource = null, clashSceneSize = 0;
const clashSceneTicks = [-1, -1];
function clashSceneDomain(key, owner, target, age, boss, active) {
  const cast = { caster: owner, target: target };
  const d = active ? { ...clashDomainVisual(active) } : { owner: owner, cast: cast, t: age, dur: 480 };
  switch (key) {
    case 'gojo': d.type = 'void'; drawVoidDomain(d); break;
    case 'ryomen': d.ryomen = !boss; drawShrineDomain(d); break;
    case 'yuji': d.dur = YR_HOLD; d.intro = YUJI_DOMAIN_INTRO; d.out = 60; drawYujiStation(d); break;
    case 'higuruma':
      d.dur = COURT_INTRO + COURT_DUR + 20; d.intro = COURT_INTRO; d.tier = 1;
      drawCourt(d); break;
    case 'hakari': {
      const previousIntro = slotIntro;
      if (!active) slotIntro = { t: Math.min(age, SLOT_INTRO), dur: SLOT_INTRO };
      try { drawHakariCasino(d); drawSlotMachine(casinoPhases().machDy); }
      finally { slotIntro = previousIntro; }
      break;
    }
    case 'yuta': d.dur = YUTA_DOMAIN_DUR + 20; d.intro = 40; drawYutaDomain(d); break;
    case 'jogo': d.dur = JOGO.rDur; drawJogoDomain(d); break;
    case 'mahito': d.dur = MAHITO.domDur; drawMahitoDomain(d); break;
    case 'yuki': drawYukiSky(d); break;
  }
}
function drawClashScene(c) {
  const versus = brawl();
  const left = gojo, right = versus ? B : sukuna;
  const leftKey = left && left.key, rightKey = versus ? right && right.key : 'ryomen';
  if (!left || !right || !DOMAIN_CLASH[leftKey] || !DOMAIN_CLASH[rightKey]) return null;
  const age = c.t, finish = c.resolved ? clamp(c.shatter / 46, 0, 1) : 0;
  const actors = [left, right], keys = [leftKey, rightKey];
  const playerOnLeft = c.resolved && c.playerOnLeft != null ? c.playerOnLeft : clashPlayerOnLeft();
  const colors = [DOMAIN_CLASH[leftKey].color, DOMAIN_CLASH[rightKey].color];
  if (colors[0] === colors[1]) colors[1] = CLASH_FOE;
  // 场景底图降频绘制，裂口和镜头仍每帧更新。
  const low = FX_LOW;
  const interval = low || Q_AUTO.level>=1 ? 8 : 4;
  const winnerIndex = c.result > 0 ? 0 : 1;
  const sceneSize = Math.min(domainWidth(), low ? 576 : 800);
  const savedSeed = RNG_S;
  const mainDevice=ctx.device;
  const fresh = clashSceneSource !== battleSnapshots.identity(c) || clashSceneSize !== sceneSize ||
    clashSceneLayers.some(t=>!t || t.dead || t.device!==ctx.device);
  try {
    for (let i = 0; i < 2; i++) {
      if (finish === 1 && i !== winnerIndex) continue;
      const sceneTick = low && c.resolved ? -2 : Math.floor((age + i * interval / 2) / interval);
      if (mainDevice && !fresh) clashSceneLayers[i].used=mainDevice.frame;
      if (!fresh && clashSceneTicks[i] === sceneTick) continue;
      const width=sceneSize,height=Math.round(width*H/W),main=ctx;
      const draw=b=>{
        ctx=b;
        ctx.save();
        try {
          ctx.setTransform(width/W,0,0,height/H,0,0);
          ctx.clearRect(0,0,W,H);
          drawBackground();
          const boss = !versus && i === 1;
          const won = c.resolved && (i === 0 ? c.result > 0 : c.result < 0);
          const active = won && domains.find(d => d.clashSettled && !d.collapsing &&
            (boss ? d.type === 'shrine' && !d.ryomen : d.owner === actors[i]));
          clashSceneDomain(keys[i], actors[i], actors[1-i], clamp(age + 26, 1, 294), boss, active);
        } finally { ctx.restore(); ctx=main; }
      };
      if (main.device) {
        const t=main.layer('clash'+i,width,height,draw);
        t.device=main.device;
        clashSceneLayers[i]=t;
      } else {
        let layer=clashSceneLayers[i];
        if (!layer || layer.fbo) layer=clashSceneLayers[i]=document.createElement('canvas');
        if (layer.width!==width || layer.height!==height) { layer.width=width; layer.height=height; }
        draw(layer.getContext('2d'));
      }
      clashSceneTicks[i]=sceneTick;
    }
    clashSceneSource = battleSnapshots.identity(c);
    clashSceneSize = sceneSize;
  } finally { RNG_S = savedSeed; }

  const waveAge = c.resolved ? c.shatter : age < 24 ? age : (age - 24) % 32;
  const swell = Math.pow(clamp(1 - waveAge / 22, 0, 1), 1.6);
  const impact = c.resolved || age < 24 ? swell : Math.max(swell * .52, c.pulse * .80);
  if (!playerOnLeft) colors.reverse();
  const balance = c.wheel ? .5 : (playerOnLeft ? c.val : 100 - c.val) / 100;
  const resultSide = (c.result || 0) * (playerOnLeft ? 1 : -1);
  const center = W * (.5 + (balance - .5) * .70 + resultSide * finish * finish);
  const reveal = clamp((age + 5) / 24, 0, 1) * (1 - finish);
  const edge = [];
  for (let i = 0; i <= 24; i++) {
    const x = center + (Math.sin(i * 2.16) * 11 + Math.sin(i * .56) * 17 + Math.sin(i * .72 - age * .055) * (5 + impact * 8)) * reveal;
    edge.push({ x: x, y: i * H / 24, w: reveal * (1.6 + (i * 13 % 9) * .6 + impact * 8) });
  }
  return { layers: playerOnLeft ? clashSceneLayers : [clashSceneLayers[1], clashSceneLayers[0]], colors: colors, playerOnLeft: playerOnLeft, edge: edge, impact: impact, reveal: reveal, age: age, waveAge: waveAge, finish: finish, center: center, winnerIndex: playerOnLeft ? winnerIndex : 1 - winnerIndex, direction: c.resolved ? resultSide : (balance >= .5 ? 1 : -1) };
}
function paintClashScene(scene) {
  if (scene.finish === 1) {
    ctx.drawImage(scene.layers[scene.winnerIndex], 0, 0, W, H);
    return;
  }
  const edge = scene.edge;
  function plot(side, reverse) {
    for (let i = 0; i < edge.length; i++) {
      const point = edge[reverse ? edge.length - 1 - i : i];
      const x = point.x + side * point.w;
      if (i === 0 && !reverse) ctx.moveTo(x, point.y);
      else ctx.lineTo(x, point.y);
    }
  }
  if (ctx.device) GameRender.EffectRenderer.clash(ctx,scene);
  else {
    ctx.drawImage(scene.layers[0], 0, 0, W, H);
    ctx.save();
    ctx.beginPath(); plot(0, false);
    ctx.lineTo(W * 3, H); ctx.lineTo(W * 3, 0); ctx.closePath(); ctx.clip();
    ctx.drawImage(scene.layers[1], 0, 0, W, H);
    ctx.restore();
  }
  if (scene.reveal <= 0) return;
  ctx.save();
  ctx.globalAlpha = scene.reveal;
  ctx.beginPath(); plot(-1, false); plot(1, true); ctx.closePath();
  ctx.fillStyle = '#0b0813'; ctx.fill();
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = scene.colors[i];
    ctx.shadowColor = scene.colors[i];
    ctx.shadowBlur = FX_LOW ? 0 : 8 + scene.impact * 10;
    ctx.lineWidth = 1.8 + scene.impact;
    ctx.beginPath(); plot(i ? 1 : -1, false); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  const strength = clash.resolved || scene.age < 24 ? 1 : .58;
  for (let ring = 0; ring < 2; ring++) {
    const p = (scene.waveAge - ring * 5) / 25;
    if (p < 0 || p >= 1) continue;
    const spread = 1 - Math.pow(1 - p, 2);
    ctx.globalAlpha = scene.reveal * strength * (1 - p) * (ring ? .30 : .74);
    ctx.lineWidth = (ring ? 2 : 5) * (1 - p) + 1;
    for (let i = 0; i < 2; i++) {
      ctx.strokeStyle = scene.colors[i];
      ctx.beginPath();
      ctx.ellipse(scene.center, H * .49, 18 + spread * 235, 48 + spread * 190, 0,
        i ? -Math.PI / 2 : Math.PI / 2, i ? Math.PI / 2 : Math.PI * 1.5);
      ctx.stroke();
    }
  }
  // 短促飞离接触面的气流，和主裂口留出间距。
  const p = scene.waveAge / 20;
  if (p < 1) {
    const origin = scene.center;
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const lane = (i * 71 % 193) - 96;
      const x = origin + side * (54 + p * (112 + i * 6));
      const y = H * .49 + lane * (1 + p * .6);
      const length = (22 + i % 5 * 7) * (1 - p * .7);
      ctx.globalAlpha = scene.reveal * strength * (1 - p) * .66;
      ctx.strokeStyle = scene.colors[side > 0 ? 1 : 0]; ctx.lineWidth = 1 + i % 3;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + side * length, y + lane * .12);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function applyClashCamera(scene) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hit = scene.impact;
  const settle = 1 - scene.finish;
  const zoom = 1 + settle * (.045 + .031 * scene.reveal) + hit * .11;
  const beat = scene.age + (clash.resolved ? clash.shatter : 0);
  const drift = clamp((W / 2 - scene.center) * .14, -32, 32) * settle;
  const dx = drift + hit * (Math.sin(beat * 1.51) * 15 - scene.direction * 7);
  const dy = Math.sin(beat * 1.96) * hit * 9;
  const tilt = Math.sin(beat * .77) * hit * .026;
  // 按旋转后的可视范围夹住偏移，震屏时也不会露出地图外。
  const edgeX = Math.abs(Math.cos(tilt)) * W + Math.abs(Math.sin(tilt)) * H;
  const edgeY = Math.abs(Math.cos(tilt)) * H + Math.abs(Math.sin(tilt)) * W;
  const marginX = Math.max(0, (zoom * W - edgeX) / 2);
  const marginY = Math.max(0, (zoom * H - edgeY) / 2);
  ctx.translate(W / 2, H / 2);
  ctx.rotate(tilt);
  ctx.translate(clamp(dx, -marginX, marginX), clamp(dy, -marginY, marginY));
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H / 2);
}
function drawClashSceneHud(c, scene) {
  if (c.wheel) { drawBrawlClashWheel(true); return; }
  if (c.resolved) {
    if (!brawl()) drawClashUI(true);
    return;
  }
  const names = [DOMAIN_CLASH[gojo.key].name, brawl() ? DOMAIN_CLASH[B.key].name : '伏魔御厨子'];
  if (!scene.playerOnLeft) names.reverse();
  const name = names.join('  ×  ');
  const remaining = clamp(1 - c.t / CLASH_DUR, 0, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,18,.78)'; ctx.fillRect(W / 2 - 174, 86, 348, 53);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px "Microsoft YaHei"'; ctx.fillStyle = '#fff';
  ctx.fillText(brawl() ? name : '领域对抗 · ' + name, W / 2, 100);
  ctx.font = '13px "Microsoft YaHei"';
  ctx.fillText(settings.simpleClash ? '按住 ' + keyLabel('blink') + ' / 屏幕压制' : '连点 ' + keyLabel('blink') + ' / 领域展开压制', W / 2, 122);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(W / 2 - 174, 136, 348, 3);
  ctx.fillStyle = scene.colors[0]; ctx.fillRect(W / 2 - 174, 136, 348 * remaining, 3);
  ctx.restore();
}
