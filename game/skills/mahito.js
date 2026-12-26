/* ============================================================
   真人（Mahito）· 无为转变 / 改造人 / 多魂异性体 / 自闭圆顿裹
   —— 建模：RIG.CHARS['mahito'] / ['kikon'] / ['custom']（来自建模文件）
   ============================================================ */

// ---------- 被动 · 无为转变 ----------
// ① 灵魂伤害：普攻与领域直接削减敌人的生命上限（由 damageSukuna 包装层调用）
function mahitoCutMax(n) {
  const s = sukuna;
  if (!s || s.hp <= 0) return;
  if (!(s.maxHpBase > 0)) s.maxHpBase = s.maxHp;   // 记下未被缝合的原始上限（只用于显示）
  if (!(n > 0)) return;
  const before = s.maxHp;
  s.maxHp = Math.max(1, Math.round(s.maxHp - n));
  s.maxCut = Math.max(0, s.maxCut || 0) + Math.max(0, before - s.maxHp);   // 累计被缝掉的上限（血条灰段用）
  if (s.hp > s.maxHp) {
    const extra = s.hp - s.maxHp;
    s.hp = s.maxHp;
    BATTLE.dealt += extra;
  }
  floater(s.x + rand(-12, 12), s.y - s.h - 26, '上限 -' + Math.round(n), '#b9d8ff', 13);
}

// ② 虚血：受击不立刻扣血，先记成一段「虚血」；3 秒后或再次受伤才结算
function mahitoTakeVoid(g, amt) {
  if (!g || !(amt > 0)) return;
  // 再次受伤：立刻结算上一段虚血，再覆盖上新伤害（任意时刻最多一段）
  if (g.mahitoVoid > 0) mahitoSettleVoid(g, true);
  if (g.hp <= 0) return;
  g.mahitoVoid = Math.round(amt);
  g.mahitoVoidT = MAHITO.voidDur;
  g.hurtT = 120;
  floater(g.x + rand(-12, 12), g.y - g.h - 12, '虚血 ' + g.mahitoVoid, '#c08a9a', 18);
  if (DOT_HIT <= 0) {
    burst(g.x, g.y - g.h / 2, 10, '#b46a86', 5);
    doShake(4);
    sfx.hurt();
  }
}
// 结算虚血：结算完才真正扣血
function mahitoSettleVoid(g, silent) {
  const n = Math.round(g.mahitoVoid || 0);
  g.mahitoVoid = 0; g.mahitoVoidT = 0;
  if (n <= 0) return;
  g.hp -= n;
  brawlAcct(g, n);
  floater(g.x + rand(-14, 14), g.y - g.h - 14, '虚血结算 -' + n, '#ff7a7a', 19);
  if (DOT_HIT <= 0) {
    burst(g.x, g.y - g.h / 2, 14, '#ff4a5a', 6);
    if (!silent) doShake(6);
    sfx.hurt();
  }
  if (g.hp <= 0) {
    g.hp = 0;
    if (brawl()) brawlOnKo(g); else onGojoDeath();
  }
}
// 补回虚血：3 秒内打出的伤害直接抵消这一段虚血
// 注意：虚血只是「待结算」的伤害，血量本身并没有先被扣掉，
// 所以这里只能减少虚血池，绝不能再给 hp 加血 —— 否则等于同一份伤害抵消两次（回血会比虚血还多）。
function mahitoHealVoid(dealt) {
  const g = gojo;
  if (!g || g.key !== 'mahito' || g.hp <= 0) return;
  const heal = Math.min(Math.round(dealt), Math.round(g.mahitoVoid || 0));
  if (heal <= 0) return;
  g.mahitoVoid = Math.max(0, g.mahitoVoid - heal);
  if (g.mahitoVoid <= 0) g.mahitoVoidT = 0;
  floater(g.x, g.y - g.h - 34, '虚血回流 +' + heal, '#8ff0d8', 15);
}
function mahitoVoidTick() {
  const g = gojo;
  if (!g || g.key !== 'mahito' || g.hp <= 0) return;
  if (g.mahitoVoidT <= 0) return;
  g.mahitoVoidT--;
  if (g.mahitoVoidT <= 0) mahitoSettleVoid(g);
}

