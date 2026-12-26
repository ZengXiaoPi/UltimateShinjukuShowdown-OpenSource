// ---------- 训练场：室内道场背景 ----------
function paintTrainBackdrop(ctx) {
  // 墙面
  const wall = ctx.createLinearGradient(0, 0, 0, GROUND);
  wall.addColorStop(0, '#120f18');
  wall.addColorStop(0.55, '#1e1723');
  wall.addColorStop(1, '#2a1f27');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, GROUND);

  // 下半截木裙墙
  const wains = ctx.createLinearGradient(0, 326, 0, GROUND);
  wains.addColorStop(0, '#2f2118');
  wains.addColorStop(1, '#1b120d');
  ctx.fillStyle = wains;
  ctx.fillRect(0, 326, W, GROUND - 326);
  ctx.strokeStyle = 'rgba(94,64,42,.30)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 332); ctx.lineTo(x, GROUND); ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,160,.035)';
    ctx.fillRect(x + 2, 332, 2, GROUND - 332);
  }
  // 裙墙压条
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(0, 324, W, 8);
  ctx.fillStyle = 'rgba(255,214,160,.10)';
  ctx.fillRect(0, 326, W, 2);
  // 裙墙腰线 + 踢脚线
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(0, 398, W, 7);
  ctx.fillStyle = 'rgba(255,210,160,.09)';
  ctx.fillRect(0, 398, W, 2);
  ctx.fillStyle = '#2a1a12';
  ctx.fillRect(0, 462, W, 8);

  // 顶部横梁 + 榫卯
  const beam = ctx.createLinearGradient(0, 0, 0, 50);
  beam.addColorStop(0, '#3a2418');
  beam.addColorStop(1, '#21140d');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, W, 50);
  ctx.fillStyle = '#180e08';
  ctx.fillRect(0, 47, W, 7);
  for (let x = 60; x < W; x += 120) {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(x, 7, 8, 40);
    ctx.fillStyle = 'rgba(255,214,160,.08)';
    ctx.fillRect(x + 8, 7, 2, 40);
  }

  // 障子门：左右各两扇
  const dy = 84, dh = 242, dw = 166;
  const doors = [34, 218, 582, 766];
  for (let i = 0; i < doors.length; i++) {
    const dx = doors[i];
    // 门框
    ctx.fillStyle = '#2a1b12';
    ctx.fillRect(dx - 8, dy - 8, dw + 16, dh + 16);
    ctx.fillStyle = '#3d2a1c';
    ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 4);
    // 纸面
    const paper = ctx.createLinearGradient(0, dy, 0, dy + dh);
    paper.addColorStop(0, 'rgba(240,228,196,.84)');
    paper.addColorStop(0.6, 'rgba(226,210,174,.74)');
    paper.addColorStop(1, 'rgba(204,186,148,.68)');
    ctx.fillStyle = paper;
    ctx.fillRect(dx, dy, dw, dh);
    // 细格栅
    ctx.strokeStyle = 'rgba(62,38,22,.82)';
    ctx.lineWidth = 3;
    ctx.strokeRect(dx, dy, dw, dh);
    ctx.beginPath();
    for (let c = 1; c <= 3; c++) {
      const gx = dx + dw * c / 4;
      ctx.moveTo(gx, dy); ctx.lineTo(gx, dy + dh);
    }
    for (let r = 1; r <= 6; r++) {
      const gy = dy + dh * r / 7;
      ctx.moveTo(dx, gy); ctx.lineTo(dx + dw, gy);
    }
    ctx.stroke();
    // 门脚暖光
    const dg = ctx.createLinearGradient(0, dy + dh, 0, dy + dh - 140);
    dg.addColorStop(0, 'rgba(255,214,150,.16)');
    dg.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = dg;
    ctx.fillRect(dx, dy, dw, dh);
    // 门槛阴影
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(dx - 8, dy + dh + 6, dw + 16, 7);
    ctx.fillStyle = 'rgba(255,210,160,.08)';
    ctx.fillRect(dx - 8, dy + dh + 5, dw + 16, 2);
  }

  // 中央挂轴
  const cx = W / 2;
  ctx.strokeStyle = 'rgba(20,14,10,.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 28, 50); ctx.lineTo(cx - 28, 96);
  ctx.moveTo(cx + 28, 50); ctx.lineTo(cx + 28, 96);
  ctx.stroke();
  ctx.fillStyle = '#38210f';
  ctx.fillRect(cx - 44, 92, 88, 9);
  ctx.fillRect(cx - 44, 291, 88, 9);
  const scrollG = ctx.createLinearGradient(cx - 38, 0, cx + 38, 0);
  scrollG.addColorStop(0, '#cdbc96');
  scrollG.addColorStop(0.5, '#efe4c8');
  scrollG.addColorStop(1, '#c9b892');
  ctx.fillStyle = scrollG;
  ctx.fillRect(cx - 38, 100, 76, 194);
  ctx.strokeStyle = 'rgba(90,68,40,.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - 38, 100, 76, 194);
  ctx.fillStyle = '#241a12';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "KaiTi","Microsoft YaHei",serif';
  ctx.fillText('修', cx, 152);
  ctx.fillText('行', cx, 202);
  ctx.fillStyle = '#a83226';
  ctx.fillRect(cx + 15, 246, 15, 15);
  ctx.fillStyle = '#f6e9cf';
  ctx.font = 'bold 10px "Microsoft YaHei"';
  ctx.fillText('印', cx + 22.5, 254);

  // 两盏纸灯
  for (const lx of [300, 660]) {
    const glow = ctx.createRadialGradient(lx, 116, 6, lx, 116, 122);
    glow.addColorStop(0, 'rgba(255,206,130,.30)');
    glow.addColorStop(1, 'rgba(255,206,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 122, 0, 244, 250);
    ctx.strokeStyle = 'rgba(30,20,14,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, 50); ctx.lineTo(lx, 84); ctx.stroke();
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(lx - 14, 82, 28, 6);
    const lg = ctx.createRadialGradient(lx - 5, 106, 2, lx, 112, 32);
    lg.addColorStop(0, '#fff3cc');
    lg.addColorStop(0.55, '#ffdf9e');
    lg.addColorStop(1, '#e9b45e');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(lx, 112, 19, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(150,100,45,.38)';
    ctx.lineWidth = 1;
    for (const oy of [-9, 0, 9]) {
      const hw = 19 * Math.sqrt(Math.max(0, 1 - (oy / 27) * (oy / 27)));
      ctx.beginPath(); ctx.moveTo(lx - hw, 112 + oy); ctx.lineTo(lx + hw, 112 + oy); ctx.stroke();
    }
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(lx - 10, 136, 20, 5);
    ctx.strokeStyle = 'rgba(110,70,35,.7)';
    ctx.beginPath();
    ctx.moveTo(lx, 141); ctx.lineTo(lx, 156);
    ctx.moveTo(lx - 4, 141); ctx.lineTo(lx - 6, 152);
    ctx.moveTo(lx + 4, 141); ctx.lineTo(lx + 6, 152);
    ctx.stroke();
  }

  // 左侧兵器架
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(128, 466, 74, 10, 0, 0, Math.PI * 2); ctx.fill();
  for (const rx of [72, 184]) {
    ctx.fillStyle = '#3a2416';
    ctx.fillRect(rx - 4, 352, 8, 114);
    ctx.fillStyle = 'rgba(255,210,160,.10)';
    ctx.fillRect(rx - 4, 352, 2, 114);
  }
  for (const ry of [380, 412]) {
    ctx.fillStyle = '#4a3020';
    ctx.fillRect(64, ry, 128, 7);
    ctx.fillStyle = 'rgba(255,214,160,.12)';
    ctx.fillRect(64, ry, 128, 2);
  }
  // 三把木刀斜靠在架上
  const swords = [[100, 466, 82, 356], [134, 466, 122, 350], [172, 466, 186, 362]];
  for (const sw of swords) {
    dummyLimb(sw[0], sw[1], sw[2], sw[3], 6, '#8a5a32', '#4a2a12', ctx);
    dummyLimb(sw[0], sw[1], sw[0] + (sw[2] - sw[0]) * 0.22, sw[1] + (sw[3] - sw[1]) * 0.22, 9, '#3d2412', '#241208', ctx);
  }

  // 木地板
  const floor = ctx.createLinearGradient(0, GROUND, 0, H);
  floor.addColorStop(0, '#573a26');
  floor.addColorStop(0.3, '#3a2416');
  floor.addColorStop(1, '#1c1009');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  // 横向板缝（近处间距更大）
  ctx.strokeStyle = 'rgba(12,6,3,.5)';
  ctx.lineWidth = 1.5;
  for (const oy of [5, 14, 27, 44, 66]) {
    const gy = GROUND + oy;
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }
  // 纵向板缝（向灭点收拢）
  ctx.strokeStyle = 'rgba(12,6,3,.34)';
  ctx.lineWidth = 1.2;
  for (let gx = -80; gx <= W + 80; gx += 80) {
    const xt = W / 2 + (gx - W / 2) * 0.55;
    ctx.beginPath(); ctx.moveTo(xt, GROUND); ctx.lineTo(gx, H); ctx.stroke();
  }
  // 地板反光
  const sheen = ctx.createLinearGradient(0, GROUND, 0, H);
  sheen.addColorStop(0, 'rgba(255,206,150,.10)');
  sheen.addColorStop(0.4, 'rgba(255,206,150,.02)');
  sheen.addColorStop(1, 'rgba(0,0,0,.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  // 门在地板上的光池
  for (const dx of doors) {
    const pcx = dx + dw / 2;
    const pool = ctx.createRadialGradient(pcx, GROUND + 6, 4, pcx, GROUND + 6, 150);
    pool.addColorStop(0, 'rgba(255,214,150,.13)');
    pool.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.ellipse(pcx, GROUND + 8, 140, 42, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 地面高光线
  ctx.strokeStyle = 'rgba(255,210,160,.16)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();

}

let trainBackdrop = null;
function drawTrainBg() {
  if (!trainBackdrop || trainBackdrop.width !== cv.width || trainBackdrop.height !== cv.height) {
    const layer = document.createElement('canvas');
    layer.width = cv.width;
    layer.height = cv.height;
    const paint = layer.getContext('2d');
    paint.scale(layer.width / W, layer.height / H);
    paintTrainBackdrop(paint);
    layer.renderVersion=1;
    trainBackdrop = layer;
  }
  ctx.drawImage(trainBackdrop, 0, 0, W, H);
  // 空气里的浮尘
  for (let i = 0; i < 14; i++) {
    const mx = ((i * 137 + frame * 0.35) % (W + 40)) - 20;
    const my = 120 + ((i * 83) % 260) + Math.sin(frame * 0.02 + i) * 6;
    ctx.fillStyle = 'rgba(255,224,170,.16)';
    ctx.beginPath(); ctx.arc(mx, my, 1.2, 0, Math.PI * 2); ctx.fill();
  }

  // 暗角
  const vig = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // 复位文字基线 / 对齐，避免影响后续世界层绘制
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function todoStageRhythm(seq) {
  const age = Math.max(0, frame - seq.start);
  const step = age / 30;
  const beat = Math.pow(1 - step % 1, 3);
  const sway = Math.sin(step * Math.PI / 2);
  const hit = clamp(1 - (frame - (seq.stageBeat == null ? -Infinity : seq.stageBeat)) / 12, 0, 1);
  return { beat, sway, hit, step };
}
let todoStageBackdrop = null;
function prepareTodoStageBackdrop() {
  const layer = document.createElement('canvas');
  layer.renderVersion=1;
  layer.width = W;
  layer.height = H;
  const ctx = layer.getContext('2d');
  ctx.fillStyle = '#11081e';
  ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, GROUND);

  // 弧形灯墙嵌在金属框里，中心留暗，让三人的动作更清楚。
  const wall = ctx.createRadialGradient(0, -135, 8, 0, -126, 270);
  wall.addColorStop(0, '#533360');
  wall.addColorStop(.55, '#312047');
  wall.addColorStop(1, '#12091f');
  ctx.fillStyle = wall;
  ctx.fillRect(-W, -H, W * 2, H);
  // 深紫幕布、香槟金门拱与乳白色灯珠。
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    const curtain = ctx.createLinearGradient(143, 0, 260, 0);
    curtain.addColorStop(0, '#1d102a');
    curtain.addColorStop(.26, '#633052');
    curtain.addColorStop(.53, '#29152f');
    curtain.addColorStop(.76, '#472340');
    curtain.addColorStop(1, '#140b20');
    ctx.fillStyle = curtain;
    ctx.beginPath();
    ctx.moveTo(124, -270);
    ctx.bezierCurveTo(126, -155, 179, -149, 156, -43);
    ctx.lineTo(330, -28); ctx.lineTo(330, -270);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9e687f';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(139, -233);
    ctx.bezierCurveTo(138, -184, 187, -144, 170, -57);
    ctx.stroke();
    ctx.restore();
  }
  for (const radius of [104, 111, 135, 141]) {
    ctx.beginPath();
    ctx.ellipse(0, -34, radius, radius * .94, 0, Math.PI, 2 * Math.PI);
    ctx.lineTo(radius, -13);
    ctx.moveTo(-radius, -34); ctx.lineTo(-radius, -13);
    ctx.strokeStyle = radius === 135 ? '#b68080' : '#67445f';
    ctx.lineWidth = radius === 135 ? 2 : 1;
    ctx.stroke();
  }
  todoStageBackdrop = layer;
  return layer;
}
function drawTodoDuelStage(seq) {
  const { beat, sway, hit, step } = todoStageRhythm(seq);
  const age = frame - seq.start;
  const pulse = Math.max(0, 1 - (frame - (seq.stageBeat == null ? -Infinity : seq.stageBeat)) / 16);
  const attackSide = seq.strike && frame < seq.strike.at ? seq.strike.side : 0;
  ctx.save();
  ctx.drawImage(todoStageBackdrop || prepareTodoStageBackdrop(), seq.center - W / 2, seq.ground - GROUND);
  ctx.translate(seq.center, seq.ground);

  // 两侧扫灯在四拍间交错，命中时短暂提亮。
  if (!FX_LOW) for (const side of [-1, 1]) {
    const origin = side * 135;
    const aim = side * 52 + sway * 77;
    const beam = ctx.createLinearGradient(origin, -192, aim, -8);
    const light = side < 0 ? '255,167,204' : '177,155,255';
    beam.addColorStop(0, 'rgba(' + light + ',.03)');
    beam.addColorStop(.65, 'rgba(' + light + ',' + (.08 + beat * .08 + hit * .08) + ')');
    beam.addColorStop(1, 'rgba(' + light + ',.02)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(origin - 3, -192);
    ctx.lineTo(origin + 3, -192);
    ctx.lineTo(aim + 45, -8);
    ctx.lineTo(aim - 45, -8);
    ctx.closePath();
    ctx.fill();
  }

  // 独立悬挂的星章与放射状细金线。
  ctx.save();
  ctx.translate(0, -148);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#281832';
  ctx.strokeStyle = '#bb8d85';
  ctx.fillRect(-12, -12, 24, 24);
  ctx.strokeRect(-12, -12, 24, 24);
  ctx.restore();
  ctx.fillStyle = '#ffe2af';
  ctx.beginPath();
  ctx.moveTo(0, -157); ctx.quadraticCurveTo(2, -150, 9, -148);
  ctx.quadraticCurveTo(2, -146, 0, -139);
  ctx.quadraticCurveTo(-2, -146, -9, -148);
  ctx.quadraticCurveTo(-2, -150, 0, -157);
  ctx.fill();
  ctx.strokeStyle = '#8b606e';
  ctx.beginPath();
  ctx.moveTo(-60, -116); ctx.lineTo(-25, -135);
  ctx.moveTo(60, -116); ctx.lineTo(25, -135);
  ctx.stroke();

  // 灯罩画在扫灯和舞台装饰上方，熄灭后仍保留可读的轮廓。
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * (i + .5) / 8;
    const lit = i >= seq.count;
    const x = -Math.cos(angle) * 137;
    const y = -34 - Math.sin(angle) * 129;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#211629';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = lit ? '#ffc184' : '#aa879c';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3.7, 0, Math.PI * 2);
    ctx.shadowColor = lit ? '#ffc184' : 'transparent';
    ctx.shadowBlur = lit && !IS_TOUCH_DEVICE ? 7 : 0;
    ctx.fillStyle = lit ? '#fff0b5' : '#57404f';
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  const floor = ctx.createLinearGradient(0, -9, 0, 100);
  floor.addColorStop(0, '#49314d');
  floor.addColorStop(.32, '#271932');
  floor.addColorStop(1, '#0f0919');
  ctx.fillStyle = floor;
  ctx.fillRect(-W, -9, W * 2, H);
  ctx.strokeStyle = '#55405e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    ctx.moveTo(i * 21, -9); ctx.lineTo(i * 87, 140);
  for (const y of [3, 17, 39, 73]) {
    ctx.moveTo(-W, y); ctx.lineTo(W, y);
  }
  ctx.stroke();
  const rim = ctx.createLinearGradient(-174, 0, 174, 0);
  rim.addColorStop(0, '#62435b');
  rim.addColorStop(.5, '#deb29e');
  rim.addColorStop(1, '#62435b');
  for (const [y, radius, depth] of [[7, 174, 25], [1, 169, 23]]) {
    ctx.strokeStyle = rim;
    ctx.beginPath(); ctx.ellipse(0, y, radius, depth, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (let i = 1; i < 16; i++) {
    const chase = Math.cos(i * .52 - step * Math.PI);
    ctx.fillStyle = chase > .45 ? '#ffe0ad' : '#986c86';
    const radiusScale = 1 + hit * .08;
    const angle = Math.PI * i / 16;
    ctx.fillRect(Math.cos(angle) * 169 * radiusScale - 2, 1 + Math.sin(angle) * 23, 4, 2);
  }
  ctx.strokeStyle = 'rgba(255,197,223,' + (beat * .32 + hit * .32) + ')';
  ctx.beginPath();
  ctx.ellipse(0, 4, 118 + (1 - beat) * 51, 18 + (1 - beat) * 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c89388';
  for (let i = 1; i < 16; i++) {
    const a = Math.PI * i / 16;
    ctx.fillRect(Math.cos(a) * 172 - 1, 7 + Math.sin(a) * 25, 2, 1);
  }

  }
  for (const side of [-1, 1]) {
    const warning = attackSide === side;
    const color = warning ? '#ff3b52' : side < 0 ? '#ff9bcf' : '#b9b9ff';
    const lampX = side * 139;
    const aim = side * (warning ? 74 : 106 + Math.sin(age * .042) * 18);
    const lampY = -168;
    ctx.fillStyle = '#23162f';
    ctx.fillRect(lampX - 14, lampY - 16, 28, 119);
    ctx.strokeStyle = '#795678';
    ctx.strokeRect(lampX - 14, lampY - 16, 28, 119);
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) ctx.fillRect(lampX - 8, lampY + 12 * i, 16, 2);

    const beam = ctx.createLinearGradient(0, lampY, 0, 9);
    beam.addColorStop(0, color);
    beam.addColorStop(.58, color);
    beam.addColorStop(1, 'transparent');
    ctx.globalAlpha = warning ? .55 : .17 + .16 * pulse;
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lampX - 7, lampY); ctx.lineTo(lampX + 7, lampY);
    ctx.lineTo(aim + 61, 9); ctx.lineTo(aim - 61, 9); ctx.fill();
    ctx.save();
    ctx.translate(aim, 3);
    ctx.scale(1, .25);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 74);
    pool.addColorStop(0, color);
    pool.addColorStop(1, 'transparent');
    ctx.fillStyle = pool;
    ctx.fillRect(-74, -74, 148, 148);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillRect(lampX - 10, lampY - 7, 20, 7);
    // 应援灯分成前后两排，避开人物轮廓。
    for (let i = 0; i < 20; i++) {
      const x = side * (97 + (i * 53) % 210);
      const y = -20 - (i % 3) * 9 + Math.sin(age * .08 + i) * 3;
      ctx.globalAlpha = .35 + .2 * Math.sin(age * .08 + i) + .25 * pulse;
      ctx.fillStyle = warning ? color : i % 3 ? color : '#ffdda9';
      ctx.fillRect(x, y, 2, 5);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawBackground() {
  // 怀玉篇剧情对战：整张怀玉地图铺进画面（镜头拉远）
  if (HY_DUEL.on) { drawHyDuelMap(); return; }
  // 训练场：室内道场（不走新宿夜景）
  if (train()) { drawTrainBg(); return; }
  // 死灭洄游选了怀玉地图：取 1440×810 中段 960×540 平地，大小/边界与新宿完全一致
  if (brawl() && BRAWL_STAGE.active && BRAWL_STAGE.active !== 'shinjuku') {
    if (drawBrawlHyMap(BRAWL_STAGE.active)) return;
  }
  /* 新宿战场背景（两阶段）。静态层已经烘焙进离屏 canvas，
     每帧只做一次 drawImage + 雨线 / 火光 / 灰烬，约 0.2~0.6ms。
     下面那一段是很早以前的手绘夜景，只当兜底，正常走不到。 */
  const nb = window.BGS && window.BGS.night;
  if (nb) {
    ctx.save();
    let drawn = false;
    try { drawn = nb.draw(ctx, frame / 60, paintingView ? paintingView.night : nb); } finally { ctx.restore(); }
    if (drawn) return;
  }
  // 清屏 + 夜空渐变（修复人物拖影：每帧必须先铺满整幅画布）
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1a1030');
  sky.addColorStop(0.45, '#2b1140');
  sky.addColorStop(1, '#12081f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // 新宿废墟夜景
  ctx.fillStyle = '#0d0a18';
  ctx.fillRect(0, GROUND, W, H - GROUND);
  // 破碎大楼剪影
  ctx.fillStyle = 'rgba(30,22,50,.9)';
  const buildings = [
    { x: 30, w: 90, h: 200 }, { x: 160, w: 70, h: 260 }, { x: 700, w: 100, h: 230 },
    { x: 830, w: 80, h: 180 }, { x: 420, w: 120, h: 150 },
  ];
  for (const b of buildings) {
    ctx.fillRect(b.x, GROUND - b.h, b.w, b.h);
    // 破碎顶部
    ctx.beginPath();
    ctx.moveTo(b.x, GROUND - b.h);
    ctx.lineTo(b.x + b.w * 0.4, GROUND - b.h - 24);
    ctx.lineTo(b.x + b.w * 0.7, GROUND - b.h - 8);
    ctx.lineTo(b.x + b.w, GROUND - b.h - 20);
    ctx.lineTo(b.x + b.w, GROUND - b.h);
    ctx.closePath(); ctx.fill();
  }
  // 残灯
  ctx.fillStyle = 'rgba(255,200,100,.16)';
  for (let i = 0; i < 16; i++) {
    const bx = (i * 137 + 50) % W, by = GROUND - ((i * 67) % 200) - 30;
    ctx.fillRect(bx, by, 5, 7);
  }
  // 月亮
  ctx.fillStyle = 'rgba(230,220,255,.85)';
  ctx.beginPath(); ctx.arc(830, 80, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1030';
  ctx.beginPath(); ctx.arc(818, 72, 30, 0, Math.PI * 2); ctx.fill();
  // 地面裂缝
  ctx.strokeStyle = 'rgba(120,90,160,.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(100, GROUND + 12); ctx.lineTo(260, GROUND + 30); ctx.lineTo(430, GROUND + 14);
  ctx.moveTo(560, GROUND + 26); ctx.lineTo(720, GROUND + 10); ctx.lineTo(880, GROUND + 32);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.06)';
  ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();
}
