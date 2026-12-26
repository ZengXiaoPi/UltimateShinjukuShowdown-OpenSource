function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function announce(main, sub, color, dur, phaseEvent=false) {
  if (DMG_MUTE > 0 && !phaseEvent) return;   // 持续伤害静默，但越过血线的阶段事件仍须播报
  announcements.push({ main, sub, color: color || '#fff', t: 0, dur: dur || 150 });
}
function floater(x, y, text, color, size) {
  if (DMG_MUTE > 0) return;   // 静默伤害期间一律不跳字 —— 数字和「伤害无效 / 已适应」这类提示都不弹
  floaters.push({ x, y, text, color: color || '#fff', size: size || 18, t: 0, vy: -1.2 });
}
// 人物头顶台词（战斗内对白）：停在头顶 hold 帧再淡出，不暂停、不压暗 —— 边打边说。
// ref 让字跟着说话人走：队友会跑会跳，字留在原地就成了别人头上的字幕。
function speechAt(f, text, color, hold) {
  if (!f) return;
  const h = hold || 110;
  // 同一句话还挂在同一个人头上（例如挡刀每秒会触发两三次）：只把计时续上、刷新颜色，
  // 不再叠一块新底板 —— 叠起来会变成一坨糊字
  for (const o of floaters) {
    if (o.ref === f && o.text === text) {
      o.t = 0; o.hold = h; o.color = color || o.color;
      return;
    }
  }
  floaters.push({ x: f.x, y: f.y - f.h - 48, text: text, color: color || '#fff',
    size: 16, t: 0, vy: 0, hold: h, fade: 22, ref: f });
}
/* 「不跳字」：伤害数字是各层入口（damageSukuna / damageMahoraga / playerHit）各自 floater 的，
   与其给每个入口加开关，不如在处理期间把「数字」整体压掉 —— 文字提示（流血 / 无敌）照常显示。 */
let DMG_MUTE = 0;
function mutedDamage(fn) { DMG_MUTE++; try { return fn(); } finally { DMG_MUTE--; } }
// 「开门」：静默闸门里偶尔必须让玩家看见的东西（例如魔虚罗适应完成）临时放行
function unmuted(fn) { const m = DMG_MUTE; DMG_MUTE = 0; try { return fn(); } finally { DMG_MUTE = m; } }
// 持续伤害专用闸门（火柱 / 领域火海 / 灼烧）：这类伤害一秒要结算几十次，
// 每次命中都震屏 + 撒碎屑 + 播受击音的话，乱斗里站着不动屏幕也一直在抖、音效糊成一片。
// 套这层只压「手感反馈」，伤害数字照旧 —— 要不要跳字由调用方自己决定（mutedDamage）。
let DOT_HIT = 0;
function dotTick(fn) { DOT_HIT++; try { return fn(); } finally { DOT_HIT--; } }
function burst(x, y, n, color, spd, life) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, s = rand(1, spd || 5);
    const p = burstPool.pop() || { burstOnly:true };
    p.x=x; p.y=y; p.vx=Math.cos(a)*s; p.vy=Math.sin(a)*s-1;
    p.t=0; p.life=life||rand(20,45); p.color=color; p.size=rand(2,5);
    p.cast=null; p.gojoBurst=null; p.startX=x; p.startY=y; p.startVy=p.vy;
    particles.push(p);
  }
}
const burstPool = [];

function doShake(v) { shake = Math.max(shake, v); }
function doFlash(color, a) { flashColor = color; flashAlpha = Math.max(flashAlpha, a); }