// ---------- 人类（无为转变的素材） ----------
function mahitoDomainUp() {
  for (const d of domains) if (d.type === 'mahito' && !d.collapsing) return true;
  return false;
}
function spawnMahitoHuman(owner) {
  const h = {
    x: rand(60, W - 60), y: GROUND - rand(520, 620), vy: 0, fall: true,   // 从天上掉下来
    dir: rnd() < 0.5 ? -1 : 1, speed: rand(0.25, 0.75),
    t: 0, nextTurn: Math.floor(rand(50, 190)), walkT: rand(0, 6), _rig: null,
    owner: owner || A        // 属于哪一方的真人：只有他自己能转化，两人互不干扰
  };
  mahitoHumans.push(h);
}
// 某一方场上还剩几个人类（各自的 5 个上限独立计算）
function mahitoHumansOf(g) {
  let n = 0;
  for (const h of mahitoHumans) if ((h.owner || A) === g) n++;
  return n;
}
let _mhHumanWorldFrame = -1;         // 人类的下落 / 游走每帧只推进一次（乱斗里两名真人各调一次）
function mahitoHumanTick() {
  const g = gojo;
  if (!g || g.key !== 'mahito' || g.hp <= 0) return;
  const inDom = mahitoDomainUp();
  // 生成 / 补充
  g.mahitoSpawnT = (g.mahitoSpawnT || 0) - 1;
  if (g.mahitoSpawnT <= 0) {
    g.mahitoSpawnT = inDom ? MAHITO.domHumanEvery : MAHITO.humanEvery;
    if (brawl()) {
      // 乱斗：人类不再从天而降（掉下来的人会砸进战场、干扰出招节奏），
      // 改成每 3 秒直接补一格「人类」储备 —— 双方的真人都按这个规则走。
      const cap = MAHITO.stockMax;
      if ((g.mahitoStock || 0) < cap) {
        g.mahitoStock = Math.min(cap, (g.mahitoStock || 0) + 1);
        floater(g.x, g.y - g.h - 52, '人类 +1（' + g.mahitoStock + ' / ' + cap + '）', '#c9b3e6', 14);
        fxRings.push({ x: g.x, y: g.y - g.h * 0.5, t: 0, dur: 22, r0: 10, r1: 46, color: '#b49cff', w: 2 });
      }
    } else if (mahitoHumansOf(g) < MAHITO.humanMax) {
      spawnMahitoHuman(g);
    }
  }
  const world = (_mhHumanWorldFrame !== frame);   // 世界推进只跑一趟
  if (world) _mhHumanWorldFrame = frame;
  // 游走：漫无目的、很慢
  for (let i = mahitoHumans.length - 1; i >= 0; i--) {
    const h = mahitoHumans[i];
    if (world) {
      h.t++;
      // 从天上落下：落地之前不游走、也不能被转化
      if (h.fall) {
        h.vy = Math.min(15, (h.vy || 0) + 0.8);
        h.y += h.vy;
        if (h.y >= GROUND) {
          h.y = GROUND; h.fall = false;
          for (let n = 0; n < 12; n++) {
            particles.push({
              x: h.x + rand(-14, 14), y: GROUND - rand(0, 8),
              vx: rand(-1.8, 1.8), vy: -rand(0.2, 1.3), t: 0, life: rand(12, 24),
              color: '#8a939f', size: rand(1.2, 2.6)
            });
          }
          fxRings.push({ x: h.x, y: GROUND - 4, t: 0, dur: 14, r0: 2, r1: 26, color: '#b9c3cf', w: 2 });
          doShake(2);
        }
      } else {
        if (h.nextTurn > 0) h.nextTurn--;
        else {
          h.nextTurn = Math.floor(rand(50, 190));
          h.dir = rnd() < 0.5 ? -1 : 1;
          h.speed = rnd() < 0.22 ? 0 : rand(0.25, 0.75);
        }
        h.x += h.dir * (h.speed || 0);
        if (h.x < 40) { h.x = 40; h.dir = 1; }
        if (h.x > W - 40) { h.x = W - 40; h.dir = -1; }
        h.walkT += (h.speed || 0) * 0.16 + 0.004;
      }
    }
    if (h.fall) continue;
    if ((h.owner || A) !== g) continue;   // 只转化自己掉落的人类
    // 触碰：无为转变并储存（储备满则人类留在场上，不浪费）
    // 上限固定 10 格（领域只影响自动吸收）
    const cap = mahitoStockCap(g);
    if (Math.abs(h.x - g.x) < 26 && Math.abs(h.y - g.y) < 40
        && (g.mahitoStock || 0) < cap) {
      g.mahitoStock = Math.min(cap, (g.mahitoStock || 0) + 1);
      burst(h.x, h.y - 34, 22, '#6fd8d0', 6, 40);
      for (let k = 0; k < 12; k++) {
        particles.push({
          x: h.x + rand(-12, 12), y: h.y - rand(6, 60),
          vx: rand(-1.2, 1.2), vy: -rand(0.6, 2.4), t: 0, life: rand(18, 34),
          color: rnd() < 0.5 ? '#6fd8d0' : '#d8fff8', size: rand(1.5, 3.5)
        });
      }
      fxRings.push({ x: h.x, y: h.y - 30, t: 0, dur: 18, r0: 6, r1: 46, color: '#6fd8d0', w: 3 });
      floater(h.x, h.y - 60, '无为转变 · 改造人 +1', '#8ff0d8', 15);
      floater(g.x, g.y - g.h - 46, '改造人 ' + g.mahitoStock + ' / ' + cap, '#6fd8d0', 12);
      sfx.heal();
      mahitoHumans.splice(i, 1);
    }
  }
}

// E 的「拨体」肉块滚过人类：自动无为转变，把人类收进储备
function mahitoMassPickup() {
  const g = gojo;
  if (!g || g.key !== 'mahito' || g.hp <= 0) return;
  if (!mahitoHumans.length) return;
  const cap = mahitoStockCap(g);          // 固定 10 格上限
  for (let i = mahitoHumans.length - 1; i >= 0; i--) {
    const h = mahitoHumans[i];
    if (h.fall) continue;                              // 还在下落的人类碰不到
    if ((h.owner || A) !== g) continue;                // 只收自己这一方的人类
    for (const p of projectiles) {
      if (p.type !== 'mahitoMass') continue;
      if ((p.cast ? p.cast.caster : A) !== g) continue; // 只认自己掷出的肉块
      const rr = (p.r || 20) + 16;
      if (Math.abs(h.x - p.x) >= rr || Math.abs((h.y - 28) - p.y) >= rr) continue;
      if ((g.mahitoStock || 0) >= cap) break;   // 储备已满：人类留在场上
      g.mahitoStock = Math.min(cap, (g.mahitoStock || 0) + 1);
      burst(h.x, h.y - 34, 22, '#6fd8d0', 6, 40);
      for (let k = 0; k < 12; k++) {
        particles.push({
          x: h.x + rand(-12, 12), y: h.y - rand(6, 60),
          vx: rand(-1.2, 1.2), vy: -rand(0.6, 2.4), t: 0, life: rand(18, 34),
          color: rnd() < 0.5 ? '#6fd8d0' : '#d8fff8', size: rand(1.5, 3.5)
        });
      }
      fxRings.push({ x: h.x, y: h.y - 30, t: 0, dur: 18, r0: 6, r1: 46, color: '#6fd8d0', w: 3 });
      floater(h.x, h.y - 60, '无为转变 · 改造人 +1', '#8ff0d8', 15);
      sfx.heal();
      mahitoHumans.splice(i, 1);
      break;
    }
  }
}

