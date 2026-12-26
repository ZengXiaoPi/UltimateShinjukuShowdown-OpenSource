function drawUraumeIce(fieldOnly = false) {
  ctx.save();
  for (const actor of [A, B, mahoraga]) {
    if (!actor) continue;
    for (const ice of actor.uraumeIce || []) {
      const {kind, age, life, x, y} = ice;
      if ((kind === 'field') !== fieldOnly) continue;
      const fade = Math.min(1, (life-age)/8);
      if (fade <= 0) continue;
      ctx.globalAlpha = fade;
      if (kind === 'breath') {
        for (let i=23;i>=0;i--) {
          const travel=age-i*1.2;
          const life=32+(i*7)%9;
          if(travel<0||travel>=life) continue;
          const t=travel/life;
          const speed=(i%4===0 ? URAUME_BREATH_RANGE/18 : 11+(i*3)%9);
          const reach=Math.min(URAUME_BREATH_RANGE - 10, speed*(Math.min(travel,18)+Math.max(0,travel-18)*.13));
          const drift=Math.sin(i*2.4+travel*.08)*(3+t*23);
          const cx = x + ice.aimX * (10 + reach) - ice.aimY * drift;
          const cy = y + ice.aimY * (10 + reach) + ice.aimX * drift + t * 12;
          const r=10+t*32+(i%4)*2;
          const vapor=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
          const blue = i % 3 !== 1;
          vapor.addColorStop(0,blue ? 'rgba(140,207,255,.76)' : 'rgba(247,253,255,.72)');
          vapor.addColorStop(.42,blue ? 'rgba(94,174,242,.43)' : 'rgba(211,239,255,.38)');
          vapor.addColorStop(1,'rgba(150,211,250,0)');
          ctx.globalAlpha=fade*(1-t)**1.8;
          ctx.fillStyle=vapor;
          ctx.fillRect(cx-r,cy-r,r*2,r*2);
        }
      } else if (kind === 'fall') {
        if (age < 31) {
          drawImpactWarning(x, GROUND - 4, URAUME_FALL_RX, '#ff626d');
          const build = clamp(age/18,0,1);
          const descent = clamp((age-18)/13,0,1)**2.5;
          const tip = GROUND - 300 * (1 - descent);
          const h = 215*build;
          if (h > 0) {
            ctx.save();
            ctx.globalAlpha *= .24+.42*descent;
            for (const side of [-1,1]) {
              drawUraumeIceFace([[x+side*18,tip-19],[x+side*53,tip-h*.57],
                [x+side*60,tip-h-32*descent],[x+side*37,tip-h*.64]],'#c5f5ff');
            }
            ctx.restore();
            ctx.save();ctx.translate(x,tip);ctx.scale(1,-1);
            ctx.scale(build,build);
            drawUraumeFallCrystal();
            ctx.restore();
          }
        } else {
          const t=(age-31)/21;
          ctx.globalAlpha=fade*(1-t);
          ctx.strokeStyle='#d1f6ff';ctx.lineWidth=2;
          ctx.beginPath();ctx.ellipse(x,GROUND,18+95*t,3+11*t,0,0,Math.PI*2);ctx.stroke();
          for (let i=-5;i<=5;i++) {
            ctx.save();
            ctx.translate(x+i*(8+t*21),GROUND-5-4*Math.abs(i)-Math.sin(Math.PI*t)*(17+Math.abs(i)*8));
            ctx.rotate(i*.19+t*i*.6);
            drawUraumeCrystal(0,0,4+Math.abs(i%3),12+Math.abs(i%4)*6,i*1.2);
            ctx.restore();
          }
        }
      } else if (kind === 'frostGround') {
        ctx.globalAlpha = Math.min(1, (life - age) / 18);
        const end = clamp(x + ice.dir * URAUME_BREATH_RANGE, 0, duelRight(0));
        const length = Math.abs(end - x);
        if (length <= 0) continue;
        const count = Math.ceil(length / URAUME_CRYSTAL_STEP);
        const step = length / count;
        const front = URAUME_BREATH_RANGE * clamp(age / URAUME_FROST_GROUND_SWEEP, 0, 1);
        for (let i = 0; i < count; i++) {
          const d = (i + .5) * step;
          if (d - step / 2 >= front) break;
          const growth = clamp((front - d + step / 2) / URAUME_CRYSTAL_STEP, .08, 1);
          const inset = Math.min(d, length - d);
          const taper = clamp(inset / 28, .18, 1);
          const width = Math.min(inset, 7 + i * 3 % 5);
          const height = (6 + i * 13 % 19) * taper * growth;
          drawUraumeCrystal(x + ice.dir * d, y, width, height, ice.dir * (i % 5 - 2) * taper * growth);
        }
      } else if (kind === 'field') {
        const width = duelRight(0);
        const travel = age * width / URAUME_FIELD_SWEEP;
        const breakup = clamp((age - (life - 22)) / 22, 0, 1);
        const whiteout = ctx.createLinearGradient(0, 0, 0, y);
        whiteout.addColorStop(0, 'rgba(246,253,255,.45)');
        whiteout.addColorStop(.67, 'rgba(224,246,252,.25)');
        whiteout.addColorStop(1, 'rgba(242,252,255,.38)');
        ctx.globalAlpha = Math.min(1, age / 9) * (1-breakup);
        ctx.fillStyle = whiteout;
        ctx.fillRect(0, 0, width, H);
        for (const side of [-1, 1]) {
          const edge = side < 0 ? 0 : width;
          const dist = Math.abs(edge-x);
          const rise = clamp((travel-dist)*5,0,y);
          const roof = clamp((travel-dist-y/5)*3,0,width/2);
          ctx.strokeStyle = '#d7f6ff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x,y);
          ctx.lineTo(x+side*Math.min(dist,travel),y);
          if(rise) ctx.lineTo(edge,y-rise);
          if(roof) ctx.lineTo(edge-side*roof,0);
          ctx.stroke();
          for (const [length, edgeTravel, ox, oy, angle] of [
            [dist, travel, x, y, 0],
            [y, rise, edge, y, -side*Math.PI/2],
            [width/2, roof, edge, 0, Math.PI]
          ]) {
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(angle);
            const onWall = Math.abs(angle) === Math.PI / 2;
            for (let d=onWall ? 21 : 10, i=0; d<Math.min(length,edgeTravel); d+=22+(i%3)*3, i++) {
              const size = Math.min(1,(edgeTravel-d)/37);
              const halfWidth = 11+i%4;
              const height = URAUME_FIELD_HEIGHTS[i % URAUME_FIELD_HEIGHTS.length] * size;
              if (!breakup) {
                drawUraumeCrystal(side*d,0,halfWidth,height,side*(5+i%7));
                continue;
              }
              ctx.globalAlpha = (1-breakup)**1.3;
              for (let j=-1;j<=1;j++) {
                ctx.save();
                ctx.translate(side*d+j*(5+breakup*20),-height*(.36+j*.18)-breakup*(8+i%13));
                ctx.rotate(j*.6+breakup*(j*2+side));
                drawUraumeCrystal(0,0,halfWidth*(.24+.08*(j+1)),height*(.30+.06*(j+1)),j*2);
                ctx.restore();
              }
              ctx.globalAlpha = 1-breakup;
            }
            ctx.restore();
          }
        }
      }
    }
  }
  ctx.restore();
}
// 由肩到小腿分布，和霜天共用冰晶切面及高光。
const URAUME_FROST_CRYSTALS = [
  [-.29, .68, 4, 11, -4], [-.39, .63, 2, 6, -3],
  [.30, .64, 3, 9, 4], [.42, .59, 2, 6, 3],
  [-.10, .42, 3, 8, -2], [.19, .37, 2, 6, 2],
  [-.23, .19, 3, 8, -3], [.24, .16, 3, 7, 3],
];
function drawUraumeFrostbite(foe) {
  if (foe.uraumeFrostbiteFrame == null) return;
  const opacity = clamp(1 - (frame - foe.uraumeFrostbiteFrame) / 18, 0, 1);
  if (!opacity) return;
  for (let i = 0; i < 6; i++) {
    const phase = ((frame + i * 13) % 72) / 72;
    const x = foe.x + ((i % 3) - 1) * (foe.w || 34) * .30 + Math.sin(phase * 6 + i) * 7;
    const y = foe.y - foe.h * (.12 + .74 * phase);
    const radius = 9 + phase * 15;
    const mist = ctx.createRadialGradient(x, y, 0, x, y, radius);
    mist.addColorStop(0, i % 2 ? 'rgba(242,252,255,.58)' : 'rgba(109,194,255,.55)');
    mist.addColorStop(.48, i % 2 ? 'rgba(204,237,255,.32)' : 'rgba(81,158,244,.29)');
    mist.addColorStop(1, 'rgba(141,207,255,0)');
    ctx.globalAlpha = opacity * Math.sin(Math.PI * phase);
    ctx.fillStyle = mist;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
}
function drawUraumeFrost() {
  ctx.save();
  const alpha = ctx.globalAlpha;
  for (const foe of [A, B, mahoraga]) {
    if (!foe || foe.hp <= 0) continue;
    drawUraumeFrostbite(foe);
    ctx.globalAlpha = alpha;
    if (foe.uraumeFallFreezeUntil && frame < foe.uraumeFallFreezeUntil + 18) drawUraumeFrozenShell(foe);
    if (uraumeSlowRate(foe) === 1) continue;
    const remaining = foe.uraumeFrostUntil - frame;
    const dummy = train() && !TRAIN.live && foe === B;
    const key = dummy ? 'megumi' : RIG.CHARS[foe.key] ? foe.key
      : foe.phase === 1 ? 'sukuna' : 'sukunaTrue';
    const rig = RIG.rigOf(RIG.CHARS[key]);
    const pose = (dummy ? DUMMY.pose : foe.naoyaLastPose) || {};
    const facing = dummy ? -1 : foe.facing || 1;
    const scale = (RIG.CHARS[key].gameScale || RIG_SCALE) * (dummy ? DUMMY_SCALE : hySprScale())
      * (foe.tb ? TBOSS.sprK : 1);
    const lean = pose.lean || 0, bob = pose.bob || 0, lunge = pose.lunge || 0;
    const hipY = -rig.leg;
    const headY = -rig.torso - rig.neck - rig.headR;
    const headX = foe.x + (lunge - Math.sin(lean) * headY) * scale * facing;
    const top = foe.y + (bob + hipY + Math.cos(lean) * headY - rig.headR) * scale - 11;
    const size = clamp(foe.h / 70, .8, 1.5) / scale;
    ctx.save();
    ctx.translate(foe.x, foe.y);
    ctx.scale(scale * facing, scale);
    ctx.translate(lunge, bob + hipY);
    ctx.globalAlpha *= Math.min(1, remaining / 14);
    for (const [x, y, w, h, tilt] of URAUME_FROST_CRYSTALS) {
      ctx.save();
      if (y > .3) {
        ctx.rotate(lean);
        drawUraumeCrystal(x * rig.chest, -y * rig.torso * 1.45, w * size, h * size, tilt * size);
      } else {
        const side = Math.sign(x);
        ctx.translate(side * rig.hipSpread * rig.hipSpread, 0);
        ctx.rotate(-(side < 0 ? pose.legB || 0 : pose.legA || 0));
        drawUraumeCrystal(0, rig.leg * .65, w * size, h * size, tilt * size);
      }
      ctx.restore();
    }
    ctx.restore();
    const barX = headX - 24;
    const bar = 46 * clamp(remaining / URAUME_FROST_FRAMES, 0, 1);
    ctx.fillStyle = 'rgba(10,28,46,.92)';
    ctx.fillRect(barX, top, 48, 6);
    ctx.strokeStyle = 'rgba(150,216,255,.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, top, 48, 6);
    ctx.fillStyle = '#77c1e9';
    ctx.fillRect(barX + 1, top + 1, bar, 4);
    ctx.fillStyle = '#e2fbff';
    ctx.fillRect(barX + 1, top + 1, bar, 1);
  }
  ctx.restore();
}
function drawUraumeFallCrystal() {
  const glaze=ctx.createLinearGradient(-76,190,65,56);
  glaze.addColorStop(0,'#ebfcff');glaze.addColorStop(.46,'rgba(171,226,248,.88)');
  glaze.addColorStop(1,'rgba(66,139,189,.94)');
  const rim=[[-4,0],[-30,35],[-43,62],[-58,81],[-52,99],[-72,131],
    [-65,161],[-76,179],[-42,206],[-11,197],[10,215],[41,205],[53,183],
    [73,170],[61,143],[67,125],[49,92],[39,65],[22,44]];
  drawUraumeIceFace(rim,glaze,'#d7faff');
  drawUraumeIceFace([[-4,0],[-43,62],[-52,99],[-65,161],[-42,206],[-25,156],[-32,111]],'rgba(242,254,255,.69)');
  drawUraumeIceFace([[-4,0],[-32,111],[-25,156],[10,215],[21,137],[12,67]],'rgba(223,249,255,.39)');
  drawUraumeIceFace([[10,215],[41,205],[73,170],[45,163],[21,137]],'rgba(244,254,255,.52)');
  drawUraumeIceFace([[21,137],[45,163],[73,170],[61,143],[67,125],[39,65],[-4,0],[12,67]],'rgba(30,98,153,.38)');
  drawUraumeIceFace([[-25,156],[-6,144],[10,158],[-5,134],[-15,106],[-17,135]],'rgba(248,255,255,.57)');
}
function drawUraumeFrozenShell(foe) {
  const elapsed = frame - foe.uraumeFallFreezeUntil;
  ctx.save();
  ctx.translate(foe.x, foe.y + 3);
  if (elapsed >= 0) {
    const t = elapsed / 18;
    ctx.globalAlpha *= 1 - t;
    for (let i = 0; i < 9; i++) {
      const dir = i % 2 ? 1 : -1;
      ctx.save();
      ctx.translate(dir * (7 + i * 2 + t * (15 + i * 4)),
        -foe.h * (.18 + i * .085) - 22 * Math.sin(t * Math.PI) + 28 * t * t);
      ctx.rotate(dir * (.3 + t * 2));
      drawUraumeCrystal(0, 0, 3 + i % 4, 9 + i % 5 * 3, dir * 2);
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  const key = RIG.CHARS[foe.key] ? foe.key : foe.phase === 1 ? 'sukuna' : 'sukunaTrue';
  const w = Math.max(72, (foe.w || 34) + 38);
  const h = Math.max(foe.h, rigTop(key)) + 22;
  const glass = ctx.createLinearGradient(-w*.5,-h,w*.5,0);
  glass.addColorStop(0,'rgba(229,251,255,.92)');
  glass.addColorStop(.44,'rgba(126,202,241,.25)');
  glass.addColorStop(1,'rgba(49,130,181,.66)');
  const face = (points, fill, edge) => drawUraumeIceFace(points.map(([x,y]) => [x*w,y*h]), fill, edge);
  face([[-.45,0],[-.54,-.24],[-.49,-.69],[-.35,-.89],[-.08,-1],[.27,-.94],[.48,-.75],[.55,-.30],[.43,0]], glass, '#cbf3ff');
  face([[-.49,-.69],[-.35,-.89],[-.08,-1],[.27,-.94],[.12,-.73],[-.22,-.69]], 'rgba(238,253,255,.56)');
  face([[.27,-.94],[.48,-.75],[.55,-.30],[.43,0],[.24,-.1],[.16,-.60]], 'rgba(43,118,179,.4)');
  ctx.restore();
}
function drawUraumeIceFace(points, fill, edge) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function drawUraumeCrystal(x, y, w, h, lean) {
  const tip = x + lean;
  const glass = ctx.createLinearGradient(x - w, y, x + w, y - h);
  glass.addColorStop(0, 'rgba(77,153,198,.83)');
  glass.addColorStop(.48, 'rgba(166,226,247,.65)');
  glass.addColorStop(1, '#f3fdff');
  drawUraumeIceFace([[x-w,y],[x-w*.88,y-h*.49],[tip-w*.32,y-h*.86],[tip,y-h],[tip+w*.38,y-h*.77],[x+w,y-h*.35],[x+w*.76,y]],glass,'rgba(226,252,255,.73)');
  drawUraumeIceFace([[tip,y-h],[tip+w*.38,y-h*.77],[x+w,y-h*.35],[x+w*.76,y],[x+w*.12,y-h*.08],[x+w*.24,y-h*.48]],'rgba(32,100,148,.46)');
  drawUraumeIceFace([[x-w*.88,y-h*.49],[tip-w*.32,y-h*.86],[tip,y-h],[x+w*.24,y-h*.48],[x-w*.27,y-h*.31]],'rgba(243,254,255,.39)');
}
