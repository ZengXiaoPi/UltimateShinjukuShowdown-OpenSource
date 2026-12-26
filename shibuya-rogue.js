/* ============================================================================
 *  涩谷事变 · 狱门疆夺还战 —— 肉鸽地牢调度引擎（真引擎融合版 v2）
 *  核心：100% 复用 game.js 真实战斗引擎（HY_DUEL + brawl），
 *       全角色真技能/真手感/真物理，2400px 怀玉级多层视差长卷轴地图 + 分段遭遇车轮压阵
 *  ES2018 兼容，暴露全局：window.ShibuyaRogue
 * ============================================================================ */
(function (global) {
  'use strict';

  var META_KEY = 'shibuyaRogueMeta.v1';

  function getData() { return global.ShibuyaData; }
  function getMaps() { return global.ShibuyaMaps; }
  function getBridge() { return global.__rogueBridge || null; }
  function getSfx() { return typeof sfx !== 'undefined' ? sfx : global.sfx; }
  function getChars() { return typeof CHARS !== 'undefined' ? CHARS : global.CHARS; }
  function playSfx(name) {
    try { var s = getSfx(); if (s && typeof s[name] === 'function') s[name](); } catch (e) {}
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // ===================== 局外养成存档（localStorage + B站 Toy 云存档） =====================
  function defaultMeta() {
    return {
      shikai: 0,
      clears: 0,
      gojoUnlocked: false,
      upgrades: { flask: 0, gold: 0, reroll: 0, hp: 0 },
      bestRooms: 0
    };
  }
  var META = defaultMeta();
  function loadMeta() {
    try {
      var raw = localStorage.getItem(META_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          META = Object.assign(defaultMeta(), o);
          META.upgrades = Object.assign(defaultMeta().upgrades, o.upgrades || {});
        }
      }
    } catch (e) {}
    try {
      if (global.ToyCloud && typeof global.ToyCloud.load === 'function') {
        global.ToyCloud.load(META_KEY, function (cloud) {
          if (cloud && typeof cloud === 'object') {
            META.shikai = Math.max(META.shikai || 0, cloud.shikai || 0);
            META.clears = Math.max(META.clears || 0, cloud.clears || 0);
            META.gojoUnlocked = !!(META.gojoUnlocked || cloud.gojoUnlocked);
            if (cloud.upgrades) {
              for (var k in META.upgrades) {
                META.upgrades[k] = Math.max(META.upgrades[k] || 0, cloud.upgrades[k] || 0);
              }
            }
          }
        });
      }
    } catch (e) {}
  }
  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) {}
    try {
      if (global.ToyCloud && typeof global.ToyCloud.save === 'function') {
        global.ToyCloud.save(META_KEY, META);
      }
    } catch (e) {}
  }
  loadMeta();

  // ===================== 单局状态 =====================
  var ACTIVE = false;     // 是否处于涩谷肉鸽模式中（营地或地牢内）
  var IN_DUNGEON = false; // 是否已进入真实战斗长卷轴地牢
  var MODAL_OPEN = false; // 弹窗是否打开（打开时自动暂停战斗）
  var RUN = null;

  var RAR_COL = { white: '#d4dce8', blue: '#6ecbff', purple: '#c78cff', gold: '#ffd76a' };
  var RAR_NAME = { white: '普通', blue: '稀有', purple: '特级', gold: '极之番' };

  // 房间门类型视觉配置
  var ROOM_META = {
    boon_blackflash: { icon: '⚡', title: '黑闪流派', sub: '长途遭遇 · 黑闪祝福', color: '#ff5268', kind: 'combat', school: 'blackflash' },
    boon_blood:      { icon: '🩸', title: '赤血流派', sub: '长途遭遇 · 流血祝福', color: '#e63956', kind: 'combat', school: 'blood' },
    boon_thunder:    { icon: '🌩️', title: '雷霆流派', sub: '长途遭遇 · 雷霆祝福', color: '#a88bff', kind: 'combat', school: 'thunder' },
    boon_reverse:    { icon: '💚', title: '反转流派', sub: '长途遭遇 · 反转祝福', color: '#58e39d', kind: 'combat', school: 'reverse' },
    boon_domain:     { icon: '👁️', title: '领域流派', sub: '长途遭遇 · 领域祝福', color: '#6ecbff', kind: 'combat', school: 'domain' },
    elite:           { icon: '☠️', title: '特级封锁', sub: '强敌连战 · 特级咒具', color: '#ff7060', kind: 'elite' },
    awaken:          { icon: '✨', title: '术式觉醒碑', sub: '高危遭遇 · 终极觉醒', color: '#ffd76a', kind: 'awaken' },
    vow:             { icon: '⚖️', title: '束缚祭坛', sub: '安全区 · 立约质变', color: '#c48eff', kind: 'vow' },
    shop:            { icon: '💰', title: '冥冥黑市', sub: '安全区 · 补给交易', color: '#ffd76a', kind: 'shop' },
    event:           { icon: '❓', title: '涩谷奇遇', sub: '安全区 · 剧情抉择', color: '#8ad8ff', kind: 'event' },
    boss:            { icon: '🩸', title: 'B5F 守关 BOSS', sub: '决战 · 特级咒胎 胀相', color: '#ff3458', kind: 'boss' }
  };

  // 每房长地图遭遇配置表（全用本体真实强敌，按进度逐波推进）
  var ENEMY_POOL_EARLY = [
    { key: 'miwa',   title: '巡逻术师 · 三轮霞', ai: 'megumi', hpMul: 0.44 },
    { key: 'megumi', title: '十种影法 · 伏黑惠', ai: 'megumi', hpMul: 0.46 },
    { key: 'todo',   title: '暴走体术 · 东堂葵', ai: 'miwa',   hpMul: 0.48 },
    { key: 'yuji',   title: '暗巷突袭 · 虎杖',   ai: 'miwa',   hpMul: 0.48 },
    { key: 'naoya',  title: '高速猎手 · 直哉',   ai: 'miwa',   hpMul: 0.45 }
  ];
  var ENEMY_POOL_MID = [
    { key: 'geto',     title: '咒灵操使 · 伪夏油', ai: 'miwa',   hpMul: 0.56 },
    { key: 'mahito',   title: '特级咒灵 · 真人',   ai: 'miwa',   hpMul: 0.58 },
    { key: 'jogo',     title: '特级咒灵 · 漏瑚',   ai: 'uraume', hpMul: 0.58 },
    { key: 'uraume',   title: '冰凝术师 · 里梅',   ai: 'miwa',   hpMul: 0.56 },
    { key: 'kashimo',  title: '雷神降世 · 鹿紫云', ai: 'uraume', hpMul: 0.56 },
    { key: 'higuruma', title: '法庭裁决 · 日车',   ai: 'miwa',   hpMul: 0.58 },
    { key: 'hakari',   title: '博徒猛攻 · 秤金次', ai: 'miwa',   hpMul: 0.60 }
  ];
  var ENEMY_POOL_ELITE = [
    { key: 'toji',   title: '特级精英 · 降灵甚尔', ai: 'uraume', hpMul: 0.85 },
    { key: 'yuta',   title: '特级精英 · 乙骨忧太', ai: 'uraume', hpMul: 0.85 },
    { key: 'yuki',   title: '特级精英 · 九十九',   ai: 'uraume', hpMul: 0.85 },
    { key: 'jogo',   title: '特级精英 · 熔岩漏瑚', ai: 'uraume', hpMul: 0.88 }
  ];

  // ===================== 构筑聚合计算 =====================
  function hasBoon(id) {
    if (!RUN) return false;
    for (var i = 0; i < RUN.boons.length; i++) if (RUN.boons[i].id === id) return true;
    return false;
  }
  function hasVow(id) {
    if (!RUN) return false;
    for (var i = 0; i < RUN.vows.length; i++) if (RUN.vows[i].id === id && !RUN.vows[i].broken) return true;
    return false;
  }
  function hasAwakening(id) {
    if (!RUN) return false;
    for (var i = 0; i < RUN.awakenings.length; i++) if (RUN.awakenings[i].id === id) return true;
    return false;
  }
  function hasPassive(id) {
    if (!RUN) return false;
    for (var i = 0; i < RUN.passives.length; i++) if (RUN.passives[i].id === id) return true;
    return false;
  }
  function schoolCounts() {
    var cnt = { blackflash: 0, blood: 0, thunder: 0, reverse: 0, domain: 0 };
    if (!RUN) return cnt;
    for (var i = 0; i < RUN.boons.length; i++) {
      var sc = RUN.boons[i].school;
      if (sc && cnt[sc] !== undefined) cnt[sc]++;
    }
    return cnt;
  }

  function computeMods() {
    var sc = schoolCounts();
    var m = {
      dmgMult: 1 + (RUN.permDmgBonus || 0),
      takenMult: 1,
      cdSpeed: 1,
      rSpeed: 1,
      blinkSpeed: 1,
      critChance: 0.08 + (RUN.permCritBonus || 0),
      critMult: 1.55,
      lifesteal: 0,
      bleedOnHit: 0,
      bleedDmgMult: 1,
      vsBleedDmg: 0,
      execDmg: 0,
      bfHeal: 0,
      bfCdCut: 0,
      boltChance: 0,
      thorns: 0,
      killHeal: 0,
      goldMult: 1,
      hitRCut: 0,
      roomShield: 0,
      maxHpAdd: (META.upgrades.hp || 0) * 140,
      sc: sc
    };

    // 祝福词条
    for (var i = 0; i < RUN.boons.length; i++) {
      var bm = RUN.boons[i].mod;
      if (!bm) continue;
      if (bm.critAdd) m.critChance += bm.critAdd;
      if (bm.critMultAdd) m.critMult += bm.critMultAdd;
      if (bm.dmgAdd) m.dmgMult += bm.dmgAdd;
      if (bm.bfHeal) m.bfHeal += bm.bfHeal;
      if (bm.bfCdCut) m.bfCdCut += bm.bfCdCut;
      if (bm.bleedOnHit) m.bleedOnHit += bm.bleedOnHit;
      if (bm.bleedDmg) m.bleedDmgMult += bm.bleedDmg;
      if (bm.vsBleedDmg) m.vsBleedDmg += bm.vsBleedDmg;
      if (bm.lifesteal) m.lifesteal += bm.lifesteal;
      if (bm.goldMult) m.goldMult += bm.goldMult;
      if (bm.execDmg) m.execDmg += bm.execDmg;
      if (bm.cdSpeed) m.cdSpeed += bm.cdSpeed;
      if (bm.boltChance) m.boltChance += bm.boltChance;
      if (bm.blinkFast) m.blinkSpeed += bm.blinkFast;
      if (bm.maxHpAdd) m.maxHpAdd += bm.maxHpAdd;
      if (bm.dmgCut) m.takenMult *= (1 - bm.dmgCut);
      if (bm.roomShield) m.roomShield += bm.roomShield;
      if (bm.killHeal) m.killHeal += bm.killHeal;
      if (bm.thorns) m.thorns += bm.thorns;
      if (bm.rSpeed) m.rSpeed += bm.rSpeed;
      if (bm.hitRCut) m.hitRCut += bm.hitRCut;
    }

    // 流派 2 / 4 共鸣
    if (sc.blackflash >= 4) { m.critChance += 0.18; m.bfCdCut += 72; }
    if (sc.thunder >= 4) m.cdSpeed += 0.35;
    if (sc.reverse >= 4 && RUN.shield > 0) m.dmgMult += 0.30;
    if (sc.domain >= 2) m.rSpeed += 0.45;
    if (hasBoon('duo_thunder_dom')) m.cdSpeed += 0.40;
    if (hasBoon('duo_immortal_bf')) m.dmgMult += 0.18;

    // 术式觉醒
    if (hasAwakening('awk_overclock')) { m.cdSpeed += 0.45; m.rSpeed += 0.45; m.blinkSpeed += 0.45; }
    if (hasAwakening('awk_blackspark')) { m.critChance += 0.25; m.critMult = Math.max(m.critMult, 2.1); m.bfHeal += 0.04; }
    if (hasAwakening('awk_reverse_master')) { m.maxHpAdd += 350; m.takenMult *= 0.80; }
    if (hasAwakening('awk_glass_king')) { m.dmgMult += 0.45; if (RUN.roomType === 'boss') m.dmgMult += 0.20; }
    if (hasAwakening('awk_vampiric')) { m.lifesteal += 0.10; m.dmgMult += (RUN.kills || 0) * 0.10; }

    // 束缚
    if (hasVow('vow_overtime')) {
      m.dmgMult += (RUN.roomIdx < 4) ? -0.15 : 0.55;
    }
    if (hasVow('vow_explain')) { m.dmgMult += 0.38; m.cdSpeed += 0.20; m.takenMult *= 1.25; }
    if (hasVow('vow_onehand')) { m.dmgMult += 0.42; m.cdSpeed += 0.50; }
    if (hasVow('vow_lowhp')) { m.critChance += 0.32; m.blinkSpeed += 1.0; }
    if (hasVow('vow_noflask')) { m.killHeal += 0.22; m.lifesteal += 0.07; }
    if (hasVow('vow_lone')) { m.dmgMult += 0.45; m.takenMult *= 0.85; }
    if (hasVow('vow_bloodcast')) { m.dmgMult += 0.35; m.cdSpeed += 0.60; }

    // 被动咒具
    if (hasPassive('pt_crow')) {
      m.goldMult += 0.40;
      m.dmgMult += Math.min(0.40, Math.floor((RUN.gold || 0) / 150) * 0.05);
    }
    if (hasPassive('pt_glass')) { m.dmgMult *= 1.45; m.takenMult *= 1.35; }
    if (hasPassive('pt_vamp')) { m.lifesteal += 0.05; m.killHeal += 0.10; }
    if (hasPassive('pt_boots')) { m.blinkSpeed += 0.35; m.critChance += 0.10; }
    if (hasPassive('pt_bell')) { m.takenMult *= 0.88; m.maxHpAdd += 150; }

    // 动态战斗状态加成（120% Zone / 绝境指环 / 急救包护体 / 迅雷开局）
    if (hasBoon('bf_zone') && RUN.combo >= 5) { m.dmgMult += 0.28; m.critChance += 0.15; }
    if (hasBoon('th_fast') && RUN.waveElapsed < 300) m.dmgMult += 0.30;
    if (RUN.flaskBuffT > 0) m.takenMult *= 0.70;
    if (RUN.thornsBuffT > 0) m.takenMult *= 0.80;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    if (hasPassive('pt_ring') && pA && pA.hp / Math.max(1, pA.maxHp) < 0.45) {
      m.dmgMult += 0.25; m.cdSpeed += 0.35;
    }

    m.critChance = clamp(m.critChance, 0, 0.85);
    m.takenMult = clamp(m.takenMult, 0.25, 2.5);
    return m;
  }

  function applyPlayerMaxHp(healDelta) {
    var br = getBridge();
    var pA = br ? br.getA() : null;
    if (!pA || !RUN) return;
    var m = computeMods();
    var base = RUN.baseMaxHp || pA.maxHpBase || 1400;
    var targetMax = Math.round((base + m.maxHpAdd) * (hasVow('vow_lowhp') ? 0.65 : 1));
    targetMax = Math.max(400, targetMax);
    var diff = targetMax - pA.maxHp;
    pA.maxHpBase = pA.maxHp = targetMax;
    if (healDelta && diff > 0) pA.hp = Math.min(targetMax, pA.hp + diff);
    else pA.hp = Math.min(targetMax, pA.hp);
    RUN.curHp = pA.hp;
    RUN.maxHp = targetMax;
  }

  function healPlayer(amount, label) {
    var br = getBridge();
    var pA = br ? br.getA() : null;
    if (!pA || !RUN || amount <= 0) return;
    var before = pA.hp;
    var rawAfter = before + amount;
    var over = Math.max(0, rawAfter - pA.maxHp);
    pA.hp = Math.min(pA.maxHp, Math.round(rawAfter));
    RUN.curHp = pA.hp;
    var sc = schoolCounts();
    if (over > 0 && sc.reverse >= 2) {
      var cap = Math.round(pA.maxHp * 0.35);
      RUN.shield = Math.min(cap, Math.round((RUN.shield || 0) + over));
    }
    if (br && pA.hp > before) {
      br.floater(pA.x, pA.y - pA.h - 26, (label || '反转回复') + ' +' + Math.round(pA.hp - before), '#68f2a8', 16);
    }
  }

  // ===================== 主动操作：血瓶 [H] 与特级咒具 [Z] =====================
  function drinkFlask() {
    if (!IN_DUNGEON || MODAL_OPEN || !RUN) return;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    if (!pA || pA.hp <= 0) return;
    if (RUN.flask <= 0) {
      br.floater(pA.x, pA.y - pA.h - 28, '反转血瓶已耗尽', '#ff9898', 15);
      playSfx('blocked');
      return;
    }
    if (pA.hp >= pA.maxHp) {
      br.floater(pA.x, pA.y - pA.h - 28, '生命已满', '#9ce8ff', 14);
      return;
    }
    // 检查禁药束缚违约
    for (var i = 0; i < RUN.vows.length; i++) {
      if (RUN.vows[i].id === 'vow_noflask' && !RUN.vows[i].broken) {
        RUN.vows[i].broken = true;
        br.announce('束缚碎裂 · 禁药之誓', '饮下血瓶导致束缚反噬失效！', '#ff6a7a', 140);
        break;
      }
    }
    RUN.flask--;
    var pct = hasPassive('pt_flask') ? 0.65 : 0.45;
    if (hasPassive('pt_flask')) RUN.flaskBuffT = 240;
    healPlayer(Math.round(pA.maxHp * pct), '反转术式');
    br.ring(pA.x, pA.y - pA.h * 0.5, 10, 95, '#58e39d', 4, 22);
    playSfx('heal');
    updateHudDom();
  }

  function useActiveTool() {
    if (!IN_DUNGEON || MODAL_OPEN || !RUN) return;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    var pB = br ? br.getB() : null;
    if (!pA || pA.hp <= 0) return;
    if (hasVow('vow_lone')) {
      br.floater(pA.x, pA.y - pA.h - 28, '独行者之缚 · 禁用咒具', '#c48eff', 15);
      playSfx('blocked');
      return;
    }
    if (!RUN.activeTool) {
      br.floater(pA.x, pA.y - pA.h - 28, '尚未装备主动咒具', '#b8b0cc', 14);
      return;
    }
    if (RUN.toolCd > 0) {
      br.floater(pA.x, pA.y - pA.h - 28, '咒具冷却 ' + (RUN.toolCd / 60).toFixed(1) + 's', '#d0c4e8', 14);
      return;
    }
    var tool = RUN.activeTool;
    RUN.toolCd = tool.cd;
    var hasFoe = pB && pB.hp > 0 && !pB.rogueHidden;

    if (tool.id === 'tool_pc') {
      br.flash('#ff7060', 0.25); br.shake(10); playSfx('melee');
      if (hasFoe) {
        pB.hp = Math.max(1, pB.hp - 220);
        pB.stun = Math.max(pB.stun || 0, 72);
        pB.vx = (pB.x >= pA.x ? 1 : -1) * 14;
        br.floater(pB.x, pB.y - pB.h - 26, '游云重击 -220 · 眩晕', '#ff8270', 18);
        br.ring(pB.x, pB.y - pB.h * 0.5, 12, 110, '#ff7060', 5, 22);
      }
    } else if (tool.id === 'tool_isoh') {
      br.clearEnemyProjs(); br.flash('#8ae8ff', 0.25); playSfx('blocked');
      if (hasFoe) {
        pB.hp = Math.max(1, pB.hp - 160);
        pB.jutsuSealed = Math.max(pB.jutsuSealed || 0, 150);
        br.floater(pB.x, pB.y - pB.h - 26, '天逆鉾 · 术式封绝 2.5s', '#8ae8ff', 17);
        br.ring(pB.x, pB.y - pB.h * 0.5, 10, 110, '#8ae8ff', 5, 22);
      }
    } else if (tool.id === 'tool_ssk') {
      br.flash('#e6c8ff', 0.25); br.shake(8); playSfx('melee');
      if (hasFoe) {
        pB.hp = Math.max(1, pB.hp - 240);
        RUN.foeVulnT = 360;
        RUN.foeBleed = Math.min(10, (RUN.foeBleed || 0) + 3);
        br.floater(pB.x, pB.y - pB.h - 26, '释魂刀 -240 · 易伤+流血', '#e6c8ff', 18);
        br.ring(pB.x, pB.y - pB.h * 0.5, 10, 100, '#e6c8ff', 4, 20);
      }
    } else if (tool.id === 'tool_prison') {
      br.flash('#c47dff', 0.30); playSfx('domain');
      if (hasFoe) {
        pB.bind = Math.max(pB.bind || 0, 144);
        br.floater(pB.x, pB.y - pB.h - 26, '狱门疆·投影 · 定身 2.4s', '#d094ff', 18);
        br.ring(pB.x, pB.y - pB.h * 0.5, 12, 120, '#c47dff', 5, 26);
      }
    } else if (tool.id === 'tool_pillar') {
      RUN.pillarT = 360; RUN.pillarTick = 0;
      br.floater(pA.x, pA.y - pA.h - 28, '雷电符柱 · 部署 6s', '#9ab4ff', 16);
      br.ring(pA.x, pA.y - pA.h * 0.5, 12, 110, '#9ab4ff', 4, 22);
      playSfx('clash');
    } else if (tool.id === 'tool_scroll') {
      br.clearEnemyProjs();
      RUN.shield = Math.min(Math.round(pA.maxHp * 0.45), Math.round((RUN.shield || 0) + pA.maxHp * 0.25));
      pA.cds.q = 0; pA.cds.e = 0; pA.cds.f = 0; pA.cds.blink = 0;
      br.floater(pA.x, pA.y - pA.h - 28, '简易领域 · 护盾+技能全刷新！', '#72f0b4', 17);
      br.ring(pA.x, pA.y - pA.h * 0.5, 14, 130, '#72f0b4', 5, 24);
      playSfx('win');
    }
    updateHudDom();
  }

  // ===================== 房间规划与多波遭遇生成 =====================
  var TOTAL_ROOMS = 7; // M2 标准层：7 间超长卷轴房（第 7 间为 B5F 守关 BOSS 胀相）

  function mapForRoom(roomIdx, roomType) {
    var M = getMaps();
    if (roomType === 'boss') return M.mapById('shibuya-b5f');
    if (roomIdx <= 2) return M.mapById('shibuya-cross');
    if (roomIdx <= 4) return M.mapById('shibuya-arcade');
    return M.mapById('shibuya-b1f');
  }

  function buildWavesForRoom(roomIdx, roomType) {
    // 安全房（束缚/商店/奇遇）无敌人
    if (roomType === 'vow' || roomType === 'shop' || roomType === 'event') return [];

    // 守关 BOSS：B5F 站台 · 特级咒胎 胀相（高血量 + 双阶段）
    if (roomType === 'boss') {
      return [
        { key: 'choso', title: '守关 BOSS · 特级咒胎 胀相', ai: 'uraume', hp: 2600, x: 1580, isBoss: true }
      ];
    }

    var pool = roomIdx <= 2 ? ENEMY_POOL_EARLY : (roomType === 'elite' ? ENEMY_POOL_ELITE : ENEMY_POOL_MID);
    // 避开玩家自己（防止镜像重复太多）
    var filtered = pool.filter(function (e) { return e.key !== RUN.charKey; });
    if (!filtered.length) filtered = pool;
    var picks = shuffle(filtered);

    // 2400px 长卷轴房内分段触发 2 个遭遇点：中左段(x≈920) 与 中右段(x≈1760)
    if (roomType === 'elite') {
      var e1 = picks[0];
      var e2 = picks[1 % picks.length];
      return [
        { key: e1.key, title: e1.title + ' (前哨)', ai: e1.ai, hp: Math.round(920 + roomIdx * 90), triggerX: 0, spawnX: 980 },
        { key: e2.key, title: '★ 精英 · ' + e2.title, ai: 'uraume', hp: Math.round(1350 + roomIdx * 120), triggerX: 1320, spawnX: 1860 }
      ];
    }
    var a1 = picks[0], a2 = picks[1 % picks.length];
    var baseHp = Math.round((620 + roomIdx * 85) * (roomType === 'awaken' ? 1.15 : 1));
    return [
      { key: a1.key, title: a1.title, ai: a1.ai, hp: baseHp, triggerX: 0, spawnX: 940 },
      { key: a2.key, title: a2.title, ai: a2.ai, hp: Math.round(baseHp * 1.12), triggerX: 1260, spawnX: 1840 }
    ];
  }

  function makeNextDoors(nextIdx) {
    if (nextIdx >= TOTAL_ROOMS) {
      return [{ type: 'boss', meta: ROOM_META.boss }];
    }
    if (nextIdx === 3) {
      return [
        { type: 'awaken', meta: ROOM_META.awaken },
        { type: 'vow', meta: ROOM_META.vow }
      ];
    }
    if (nextIdx === 5) {
      return [
        { type: 'shop', meta: ROOM_META.shop },
        { type: 'elite', meta: ROOM_META.elite }
      ];
    }
    var schoolDoors = ['boon_blackflash', 'boon_blood', 'boon_thunder', 'boon_reverse', 'boon_domain'];
    var pool = shuffle(schoolDoors).slice(0, 2);
    if (nextIdx === 2 || nextIdx === 4) pool.push('event');
    else if (nextIdx === 6) pool = ['shop', 'vow', pick(schoolDoors)];
    else pool.push('vow');
    pool = shuffle(pool).slice(0, 3);
    return pool.map(function (t) { return { type: t, meta: ROOM_META[t] }; });
  }

  // ===================== 进入一间 2400px 超长卷轴房 =====================
  function enterRoom(roomIdx, roomType) {
    MODAL_OPEN = false;
    if (modalEl) modalEl.style.display = 'none';

    RUN.roomIdx = roomIdx;
    RUN.roomType = roomType;
    RUN.roomMeta = ROOM_META[roomType] || ROOM_META.boon_blackflash;
    RUN.mapObj = mapForRoom(roomIdx, roomType);
    RUN.waves = buildWavesForRoom(roomIdx, roomType);
    RUN.waveIdx = 0;
    RUN.wavePhase = RUN.waves.length > 0 ? 'fight' : 'safe_idle';
    RUN.roomCleared = RUN.waves.length === 0;
    RUN.rewardClaimed = false;
    RUN.safeInteracted = false;
    RUN.tookDamageThisRoom = false;
    RUN.combo = 0;
    RUN.comboT = 0;
    RUN.waveElapsed = 0;
    RUN.foeBleed = 0;
    RUN.foeBleedAcc = 0;
    RUN.foeVulnT = 0;
    RUN.hitCounter = 0;
    RUN.burstReadyT = 0;
    RUN.bossPhase2 = false;
    RUN.nextDoors = makeNextDoors(roomIdx + 1);
    RUN.doorNear = -1;
    IN_DUNGEON = true;

    var br0 = getBridge();
    if (br0 && br0.setRogueFreeze) br0.setRogueFreeze(false);

    var firstWave = RUN.waves[0];
    var lockedSlots = hasVow('vow_onehand') ? ['e'] : [];

    // 驱动 game.js 真实战斗引擎！
    if (typeof global.startHuaiyuDuel === 'function') {
      global.startHuaiyuDuel({
        rogue: true,
        my: RUN.charKey,
        foes: [firstWave ? firstWave.key : 'miwa'],
        ai: firstWave ? firstWave.ai : 'megumi',
        mapLib: getMaps(),
        mapObj: RUN.mapObj,
        rules: { locked: lockedSlots },
        startAX: 240,
        startBX: firstWave ? firstWave.spawnX : 1200
      });
    }
    showHudDom();
    updateHudDom();
  }

  // ===================== game.js 钩子回调 =====================
  function onDuelReady(pA, pB) {
    if (!RUN || !pA) return;
    if (!RUN.baseMaxHp) RUN.baseMaxHp = pA.maxHpBase || pA.maxHp || 1400;
    applyPlayerMaxHp(false);
    // 继承上一间房剩余血量
    if (RUN.curHp > 0) pA.hp = clamp(Math.round(RUN.curHp), 1, pA.maxHp);
    else RUN.curHp = pA.hp;

    // 进房护盾与冷却祝福
    var m = computeMods();
    if (m.roomShield > 0) {
      RUN.shield = Math.max(RUN.shield || 0, Math.round(pA.maxHp * m.roomShield));
    }
    if (hasBoon('dm_start')) {
      pA.cds.q = 0; pA.cds.e = 0; pA.cds.f = 0;
      pA.cds.r = Math.round((pA.cds.r || 0) * 0.5);
    } else if (RUN.savedRCd !== undefined) {
      pA.cds.r = clamp(RUN.savedRCd, 0, pA.cdMax.r);
    }

    var br = getBridge();
    if (RUN.waves.length > 0) {
      var w0 = RUN.waves[0];
      pB.maxHpBase = pB.maxHp = pB.hp = w0.hp;
      pB.rogueTitle = w0.title;
      pB.rogueHidden = false;
      // 防止刚进房第一秒敌方 AI 就秒开领域（保留合理蓄能节奏）
      pB.cds.r = Math.max(pB.cds.r || 0, Math.round((pB.cdMax.r || 1200) * (w0.isBoss ? 0.55 : 0.78)));
      if (br) {
        br.announce(RUN.mapObj.name,
          '第 ' + RUN.roomIdx + '/' + TOTAL_ROOMS + ' 房 · ' + RUN.roomMeta.title + (RUN.waves.length > 1 ? '（波次 1/' + RUN.waves.length + '）' : ''),
          RUN.roomMeta.color, 130);
      }
    } else {
      // 安全房（祭坛/黑市/奇遇）：隐藏敌人，玩家在长地图里自由跑动触发安全区事件或走向右侧闸门
      if (br) br.hideFoe();
      if (br) {
        br.announce('安全区 · ' + RUN.roomMeta.title,
          '向右走到交互点或直接点下方【触发】按钮，完成后从右侧地铁闸门继续前进',
          RUN.roomMeta.color, 150);
      }
      // 延迟 450ms 自动弹出一次安全房界面，省得玩家干跑
      setTimeout(function () {
        if (IN_DUNGEON && RUN && !RUN.safeInteracted && RUN.wavePhase === 'safe_idle') {
          RUN.safeInteracted = true;
          openSafeRoomModal();
        }
      }, 450);
    }
    updateHudDom();
  }

  function cdStepMul(slot) {
    if (!RUN) return 1;
    var m = computeMods();
    if (slot === 'r') return m.rSpeed;
    if (slot === 'blink') return m.blinkSpeed;
    return m.cdSpeed;
  }

  // 出伤与承伤构筑修饰（由 game.js playerHit 调用）
  function onHitMod(victim, amt, srcType) {
    if (!RUN || !IN_DUNGEON) return amt;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    var pB = br ? br.getB() : null;
    var m = computeMods();

    // 玩家受到伤害
    if (victim === pA) {
      var taken = Math.max(1, Math.round(amt * m.takenMult));
      // 反转护盾优先吸收
      if (RUN.shield > 0) {
        var abs = Math.min(taken, RUN.shield);
        RUN.shield -= abs;
        taken -= abs;
        if (RUN.shield <= 0 && m.sc.reverse >= 4 && pB && pB.hp > 0 && !pB.rogueHidden) {
          pB.hp = Math.max(1, pB.hp - 180);
          br.floater(pB.x, pB.y - pB.h - 24, '逆转裁决 -180', '#58e39d', 18);
          br.ring(pA.x, pA.y - pA.h * 0.5, 16, 150, '#58e39d', 5, 24);
        }
        if (taken <= 0) {
          br.floater(pA.x, pA.y - pA.h - 22, '反转护盾抵挡', '#68f2a8', 14);
          return 0;
        }
      }
      // 不死鸟御守：致命免死
      if (pA.hp - taken <= 0 && hasPassive('pt_phoenix') && !RUN.phoenixUsed) {
        RUN.phoenixUsed = true;
        pA.hp = Math.round(pA.maxHp * 0.45);
        pA.blinkInvuln = 120;
        br.flash('#ffaa58', 0.45);
        br.announce('不死鸟御守 · 涅槃', '免死一次并回复 45% 生命！', '#ffaa58', 130);
        playSfx('win');
        return 0;
      }
      return taken;
    }

    // 敌方受到伤害
    if (victim === pB && pB && !pB.rogueHidden) {
      var out = amt * m.dmgMult;
      if (RUN.foeVulnT > 0) out *= 1.35;
      if (RUN.foeBleed > 0) {
        if (m.vsBleedDmg > 0) out *= (1 + m.vsBleedDmg);
        if (m.sc.blood >= 2) out *= (1 + RUN.foeBleed * 0.04);
      }
      if (m.execDmg > 0 && pB.hp / Math.max(1, pB.maxHp) < 0.35) out *= (1 + m.execDmg);

      // 暴击 / 黑色火花判定
      var isCrit = Math.random() < m.critChance;
      if (isCrit) {
        out *= m.critMult;
        RUN._lastCrit = true;
      } else {
        RUN._lastCrit = false;
      }
      // 极意解放周期爆发
      if (hasBoon('dm_burst') && RUN.burstReadyT <= 0) {
        out += 160;
        RUN.burstReadyT = 720;
        br.floater(pB.x, pB.y - pB.h - 44, '极意爆发 +160', '#70c8ff', 17);
      }
      return Math.max(1, Math.round(out));
    }
    return amt;
  }

  function onPostHit(victim, dealt) {
    if (!RUN || !IN_DUNGEON || dealt <= 0) return;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    var pB = br ? br.getB() : null;
    var m = computeMods();

    if (victim === pA) {
      RUN.curHp = Math.max(0, pA.hp);
      RUN.combo = 0;
      RUN.tookDamageThisRoom = true;
      // 违约检测：无伤之约
      for (var i = 0; i < RUN.vows.length; i++) {
        var v = RUN.vows[i];
        if (v.id === 'vow_nohit' && !v.broken && (v.left || 0) > 0) {
          v.broken = true;
          var pen = Math.round(pA.maxHp * 0.25);
          pA.hp = Math.max(1, pA.hp - pen);
          br.announce('束缚违约 · 无伤之约', '受击反噬扣除 ' + pen + ' 生命！', '#ff5268', 140);
        }
      }
      // 反转反震
      if (m.thorns > 0 && pB && pB.hp > 0 && !pB.rogueHidden) {
        pB.hp = Math.max(1, pB.hp - m.thorns);
        RUN.thornsBuffT = 120;
        br.floater(pB.x, pB.y - pB.h - 24, '反转反震 -' + m.thorns, '#68f2a8', 15);
      }
      return;
    }

    if (victim === pB && pB && !pB.rogueHidden) {
      RUN.combo++;
      RUN.comboT = 210;
      RUN.hitCounter++;

      // 吸血
      if (m.lifesteal > 0) {
        var lh = Math.max(1, Math.round(dealt * m.lifesteal));
        pA.hp = Math.min(pA.maxHp, pA.hp + lh);
        RUN.curHp = pA.hp;
      }
      // 命中缩减 R 冷却
      if (m.hitRCut > 0 && pA.cds.r > 0) {
        pA.cds.r = Math.max(0, pA.cds.r - m.hitRCut);
      }
      // 叠流血
      if (m.bleedOnHit > 0) {
        RUN.foeBleed = Math.min(10, (RUN.foeBleed || 0) + m.bleedOnHit);
        if (m.sc.blood >= 4 && RUN.foeBleed >= 8) {
          RUN.foeBleed = 0;
          pB.hp = Math.max(1, pB.hp - 240);
          healPlayer(Math.round(pA.maxHp * 0.08), '血爆穿心');
          br.floater(pB.x, pB.y - pB.h - 38, '极之番 · 血爆 -240!', '#ff4468', 20);
          br.ring(pB.x, pB.y - pB.h * 0.5, 14, 135, '#ff3458', 5, 24);
        }
      }
      // 暴击/黑闪联动
      if (RUN._lastCrit) {
        RUN._lastCrit = false;
        RUN.blackFlashCount = (RUN.blackFlashCount || 0) + 1;
        br.floater(pB.x, pB.y - pB.h - 34, '黑闪暴击 ' + dealt + '!', '#ff5268', 20);
        br.ring(pB.x, pB.y - pB.h * 0.5, 10, 95, '#ff3a5c', 4, 18);
        if (m.bfHeal > 0) healPlayer(Math.round(pA.maxHp * m.bfHeal), '火花回血');
        if (m.sc.blackflash >= 2) {
          var extraWave = Math.round(dealt * 0.25);
          pB.hp = Math.max(1, pB.hp - extraWave);
          healPlayer(Math.round(pA.maxHp * 0.03), '共鸣');
        }
        if (m.bfCdCut > 0) {
          for (var ck in pA.cds) if (pA.cds[ck] > 0) pA.cds[ck] = Math.max(0, pA.cds[ck] - m.bfCdCut);
        }
        if (hasBoon('duo_soul_bf') && RUN.foeBleed > 0) {
          var sb = RUN.foeBleed * 38;
          RUN.foeBleed = 0;
          pB.hp = Math.max(1, pB.hp - sb);
          br.floater(pB.x, pB.y - pB.h - 54, '魂之黑闪 -' + sb + '!', '#ffd76a', 21);
        }
        if (hasBoon('duo_immortal_bf')) {
          RUN.shield = Math.min(Math.round(pA.maxHp * 0.45), Math.round((RUN.shield || 0) + pA.maxHp * 0.07));
        }
      }
      // 雷霆连携：天雷与麻痹
      if (m.boltChance > 0 && Math.random() < m.boltChance) {
        pB.hp = Math.max(1, pB.hp - 65);
        br.floater(pB.x, pB.y - pB.h - 26, '天雷 -65', '#b89eff', 16);
      }
      if (m.sc.thunder >= 2 && RUN.hitCounter % 5 === 0) {
        var td = m.sc.thunder >= 4 ? 220 : 110;
        pB.hp = Math.max(1, pB.hp - td);
        if (m.sc.thunder >= 4) pB.paralyze = Math.max(pB.paralyze || 0, 36);
        br.floater(pB.x, pB.y - pB.h - 40, '雷霆落雷 -' + td, '#c8a8ff', 19);
        br.ring(pB.x, pB.y - pB.h * 0.5, 10, 100, '#a88bff', 4, 20);
      }
      if (hasBoon('th_stun') && RUN.hitCounter % 7 === 0) {
        pB.hp = Math.max(1, pB.hp - 120);
        pB.paralyze = Math.max(pB.paralyze || 0, 42);
        br.floater(pB.x, pB.y - pB.h - 46, '高压麻痹 -120', '#9ab4ff', 18);
      }
      // BOSS 胀相二阶段演出（55% 血）
      if (RUN.roomType === 'boss' && !RUN.bossPhase2 && pB.hp > 0 && pB.hp <= pB.maxHp * 0.55) {
        RUN.bossPhase2 = true;
        pB.chosoSurge = Math.max(pB.chosoSurge || 0, 600);
        br.flash('#ff3458', 0.45); br.shake(12);
        br.announce('胀相 · 赤鳞跃动·载！', '「为了弟弟们……我绝不会倒在 B5F 站台！」', '#ff5a7a', 170);
        playSfx('domain');
      }
    }
  }

  // 单波击杀 / 玩家阵亡截获（由 game.js brawlEndRound 调用）
  function onKoEvent(winner) {
    if (!RUN || !IN_DUNGEON) return false;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    var pB = br ? br.getB() : null;

    // 玩家阵亡 → 肉鸽结算
    if (winner === 'B') {
      RUN.curHp = 0;
      if (br && br.setRogueFreeze) br.setRogueFreeze(true);
      openEndModal(false);
      return true;
    }

    // 玩家击败当前波次强敌！
    var m = computeMods();
    RUN.kills = (RUN.kills || 0) + 1;
    var gainGold = Math.round((45 + RUN.roomIdx * 12) * m.goldMult);
    RUN.gold += gainGold;
    RUN.shikaiGain += (RUN.roomType === 'boss' ? 120 : (RUN.roomType === 'elite' ? 36 : 16));
    if (m.killHeal > 0) healPlayer(Math.round(pA.maxHp * m.killHeal), '击杀回复');
    if (m.sc.domain >= 4 && pA) {
      pA.cds.q = 0; pA.cds.e = 0; pA.cds.f = 0;
      pA.cds.r = Math.round(pA.cds.r * 0.5);
    }
    if (pA) { RUN.curHp = pA.hp; RUN.savedRCd = pA.cds.r; }

    br.flash('#d8c4ff', 0.35);
    br.shake(12);
    playSfx('win');

    // 是否还有下一波遭遇点？
    if (RUN.waveIdx + 1 < RUN.waves.length) {
      RUN.waveIdx++;
      RUN.wavePhase = 'advance'; // 玩家向右跑过触发线自动刷出下一波强敌
      br.hideFoe();
      br.announce('击破！继续向右推进',
        '获得 ' + gainGold + ' 咒力结晶 · 向前方遭遇点推进（波次 ' + (RUN.waveIdx + 1) + '/' + RUN.waves.length + '）',
        '#ffd76a', 150);
      updateHudDom();
      return true;
    }

    // 整间房全部波次清空！
    RUN.roomCleared = true;
    RUN.wavePhase = 'cleared';
    br.hideFoe();

    // 结算无伤之约进度
    if (!RUN.tookDamageThisRoom) {
      for (var i = 0; i < RUN.vows.length; i++) {
        var v = RUN.vows[i];
        if (v.id === 'vow_nohit' && !v.broken && (v.left || 0) > 0) {
          v.left--;
          RUN.permDmgBonus = (RUN.permDmgBonus || 0) + 0.24;
          br.announce('无伤之约达成 +1', '永久全伤害 +24%！（剩余 ' + v.left + ' 房）', '#ffd76a', 130);
        }
      }
    }

    // 守关 BOSS 击败 → 胜利通关！
    if (RUN.roomType === 'boss') {
      META.clears = (META.clears || 0) + 1;
      var firstUnlock = !META.gojoUnlocked;
      META.gojoUnlocked = true;
      META.shikai += RUN.shikaiGain;
      META.bestRooms = Math.max(META.bestRooms || 0, TOTAL_ROOMS);
      saveMeta();
      setTimeout(function () {
        if (IN_DUNGEON) openEndModal(true, firstUnlock);
      }, 650);
      return true;
    }

    // 弹出本房战利品选择，选完后走到右侧地铁闸门切房！
    // 清房瞬间清除所有残留敌方攻击与延迟刀光并保护玩家 0.8s，避免清房后残余弹幕补刀
    if (pA && pA.hp > 0) pA.blinkInvuln = Math.max(pA.blinkInvuln || 0, 50);
    br.announce('区域净化完成！', '获得战利品后向右走入地铁闸门继续前进', '#68f2a8', 150);
    setTimeout(function () {
      if (IN_DUNGEON && RUN && !RUN.rewardClaimed && (!pA || pA.hp > 0)) {
        RUN.rewardClaimed = true;
        openRoomRewardModal();
      }
    }, 520);
    updateHudDom();
    return true;
  }

  // 每帧肉鸽逻辑（推进触发第二波 / 流血 / 雷柱 / 闸门接近检测）
  function onBattleTick() {
    if (!RUN || !IN_DUNGEON || MODAL_OPEN) return;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    var pB = br ? br.getB() : null;
    var st = br ? br.getState() : null;
    if (!pA || !st) return;

    RUN.curHp = Math.max(0, pA.hp);
    RUN.savedRCd = pA.cds.r;
    if (RUN.toolCd > 0) RUN.toolCd--;
    if (RUN.flaskBuffT > 0) RUN.flaskBuffT--;
    if (RUN.thornsBuffT > 0) RUN.thornsBuffT--;
    if (RUN.foeVulnT > 0) RUN.foeVulnT--;
    if (RUN.burstReadyT > 0) RUN.burstReadyT--;
    if (RUN.comboT > 0) { RUN.comboT--; if (RUN.comboT <= 0) RUN.combo = 0; }

    var activeFoe = pB && pB.hp > 0 && !pB.rogueHidden;
    if (activeFoe) {
      RUN.waveElapsed++;
      var m = computeMods();
      // 以命换咒：战斗中微量扣血
      if (hasVow('vow_bloodcast') && st.frame % 15 === 0 && pA.hp > 10) {
        pA.hp = Math.max(1, pA.hp - 2);
      }
      // 流血 DoT
      if (RUN.foeBleed > 0) {
        RUN.foeBleedAcc++;
        if (RUN.foeBleedAcc >= 45) {
          RUN.foeBleedAcc = 0;
          var bd = Math.max(2, Math.round(RUN.foeBleed * 11 * m.bleedDmgMult));
          pB.hp = Math.max(1, pB.hp - bd);
          br.floater(pB.x + (Math.random() * 24 - 12), pB.y - pB.h - 14, '-' + bd, '#ff4868', 13);
        }
      }
      // 雷电符柱
      if (RUN.pillarT > 0) {
        RUN.pillarT--;
        RUN.pillarTick++;
        if (RUN.pillarTick >= 60) {
          RUN.pillarTick = 0;
          pB.hp = Math.max(1, pB.hp - 75);
          br.floater(pB.x, pB.y - pB.h - 26, '雷柱 -75', '#9ab4ff', 15);
          br.ring(pB.x, pB.y - pB.h * 0.5, 8, 72, '#9ab4ff', 3, 16);
        }
      }
      // 复合术式：雷域扩张每 3 秒劈雷
      if (hasBoon('duo_thunder_dom') && st.frame % 180 === 0) {
        pB.hp = Math.max(1, pB.hp - 110);
        br.floater(pB.x, pB.y - pB.h - 32, '雷域天雷 -110', '#ffd76a', 17);
        br.ring(pB.x, pB.y - pB.h * 0.5, 10, 95, '#ffd76a', 4, 20);
      }
    }

    // 多波推进：在 2400px 长地图向右跑过触发线，立刻刷出下一波真术师/咒灵！
    if (RUN.wavePhase === 'advance') {
      var nw = RUN.waves[RUN.waveIdx];
      if (nw && pA.x >= (nw.triggerX || 1260)) {
        RUN.wavePhase = 'fight';
        RUN.waveElapsed = 0;
        RUN.foeBleed = 0;
        var spX = clamp(Math.max(nw.spawnX || 1840, pA.x + 360), 200, (st.wide || 2400) - 140);
        br.spawnFoe(nw.key, { ai: nw.ai, maxHp: nw.hp, x: spX, title: nw.title, clearWorld: false });
        br.ring(spX, st.GROUND - 40, 16, 130, '#ff4468', 5, 24);
        br.announce('遭遇强敌！' + nw.title, '波次 ' + (RUN.waveIdx + 1) + '/' + RUN.waves.length, '#ff687c', 110);
        playSfx('clash');
      }
    }

    // 清房后走到右侧地铁闸门区域自动检测接近哪扇门
    if (RUN.roomCleared && RUN.nextDoors && RUN.nextDoors.length) {
      var wide = st.wide || 2400;
      var gateX0 = wide - 170 - (RUN.nextDoors.length - 1) * 185;
      var near = -1;
      for (var di = 0; di < RUN.nextDoors.length; di++) {
        var gx = gateX0 + di * 185;
        if (Math.abs(pA.x - gx) < 68) { near = di; break; }
      }
      RUN.doorNear = near;
    }

    if (st.frame % 10 === 0) updateHudDom();
  }

  // ===================== 世界层绘制（推进路标 / 地铁选路闸门 / 玩家护盾圈） =====================
  function drawWorldOverlay(ctx, wide, groundY) {
    if (!RUN || !IN_DUNGEON) return;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    var st = br ? br.getState() : null;
    var t = (st ? st.frame : 0) / 60;

    // 1) 玩家反转护盾环
    if (pA && pA.hp > 0 && RUN.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(88, 227, 157, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(pA.x, pA.y - pA.h * 0.5, 34, 48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2) 多波推进指示箭头（在地面发光标示下一波位置）
    if (RUN.wavePhase === 'advance') {
      var nw = RUN.waves[RUN.waveIdx];
      var tx = nw ? (nw.triggerX || 1260) : 1260;
      var bob = Math.sin(t * 6) * 8;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 215, 106, 0.92)';
      ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('向前推进 · 下一波强敌 ▶▶▶', Math.min(tx, (pA ? pA.x : 400) + 320) + bob, groundY - 120);
      // 召唤阵预警光圈
      ctx.strokeStyle = 'rgba(255, 68, 104, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(tx + 240, groundY - 6, 70, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3) 清房后在长卷轴最右侧绘制 2～3 扇「涩谷地铁选路闸门」
    if (RUN.roomCleared && RUN.nextDoors && RUN.nextDoors.length) {
      var doors = RUN.nextDoors;
      var gateX0 = wide - 170 - (doors.length - 1) * 185;
      for (var i = 0; i < doors.length; i++) {
        var d = doors[i];
        var gx = gateX0 + i * 185;
        var near = RUN.doorNear === i;
        ctx.save();
        // 门柱框架（不透明底色偏透，确保角色经过时不被完全盖死）
        ctx.fillStyle = near ? 'rgba(34, 22, 62, 0.56)' : 'rgba(18, 13, 34, 0.44)';
        ctx.strokeStyle = d.meta.color;
        ctx.lineWidth = near ? 3 : 2;
        ctx.fillRect(gx - 54, groundY - 134, 108, 134);
        ctx.strokeRect(gx - 54, groundY - 134, 108, 134);
        // 门内紫雾传送光幕
        var gg = ctx.createLinearGradient(0, groundY - 130, 0, groundY);
        gg.addColorStop(0, 'rgba(180, 120, 255, 0.06)');
        gg.addColorStop(1, near ? 'rgba(255, 215, 106, 0.24)' : 'rgba(140, 86, 240, 0.16)');
        ctx.fillStyle = gg;
        ctx.fillRect(gx - 48, groundY - 128, 96, 126);
        // 门顶发光标牌
        ctx.fillStyle = 'rgba(13, 9, 27, 0.92)';
        ctx.fillRect(gx - 68, groundY - 178, 136, 40);
        ctx.strokeStyle = d.meta.color;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(gx - 68, groundY - 178, 136, 40);
        ctx.fillStyle = d.meta.color;
        ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.meta.icon + ' ' + d.meta.title, gx, groundY - 160);
        ctx.fillStyle = '#d8d0ee';
        ctx.font = '11px "Microsoft YaHei", sans-serif';
        ctx.fillText(d.meta.sub, gx, groundY - 144);
        if (near) {
          ctx.fillStyle = '#ffd76a';
          ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
          ctx.fillText('按 [E/空格] 或点右侧按钮进入', gx, groundY - 188 + Math.sin(t * 7) * 3);
        }
        ctx.restore();
      }
      // 如果玩家还在左侧，画个醒目的向右引导标
      if (pA && pA.x < gateX0 - 180) {
        ctx.save();
        ctx.fillStyle = '#68f2a8';
        ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('区域已净化 · 向右走前往地铁闸门选路 ▶▶▶', pA.x + 250 + Math.sin(t * 6) * 8, groundY - 128);
        ctx.restore();
      }
    }
  }

  // Canvas 屏幕层轻 HUD（连击 Zone 与护盾数值条）
  function drawHudOverlay(ctx, W) {
    if (!RUN || !IN_DUNGEON) return;
    var br = getBridge();
    var pA = br ? br.getA() : null;
    if (pA && RUN.shield > 0) {
      var sw = Math.min(320, Math.round(320 * (RUN.shield / Math.max(1, pA.maxHp))));
      ctx.save();
      ctx.fillStyle = 'rgba(88, 227, 157, 0.85)';
      ctx.fillRect(20, 41, sw, 4);
      ctx.restore();
    }
    if (RUN.combo >= 3) {
      ctx.save();
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = RUN.combo >= 5 ? '#ffd76a' : '#d8c8ff';
      ctx.fillText(RUN.combo + ' HIT' + (RUN.combo >= 5 && hasBoon('bf_zone') ? ' · 120% ZONE' : ''), 24, 96);
      ctx.restore();
    }
  }

  // ===================== DOM UI（样式 + 营地 + 局内悬浮条 + 构筑弹窗） =====================
  var UI_INIT = false;
  var campEl = null, hudEl = null, modalEl = null;

  function injectCss() {
    if (document.getElementById('sbRogueStyleV2')) return;
    var st = document.createElement('style');
    st.id = 'sbRogueStyleV2';
    st.textContent = [
      '#sbCamp{position:fixed;inset:0;z-index:88;display:none;background:radial-gradient(circle at 50% 18%,rgba(104,42,175,.34),rgba(7,5,14,.97) 72%);color:#eee8ff;font-family:"Microsoft YaHei",sans-serif;overflow-y:auto;}',
      '.sbc-wrap{max-width:1060px;margin:0 auto;padding:18px 20px 28px;}',
      '.sbc-top{display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid rgba(190,150,255,.26);padding-bottom:12px;margin-bottom:14px;flex-wrap:wrap;}',
      '.sbc-title{font-size:24px;font-weight:900;letter-spacing:2px;color:#ffd76a;text-shadow:0 0 18px rgba(255,190,80,.35);}',
      '.sbc-sub{font-size:12px;color:#b8add4;margin-top:3px;}',
      '.sbc-btn{padding:8px 14px;border-radius:6px;border:1px solid rgba(190,150,255,.55);background:rgba(36,22,68,.88);color:#f4eeff;font-weight:700;cursor:pointer;font-size:13px;}',
      '.sbc-btn:hover{background:rgba(92,50,165,.9);border-color:#ffd76a;}',
      '.sbc-btn.gold{border-color:#ffd76a;background:linear-gradient(135deg,#8a30ff,#ff4878);color:#fff;font-size:15px;padding:10px 26px;letter-spacing:2px;}',
      '.sbc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:10px;}',
      '.sbc-card{position:relative;border:2px solid rgba(160,130,220,.32);border-radius:8px;overflow:hidden;background:#120d22;cursor:pointer;transition:.14s;}',
      '.sbc-card:hover{transform:translateY(-2px);border-color:#c496ff;}',
      '.sbc-card.sel{border-color:#ffd76a;box-shadow:0 0 16px rgba(255,215,106,.45);}',
      '.sbc-card img{width:100%;height:112px;object-fit:cover;object-position:top;display:block;}',
      '.sbc-card .nm{padding:5px 6px 2px;font-size:13px;font-weight:800;color:#fff;text-align:center;}',
      '.sbc-card .tg{padding:0 6px 6px;font-size:11px;color:#b9add8;text-align:center;}',
      '.sbc-card.sealed{opacity:.72;cursor:not-allowed;border-color:#ff4c6e;}',
      '.sbc-seal{position:absolute;inset:0;background:rgba(12,6,20,.68);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ff8ea2;font-weight:800;font-size:12px;text-align:center;padding:6px;}',
      '.sbc-foot{margin-top:16px;padding:12px 16px;background:rgba(20,14,38,.88);border:1px solid rgba(190,150,255,.32);border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;}',
      /* 局内轻悬浮 HUD（不挡血条和底部技能栏） */
      '#sbHud{position:fixed;inset:0;z-index:35;pointer-events:none;display:none;font-family:"Microsoft YaHei",sans-serif;}',
      '.sbh-top{position:fixed;top:6px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:rgba(12,8,26,.82);border:1px solid rgba(255,215,106,.48);border-radius:6px;padding:4px 12px;color:#f4eeff;font-size:12px;pointer-events:auto;white-space:nowrap;}',
      '.sbh-pill{padding:2px 7px;border-radius:4px;background:rgba(120,76,220,.28);border:1px solid rgba(190,150,255,.4);font-weight:700;}',
      '.sbh-pill.gold{color:#ffd76a;border-color:rgba(255,215,106,.55);}',
      '.sbh-mini-btn{pointer-events:auto;padding:3px 9px;border-radius:4px;border:1px solid rgba(200,166,255,.55);background:rgba(36,22,68,.92);color:#fff;font-size:11px;font-weight:700;cursor:pointer;}',
      '.sbh-mini-btn:hover{border-color:#ffd76a;background:rgba(92,46,166,.95);}',
      '.sbh-dock{position:fixed;right:14px;bottom:84px;display:flex;flex-direction:column;gap:8px;pointer-events:auto;align-items:flex-end;}',
      '.sbh-act{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:7px;border:1.5px solid rgba(190,150,255,.65);background:rgba(16,10,34,.88);color:#fff;font-weight:800;font-size:12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45);}',
      '.sbh-act.flask{border-color:#58e39d;color:#a8ffcf;}',
      '.sbh-act.tool{border-color:#c78cff;color:#ead4ff;}',
      '.sbh-act.door{border-color:#ffd76a;background:linear-gradient(135deg,rgba(130,50,230,.92),rgba(218,52,112,.92));color:#fff;animation:sbPulse 1.4s infinite;}',
      '@keyframes sbPulse{0%,100%{box-shadow:0 0 8px rgba(255,215,106,.45);}50%{box-shadow:0 0 18px rgba(255,215,106,.92);}}',
      /* 弹窗（奖励/束缚/商店/奇遇/硝子/构筑/结算） */
      '#sbModal{position:fixed;inset:0;z-index:92;display:none;align-items:center;justify-content:center;background:rgba(6,4,14,.78);backdrop-filter:blur(4px);font-family:"Microsoft YaHei",sans-serif;padding:12px;}',
      '.sbm-box{width:min(820px,96vw);max-height:88vh;overflow-y:auto;background:linear-gradient(180deg,#1a1233,#0e091e);border:1.5px solid rgba(255,215,106,.55);border-radius:10px;padding:16px 18px;color:#f4eeff;box-shadow:0 16px 46px rgba(0,0,0,.72);}',
      '.sbm-h{font-size:20px;font-weight:900;color:#ffd76a;margin-bottom:4px;letter-spacing:1px;}',
      '.sbm-sub{font-size:12px;color:#bdb0dc;margin-bottom:14px;}',
      '.sbm-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;}',
      '.sbm-card{background:rgba(28,18,56,.88);border:1.5px solid rgba(180,148,255,.4);border-radius:8px;padding:12px;cursor:pointer;display:flex;flex-direction:column;gap:6px;transition:.14s;}',
      '.sbm-card:hover{border-color:#ffd76a;transform:translateY(-2px);background:rgba(48,30,92,.95);}',
      '.sbm-tag{font-size:11px;font-weight:800;}',
      '.sbm-nm{font-size:15px;font-weight:900;color:#fff;}',
      '.sbm-ds{font-size:12px;color:#d6ccef;line-height:1.5;}',
      '.sbm-foot{margin-top:14px;display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;}',
      '@media (max-height:460px){.sbc-wrap{padding:8px 12px;}.sbc-card img{height:74px;}.sbh-top{top:64px;padding:2px 7px;font-size:10px;gap:4px;background:rgba(14,10,28,.78);}.sbh-pill{padding:1px 5px;}.sbh-mini-btn{padding:2px 6px;font-size:10px;}.sbh-dock{bottom:10px;right:6px;gap:5px;}.sbh-act{padding:4px 8px;font-size:10px;}}'
    ].join('');
    document.head.appendChild(st);
  }

  function ensureDom() {
    if (UI_INIT) return;
    UI_INIT = true;
    injectCss();
    campEl = document.createElement('div'); campEl.id = 'sbCamp'; document.body.appendChild(campEl);
    hudEl = document.createElement('div'); hudEl.id = 'sbHud'; document.body.appendChild(hudEl);
    modalEl = document.createElement('div'); modalEl.id = 'sbModal'; document.body.appendChild(modalEl);

    // 快捷键：[H] 喝反转血瓶、[Z] 主动特级咒具、[B] 查看构筑、[Enter/F/Space在闸门旁] 快速进门
    window.addEventListener('keydown', function (e) {
      if (!IN_DUNGEON) return;
      var code = e.code || '';
      if (MODAL_OPEN) {
        if (code === 'Escape') {
          var canClose = modalEl && modalEl.getAttribute('data-closable') === '1';
          if (canClose) closeModalDom();
        }
        return;
      }
      if (code === 'KeyH') { e.preventDefault(); drinkFlask(); }
      else if (code === 'KeyZ') { e.preventDefault(); useActiveTool(); }
      else if (code === 'KeyB') { e.preventDefault(); openBuildModal(); }
      else if ((code === 'KeyE' || code === 'Space' || code === 'Enter') && RUN && RUN.roomCleared && RUN.doorNear >= 0) {
        var d = RUN.nextDoors[RUN.doorNear];
        if (d) { e.preventDefault(); enterRoom(RUN.roomIdx + 1, d.type); }
      }
    }, true);
  }

  // ===================== 营地选人界面 =====================
  var SELECTED_CHAR = 'yuji';

  function renderCamp() {
    ensureDom();
    var D = getData();
    var C = getChars() || {};
    var roster = D.ROSTER.slice();
    var html = '<div class="sbc-wrap">';
    html += '<div class="sbc-top"><div><div class="sbc-title">涩谷事变 · 狱门疆夺还战</div>';
    html += '<div class="sbc-sub">100% 本体真角色真技能 · 2400px 怀玉级长卷轴涩谷地图 · 束缚/流派/觉醒肉鸽构筑</div></div>';
    html += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">';
    html += '<span class="sbh-pill gold">咒骸 ' + (META.shikai || 0) + '</span>';
    html += '<span class="sbh-pill">通关 ' + (META.clears || 0) + ' 次</span>';
    html += '<button class="sbc-btn" id="sbShokoBtn">🏥 硝子医务帐</button>';
    html += '<button class="sbc-btn" id="sbCampBack">返回章节</button>';
    html += '</div></div>';

    html += '<div class="sbc-grid">';
    // 五条悟（未通关前狱门疆封印彩蛋）
    if (META.gojoUnlocked) {
      var gsel = SELECTED_CHAR === 'gojo' ? ' sel' : '';
      html += '<div class="sbc-card' + gsel + '" data-ch="gojo"><img src="kard/gojo.jpg" alt="五条悟"><div class="nm">五条悟 · 解封</div><div class="tg" style="color:#8ae8ff">无下限 / 苍赫茈</div></div>';
    } else {
      html += '<div class="sbc-card sealed"><img src="kard/gojo.jpg" alt="五条悟"><div class="sbc-seal"><div>⛓ 狱门疆封印</div><div style="font-size:10px;color:#d6c8ef;margin-top:4px;">首通 B5F 解封</div></div><div class="nm">五条悟</div><div class="tg">被封印于 B5F</div></div>';
    }
    for (var i = 0; i < roster.length; i++) {
      var r = roster[i];
      var cInfo = C[r.id] || {};
      var sel = SELECTED_CHAR === r.id ? ' sel' : '';
      html += '<div class="sbc-card' + sel + '" data-ch="' + r.id + '">';
      html += '<img src="' + r.img + '" alt="' + (cInfo.name || r.id) + '">';
      html += '<div class="nm">' + (cInfo.name || r.id) + '</div>';
      html += '<div class="tg" style="color:' + r.color + '">' + r.tag + '</div></div>';
    }
    html += '</div>';

    var curC = C[SELECTED_CHAR] || { name: SELECTED_CHAR, desc: '' };
    html += '<div class="sbc-foot"><div><div style="font-size:16px;font-weight:900;color:#ffd76a;">已选咒术师：' + (curC.name || SELECTED_CHAR) + '</div>';
    html += '<div style="font-size:12px;color:#c2b6de;margin-top:4px;">按键与本体完全一致（Q/E/F/R/普攻/瞬移/S下穿平台），额外快捷键：[H] 反转血瓶 · [Z] 主动咒具 · [B] 查看构筑</div></div>';
    html += '<button class="sbc-btn gold" id="sbStartRunBtn">突入涩谷黑帐 ▶</button></div></div>';

    campEl.innerHTML = html;
    campEl.style.display = 'block';

    var cards = campEl.querySelectorAll('.sbc-card[data-ch]');
    for (var j = 0; j < cards.length; j++) {
      cards[j].onclick = function () {
        SELECTED_CHAR = this.getAttribute('data-ch');
        playSfx('clashTap');
        renderCamp();
      };
    }
    var backBtn = document.getElementById('sbCampBack');
    if (backBtn) backBtn.onclick = function () { exitToMenu(); };
    var shokoBtn = document.getElementById('sbShokoBtn');
    if (shokoBtn) shokoBtn.onclick = function () { openShokoUpgradeModal(); };
    var startBtn = document.getElementById('sbStartRunBtn');
    if (startBtn) startBtn.onclick = function () { beginNewRun(SELECTED_CHAR); };
  }

  // ===================== 开新局 =====================
  function beginNewRun(charKey) {
    campEl.style.display = 'none';
    RUN = {
      charKey: charKey,
      roomIdx: 1,
      roomType: 'boon_blackflash',
      gold: (META.upgrades.gold || 0) * 100,
      shikaiGain: 0,
      flaskMax: 2 + (META.upgrades.flask || 0),
      flask: 2 + (META.upgrades.flask || 0),
      rerolls: META.upgrades.reroll || 0,
      shield: 0,
      boons: [],
      awakenings: [],
      vows: [],
      activeTool: null,
      passives: [],
      toolCd: 0,
      kills: 0,
      blackFlashCount: 0,
      permDmgBonus: 0,
      permCritBonus: 0,
      curHp: 0,
      maxHp: 0,
      baseMaxHp: 0,
      savedRCd: 0
    };
    playSfx('clash');
    // 第一间房固定从涩谷十字路口万圣夜雨夜开启！
    enterRoom(1, pick(['boon_blackflash', 'boon_thunder', 'boon_blood']));
  }

  // ===================== 局内悬浮 HUD（顶部进度条 + 右下快捷操作） =====================
  function showHudDom() {
    ensureDom();
    hudEl.style.display = 'block';
  }
  function hideHudDom() {
    if (hudEl) hudEl.style.display = 'none';
  }
  function updateHudDom() {
    if (!hudEl || !IN_DUNGEON || !RUN) return;
    var waveTxt = RUN.waves.length > 0
      ? (RUN.roomCleared ? '区域已净化' : ('波次 ' + (RUN.waveIdx + 1) + '/' + RUN.waves.length))
      : '安全区';
    var topHtml = '<div class="sbh-top">';
    topHtml += '<span class="sbh-pill" style="color:' + RUN.roomMeta.color + '">第 ' + RUN.roomIdx + '/' + TOTAL_ROOMS + ' 房 · ' + RUN.roomMeta.title + '</span>';
    topHtml += '<span class="sbh-pill">' + waveTxt + '</span>';
    topHtml += '<span class="sbh-pill gold">结晶 ' + RUN.gold + '</span>';
    if (RUN.shield > 0) topHtml += '<span class="sbh-pill" style="color:#68f2a8">护盾 ' + RUN.shield + '</span>';
    topHtml += '<button class="sbh-mini-btn" id="sbHudBuild">构筑(' + (RUN.boons.length + RUN.vows.length) + ') [B]</button>';
    topHtml += '<button class="sbh-mini-btn" id="sbHudQuit">撤回营地</button>';
    topHtml += '</div>';

    var dockHtml = '<div class="sbh-dock">';
    if (RUN.roomCleared && RUN.nextDoors && RUN.nextDoors.length) {
      dockHtml += '<button class="sbh-act door" id="sbDockDoors">🚇 选择下一扇地铁闸门 ▶</button>';
    }
    var flaskTxt = '🧪 血瓶 ' + RUN.flask + '/' + RUN.flaskMax + ' [H]';
    dockHtml += '<button class="sbh-act flask" id="sbDockFlask">' + flaskTxt + '</button>';
    var toolTxt = RUN.activeTool
      ? ('⚔ ' + RUN.activeTool.name + (RUN.toolCd > 0 ? ' (' + (RUN.toolCd / 60).toFixed(1) + 's)' : ' [Z]'))
      : '⚔ 咒具槽: 空 [Z]';
    dockHtml += '<button class="sbh-act tool" id="sbDockTool">' + toolTxt + '</button>';
    dockHtml += '</div>';

    hudEl.innerHTML = topHtml + dockHtml;

    var bBtn = document.getElementById('sbHudBuild');
    if (bBtn) bBtn.onclick = function () { openBuildModal(); };
    var qBtn = document.getElementById('sbHudQuit');
    if (qBtn) qBtn.onclick = function () { returnToCamp(); };
    var fBtn = document.getElementById('sbDockFlask');
    if (fBtn) fBtn.onclick = function () { drinkFlask(); };
    var tBtn = document.getElementById('sbDockTool');
    if (tBtn) tBtn.onclick = function () { useActiveTool(); };
    var dBtn = document.getElementById('sbDockDoors');
    if (dBtn) dBtn.onclick = function () { openDoorPickerModal(); };
  }

  // ===================== 弹窗系统（自动暂停真实战斗） =====================
  // 1) 弹窗暂停时使用轻量内部暂停，不显示 game.js 自己的暂停黑屏菜单（以免挡住弹窗或干扰恢复）
  function openModalDom(html, closable) {
    ensureDom();
    MODAL_OPEN = true;
    var br = getBridge();
    if (IN_DUNGEON && br && br.setRogueFreeze) br.setRogueFreeze(true);
    modalEl.setAttribute('data-closable', closable ? '1' : '0');
    modalEl.innerHTML = '<div class="sbm-box">' + html + '</div>';
    modalEl.style.display = 'flex';
  }
  function closeModalDom() {
    MODAL_OPEN = false;
    if (modalEl) modalEl.style.display = 'none';
    var br = getBridge();
    if (IN_DUNGEON && br && br.setRogueFreeze) br.setRogueFreeze(false);
    updateHudDom();
  }

  // 1) 清房战利品弹窗（流派祝福 / 术式觉醒 / 特级咒具）
  function openRoomRewardModal() {
    var D = getData();
    var kind = RUN.roomMeta.kind;

    if (kind === 'awaken') {
      var opts = shuffle(D.AWAKENINGS.filter(function (a) { return !hasAwakening(a.id); })).slice(0, 3);
      var h = '<div class="sbm-h">✨ 术式觉醒碑 · 三选一质变</div><div class="sbm-sub">选择一条永久性术式觉醒，大幅重构战斗节奏</div><div class="sbm-cards">';
      for (var i = 0; i < opts.length; i++) {
        h += '<div class="sbm-card" data-aw="' + opts[i].id + '"><div class="sbm-tag" style="color:#ffd76a">★ 术式觉醒</div><div class="sbm-nm">' + opts[i].name + '</div><div class="sbm-ds">' + opts[i].desc + '</div></div>';
      }
      h += '</div>';
      openModalDom(h, false);
      var cs = modalEl.querySelectorAll('.sbm-card[data-aw]');
      for (var j = 0; j < cs.length; j++) {
        cs[j].onclick = function () {
          var id = this.getAttribute('data-aw');
          for (var k = 0; k < D.AWAKENINGS.length; k++) {
            if (D.AWAKENINGS[k].id === id) {
              RUN.awakenings.push(D.AWAKENINGS[k]);
              if (id === 'awk_reverse_master') {
                RUN.flaskMax++; RUN.flask = RUN.flaskMax;
                applyPlayerMaxHp(true);
              }
              break;
            }
          }
          playSfx('win');
          closeModalDom();
        };
      }
      return;
    }

    if (kind === 'elite') {
      var actPick = shuffle(D.ACTIVE_TOOLS)[0];
      var pasPicks = shuffle(D.PASSIVE_TOOLS.filter(function (p) { return !hasPassive(p.id); })).slice(0, 2);
      var h2 = '<div class="sbm-h">☠️ 特级封锁战利品 · 咒具三选一</div><div class="sbm-sub">主动咒具按 [Z] 释放（1 槽可替换），被动咒具永久生效</div><div class="sbm-cards">';
      h2 += '<div class="sbm-card" data-at="' + actPick.id + '"><div class="sbm-tag" style="color:' + RAR_COL[actPick.rar] + '">主动咒具 [Z] · ' + RAR_NAME[actPick.rar] + '</div><div class="sbm-nm">【' + actPick.icon + '】' + actPick.name + '</div><div class="sbm-ds">' + actPick.desc + '</div></div>';
      for (var p = 0; p < pasPicks.length; p++) {
        h2 += '<div class="sbm-card" data-pt="' + pasPicks[p].id + '"><div class="sbm-tag" style="color:' + RAR_COL[pasPicks[p].rar] + '">被动咒具 · ' + RAR_NAME[pasPicks[p].rar] + '</div><div class="sbm-nm">【' + pasPicks[p].icon + '】' + pasPicks[p].name + '</div><div class="sbm-ds">' + pasPicks[p].desc + '</div></div>';
      }
      h2 += '</div>';
      openModalDom(h2, false);
      var ac = modalEl.querySelector('.sbm-card[data-at]');
      if (ac) ac.onclick = function () { RUN.activeTool = actPick; RUN.toolCd = 0; playSfx('win'); closeModalDom(); };
      var pcs = modalEl.querySelectorAll('.sbm-card[data-pt]');
      for (var q = 0; q < pcs.length; q++) {
        pcs[q].onclick = function () {
          var id = this.getAttribute('data-pt');
          for (var z = 0; z < D.PASSIVE_TOOLS.length; z++) if (D.PASSIVE_TOOLS[z].id === id) { RUN.passives.push(D.PASSIVE_TOOLS[z]); break; }
          applyPlayerMaxHp(true);
          playSfx('win');
          closeModalDom();
        };
      }
      return;
    }

    // 流派祝福三选一（含双流派金色复合术式机会）
    var targetSchool = RUN.roomMeta.school || 'blackflash';
    var scCnt = schoolCounts();
    var candidates = [];
    // 符合条件的复合术式优先注入
    for (var d = 0; d < D.DUO_BOONS.length; d++) {
      var db = D.DUO_BOONS[d];
      if (!hasBoon(db.id) && scCnt[db.req[0]] >= 2 && scCnt[db.req[1]] >= 2) candidates.push(db);
    }
    var schoolPool = shuffle(D.BOONS.filter(function (b) { return b.school === targetSchool && !hasBoon(b.id); }));
    var otherPool = shuffle(D.BOONS.filter(function (b) { return b.school !== targetSchool && !hasBoon(b.id); }));
    while (candidates.length < 3 && schoolPool.length) candidates.push(schoolPool.shift());
    while (candidates.length < 3 && otherPool.length) candidates.push(otherPool.shift());

    var scObj = D.SCHOOLS[targetSchool];
    var h3 = '<div class="sbm-h">' + scObj.icon + ' 术式祝福 · ' + scObj.name + '</div>';
    h3 += '<div class="sbm-sub">当前该流派已有 ' + (scCnt[targetSchool] || 0) + ' 件（集齐 2/4 件触发共鸣与极之番质变）</div><div class="sbm-cards">';
    for (var bi = 0; bi < candidates.length; bi++) {
      var b = candidates[bi];
      var bs = b.school ? D.SCHOOLS[b.school] : { icon: '★', name: '复合术式', color: '#ffd76a' };
      h3 += '<div class="sbm-card" data-bn="' + b.id + '">';
      h3 += '<div class="sbm-tag" style="color:' + RAR_COL[b.rar] + '">' + bs.icon + ' ' + bs.name + ' · ' + RAR_NAME[b.rar] + '</div>';
      h3 += '<div class="sbm-nm">' + b.name + '</div><div class="sbm-ds">' + b.desc + '</div></div>';
    }
    h3 += '</div><div class="sbm-foot">';
    if (RUN.rerolls > 0) h3 += '<button class="sbc-btn" id="sbRerollBtn">🎲 重随祝福 (' + RUN.rerolls + ')</button>';
    h3 += '<button class="sbc-btn" id="sbSkipBoon">跳过并换取 +90 结晶</button></div>';

    openModalDom(h3, false);
    var bcs = modalEl.querySelectorAll('.sbm-card[data-bn]');
    for (var bj = 0; bj < bcs.length; bj++) {
      bcs[bj].onclick = function () {
        var id = this.getAttribute('data-bn');
        var allB = D.BOONS.concat(D.DUO_BOONS);
        for (var bk = 0; bk < allB.length; bk++) {
          if (allB[bk].id === id) {
            RUN.boons.push(allB[bk]);
            if (allB[bk].mod && allB[bk].mod.maxHpAdd) applyPlayerMaxHp(true);
            break;
          }
        }
        playSfx('win');
        closeModalDom();
      };
    }
    var rrBtn = document.getElementById('sbRerollBtn');
    if (rrBtn) rrBtn.onclick = function () { RUN.rerolls--; openRoomRewardModal(); };
    var skBtn = document.getElementById('sbSkipBoon');
    if (skBtn) skBtn.onclick = function () { RUN.gold += 90; closeModalDom(); };
  }

  // 2) 安全房弹窗（束缚祭坛 / 冥冥黑市 / 涩谷奇遇）
  function openSafeRoomModal() {
    var D = getData();
    var kind = RUN.roomMeta.kind;

    if (kind === 'vow') {
      var opts = shuffle(D.VOWS.filter(function (v) { return !hasVow(v.id); })).slice(0, 3);
      var h = '<div class="sbm-h">⚖️ 束缚祭坛 · 以代价换取质变</div>';
      h += '<div class="sbm-sub">单局最多背负 3 条束缚（当前 ' + RUN.vows.length + '/3），部分束缚触发违约会遭到反噬</div><div class="sbm-cards">';
      for (var i = 0; i < opts.length; i++) {
        var v = opts[i];
        h += '<div class="sbm-card" data-vw="' + v.id + '"><div class="sbm-tag" style="color:#c48eff">致敬 · ' + v.ref + '</div>';
        h += '<div class="sbm-nm">' + v.name + '</div>';
        h += '<div class="sbm-ds"><span style="color:#ff7e8f">代价：' + v.cost + '</span><br><span style="color:#72f0b4">回报：' + v.gain + '</span></div></div>';
      }
      h += '</div><div class="sbm-foot"><button class="sbc-btn" id="sbNoVow">不立约（领取 +80 结晶离开）</button></div>';
      openModalDom(h, true);
      var vcs = modalEl.querySelectorAll('.sbm-card[data-vw]');
      for (var j = 0; j < vcs.length; j++) {
        vcs[j].onclick = function () {
          if (RUN.vows.length >= 3) { closeModalDom(); return; }
          var id = this.getAttribute('data-vw');
          for (var k = 0; k < D.VOWS.length; k++) {
            if (D.VOWS[k].id === id) {
              var copy = Object.assign({}, D.VOWS[k]);
              if (id === 'vow_nohit') copy.left = 2;
              RUN.vows.push(copy);
              if (id === 'vow_lowhp') applyPlayerMaxHp(false);
              if (id === 'vow_onehand' && getBridge()) getBridge().setRulesLocked(['e']);
              break;
            }
          }
          playSfx('domain');
          closeModalDom();
        };
      }
      var nv = document.getElementById('sbNoVow');
      if (nv) nv.onclick = function () { RUN.gold += 80; closeModalDom(); };
      return;
    }

    if (kind === 'shop') {
      var shopBoon = shuffle(D.BOONS.filter(function (b) { return !hasBoon(b.id); }))[0];
      var shopAct = shuffle(D.ACTIVE_TOOLS)[0];
      var shopPas = shuffle(D.PASSIVE_TOOLS.filter(function (p) { return !hasPassive(p.id); }))[0];
      var items = [
        { id: 'heal', price: 85, title: '🧪 反转血瓶补给', desc: '补满 1 口血瓶并立即回复 35% 生命', buy: function () { RUN.flask = Math.min(RUN.flaskMax, RUN.flask + 1); healPlayer(Math.round((RUN.maxHp || 1400) * 0.35), '黑市治疗'); } }
      ];
      if (shopBoon) items.push({ id: 'boon', price: 110, title: '⚡ 祝福 · ' + shopBoon.name, desc: shopBoon.desc, buy: function () { RUN.boons.push(shopBoon); if (shopBoon.mod && shopBoon.mod.maxHpAdd) applyPlayerMaxHp(true); } });
      if (shopAct) items.push({ id: 'act', price: 130, title: '⚔ 主动咒具 · ' + shopAct.name, desc: shopAct.desc, buy: function () { RUN.activeTool = shopAct; RUN.toolCd = 0; } });
      if (shopPas) items.push({ id: 'pas', price: 120, title: '💎 被动咒具 · ' + shopPas.name, desc: shopPas.desc, buy: function () { RUN.passives.push(shopPas); applyPlayerMaxHp(true); } });

      var renderShop = function () {
        var h2 = '<div class="sbm-h">💰 冥冥的地下黑市 · 结晶：' + RUN.gold + '</div>';
        h2 += '<div class="sbm-sub">冥冥：「时间就是金钱，挑好就去右边坐地铁吧。」</div><div class="sbm-cards">';
        for (var si = 0; si < items.length; si++) {
          var it = items[si];
          var dis = it.sold || RUN.gold < it.price;
          h2 += '<div class="sbm-card" data-si="' + si + '" style="' + (dis ? 'opacity:.5' : '') + '">';
          h2 += '<div class="sbm-tag" style="color:#ffd76a">' + (it.sold ? '已售罄' : ('售价 ' + it.price + ' 结晶')) + '</div>';
          h2 += '<div class="sbm-nm">' + it.title + '</div><div class="sbm-ds">' + it.desc + '</div></div>';
        }
        h2 += '</div><div class="sbm-foot"><button class="sbc-btn gold" id="sbShopDone">离开黑市</button></div>';
        openModalDom(h2, true);
        var scs = modalEl.querySelectorAll('.sbm-card[data-si]');
        for (var sj = 0; sj < scs.length; sj++) {
          scs[sj].onclick = function () {
            var idx = parseInt(this.getAttribute('data-si'), 10);
            var it = items[idx];
            if (!it || it.sold || RUN.gold < it.price) return;
            RUN.gold -= it.price; it.sold = true; it.buy();
            playSfx('win');
            renderShop();
          };
        }
        var dn = document.getElementById('sbShopDone');
        if (dn) dn.onclick = function () { closeModalDom(); };
      };
      renderShop();
      return;
    }

    // 涩谷奇遇事件
    var ev = pick(D.EVENTS);
    var he = '<div class="sbm-h">❓ ' + ev.title + '</div><div class="sbm-sub">' + ev.sub + '</div>';
    he += '<p style="font-size:14px;line-height:1.7;color:#e8e0fa;margin:0 0 14px;">' + ev.desc + '</p><div class="sbm-cards">';
    for (var ei = 0; ei < ev.choices.length; ei++) {
      he += '<div class="sbm-card" data-ea="' + ev.choices[ei].action + '"><div class="sbm-nm">' + ev.choices[ei].label + '</div><div class="sbm-ds" style="color:#ffd76a">' + ev.choices[ei].tip + '</div></div>';
    }
    he += '</div>';
    openModalDom(he, false);
    var ecs = modalEl.querySelectorAll('.sbm-card[data-ea]');
    for (var ej = 0; ej < ecs.length; ej++) {
      ecs[ej].onclick = function () {
        var act = this.getAttribute('data-ea');
        var pA = getBridge() ? getBridge().getA() : null;
        if (act === 'nanami_vow') {
          var vObj = D.VOWS[0];
          if (!hasVow(vObj.id) && RUN.vows.length < 3) RUN.vows.push(Object.assign({}, vObj));
        } else if (act === 'nanami_rest') {
          healPlayer(Math.round((RUN.maxHp || 1400) * 0.35), '休整'); RUN.gold += 110;
        } else if (act === 'todo_bro') {
          RUN.permDmgBonus += 0.18;
          if (pA) { pA.cds.q = 0; pA.cds.e = 0; pA.cds.f = 0; pA.cds.r = 0; }
        } else if (act === 'todo_boring') {
          if (pA) pA.hp = Math.max(1, Math.round(pA.hp - pA.maxHp * 0.12));
          RUN.permCritBonus += 0.12;
        } else if (act === 'vend_roll' && RUN.gold >= 50) {
          RUN.gold -= 50;
          var r = Math.random();
          if (r < 0.33) healPlayer(Math.round((RUN.maxHp || 1400) * 0.45), '特饮');
          else if (r < 0.66) RUN.gold += 160;
          else if (pA) pA.hp = Math.max(1, Math.round(pA.hp - pA.maxHp * 0.10));
        } else if (act === 'vend_smash') {
          RUN.gold += 100;
          if (pA) { pA.cds.r = 0; pA.hp = Math.max(1, Math.round(pA.hp - pA.maxHp * 0.08)); }
        } else if (act === 'shoko_heal') {
          RUN.flask = Math.min(RUN.flaskMax, RUN.flask + 1);
          healPlayer(Math.round((RUN.maxHp || 1400) * 0.45), '硝子包扎');
        } else if (act === 'shoko_boost') {
          if (pA) pA.hp = Math.max(1, Math.round(pA.hp * 0.85));
          RUN.permDmgBonus += 0.22;
        }
        playSfx('win');
        closeModalDom();
      };
    }
  }

  // 3) 地铁闸门快速选路弹窗（方便手机或懒得跑完 2400px 最右端时直接选门）
  function openDoorPickerModal() {
    if (!RUN || !RUN.roomCleared || !RUN.nextDoors) return;
    var h = '<div class="sbm-h">🚇 涩谷地铁闸门 · 选择下一间长卷轴房（第 ' + (RUN.roomIdx + 1) + '/' + TOTAL_ROOMS + ' 房）</div>';
    h += '<div class="sbm-sub">你也可以关闭弹窗，亲自操控角色跑到长地图最右端穿过对应闸门</div><div class="sbm-cards">';
    for (var i = 0; i < RUN.nextDoors.length; i++) {
      var d = RUN.nextDoors[i];
      h += '<div class="sbm-card" data-di="' + i + '" style="border-color:' + d.meta.color + '">';
      h += '<div class="sbm-tag" style="color:' + d.meta.color + '">' + d.meta.icon + ' 闸门 ' + (i + 1) + '</div>';
      h += '<div class="sbm-nm">' + d.meta.title + '</div><div class="sbm-ds">' + d.meta.sub + '</div></div>';
    }
    h += '</div><div class="sbm-foot"><button class="sbc-btn" id="sbDoorClose">留在当前地图跑动</button></div>';
    openModalDom(h, true);
    var cs = modalEl.querySelectorAll('.sbm-card[data-di]');
    for (var j = 0; j < cs.length; j++) {
      cs[j].onclick = function () {
        var idx = parseInt(this.getAttribute('data-di'), 10);
        var d = RUN.nextDoors[idx];
        if (d) enterRoom(RUN.roomIdx + 1, d.type);
      };
    }
    var cl = document.getElementById('sbDoorClose');
    if (cl) cl.onclick = function () { closeModalDom(); };
  }

  // 4) 查看当前构筑弹窗 [B]
  function openBuildModal() {
    if (!RUN) return;
    var D = getData();
    var m = computeMods();
    var h = '<div class="sbm-h">📜 当前涩谷构筑总览</div>';
    h += '<div class="sbm-sub">全伤倍率 ×' + m.dmgMult.toFixed(2) + ' · 暴击/黑闪率 ' + Math.round(m.critChance * 100) + '% · 冷却加速 ×' + m.cdSpeed.toFixed(2) + ' · 承伤倍率 ×' + m.takenMult.toFixed(2) + '</div>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">';
    for (var k in D.SCHOOLS) {
      var s = D.SCHOOLS[k], n = m.sc[k] || 0;
      if (n > 0) h += '<span class="sbh-pill" style="border-color:' + s.color + ';color:' + s.color + '">' + s.icon + ' ' + s.name + ' ×' + n + (n >= 4 ? ' [极之番]' : (n >= 2 ? ' [共鸣]' : '')) + '</span>';
    }
    h += '</div>';
    var items = [];
    for (var i = 0; i < RUN.vows.length; i++) items.push({ t: '束缚', c: '#c48eff', n: RUN.vows[i].name + (RUN.vows[i].broken ? '(已碎裂)' : ''), d: RUN.vows[i].gain });
    for (var j = 0; j < RUN.awakenings.length; j++) items.push({ t: '觉醒', c: '#ffd76a', n: RUN.awakenings[j].name, d: RUN.awakenings[j].desc });
    for (var b = 0; b < RUN.boons.length; b++) items.push({ t: '祝福', c: RAR_COL[RUN.boons[b].rar], n: RUN.boons[b].name, d: RUN.boons[b].desc });
    if (RUN.activeTool) items.push({ t: '主动咒具', c: '#c78cff', n: RUN.activeTool.name, d: RUN.activeTool.desc });
    for (var p = 0; p < RUN.passives.length; p++) items.push({ t: '被动咒具', c: '#ffd76a', n: RUN.passives[p].name, d: RUN.passives[p].desc });
    h += '<div class="sbm-cards">';
    if (!items.length) h += '<div style="color:#a99ec8;font-size:13px;">尚未获得构筑，击败本房强敌即可领取第一件祝福！</div>';
    for (var x = 0; x < items.length; x++) {
      h += '<div class="sbm-card"><div class="sbm-tag" style="color:' + items[x].c + '">' + items[x].t + '</div><div class="sbm-nm">' + items[x].n + '</div><div class="sbm-ds">' + items[x].d + '</div></div>';
    }
    h += '</div><div class="sbm-foot"><button class="sbc-btn gold" id="sbBuildClose">继续战斗</button></div>';
    openModalDom(h, true);
    var cl = document.getElementById('sbBuildClose');
    if (cl) cl.onclick = function () { closeModalDom(); };
  }

  // 5) 硝子局外轻量养成弹窗
  function openShokoUpgradeModal() {
    var defs = [
      { key: 'flask', name: '反转血瓶扩容', max: 2, costs: [40, 90], desc: '初始反转血瓶上限 +1 口（最高 4 口）' },
      { key: 'gold', name: '冥冥启动资金', max: 2, costs: [35, 80], desc: '开局自带 +100 咒力结晶（最高 200）' },
      { key: 'reroll', name: '命运重随骰', max: 2, costs: [45, 95], desc: '每局祝福三选一重随次数 +1（最高 2 次）' },
      { key: 'hp', name: '咒力体魄强化', max: 3, costs: [30, 65, 110], desc: '初始最大生命永久 +140（最高 +420）' }
    ];
    var h = '<div class="sbm-h">🏥 家入硝子的医务帐 · 持有咒骸：' + (META.shikai || 0) + '</div>';
    h += '<div class="sbm-sub">克制的局外永久强化，自动同步至云存档</div><div class="sbm-cards">';
    for (var i = 0; i < defs.length; i++) {
      var d = defs[i], lv = META.upgrades[d.key] || 0, full = lv >= d.max, cost = full ? 0 : d.costs[lv];
      h += '<div class="sbm-card" data-up="' + d.key + '" style="' + (full || META.shikai < cost ? 'opacity:.65' : '') + '">';
      h += '<div class="sbm-tag" style="color:#ffd76a">Lv.' + lv + ' / ' + d.max + (full ? ' · 已满级' : (' · 消耗 ' + cost + ' 咒骸')) + '</div>';
      h += '<div class="sbm-nm">' + d.name + '</div><div class="sbm-ds">' + d.desc + '</div></div>';
    }
    h += '</div><div class="sbm-foot"><button class="sbc-btn gold" id="sbShokoClose">返回营地</button></div>';
    openModalDom(h, true);
    var cs = modalEl.querySelectorAll('.sbm-card[data-up]');
    for (var j = 0; j < cs.length; j++) {
      cs[j].onclick = function () {
        var k = this.getAttribute('data-up');
        for (var z = 0; z < defs.length; z++) {
          if (defs[z].key === k) {
            var lv = META.upgrades[k] || 0;
            if (lv >= defs[z].max) return;
            var cost = defs[z].costs[lv];
            if ((META.shikai || 0) < cost) return;
            META.shikai -= cost;
            META.upgrades[k] = lv + 1;
            saveMeta();
            playSfx('win');
            openShokoUpgradeModal();
            renderCamp();
            return;
          }
        }
      };
    }
    var cl = document.getElementById('sbShokoClose');
    if (cl) cl.onclick = function () { closeModalDom(); };
  }

  // 6) 战败 / 通关结算弹窗
  function openEndModal(win, unlockedGojo) {
    var keepShikai = win ? RUN.shikaiGain : Math.max(8, Math.round(RUN.shikaiGain * 0.4));
    if (!win) {
      META.shikai = (META.shikai || 0) + keepShikai;
      META.bestRooms = Math.max(META.bestRooms || 0, RUN.roomIdx || 1);
      saveMeta();
    }
    var h = '<div class="sbm-h" style="color:' + (win ? '#ffd76a' : '#ff687c') + '">' + (win ? '★ 涩谷事变 · B5F 突围成功！' : '☠ 陨落于涩谷黑帐之内') + '</div>';
    if (unlockedGojo) {
      h += '<div style="padding:10px 12px;margin:8px 0 12px;border:1.5px solid #8ae8ff;border-radius:8px;background:rgba(40,120,210,.22);color:#d8f2ff;font-weight:800;">🔓 狱门疆裂解！已正式解锁【解封 · 五条悟】出战涩谷事变！</div>';
    }
    h += '<div class="sbm-sub">推进进度：第 ' + RUN.roomIdx + '/' + TOTAL_ROOMS + ' 房 · 击破强敌 ' + RUN.kills + ' 名 · 黑闪暴击 ' + (RUN.blackFlashCount || 0) + ' 次 · 带回咒骸 +' + keepShikai + '</div>';
    h += '<div class="sbm-foot">';
    h += '<button class="sbc-btn" id="sbEndCamp">返回涩谷营地</button>';
    h += '<button class="sbc-btn gold" id="sbEndMenu">返回主菜单</button></div>';
    openModalDom(h, false);
    var cBtn = document.getElementById('sbEndCamp');
    if (cBtn) cBtn.onclick = function () { returnToCamp(); };
    var mBtn = document.getElementById('sbEndMenu');
    if (mBtn) mBtn.onclick = function () { exitToMenu(); };
  }

  // ===================== 生命周期入口 =====================
  function returnToCamp() {
    IN_DUNGEON = false;
    MODAL_OPEN = false;
    if (modalEl) modalEl.style.display = 'none';
    hideHudDom();
    var br = getBridge();
    if (br && br.setRogueFreeze) br.setRogueFreeze(true);
    renderCamp();
  }

  function exitToMenu() {
    ACTIVE = false;
    IN_DUNGEON = false;
    MODAL_OPEN = false;
    if (campEl) campEl.style.display = 'none';
    if (modalEl) modalEl.style.display = 'none';
    hideHudDom();
    var br = getBridge();
    if (br) br.exitDuelToMenu();
  }

  function onGameExit() {
    ACTIVE = false;
    IN_DUNGEON = false;
    MODAL_OPEN = false;
    if (campEl) campEl.style.display = 'none';
    if (modalEl) modalEl.style.display = 'none';
    hideHudDom();
  }

  function start() {
    ACTIVE = true;
    IN_DUNGEON = false;
    ensureDom();
    // 隐藏标题与章节界面
    var ids = ['titleScreen', 'start', 'end', 'brawlSetup'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) el.style.display = 'none';
    }
    renderCamp();
  }

  global.ShibuyaRogue = {
    start: start,
    stop: exitToMenu,
    onGameExit: onGameExit,
    onDuelReady: onDuelReady,
    onBattleTick: onBattleTick,
    onHitMod: onHitMod,
    onPostHit: onPostHit,
    onKoEvent: onKoEvent,
    cdStepMul: cdStepMul,
    drawWorldOverlay: drawWorldOverlay,
    drawHudOverlay: drawHudOverlay,
    isActive: function () { return ACTIVE; },
    getRun: function () { return RUN; },
    // 供实测自动化或快捷键调用
    drinkFlask: drinkFlask,
    useActiveTool: useActiveTool,
    openDoorPickerModal: openDoorPickerModal
  };
})(window);