// ---------- 改造人（Q 召唤的近战改造体） ----------
// 肤色随机三选一：青 / 蓝 / 红
const MH_CHARA_COLORS = ['#4fd6c8', '#4a86ff', '#e04a4a'];
// 把颜色按比例压暗（用于同色系的阴影色）
function mhTint(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g2 = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return '#' + ((1 << 24) | (r << 16) | (g2 << 8) | b).toString(16).slice(1);
}
// E 命中不再附带减速 / 削弱：肉块的效果已经改成「吃储备 + 弹跳 + 收人类」
function spawnMahitoChara(x, facing) {
  const color = MH_CHARA_COLORS[Math.floor(rnd() * MH_CHARA_COLORS.length)];
  // 体格只有两种极端：瘦高 / 扁矮 —— 没有正常体型
  const bp = RIG.CHARS['custom'].pro;
  let pro;
  if (rnd() < 0.5) {
    // 瘦瘦高高：竹竿一样的长胳膊长腿、窄肩窄胯、脑袋偏小
    const hs = rand(1.35, 1.65);
    pro = {
      headR: bp.headR * rand(0.84, 0.98),
      neck: bp.neck * rand(1.5, 2.8),
      torso: bp.torso * hs,
      leg: bp.leg * hs,
      chest: bp.chest * rand(0.60, 0.76),
      hip: bp.hip * rand(0.54, 0.70),
      armL: bp.armL * rand(1.45, 1.95),
      armW: bp.armW * rand(0.50, 0.66),
      legW: bp.legW * rand(0.50, 0.68),
      hipSpread: bp.hipSpread * rand(0.70, 1.05),
    };
  } else {
    // 扁扁矮矮：压扁的躯干、又短又粗的四肢、大脑袋，蹲成一坨
    const hs = rand(0.50, 0.66);
    pro = {
      headR: bp.headR * rand(1.06, 1.26),
      neck: bp.neck * rand(0.4, 0.9),
      torso: bp.torso * hs,
      leg: bp.leg * hs,
      chest: bp.chest * rand(1.18, 1.45),
      hip: bp.hip * rand(1.18, 1.52),
      armL: bp.armL * rand(0.52, 0.76),
      armW: bp.armW * rand(1.35, 1.85),
      legW: bp.legW * rand(1.25, 1.75),
      hipSpread: bp.hipSpread * rand(1.30, 1.85),
    };
  }
  const k = {
    x: clamp(x, 30, W - 30), y: GROUND, facing: facing || 1, color,
    t: 0, life: MAHITO.charaLife,
    walkT: 0, _rig: null,
    cast: CAST || null,           // 乱斗：记住是谁召唤的，结算时切回那一方的阵营上下文
    _def: Object.assign({}, RIG.CHARS['custom'], {
      skin: color, skinDark: mhTint(color, 0.72), pro
    })
  };
  mahitoCharas.push(k);
  burst(k.x, GROUND - 50, 16, color, 6, 34);
  fxRings.push({ x: k.x, y: GROUND - 40, t: 0, dur: 16, r0: 4, r1: 40, color, w: 2 });
  floater(k.x, GROUND - 92, '改造人', color, 15);
  sfx.charge();
}
// 改造人追逐最近的存活敌人。
function mahitoCharaTarget(k) {
  const list = [];
  if(agitoTarget())list.push(agitoTarget());
  if (sukuna && sukuna.hp > 0 && !tbossGhost(sukuna)) list.push(sukuna);
  if (mahoraga && mahoraga.alive) list.push(mahoraga);
  if (!list.length) return null;
  let best = list[0], bd = Infinity;
  for (const e of list) {
    const d = Math.abs(e.x - k.x);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function mahitoCharaTick() {
  for (let i = mahitoCharas.length - 1; i >= 0; i--) {
    const k = mahitoCharas[i];
    if (!k) continue;
    if (k.cast) withCast(k.cast, function () { mahitoCharaTickOne(k, i); });
    else mahitoCharaTickOne(k, i);
  }
}
function mahitoCharaTickOne(k, i) {
  k.t++; k.life--;
  const t = mahitoCharaTarget(k);   // 就近的敌人：宿傩或魔虚罗都会成为目标
  let boom = false;
  if (t) {
    // 只冲不跳；移速 3.6，贴到跟前就自爆
    const dx = t.x - k.x;
    k.facing = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) > MAHITO.charaRange * 0.75) {
      k.x += Math.sign(dx) * MAHITO.charaSpeed;
      k.walkT += 0.062;
    } else if (t.y >= GROUND - MAHITO.charaHeight) {
      boom = true;
    }
  }
  k.x = clamp(k.x, 24, W - 24);
  if (boom || k.life <= 0) { mahitoCharaBoom(k); mahitoCharas.splice(i, 1); return; }
  if (!t) {
    for (let n = 0; n < 16; n++) {
      particles.push({
        x: k.x + rand(-10, 10), y: GROUND - rand(6, 60),
        vx: rand(-1.8, 1.8), vy: -rand(0.4, 2.2), t: 0, life: rand(12, 26),
        color: rnd() < 0.6 ? k.color : '#20242c', size: rand(1.5, 3.2)
      });
    }
    fxRings.push({ x: k.x, y: GROUND - 34, t: 0, dur: 14, r0: 4, r1: 34, color: k.color, w: 2 });
    mahitoCharas.splice(i, 1);
  }
}
// 自爆：以改造人为中心炸开一圈，宿傩与魔虚罗都会被波及（命中者眩晕 0.5 秒）
function mahitoCharaBoom(k) {
  const bx = k.x, by = GROUND - 34, R = MAHITO.charaBlast;
  burst(bx, by, 34, k.color, 8, 56);
  burst(bx, by, 16, '#ffffff', 6, 40);
  fxRings.push({ x: bx, y: by, t: 0, dur: 18, r0: 8, r1: R, color: k.color, w: 4 });
  fxRings.push({ x: bx, y: by, t: 0, dur: 12, r0: 4, r1: R * 0.6, color: '#ffffff', w: 2 });
  doShake(6);
  sfx.charaBoom();
  const s = sukuna;
  if (s && s.hp > 0 && !tbossGhost(s) && Math.abs(s.x - bx) < R + 24 && s.y >= GROUND - MAHITO.charaHeight) {
    skillDamage(MAHITO.charaDmg, 'mahito_q');
    if (s.hp > 0) {
      s.vx += (Math.sign(s.x - bx) || 1) * 2.2;
      // 0.5 秒眩晕：打断正在起的招，行动也一并停住
      s.stun = Math.max(s.stun || 0, MAHITO.charaStun);
      s.attacking = 0; s.telegraph = 0;
      floater(s.x, s.y - s.h - 30, '眩晕 0.5s', '#cfe6ff', 14);
    }
    floater(bx, by - 30, '自爆 ' + MAHITO.charaDmg, k.color, 14);
  }
  const beast=agitoTarget();
  if(beast&&Math.abs(beast.x-bx)<R+30&&beast.y>=GROUND-MAHITO.charaHeight){
    hitAgito(beast,MAHITO.charaDmg*playerDmgMult(),'mahito_q');beast.stun=Math.max(beast.stun,MAHITO.charaStun);beast.vx+=(Math.sign(beast.x-bx)||1)*2.2;
  }
  if (mahoraga && mahoraga.alive && Math.abs(mahoraga.x - bx) < R + 30 && mahoraga.y >= GROUND - MAHITO.charaHeight) {
    skillDamageMaho(MAHITO.charaDmg, 'mahito_q');
    if (mahoraga.hp > 0) mahoraga.stun = Math.max(mahoraga.stun || 0, MAHITO.charaStun);
    floater(mahoraga.x, mahoraga.y - mahoraga.h - 10, '自爆 ' + MAHITO.charaDmg, k.color, 14);
  }
}

// ---------- 多魂异性体 ----------
function spawnMahitoKikon(x, facing, cast) {
  const k = {
    x: clamp(x, 60, W - 60), y: GROUND, facing: facing || 1,
    t: 0, life: MAHITO.kikonLife, hits: 0, pass: 0, lastHitPass: -1,
    walkT: 0, _rig: null, alive: true,
    owner: (cast && cast.caster) || gojo,   // 折返时飞回这个人的身边才消失
    cast: cast || null               // 乱斗：属于哪一方（故事模式为 null）
  };
  mahitoKikons.push(k);
  doFlash('#c9a6ff', .4); doShake(10);
  sfx.domainIn();
  burst(k.x, GROUND - 60, 46, '#c9a6ff', 9, 60);
  fxRings.push({ x: k.x, y: GROUND - 50, t: 0, dur: 24, r0: 8, r1: 110, color: '#c9a6ff', w: 4 });
  floater(k.x, GROUND - 140, '多魂异性体', '#e2cfff', 18);
}
function banishMahitoKikon(target) {
  if (!target) {
    while (mahitoKikons.length) banishMahitoKikon(mahitoKikons[mahitoKikons.length - 1]);
    return;
  }
  const k = target;
  const idx = mahitoKikons.indexOf(k);
  if (idx >= 0) mahitoKikons.splice(idx, 1);
  if (!k.alive) return;
  k.alive = false;
  for (let i = 0; i < 30; i++) {
    const a = rand(-Math.PI, Math.PI), sp = rand(1, 6);
    particles.push({
      x: k.x + rand(-20, 20), y: GROUND - rand(10, 120),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.4, t: 0, life: rand(16, 34),
      color: rnd() < 0.5 ? '#ffffff' : '#e8f2ff', size: rand(2, 5)
    });
  }
  fxRings.push({ x: k.x, y: GROUND - 60, t: 0, dur: 20, r0: 10, r1: 90, color: '#ffffff', w: 3 });
  fxRings.push({ x: k.x, y: GROUND - 4, t: 0, dur: 26, r0: 8, r1: 120, color: '#ffffff', w: 2 });
  // 崩碎溃散：身体炸成一块块魂肉抛向两侧，落地后堆在地上，再慢慢淡去
  const cols = ['#2a1535', '#3a2050', '#5b3f7a', '#6b4a8e', '#c9a6ff'];
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1;
    mahitoShatters.push({
      x: k.x + rand(-18, 18),
      y: GROUND - rand(12, 132),
      vx: side * rand(0.4, 3.6) + rand(-0.5, 0.5),
      vy: -rand(1.0, 5.0),
      rot: rand(0, Math.PI * 2),
      vr: rand(-0.26, 0.26),
      size: rand(3.2, 8.6),
      seed: rand(0, 6.28),
      color: cols[i % cols.length],
      landed: false, t: 0, life: rand(110, 170)
    });
  }
}
// 碎块物理：抛出 → 落地弹一两下 → 躺在地上 → 生命周期末段淡出
function mahitoShatterTick() {
  for (let i = mahitoShatters.length - 1; i >= 0; i--) {
    const s = mahitoShatters[i];
    s.t++;
    if (!s.landed) {
      s.vy += 0.44;
      s.x += s.vx; s.y += s.vy;
      s.rot += s.vr;
      if (s.y >= GROUND - 2) {
        s.y = GROUND - 2;
        if (s.vy > 2.2) {                     // 还有冲劲：弹一下，横向也衰减
          s.vy = -s.vy * 0.34;
          s.vx *= 0.72;
          s.vr *= 0.55;
        } else {                              // 没劲了：躺平在地上
          s.landed = true; s.vx = 0; s.vy = 0; s.vr = 0;
          s.rot = (s.seed > 3.14 ? 1 : -1) * 0.28;
        }
      }
    }
    if (s.t >= s.life) mahitoShatters.splice(i, 1);
  }
}
function mahitoKikonTarget(k) {
  const b=agitoTarget();
  if(b&&b.y>=k.y-80&&Math.abs(b.x-k.x)<MAHITO.kikonRange)return b;
  if (mahoraga && mahoraga.alive) return mahoraga;
  if (sukuna && sukuna.hp > 0) return sukuna;
  return null;
}
function mahitoKikonTick() {
  for (let i = mahitoKikons.length - 1; i >= 0; i--) {
    const k = mahitoKikons[i];
    if (!k || !k.alive) { mahitoKikons.splice(i, 1); continue; }
    if (k.cast) withCast(k.cast, function () { mahitoKikonTickOne(k); });
    else mahitoKikonTickOne(k);
  }
}
function mahitoKikonTickOne(k) {
  k.t++; k.life--;
  k.x += k.facing * MAHITO.kikonSpeed;
  k.walkT += 0.05;                                  // 动画放慢：位移快、但步频不乱抽
  if (k.t % 3 === 0) {                              // 冲锋拖出的魂雾
    particles.push({
      x: k.x - k.facing * 18, y: GROUND - rand(20, 110),
      vx: -k.facing * rand(0.4, 1.6), vy: rand(-0.8, 0.4), t: 0, life: rand(10, 20),
      color: rnd() < 0.5 ? '#c9a6ff' : '#5b3f7a', size: rand(2, 4)
    });
  }
  mahitoKikonSmashProjs(k);
  // 撞到目标：每趟只结算一次，最多两趟共 360；撞满后仍继续飞，不再造成伤害
  const t = mahitoKikonTarget(k);
  const owner = (k.owner && k.owner.hp > 0) ? k.owner : null;
  // 贴地冲撞：目标脚底离地超过 80 时越过，不消耗本趟命中。
  if (t && t.y >= k.y - 80 && k.hits < MAHITO.kikonHits && k.lastHitPass !== k.pass && Math.abs(t.x - k.x) < MAHITO.kikonRange) {
    k.lastHitPass = k.pass;
    mahitoKikonStrike(k, t);
  }
  // 折返之后：穿过真人也不再崩解（继续飞到边缘才消失）；真人阵亡则立即崩解
  if (k.pass >= 1 && !owner) { banishMahitoKikon(k); return; }
  // 冲到屏幕边缘：第一趟折返；返程若还没碰到真人，撞到边缘就直接消失
  if (k.x <= MAHITO.kikonBounce || k.x >= W - MAHITO.kikonBounce) {
    k.x = clamp(k.x, MAHITO.kikonBounce, W - MAHITO.kikonBounce);
    if (k.pass >= 1) { banishMahitoKikon(k); return; }
    k.pass++;
    k.facing *= -1;
    doShake(6);
    sfx.domainIn();
    burst(k.x, GROUND - 50, 26, '#c9a6ff', 7, 46);
    fxRings.push({ x: k.x, y: GROUND - 50, t: 0, dur: 16, r0: 10, r1: 70, color: '#c9a6ff', w: 3 });
    floater(k.x, GROUND - 130, '折返', '#e2cfff', 14);
  }
  const enemyLeft = (sukuna && sukuna.hp > 0) || (mahoraga && mahoraga.alive);
  if (k.life <= 0 || !enemyLeft) banishMahitoKikon(k);
}
// 归属口径：多魂异性体不吃自己人的弹道（拨体的肉块等），只有敌方弹道才撞碎
function mahitoKikonSameSide(p, k) {
  if (!k || !p) return false;
  if (brawl()) return ((p.cast && p.cast.caster) || A) === ((k.cast && k.cast.caster) || A);
  return p.type === 'mahitoMass';     // 故事模式：肉块只可能来自玩家自己
}
// 冲撞时把沿途的敌方弹道直接撞碎（归属判定沿用 higuSmashHostile 的口径）
function mahitoKikonSmashProjs(k) {
  const owner = k.cast ? k.cast.caster : gojo;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p || p.dead) continue;
    if (mahitoKikonSameSide(p, k)) continue;
    if (!higuSmashHostile(p, owner)) continue;
    if (Math.abs(p.x - k.x) > MAHITO.kikonRange || p.y < GROUND - 150 || p.y > GROUND + 10) continue;
    for (let q = 0; q < 10; q++) {
      const a = rand(-1.4, 1.4), sp = rand(2, 7);
      particles.push({
        x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        t: 0, life: rand(10, 20),
        color: rnd() < 0.5 ? '#c9a6ff' : '#301a3a', size: rand(1.5, 3.5)
      });
    }
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 12, r0: 4, r1: 30, color: '#c9a6ff', w: 2 });
    projectiles.splice(i, 1);
  }
}
// 冲撞命中：180 伤害 + 击飞；整场最多撞 2 次（共 360）
function mahitoKikonStrike(k, t) {
  k.hits++;
  const hy = t.y - t.h * 0.5;
  doShake(12);
  sfx.maho();
  burst(t.x, hy, 30, '#ffffff', 8);
  fxRings.push({ x: t.x, y: hy, t: 0, dur: 14, r0: 6, r1: 64, color: '#e2cfff', w: 3 });
  fxRings.push({ x: t.x, y: hy, t: 0, dur: 18, r0: 10, r1: 96, color: '#c9a6ff', w: 2 });
  if(t.key==='agito'){
    if(skillAgito(MAHITO.kikonDmg,'mahito_f')>0){t.vx=k.facing*20;t.vy=-8;}
  }else if (t === mahoraga) {
    skillDamageMaho(MAHITO.kikonDmg, 'mahito_f');
    if (mahoraga.alive) { mahoraga.vx = k.facing * 8; mahoraga.vy = Math.min(mahoraga.vy, -2); }
  } else {
    skillDamage(MAHITO.kikonDmg, 'mahito_f');
    if (sukuna.hp > 0 && !tbossGhost(sukuna)) { sukuna.vx = k.facing * 20; sukuna.vy = -8; }   // 击飞
  }
}

// ---------- 七个技能 ----------
// J · 变形（普攻）：灵魂伤害，直接削减生命上限
// 站在自己的领域里时，这一击是「必中」—— 无视距离，同时落到场上所有人身上
function mahitoOwnDomain(g) {
  for (const d of domains) {
    if (d.type !== 'mahito' || d.collapsing) continue;
    if (((d.cast && d.cast.caster) || A) === g) return d;
  }
  return null;
}
// 改造人储备上限：固定 10 格（领域展开不再提升上限）
function mahitoStockCap(g) {
  return MAHITO.stockMax;      // 上限固定 10 格：领域只负责自动吸收，不再提升上限
}
// 真人：储备不够的技能格显示为封禁（Q 需 1、F 需 3；E 吃光但没有下限）
function mahitoSkillLocked(f, raw) {
  if (!f || f.key !== 'mahito') return false;
  const need = MAHITO_COST[raw] || 0;
  return need > 0 && (f.mahitoStock || 0) < need;
}
function mahitoDomainMarkHit(o) {
  fxRings.push({ x: o.x, y: o.y - o.h * 0.55, t: 0, dur: 22, r0: 14, r1: 62, color: '#cfd6e2', w: 2.5 });
  floater(o.x + rand(-10, 10), o.y - o.h - 26, '必中', '#cfd6e2', 14);
  for (let i = 0; i < 6; i++) {
    particles.push({
      x: o.x + rand(-18, 18), y: o.y - o.h * rand(0.2, 0.9),
      vx: rand(-1, 1), vy: -rand(0.6, 2), t: 0, life: rand(12, 24),
      color: rnd() < 0.5 ? '#cfd6e2' : '#f2f6ff', size: rand(1.5, 3)
    });
  }
}
function mahitoJ() {
  const g = gojo;
  setCd('atk', g.cdMax.atk);
  // 伤害由拳风本身结算（tickSlashes 用 J_DMG.mahito=35 → 类型 mahito_atk），
  // 不要再额外 instantStrike，否则一拳会打两段。
  slashes.push({
    type: 'punch', x: g.x + g.facing * 30, y: g.y - g.h * 0.55,
    dir: g.facing, t: 0, dur: 10, hitDone: {}, color: '#b9c1cf',
    inevitable: !!mahitoOwnDomain(g)         // 领域内：必中，判定不看站位
  });
  for (let i = 0; i < 8; i++) {
    particles.push({
      x: g.x + g.facing * rand(20, 50), y: g.y - g.h * rand(0.35, 0.75),
      vx: g.facing * rand(1, 4), vy: rand(-2, 1), t: 0, life: rand(10, 22),
      color: rnd() < 0.5 ? '#e8ecf2' : '#9fb3c8', size: rand(1.5, 3.5)
    });
  }
  sfx.melee();
}
// Q · 改造人：消耗 1 格，贴近或追满 3 秒自爆（80 伤害 + 0.5 秒眩晕）
function mahitoQ() {
  const g = gojo;
  g.mahitoStock = Math.max(0, (g.mahitoStock || 0) - MAHITO_COST.q);
  setCd('q', g.cdMax.q);
  spawnMahitoChara(g.x + g.facing * 54, g.facing);
  floater(g.x, g.y - g.h - 30, '改造人 −1', '#6fd8d0', 13);
}
// E · 拨体：吃掉当前全部储备（0 格也能放），抛出一块缓慢弹跳的肉块
// 基础伤害 0：空放只是拾取器（滚过人类就把它们变成储备），伤害全靠这一下吃掉的储备
function mahitoE() {
  const g = gojo;
  const stock = Math.max(0, g.mahitoStock || 0);
  const dmg = stock > 0 ? Math.min(MAHITO.eDmgMax, stock * MAHITO.ePerStock) : 0;
  g.mahitoStock = 0;                       // 全部储备一次性揉进肉块
  setCd('e', g.cdMax.e);
  announce('拨　体', '「——捏成什么形状好呢。」', '#9fb3c8', 120);
  const r = 18 + Math.min(22, dmg * 0.06);
  const px = g.x + g.facing * 44, py = g.y - g.h * 0.58;
  projectiles.push({
    type: 'mahitoMass', x: px, y: py,
    vx: g.facing * MAHITO.eSpeed, vy: -4.4, r, t: 0, life: MAHITO.eLife,
    floor: GROUND - r * 0.72, dmg, noDmg: dmg <= 0,   // noDmg：0 伤害的肉块只收人不打人
    cast: CAST || null       // 乱斗：记住归属，弹幕推进与收人类都只看自己那一方
  });
  burst(px, py, 22, '#dfe1e5', 7, 40);
  fxRings.push({ x: px, y: py, t: 0, dur: 16, r0: 6, r1: r + 26, color: '#909298', w: 3 });
  doShake(7);
  floater(g.x, g.y - g.h - 30, stock > 0 ? '拨体 · ' + stock + ' 格 → ' + dmg + ' 伤害' : '拨体 · 空放（只拾取）', stock > 0 ? '#ffe6cf' : '#9fb3c8', 14);
  sfx.red();
}
// F · 多魂异性体：消耗 3 格，18 帧起手后召唤（冷却 13 秒）
function mahitoF() {
  const g = gojo;
  g.mahitoStock = Math.max(0, (g.mahitoStock || 0) - MAHITO_COST.f);
  setCd('f', g.cdMax.f);
  announce('多魂异性体', '「——去吧。」', '#c9a6ff', 120);
  floater(g.x, g.y - g.h - 34, '蓄力 · 多魂异性体', '#c9a6ff', 16);
  for (let i = 0; i < 26; i++) {
    const a = rand(-Math.PI, Math.PI), sp = rand(1, 5);
    particles.push({
      x: g.x + rand(-22, 22), y: g.y - g.h * rand(0.2, 1), vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1.2, t: 0, life: rand(16, 32),
      color: rnd() < 0.5 ? '#c9a6ff' : '#2c1a3a', size: rand(2, 5)
    });
  }
  sfx.charge();
  const sx = g.x, face = g.facing;
  const cst = CAST || null, owner = g;      // 回调里 CAST 已经复位，先把阵营上下文存下来
  later(3, function () {
    if (state !== 'play' || !owner || owner.hp <= 0) return;
    spawnMahitoKikon(sx + face * 90, face, cst);
  });
}
// R · 领域展开 · 自闭圆顿裹
function mahitoR() {
  const g = gojo;
  setCd('r', g.cdMax.r);
  domains.push({
    type: 'mahito', t: 0, dur: MAHITO.domDur,
    owner: (CAST && CAST.caster) || A, cast: CAST || null, acc: 0, absorbT: 0
  });
  announce('领域展开 · 自闭圆顿裹',
    '「灵魂的形状，本来就是可以改变的东西。」—— 无数灵魂手掌从四面八方合拢。', '#9fb3c8', 200);
  doFlash('#9fb3c8', .55); doShake(14); slowmo = 0.4;
  sfx.domainIn();
  burst(g.x, g.y - g.h / 2, 46, '#9fb3c8', 9, 60);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 30, r0: 8, r1: 220, color: '#cfd6e2', w: 5 });
}
// 领域 · 自闭圆顿裹：领域持续期间自动把场上属于自己的人类「无为转变」吸进储备。
function mahitoDomainAbsorb(d) {
  const g = gojo;
  if (!g || g.key !== 'mahito' || g.hp <= 0) return;
  if (d.absorbT > 0) { d.absorbT--; return; }
  const cap = mahitoStockCap(g);
  if ((g.mahitoStock || 0) >= cap) return;
  // 一次吸一个：优先离真人最近的那一个（已经落地的）
  let best = -1, bd = Infinity;
  for (let i = 0; i < mahitoHumans.length; i++) {
    const h = mahitoHumans[i];
    if (h.fall) continue;
    if ((h.owner || A) !== g) continue;
    const dd = Math.abs(h.x - g.x) + Math.abs(h.y - g.y) * 0.3;
    if (dd < bd) { bd = dd; best = i; }
  }
  if (best < 0) return;
  const h = mahitoHumans[best];
  mahitoHumans.splice(best, 1);
  g.mahitoStock = Math.min(cap, (g.mahitoStock || 0) + 1);
  d.absorbT = MAHITO.domAbsorbEvery;
  // 紫色牵引：灵魂被领域抽出、沿着一条线飞向真人
  const dx = g.x - h.x, dy = (g.y - g.h * 0.55) - (h.y - 30);
  const len = Math.max(1, Math.hypot(dx, dy));
  for (let k = 0; k < 10; k++) {
    const sp = rand(0.05, 0.2), jx = rand(-10, 10), jy = rand(-14, 10);
    particles.push({
      x: h.x + jx, y: h.y - 30 + jy,
      vx: dx / len * (2.4 + sp * 10), vy: dy / len * (2.4 + sp * 10),
      t: 0, life: rand(14, 26),
      color: rnd() < 0.55 ? '#c9a6ff' : '#f0e6ff', size: rand(1.6, 3.6)
    });
  }
  burst(h.x, h.y - 34, 18, '#b48cff', 5, 32);
  fxRings.push({ x: h.x, y: h.y - 30, t: 0, dur: 18, r0: 6, r1: 52, color: '#b48cff', w: 3 });
  fxRings.push({ x: g.x, y: g.y - g.h * 0.55, t: 0, dur: 14, r0: 4, r1: 30, color: '#e6d6ff', w: 2 });
  floater(h.x, h.y - 62, '领域 · 无为转变 +1', '#c9a6ff', 14);
  sfx.heal();
}
function mahitoDomainTickAll() {
  if (cutsceneHold()) return;
  for (const d of domains) {
    if (d.type !== 'mahito' || d.collapsing) continue;
    if (d.cast) withCast(d.cast, function () { mahitoDomainTickOne(d); });
    else mahitoDomainTickOne(d);
  }
}
function mahitoDomainTickOne(d) {
    mahitoDomainAbsorb(d);              // 领域内持续自动收取人类（先于伤害，目标死了也照常收）
    const tgt = d.cast ? d.cast.target : sukuna;
    if (!tgt || tgt.hp <= 0) return;
    // 展开动画（前 1.4 秒）世界停表，这里不会被调用 —— 所以不用「每帧累加」，
    // 而是按领域已存活时间算出「应结算总量」，恢复后自动补齐，
    // 保证 8 秒总共 20 × 8 = 160 点，不会因展开停表少掉一两跳。
    const cap = Math.floor(MAHITO.domDur / 60) * MAHITO.domainDps;
    const due = Math.min(cap, Math.floor(d.t / 60) * MAHITO.domainDps);
    const pending = due - (d.dmgDone || 0);
    if (pending <= 0) return;
    d.dmgDone = due;
    // 静默结算（跳字在这里手动补一条，避免高频刷屏）
    if(agitoTarget())hitAgito(agitoTarget(),pending,'mahito_domain');
    dotTick(function () { mutedDamage(function () { damageSukuna(pending, 'mahito_domain'); }); });
    if(!domains.includes(d))return;
    if (tgt.hp > 0) {
      floater(tgt.x + rand(-16, 16), tgt.y - tgt.h - 30, '灵魂暴露 · 上限 -' + pending, '#cfd6e2', 15);
      for (let i = 0; i < 8; i++) {
        particles.push({
          x: tgt.x + rand(-22, 22), y: tgt.y - tgt.h * rand(0.15, 0.95),
          vx: rand(-0.8, 0.8), vy: -rand(1.2, 3.2), t: 0, life: rand(18, 34),
          color: rnd() < 0.5 ? '#cfd6e2' : '#f4f8ff', size: rand(1.5, 3.5)
        });
      }
      fxRings.push({ x: tgt.x, y: tgt.y - tgt.h * 0.5, t: 0, dur: 26, r0: 10, r1: 72, color: '#cfd6e2', w: 2 });
    }
}
// 空格 · 变形疾走：马腿突进，全程无敌
function mahitoBlink() {
  const g = gojo;
  setCd('blink', g.cdMax.blink);
  const ox = g.x, oy = g.y;
  blinkMove(230, 25, 60, '#b9c1cf', '变形疾走');
  // 瞬移路径上的人类也一并「无为转变」：从起点扫到终点，边穿身边收
  const cap = mahitoStockCap(g);
  const x0 = Math.min(ox, g.x) - 14, x1 = Math.max(ox, g.x) + 14;
  for (let i = mahitoHumans.length - 1; i >= 0; i--) {
    const h = mahitoHumans[i];
    if (h.fall) continue;
    if ((h.owner || A) !== g) continue;
    if (h.x < x0 || h.x > x1 || Math.abs(h.y - g.y) > 110) continue;
    if ((g.mahitoStock || 0) >= cap) break;
    mahitoHumans.splice(i, 1);
    g.mahitoStock = Math.min(cap, (g.mahitoStock || 0) + 1);
    burst(h.x, h.y - 34, 14, '#b48cff', 4, 26);
    fxRings.push({ x: h.x, y: h.y - 30, t: 0, dur: 16, r0: 5, r1: 44, color: '#b48cff', w: 3 });
    floater(h.x, h.y - 58, '无为转变 +1', '#c9a6ff', 13);
  }
  // 蹄印：起点到终点撒一串冷灰粒子
  for (let i = 1; i <= 8; i++) {
    const px = ox + (g.x - ox) * i / 9;
    particles.push({
      x: px, y: oy - rand(2, 10), vx: -g.facing * 0.6, vy: -rand(0.2, 1.2),
      t: 0, life: rand(14, 26), color: i % 2 ? '#8f97a6' : '#c8cfdb', size: rand(2, 4)
    });
  }
}

// ---------- 每帧总管 ----------
function mahitoTickAll() {
  if (state !== 'play') return;
  if (brawl()) {
    // 乱斗：真人可能站在任一侧 —— 两侧各跑一遍「角色自己的计时」
    for (const f of [A, B]) {
      if (!f || f.key !== 'mahito' || f.hp <= 0) continue;
      withCast({ caster: f, target: foeOfF(f) }, function () {
        mahitoHumanTick();      // 两侧各自生成 / 拾取属于自己的人类
        mahitoMassPickup();
        mahitoVoidTick();
      });
    }
    mahitoDomainTickAll();
  } else {
    mahitoHumanTick();
    mahitoMassPickup();
    mahitoVoidTick();
    mahitoDomainTickAll();
  }
  // 召唤物自己带着阵营上下文，逐只结算
  mahitoCharaTick();
  mahitoKikonTick();
  mahitoShatterTick();
}
