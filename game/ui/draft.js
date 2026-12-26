// =============== §8.2 队伍编成界面 ===============
const BSSEL = { side: 'my', idx: 0 };
const BW_KEYS = ['gojo', 'yuji', 'higuruma', 'kashimo', 'naoya', 'toji', 'hakari', 'uraume', 'yuta', 'miwa', 'todo', 'jogo', 'ryomen', 'mahito', 'megumi', 'geto', 'yuki', 'choso'];
const BW_BANS = { my: '', foe: '' };
let bwBanPicking = '';
function bwBanEditable(side) { return !bwNetLocked(side) && !(NETG.room && friendBanLocked()); }
function bwToggleBan(side) {
  if (!bwBanEditable(side)) return;
  bwBanPicking = bwBanPicking === side ? '' : side;
  brawlSetupSync();
}
function bwPickBanCard(key) {
  const side = bwBanPicking;
  if (!side || !bwBanEditable(side)) return false;
  if(NETG.room&&draft14){friendToggleBan(key);return true;}
  bwBanPicking = '';
  bwSetBan(side, BW_BANS[side] === key ? '' : key);
  return true;
}
function bwBanKey(key) { return BW_KEYS.includes(key) ? key : ''; }
function bwFoeBan() { return NETG.room ? (NETG.peerBan || '') : BW_BANS.foe; }
function bwCanPick(key) {
  if(NETG.room&&draft14)return !!bwBanKey(key)&&!friendBanned(key);
  return !!bwBanKey(key) && key !== BW_BANS.my && key !== bwFoeBan();
}
function localBrawlTwoPlayers() {
  return P2.on && !HY_DUEL.on && !NET.on && !NETG.room && !NETG.on;
}
function bwSideCanEquipSkin(side) { return side === 'my' || localBrawlTwoPlayers(); }
function bwSideSkin(key, side) { return bwSideCanEquipSkin(side) ? equippedSkin(key) : null; }
function bwMyCharLocked(key) {
  // 只在死灭洄游编成中应用本地双人例外，不修改账号的角色解锁状态。
  if (localBrawlTwoPlayers()) return !!COMING_SOON_CHARS[key];
  return charLockedKey(key);
}
function bwCleanTeams() {
  for (const key of ['myTeam', 'foeTeam', 'myKeep', 'foeKeep']) {
    if (BRAWL[key]) BRAWL[key] = BRAWL[key].map(k => bwCanPick(k) ? k : null);
  }
  for (const key of ['myHidden', 'foeHidden']) {
    if (BRAWL[key] && BRAWL[key].some(k => !bwCanPick(k))) BRAWL[key] = null;
  }
}
function bwSetBan(side, value) {
  if (!bwBanEditable(side)) return;
  const key = bwBanKey(value);
  if (BW_BANS[side] === key) return;
  BW_BANS[side] = key;
  if (NETG.room) {
    friendApplyBan(ROOM.side, key);
    if (ROOM.peer) netSend({ t: 'ban', key });
  }
  NETG.peerReadyTeam = null;
  bwCleanTeams();
  brawlSetupSync();
}
function bwRenderBans() {
  for (const [side, id, value] of [['my', 'bwMyBan', BW_BANS.my], ['foe', 'bwFoeBan', bwFoeBan()]]) {
    const el = document.getElementById(id);
    if (!el) continue;
    const choosing = bwBanPicking === side;
    if(NETG.room&&draft14){
      const keys=friendBanList(side==='my'?ROOM.side:ROOM.side==='A'?'B':'A');
      el.hidden=!ROOM.rules.bans;el.disabled=!bwBanEditable(side);
      el.textContent=(choosing?'完成':'禁用')+' '+keys.length+'/'+ROOM.rules.bans;
      el.title=keys.map(k=>CHARS[k].name).join('、')||'点击后从角色列表选择';
      el.setAttribute('aria-pressed',String(choosing));el.classList.toggle('on',choosing);el.classList.toggle('has-ban',!!keys.length);continue;
    }
    el.hidden=false;
    el.textContent = choosing ? '选择角色' : value ? CHARS[value].name : '禁用';
    el.title = value ? '已禁用 ' + CHARS[value].name : '点击后从角色列表选择';
    el.setAttribute('aria-pressed', String(choosing));
    el.classList.toggle('on', choosing);
    el.classList.toggle('has-ban', !!value);
    el.disabled = !bwBanEditable(side);
  }
}
function brawlTeamArr(side) { return side === 'my' ? BRAWL.myTeam : BRAWL.foeTeam; }
// 联机已连上对手：对面那一队归他自己那台手机 —— 这边既看不见、也不给改。
// 两端各自在本地编自己的三人，开战只交换「队伍名单」，编成过程中根本不需要看见对方选谁。
function bwNetLocked(side) { return !!NETG.room && side === 'foe'; }
// 编成界面永远是 3 个槽位（空位 = null）；开战时才压成真实阵容（1~3 人）。
// 这样 1V1 / 3V1 / 1V3 都能编，回到编成界面时也还是原来那几个槽位。
function bwPadTeam(t) {
  const a = (Array.isArray(t) ? t : []).slice(0, 3);
  while (a.length < 3) a.push(null);
  return a;
}
function bwUsableTeam(t) {
  return Array.isArray(t) && t.length >= 1 && t.length <= 3;
}
/* 联机对局结束后，把两支队伍换回「本机视角」。
   ★ 对局里 BRAWL.myTeam / foeTeam 恒为 **A 侧口径**（客机端的 myTeam 其实是 A 队 = 对面那三个人，
     界面靠 netViewA() 翻）。回到编成若不换回来，客机一打开看到的就是「我方 = 对面」，
     不重新选人直接再开，还会把对面那队当成自己的报上去 —— 两端同队。
   NETG.ownTeam / theirTeam 由 netBeginMatch 按下发阵容记下，这里用完即清。 */
function bwRestoreOwnTeams() {
  const own = NETG.ownTeam, their = NETG.theirTeam;
  NETG.ownTeam = null; NETG.theirTeam = null;
  if (own && bwUsableTeam(own)) BRAWL.myTeam = bwPadTeam(own);
  if (their && bwUsableTeam(their)) BRAWL.foeTeam = bwPadTeam(their);
}
function brawlSetupVisible() {
  const el = document.getElementById('brawlSetup');
  return !!el && el.style.display === 'flex';
}
// 当前「立绘/技能面板」该展示谁：选中位置所在队伍若整队随机，就展示神秘小人
function brawlFocusKey() {
  const side = BSSEL.side, i = BSSEL.idx;
  if (side === 'my' ? BRAWL.myRnd : BRAWL.foeRnd) return '__mq';
  const t = brawlTeamArr(side);
  if (t[i]) return t[i];
  for (const k of t) if (k) return k;
  return null;
}
// 随机队里还没登过场的顺位：HUD 上显示 ?
function brawlRevealKey(side, i) {
  const key = brawlTeamArr(side)[i];
  if (!key) return null;
  const rnd = (side === 'my') ? BRAWL.myRnd : BRAWL.foeRnd;
  if (!rnd) return key;
  const tag = (side === 'my') ? 'A' : 'B';
  return (BRAWL.reveal && BRAWL.reveal[tag] && BRAWL.reveal[tag][i]) ? key : null;
}
function brawlBuildRail() {
  const rail = document.getElementById('bwRail');
  if (!rail) return;
  const focus = brawlFocusKey();
  const mySide = (BSSEL.side === 'my');
  const netRoom = bwNetLocked('foe');
  const myRnd = !!BRAWL.myRnd;
  // 联机时对方那一队来自实时广播（NETG.peerTeam），本地的 foeTeam 只是上一局的残留 ——
  // 不换成 peerTeam 的话，左侧列表的红光会标到错误的角色上
  const foeT = netRoom ? (NETG.peerTeam || []).filter(bwCanPick) : (BRAWL.foeTeam || []);
  const foeRnd = netRoom ? !!NETG.peerRnd : !!BRAWL.foeRnd;
  const myT = BRAWL.myTeam || [];
  // 对面每改一次人都会重跑这里（t:'bw'）—— 保留滚动位置，别把人正在看的列表弹回顶部
  const keepTop = rail.scrollTop;
  rail.innerHTML = '';
  for (let i = 0; i < BW_KEYS.length; i++) {
    const k = BW_KEYS[i];
    // 只有「我方」受限；敌方照常可以随机 / 编成隐藏角色
    // 「敬请期待」的角色还没做完：敌我两侧都锁，连锁标一起显示
    const banned = !bwCanPick(k);
    const locked = !!COMING_SOON_CHARS[k] || (mySide && bwMyCharLocked(k));
    // 队标只在「没开整队随机」时给：随机队里挂归属等于提前把阵容漏出去。
    // 不再输出 A / B 字母 —— 改成 .inA / .inB 两个类，靠缩略图两侧的红蓝光表达
    // （A=我方/P1 左侧蓝，B=敌方/P2 右侧红，两队同选就两侧同时亮）。
    const inA = !myRnd && myT.indexOf(k) >= 0;
    const inB = !foeRnd && foeT.indexOf(k) >= 0;
    const b = document.createElement('div');
    b.className = 'bw-rrow' + (k === focus && !locked && !banned ? ' sel' : '')
      + (banned ? ' banned' : locked && !bwBanPicking ? ' locked' : '')
      + (inA ? ' inA' : '') + (inB ? ' inB' : '');
    b.dataset.c = k;
    b.innerHTML = '<span class="th"><img src="' + selKardUrl(k) + '" alt=""></span>' +
      '<span class="nm">' + CHARS[k].name + '</span>' +
      (locked && !banned && !bwBanPicking ? lockMask(k) : '');
    if (banned) {
      const mark = document.createElement('span');
      mark.className = 'bw-ban-mark';
      mark.setAttribute('aria-label', '已禁用');
      b.querySelector('.th').appendChild(mark);
    }
    b.onclick = () => {
      if (bwPickBanCard(k)) return;
      if (NETG.room && (banned || locked)) {
        showFriendDraftNotice(banned ? CHARS[k].name + '已禁用' : CHARS[k].name + '尚未解锁');
        return;
      }
      if (banned) { showOmenFx(['该角色', '已', '被', '禁用']); return; }
      if (locked) { onLockedCharClick(k); return; }
      brawlAssign(k);
    };
    rail.appendChild(b);
    // 立绘加载失败就退化成原来的模型小人，别在列表里留一个空框（老内核 / 图丢了都能用）
    const thImg = b.querySelector('.th img');
    if (thImg) {
      thImg.onerror = () => {
        thImg.style.display = 'none';
        const th = b.querySelector('.th');
        if (!th || th.querySelector('canvas')) return;
        const cv = document.createElement('canvas');
        cv.width = 132; cv.height = 164;
        th.appendChild(cv);
        try { drawCharPortrait(cv, k, equippedSkin(k)); } catch (e) {}
      };
    }
  }
  const cnt = document.getElementById('bwUnitCount');
  if (cnt) cnt.textContent = BW_KEYS.length;
  if (keepTop) rail.scrollTop = keepTop;
}
function brawlRenderSlots() {
  const build = (side, elId) => {
    const el = document.getElementById(elId);
    if (!el) return;
    /* 联机：对面那一栏来自对方的实时广播（NETG.peerTeam / peerRnd），
       ★ 只读展示 —— 不给 onclick、不给 ◀▶× 操作键，但**阵容完全可见**。
       以前这里是三个问号 + STAND BY，对面选了什么完全看不到。 */
    if (bwNetLocked(side)) {
      // ★ 按位置渲染（空位保留空位），不要 filter(Boolean) —— 压紧会让 3 号位变成 1 号位
      const team = (NETG.peerTeam || []).slice(0, 3);
      const rnd = !!NETG.peerRnd||ROOM.rules.blind;
      let h2 = '';
      for (let i = 0; i < 3; i++) {
        const k = team[i];
        if (rnd) {
          h2 += '<div class="bw-trow q"><span class="rl">' + BW_ROLE[i] + '</span>' +
            '<span class="th qm">?</span><span class="nm empty">'+(ROOM.rules.blind?'暗箱 · 未揭晓':'RANDOM')+'</span></div>';
          continue;
        }
        if (k) {
          const skin = netSkinFor(k, NETG.peerSkins && NETG.peerSkins[k], ROOM.side === 'A' ? 'B' : 'A');
          h2 += '<div class="bw-trow full ro"><span class="rl">' + BW_ROLE[i] + '</span>' +
            '<span class="th"><canvas width="132" height="164"></canvas></span>' +
            '<span class="nm">' + (CHARS[k] ? characterDisplayName(k, skin || null) : k) + '</span></div>';
        } else {
          h2 += '<div class="bw-trow ro"><span class="rl">' + BW_ROLE[i] + '</span>' +
            '<span class="th qm" style="color:rgba(200,190,240,.30);text-shadow:none">·</span>' +
            '<span class="nm empty">— — —</span></div>';
        }
      }
      el.innerHTML = h2;
      if (!rnd) {
        const cs = el.querySelectorAll('.bw-trow canvas');
        let n = 0;
        for (let i = 0; i < 3; i++) {
          if (!team[i]) continue;
          const cv = cs[n++];
          const key = team[i];
          const skin = netSkinFor(key, NETG.peerSkins && NETG.peerSkins[key], ROOM.side === 'A' ? 'B' : 'A');
          if (cv) { try { drawCharPortrait(cv, key, skin); } catch (e) {} }
        }
      }
      // 对面那一栏的 RANDOM 按钮：只当指示灯用，不能点
      const rb = document.getElementById('bwFoeRnd');
      if (rb) {
        rb.className = 'bw-rnd ro' + (rnd ? ' on' : '');
        rb.textContent = ROOM.rules.blind?'暗箱':rnd ? 'RNG ON' : 'RANDOM';
      }
      // 「HIDDEN / RANDOM」那枚小徽标在联机里没意义（本地是提醒「对面看不到你的问号」，
      // 而联机时对面就是能看见你开了随机），按钮上已经写着 RNG ON，别再塞一枚重复的
      const rt = document.getElementById('bwFoeQtip');
      if (rt) rt.style.display = 'none';
      return;
    }
    const team = brawlTeamArr(side) || [];
    const rnd = (side === 'my') ? BRAWL.myRnd : BRAWL.foeRnd;
    let html = '';
    for (let i = 0; i < 3; i++) {
      const k = team[i];
      const sel = (BSSEL.side === side && BSSEL.idx === i) ? ' sel' : '';
      if (rnd) {
        // 整队随机：卡面只留问号，角色入场才揭晓
        html += '<div class="bw-trow q' + sel + '" onclick="brawlSelectSlot(\'' + side + '\',' + i + ')">' +
          '<span class="rl">' + BW_ROLE[i] + '</span>' +
          '<span class="th qm">?</span>' +
          '<span class="nm empty">RANDOM</span></div>';
        continue;
      }
      if (k) {
        html += '<div class="bw-trow full' + sel + '" onclick="brawlSelectSlot(\'' + side + '\',' + i + ')">' +
          '<span class="rl">' + BW_ROLE[i] + '</span>' +
          '<span class="th"><canvas width="132" height="164"></canvas></span>' +
          '<span class="nm">' + characterDisplayName(k, bwSideSkin(k, side)) + '</span>' +
          '<span class="mv">' +
            '<b onclick="event.stopPropagation();brawlMoveSlot(\'' + side + '\',' + i + ',-1)">◀</b>' +
            '<b onclick="event.stopPropagation();brawlMoveSlot(\'' + side + '\',' + i + ',1)">▶</b>' +
            '<b class="x" onclick="event.stopPropagation();brawlClearSlot(\'' + side + '\',' + i + ')">×</b>' +
          '</span></div>';
      } else {
        html += '<div class="bw-trow' + sel + '" onclick="brawlSelectSlot(\'' + side + '\',' + i + ')">' +
          '<span class="rl">' + BW_ROLE[i] + '</span>' +
          '<span class="th qm" style="color:rgba(200,190,240,.35);text-shadow:none">＋</span>' +
          '<span class="nm empty">— EMPTY —</span></div>';
      }
    }
    el.innerHTML = html;
    if (!rnd) {
      const cs = el.querySelectorAll('.bw-trow canvas');
      let n = 0;
      for (let i = 0; i < 3; i++) {
        if (!team[i]) continue;
        const cv = cs[n++];
        if (cv) { try { drawCharPortrait(cv, team[i], bwSideSkin(team[i], side)); } catch (e) {} }
      }
    }
    const btn = document.getElementById(side === 'my' ? 'bwMyRnd' : 'bwFoeRnd');
    if (btn) { btn.className = 'bw-rnd' + (rnd ? ' on' : ''); btn.textContent = rnd ? 'RNG ON' : 'RANDOM'; }
    const tip = document.getElementById(side === 'my' ? 'bwMyQtip' : 'bwFoeQtip');
    if (tip) { tip.textContent = 'HIDDEN'; tip.style.display = rnd ? '' : 'none'; }
  };
  build('my', 'bwMySlots');
  build('foe', 'bwFoeSlots');
}
function brawlRenderOpts() {
  // 剧情对战会把 secs 改成 9999；回到编成时归位，免得三档一个都不亮
  if (BW_SECS_OPTS.indexOf(BRAWL.secs) < 0) BRAWL.secs = bwSecsOf(BRAWL.pickSecs);
  brawlSyncHpUI();
  brawlSyncStageUI();
  // 联机：对面是真人，模式 / 难度两栏都没有意义；AI 只负责「还没轮到的队友」，
  // 强度固定普通 —— 两端必须一致，所以不给选。
  const netOn = !!NETG.room;
  if (netOn) BRAWL.aiKey = 'miwa';
  // 对战模式：单人（打 AI）/ 本地双人（同一块键盘两个人）
  const mRow = document.getElementById('bwModeRow');
  if (mRow && mRow.parentElement) mRow.parentElement.style.display = netOn ? 'none' : '';
  if (mRow) {
    mRow.innerHTML = '';
    const mk = (v, label) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (!!P2.on === v) b.className = 'sel';
      b.onclick = () => brawlSetP2(v);
      mRow.appendChild(b);
    };
    mk(false, '单 人');
    mk(true, '双 人');
  }
  const dWrap = document.getElementById('bwDiffWrap');
  if (dWrap) dWrap.style.display = (P2.on || netOn) ? 'none' : '';
  const dRow = document.getElementById('bwDiffRow');
  if (dRow) {
    dRow.innerHTML = '';
    for (const k in AI_PROFILES) {
      const b = document.createElement('button');
      b.textContent = AI_PROFILES[k].label;
      if (BRAWL.aiKey === k) b.className = 'sel';
      b.onclick = () => { BRAWL.aiKey = k; brawlRenderOpts(); };
      dRow.appendChild(b);
    }
  }
  const sRow = document.getElementById('bwSecsRow');
  const secWrap = sRow && sRow.parentElement;
  if (secWrap) secWrap.classList.toggle('lock', netOn && NET.mySide !== 'A');
  if (sRow) {
    sRow.innerHTML = '';
    for (const s of BW_SECS_OPTS) {
      const b = document.createElement('button');
      b.textContent = s > 0 ? s + ' 秒' : '不 限 时';
      if (BRAWL.secs === s) b.className = 'sel';
      b.onclick = () => {
        if (netOn && NET.mySide !== 'A') { showFriendDraftNotice('时长由房主决定'); return; }
        BRAWL.pickSecs = s; BRAWL.secs = s;
        brawlRenderOpts(); brawlSendCfg();
      };
      sRow.appendChild(b);
    }
  }
  // 联机：「随机」规则 —— 自选（各自决定要不要随机）/ 双方随机（房主定，两队都随机出战）
  const pWrap = document.getElementById('bwPickWrap'), pRow = document.getElementById('bwPickRow');
  if (pWrap) {
    pWrap.style.display = netOn ? '' : 'none';
    pWrap.classList.toggle('lock', netOn && NET.mySide !== 'A');
  }
  if (pRow && netOn) {
    pRow.innerHTML = '';
    for (const [v, label] of [[0, '自 选'], [1, '双 方 随 机']]) {
      const b = document.createElement('button');
      b.textContent = label;
      if ((ROOM.rules.rnd ? 1 : 0) === v) b.className = 'sel';
      b.onclick = () => friendSetRndRule(v === 1);
      pRow.appendChild(b);
    }
  }
  // 联机：「赛制」规则 —— 单局 / BO3（三局两胜）/ BO5（五局三胜）
  const boWrap = document.getElementById('bwBoWrap'), boRow = document.getElementById('bwBoRow');
  if (boWrap) {
    boWrap.style.display = netOn ? '' : 'none';
    boWrap.classList.toggle('lock', netOn && NET.mySide !== 'A');
  }
  if (boRow && netOn) {
    boRow.innerHTML = '';
    for (const [v, label] of [[1, '单 局'], [3, 'BO3'], [5, 'BO5']]) {
      const b = document.createElement('button');
      b.textContent = label;
      if ((ROOM.rules.bo || 1) === v) b.className = 'sel';
      b.onclick = () => friendSetBoRule(v);
      boRow.appendChild(b);
    }
  }
}
/* 编成界面：角色卡右下角的血量倍率。点一下切下一档，双方同乘（伤害数值不动）。
   联机时主机是权威：客机只读，改档立刻广播，开局 go 里再带一份兜底。*/
function brawlSendCfg() {
  if (!NETG.room || NET.mySide !== 'A') return;
  const stage = brawlNormStage(BRAWL_STAGE.pick, false);
  ROOM.rules = { ...ROOM.rules,hp: 1, secs: BRAWL.secs, rnd: ROOM.rules.rnd ? 1 : 0, bo: ROOM.rules.bo || 1, stage };
  netSend({ t: 'cfg', ...ROOM.rules });
}
function brawlSyncHpUI() {
  const v = document.getElementById('bwHpVal');
  if (v) v.textContent = '×' + bwHpMulOf(BRAWL.hpMul);
  const btn = document.getElementById('bwHpBtn');
  if (!btn) return;
  btn.disabled = !!NETG.room;
  btn.style.display = NETG.room ? 'none' : '';
}
function brawlCycleHpMul() {
  if (NETG.room || NETG.on) return;
  BRAWL.hpMul = BW_HP_MULS[(BW_HP_MULS.indexOf(bwHpMulOf(BRAWL.hpMul)) + 1) % BW_HP_MULS.length];
  brawlSyncHpUI();
  brawlSendCfg();
}

/* 编成界面：角色卡右下角的战场地图铭牌 + 带实时缩略图的选图面板 */
function brawlSyncStageUI() {
  const meta = brawlStageMeta(BRAWL_STAGE.pick);
  const v = document.getElementById('bwStageVal');
  if (v) v.textContent = meta.short;
  const btn = document.getElementById('bwStageBtn');
  if (btn) {
    const guest = !!NETG.room && NET.mySide !== 'A';
    btn.classList.toggle('guest', guest);
    btn.title = guest
      ? ('当前地图：' + meta.name + '（由房主决定）')
      : ('当前地图：' + meta.name + ' · 点击切换地图或随机地图');
  }
  const grid = document.getElementById('bwStageGrid');
  if (grid) {
    for (const card of grid.querySelectorAll('.bw-stcard')) {
      card.classList.toggle('sel', card.dataset.stage === BRAWL_STAGE.pick);
    }
  }
}
function brawlDrawStageThumb(cv, stageId) {
  const w = cv.width, h = cv.height;
  renderer.ui.paint(cv,c=>{
    if (!c) return;
    const drawOne = (id) => {
      c.save();
      c.scale(w / W, h / H);
      if (id === 'shinjuku') {
        const nb = window.BGS && window.BGS.night;
        if (!nb || !nb.draw(c, 0)) { c.fillStyle = '#18102c'; c.fillRect(0, 0, W, H); }
      } else if (!drawBrawlHyMapTo(c, id, 0, false)) {
        c.fillStyle = '#18102c'; c.fillRect(0, 0, W, H);
      }
      c.restore();
    };
    if (stageId !== 'random') {
      drawOne(stageId);
      return;
    }
    // 随机地图卡片：三张真实地图斜切三联拼贴
    const ids = BRAWL_STAGE_IDS;
    const cuts = [
      [[0, 0], [w * 0.40, 0], [w * 0.28, h], [0, h]],
      [[w * 0.40, 0], [w * 0.72, 0], [w * 0.60, h], [w * 0.28, h]],
      [[w * 0.72, 0], [w, 0], [w, h], [w * 0.60, h]],
    ];
    for (let i = 0; i < ids.length; i++) {
      c.save();
      c.beginPath();
      cuts[i].forEach((pt, j) => (j ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])));
      c.closePath();
      c.clip();
      drawOne(ids[i]);
      c.restore();
    }
    // 分隔斜线 + 暗幕 + 金色 ?
    c.save();
    c.strokeStyle = 'rgba(255,215,106,.75)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(w * 0.40, 0); c.lineTo(w * 0.28, h);
    c.moveTo(w * 0.72, 0); c.lineTo(w * 0.60, h);
    c.stroke();
    c.fillStyle = 'rgba(8,5,18,.34)';
    c.fillRect(0, 0, w, h);
    c.restore();
  });
}
function brawlRenderStageModal() {
  const grid = document.getElementById('bwStageGrid');
  if (!grid) return;
  const items = [brawlStageMeta('random')].concat(BRAWL_STAGES);
  if (!grid.childElementCount) {
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bw-stcard';
      btn.dataset.stage = item.id;
      btn.onclick = () => brawlSelectStage(item.id);
      const wrap = document.createElement('div');
      wrap.className = 'bw-stthumb';
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 144;
      wrap.appendChild(cv);
      if (item.id === 'random') {
        const badge = document.createElement('span');
        badge.className = 'bw-strnd';
        badge.textContent = '? RANDOM';
        wrap.appendChild(badge);
      }
      const meta = document.createElement('div');
      meta.className = 'bw-stmeta';
      const ttl = document.createElement('b');
      ttl.textContent = item.name;
      const sub = document.createElement('span');
      sub.textContent = item.desc;
      meta.append(ttl, sub);
      btn.append(wrap, meta);
      grid.appendChild(btn);
    }
  }
  // 每次打开刷新缩略图（防止首次打开前 HuaiyuMaps 还没加载完）
  for (const card of grid.querySelectorAll('.bw-stcard')) {
    const cv = card.querySelector('canvas');
    if (cv && !cv.dataset.painted) {
      try {
        brawlDrawStageThumb(cv, card.dataset.stage);
        if (window.HuaiyuMaps) cv.dataset.painted = '1';
      } catch (e) {}
    }
    card.classList.toggle('sel', card.dataset.stage === BRAWL_STAGE.pick);
  }
}
function brawlOpenStageModal() {
  if (NETG.room && NET.mySide !== 'A') {
    showFriendDraftNotice('地图由房主决定');
    return;
  }
  const modal = document.getElementById('bwStageModal');
  if (!modal) return;
  brawlRenderStageModal();
  modal.hidden = false;
}
function brawlCloseStageModal() {
  const modal = document.getElementById('bwStageModal');
  if (modal) modal.hidden = true;
}
function brawlSelectStage(id) {
  if (NETG.room && NET.mySide !== 'A') { showFriendDraftNotice('地图由房主决定'); return; }
  const next = brawlNormStage(id, false);
  BRAWL_STAGE.pick = next;
  if (!NETG.room) {
    try { localStorage.setItem('xxjz.brawl.stage', next); } catch (e) {}
  }
  brawlSyncStageUI();
  brawlSendCfg();
  brawlCloseStageModal();
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const m = document.getElementById('bwStageModal');
    if (m && !m.hidden) { brawlCloseStageModal(); e.stopPropagation(); }
  }
});

/* 中下：档案（技能 3 列 + 被动）；名字与称号挂在大立绘左下角 */
function brawlRenderInfo() {
  const el = document.getElementById('bwInfo');
  if (!el) return;
  const nameEl = document.getElementById('bwName'), tagEl = document.getElementById('bwTag');
  const setHead = (n, t) => { if (nameEl) nameEl.textContent = n; if (tagEl) tagEl.textContent = t; };
  const k = brawlFocusKey();
  if (!k) {
    el.innerHTML = '<div class="bw-cap">FILE <em>档案</em></div>' +
      '<div class="tag">NO UNIT SELECTED</div>' +
      '<div class="skl"><div class="sk" style="grid-column:1/-1;color:#7b6ba0">' +
      'PICK A UNIT FROM THE LIST ON THE LEFT →</div></div>';
    setHead('—', '');
    return;
  }
  if (k === '__mq') {
    el.innerHTML = '<div class="bw-cap">FILE <em>档案</em></div>' +
      '<div class="tag">RANDOMIZED · REVEAL ON DEPLOY</div>' +
      '<div class="skl"><div class="sk" style="grid-column:1/-1;color:#7b6ba0">' +
      'SYSTEM PICK — SKILLS &amp; PASSIVE UNKNOWN UNTIL DEPLOY.</div></div>' +
      '<div class="pas"><b>PASSIVE</b>　UNKNOWN</div>';
    setHead('？ ？ ？', 'RANDOM / CLASSIFIED');
    return;
  }
  const c = CHARS[k], s = c.skills, f = PANEL[k] || {};
  const rows = [['blink', s.blink], ['q', s.q], ['e', s.e], ['f', s.f], ['r', s.r], ['atk', s.atk]];
  let html = '<div class="bw-cap">FILE <em>档案</em></div><div class="tag">' + c.tag + '</div><div class="skl">';
  for (const row of rows) {
    const slot = row[0], sk = row[1];
    // 键位徽标：默认瞬移键是空格，写「空格」两个字会把技能名挤掉，
    // 而字体里没有 ␣ 这个字形（会掉成豆腐块），所以空格键用 CSS 画一个开口方框
    const kk = keyLabel(slot);
    const badge = (kk === '空格') ? '<span class="k ksp"><i></i></span>' : '<span class="k">' + kk + '</span>';
    html += '<div class="sk">' + badge + '<span class="n">' +
      sk.name + (slot === 'f' && sk.charge ? '（蓄力）' : '') + '</span></div>';
  }
  html += '</div><div class="pas"><b>PASSIVE</b>　' + (f.passive || c.passive) + '</div>';
  el.innerHTML = html;
  const skin = bwSideSkin(k, BSSEL.side);
  setHead(characterDisplayName(k, skin), characterDisplayTag(k, skin));
}
/* 中间大立绘：与故事模式选人界面同一套待机动画（RIG.idleOf + blend） */
let bwSelT = 0, bwLoopId = 0, bwAnimT = 1, bwAnimKey = null;
const bwPose = {};
/* 战绩卡原图：kard/ 下的文件名和角色 key 对不上（虎杖=itadori / 秤=kinji / 乙骨=okkotsu / 宿傩=sukuna） */
const BW_KARD = {
  yuki: 'yuki',
  gojo: 'gojo', yuji: 'itadori', higuruma: 'higuruma', kashimo: 'kashimo', toji: 'toji',
  hakari: 'kinji', yuta: 'okkotsu', jogo: 'jogo', ryomen: 'sukuna', mahito: 'mahito',
  megumi: 'megumi', geto: 'geto', miwa: 'kasumi', todo: 'todo', uraume: 'uraume'
};
let bwArtKey = null;   // 立绘当前挂的是哪张图：同一张就不重设 src，免得每次同步都闪一下
/* 中间大立绘：直接铺战绩卡原图（整张 contain 不裁 —— 角色不在图中央，cover 会切掉人） */
function brawlDrawActor() {
  const img = document.getElementById('bwArt');
  const blur = document.getElementById('bwArtBlur');
  const stripes = document.getElementById('bwArtStripes');
  const heroBox = document.querySelector('.bw-hero');
  if (!img) return;
  const k0 = brawlFocusKey();
  const key = (k0 && k0 !== '__mq' && CHARS[k0]) ? k0 : null;
  document.querySelectorAll('#bwRail .skin-entry').forEach(badge => badge.remove());
  const skinButton = bwSkinTab || (bwSkinTab=document.getElementById('bwSkinButton'));
  if (skinButton) {
    const available = !!(key && bwSideCanEquipSkin(BSSEL.side) && CHARACTER_SKINS[key] && CHARACTER_SKINS[key].some(characterSkinVisible) && !bwMyCharLocked(key));
    if (!available || skinButton.dataset.character !== key) {
      const menu = heroBox && heroBox.querySelector('.skin-card-menu'); if (menu) menu.remove();
      skinButton.setAttribute('aria-expanded','false');
    }
    skinButton.hidden = !available;
    skinButton.dataset.character = key || '';
    skinButton.onclick = available ? () => toggleCharacterSkins(key, skinButton) : null;
    mountSkinTabs(skinButton,key,true);
  }
  const file = key ? (characterSkinField(bwSideSkin(key, BSSEL.side), 'art') || 'kard/' + (BW_KARD[key] || key) + '.jpg') : null;
  if (stripes) stripes.style.display = file ? 'none' : 'block';
  if (!file) {
    bwArtKey = null;
    img.className = 'bw-art';
    img.removeAttribute('src');
    if (blur) blur.style.backgroundImage = 'none';
    if (heroBox) heroBox.style.background = '';
    return;
  }
  if (bwArtKey === file) return;
  bwArtKey = file;
  const url = file;
  img.className = 'bw-art';                       // 先摘掉 .in → 下一帧淡入
  img.onload = () => {
    img.className = 'bw-art in';
    if (heroBox) heroBox.style.background = '';
  };
  // 图挂了（kard/ 没跟着传上去）：退化成角色色的光晕，别留一块纯黑
  img.onerror = () => {
    img.className = 'bw-art';
    const c = CHARS[key];
    if (heroBox && c) heroBox.style.background = 'radial-gradient(circle at 50% 58%, '
      + hexA(c.color, .30) + ' 0%, rgba(14,9,26,0) 72%)';
  };
  img.src = url;
  if (blur) blur.style.backgroundImage = 'url("' + url + '")';
  if (img.complete && img.naturalWidth) img.className = 'bw-art in';   // 缓存命中：直接亮
}
/* 立绘改静态图之后待机动画循环停用（保留函数名，调用点不用改） */
function brawlActorLoop() { bwLoopId = 0; }
function brawlStartActorLoop() {}
/* 顶栏联机状态灯：连上对手显示 LINKED */
function bwNetBadge() {
  const box = document.getElementById('bwLink'), txt = document.getElementById('bwLinkTxt');
  if (!box) return;
  const on = !!NETG.room;
  box.className = 'bw-link' + (on ? ' on' : '');
  if (txt) txt.textContent = on ? 'ROOM ' + NETG.room : 'READY';
}
// 开 / 关本地双人
function brawlSetP2(v) {
  v = !!v;
  if (v === P2.on) return;
  P2.on = v;
  P2.step = 'p1';
  if (v) {
    // 两边都是真人，整队随机没有意义：顺手关掉，免得一进双人就是三个问号。
    // 两边都要关 —— 双人下「随机我方 / 随机敌方」按钮都是收起来的，留着就再也关不掉了。
    if (BRAWL.foeRnd) brawlToggleRandom('foe');
    if (BRAWL.myRnd) brawlToggleRandom('my');
    BSSEL.side = 'my';
    const i0 = (BRAWL.myTeam || []).indexOf(null);
    BSSEL.idx = i0 < 0 ? 0 : i0;
    bwAnimKey = null;
    titleToast('本地双人：1P 先编成，点「1P 就绪 →」再交给 2P');
  } else {
    BSSEL.side = 'my';
    BSSEL.idx = 0;
  }
  brawlSetupSync();
}
// 2P 键位一句话摘要（编成界面的规则行里显示）
function p2KeySummary() {
  const L = (a) => keyLabelFor('p2', a);
  return 'MOVE ' + L('left') + L('right') + ' · JUMP ' + L('jump') + ' · ATK ' + L('atk')
    + ' · BLINK ' + L('blink') + ' · SKILL ' + L('q') + '/' + L('e') + '/' + L('f') + ' · DOMAIN ' + L('r');
}
// 双人 / 单人切换后，界面上的每一处文案都要跟着换（队伍名 / 说明 / 规则 / 底部按键提示 / 开战按钮）
function bwSyncLabels() {
  if(typeof draftStatusUI==='function')draftStatusUI();
  const two = P2.on;
  const netRoom = !!NETG.room;   // 已连上对手：文案走联机那一套
  const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
  const keyHint = document.getElementById('bwKeyHint');
  if (keyHint) keyHint.classList.toggle('fr-draft-hint', netRoom);
  // 队伍标题：英文代号 + 小字中文注解（和 terminal 那套一致，正文一律英文）
  set('bwMyTitle', netRoom ? 'SQUAD_A' : (two ? 'SQUAD_1P' : 'SQUAD_A'));
  set('bwMySub', netRoom ? '你' : (two ? '1P' : '我方'));
  set('bwFoeTitle', netRoom ? 'SQUAD_B' : (two ? 'SQUAD_2P' : 'SQUAD_B'));
  set('bwFoeSub', netRoom ? '远端' : (two ? '2P' : '对手'));
  // 底部只留一行键位：玩法与「带伤留场」规则不在这块解释（玩家都知道了）
  set('bwKeyTxt', netRoom
    ? friendDraftStatus()
    : (two
      ? '2P · ' + p2KeySummary()
      : '← → MOVE · ↑ JUMP · ATK BLINK · Q E F R SKILL · ESC PAUSE'));
  set('bwModeTag', netRoom ? '3V3 · NET LINK' : (two ? 'LOCAL 2P · ALL-OUT' : '3V3 · ALL-OUT'));
  // 双人两边都是手选的：随机按钮收起来（随机了 2P 就没得选）
  // 好友房：我方 RANDOM = 自己随机出战；对面那枚只当指示灯（对手开没开随机）
  const fr = document.getElementById('bwFoeRnd');
  if (fr) fr.style.display = two ? 'none' : '';
  const my = document.getElementById('bwMyRnd');
  if (my) my.style.display = two ? 'none' : '';
  if (two) { const fq = document.getElementById('bwFoeQtip'); if (fq) fq.style.display = 'none'; }
  // 开战按钮：1P 编完先换手，2P 编完才是真的开战（副标 EXECUTE 是装饰，别被 textContent 冲掉）
  const sb = document.getElementById('bwStartBtn');
  if (sb) sb.innerHTML = netRoom
    ? friendDraftLabel()
    : ((two && BSSEL.side === 'my') ? '1P 就 绪<span>NEXT</span>' : '开 始 作 战<span>EXECUTE</span>');
}
/* 联机编成：把自己这一队的阵容 + 随机状态发给对面 ——
   对方那一栏要实时显示你选了谁、有没有开随机。
   用签名去重：收到对方消息后也会跑 brawlSetupSync，不去重就会两端互相刷包。
   ask=1 是「顺便请你回一包」：刚进编成界面 / 刚连上时发，对面立刻把阵容报回来。
   回复的那一包不带 ask，所以不会无限来回。 */
let bwCastSig = '';
function bwNetCastSetup(force, ask) {
  if (!NETG.room || !NET.on) return;
  if(ROOM.rules.blind)return;
  // ★ 位置不能丢：清空中间那一格是合法操作（t[1] = null），用 filter(Boolean) 压紧
  //   会让对面把「3 号位」显示成「1 号位」。按固定 3 格发，null 原样带过去。
  const src = BRAWL.myTeam || [];
  // 随机出战：对面只该看到「RANDOM」，不发阵容 / 皮肤（真实阵容在 ready 里才给）
  const hide = !!BRAWL.myRnd;
  const team = hide ? [null, null, null] : [src[0] || null, src[1] || null, src[2] || null];
  const skins = hide ? {} : NETG.myTeam ? ROOM.skins[ROOM.side] : localSkinLoadout(team);
  const sig = team.join(',') + '|' + (BRAWL.myRnd ? 1 : 0) + '|' + BW_BANS.my + '|' + JSON.stringify(skins);
  if (!force && !ask && sig === bwCastSig) return;
  bwCastSig = sig;
  netSend({ t: 'bw', team, skins, rnd: !!BRAWL.myRnd, ban: BW_BANS.my, q: ask ? 1 : 0 });
}
function brawlSetupSync() {
  if (bwBanPicking && !bwBanEditable(bwBanPicking)) bwBanPicking = '';
  bwCleanTeams();
  bwRenderBans();
  // 联机：选中的若是对面那一栏（连上之前点过去的），拉回我方 —— 那一栏现在不给动
  if (bwNetLocked(BSSEL.side)) { BSSEL.side = 'my'; BSSEL.idx = 0; }
  brawlBuildRail();
  brawlRenderSlots();
  brawlRenderOpts();
  brawlRenderInfo();
  brawlDrawActor();
  brawlStartActorLoop();
  bwSyncLabels();
  bwNetBadge();
  bwNetCastSetup();       // 编成变了就告诉对面（签名没变不会发）
}
// 虚拟按键：设置面板的开关走 settings 存档（勾选后每次进游戏都显示）；设备自动判定只作默认值
let touchDisableTrigger = null;
function requestMobileCtlChange(e) {
  const toggle = e.target;
  if (IS_TOUCH_DEVICE && mobileCtl && !toggle.checked) {
    toggle.checked = true;
    const dialog = document.getElementById('touchDisableConfirm');
    touchDisableTrigger = toggle;
    dialog.hidden = false;
    dialog.querySelector('button').focus();
    return;
  }
  settings.touchCtl = toggle.checked;
  saveSettings();
  setMobileCtl(settings.touchCtl);
}
function resolveTouchDisable(disable) {
  if (!touchDisableTrigger) return;
  const toggle = touchDisableTrigger;
  touchDisableTrigger = null;
  document.getElementById('touchDisableConfirm').hidden = true;
  if (disable) {
    settings.touchCtl = false;
    saveSettings();
    setMobileCtl(false);
  }
  toggle.focus();
}
function setMobileCtl(v) {
  mobileCtl = !!v;
  const a = document.getElementById('mobileMode');
  if (a) a.checked = mobileCtl;
  const w = document.getElementById('bwMobileMode');
  if (w) w.checked = mobileCtl;
  const t = document.getElementById('optTouchCtl');
  if (t) t.checked = mobileCtl;
  try { if (mobileCtl) document.documentElement.classList.add('touch'); } catch (e) {}
  try { fitTouchScale(); } catch (e) {}
  try { syncTouchUI(); } catch (e) {}
}
// ---------- 编成界面配色 ----------
// 三个圆点切主题（紫金 / 青瓷 / 朱墨）：只覆盖 CSS 色板变量，写进 localStorage 下次还在。
// 虚拟按键不再给手动开关 —— IS_TOUCH_DEVICE 一开始就按设备判定好了。
const BW_SKINS = ['violet', 'mint', 'ink'];
const BW_SKIN_KEY = 'xxjz.brawl.skin';
function brawlApplySkin(k) {
  const card = document.getElementById('bwCard');
  if (!card) return;
  if (BW_SKINS.indexOf(k) < 0) k = 'violet';
  card.dataset.p = k;                       // CSS 里 [data-p="mint"|"ink"] 覆盖 --acc/--bg1..3 等
  const pal = document.getElementById('bwPals');
  if (pal) {
    const bs = pal.querySelectorAll('b[data-pal]');
    for (let i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.pal === k);
  }
  const room = document.getElementById('friendRoom');
  if (room) {
    room.dataset.p = k;
    for (const button of room.querySelectorAll('#friendPals button')) {
      button.setAttribute('aria-pressed', String(button.dataset.pal === k));
    }
  }
  try { localStorage.setItem(BW_SKIN_KEY, k); } catch (e) {}
}
function brawlInitSkin() {
  let k = 'violet';
  try { k = localStorage.getItem(BW_SKIN_KEY) || 'violet'; } catch (e) {}
  brawlApplySkin(k);
  const pal = document.getElementById('bwPals');
  if (pal) pal.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('b[data-pal]') : null;
    if (b) brawlApplySkin(b.dataset.pal);
  });
}
// ---------- 选人界面配色 ----------
// 只挂 #start 的 data-p，不影响死灭洄游（#bwCard）、联机面板与战斗画面；结果单独存一个键。
const SEL_PAL_KEY = 'shinjukuSelPals.v1';
function selPalApply(k) {
  const st = document.getElementById('start');
  if (!st) return;
  if (BW_SKINS.indexOf(k) < 0) k = 'violet';
  st.dataset.p = k;
  const sp = document.getElementById('selPals');
  if (sp) {
    const bs = sp.querySelectorAll('b[data-pal]');
    for (let i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.pal === k);
  }
  try { localStorage.setItem(SEL_PAL_KEY, k); } catch (e) {}
}
function selPalInit() {
  let k = 'violet';
  try { k = localStorage.getItem(SEL_PAL_KEY) || 'violet'; } catch (e) {}
  selPalApply(k);
  const sp = document.getElementById('selPals');
  if (sp) sp.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('b[data-pal]') : null;
    if (b) selPalApply(b.dataset.pal);
  });
}

function brawlSelectSlot(side, i) {
  if (bwNetLocked(side)) return;           // 联机：对面那一栏不可选
  BSSEL.side = side; BSSEL.idx = i;
  brawlSetupSync();
}
function brawlAssign(k) {
  if (NETG.room && NETG.myTeam) {
    showFriendDraftNotice('阵容已锁定');
    return;
  }
  if (!bwCanPick(k) || bwNetLocked(BSSEL.side)) return;
  // 「敬请期待」的角色还没做完：敌我双方都不能编入，点谁都弹红字
  if (COMING_SOON_CHARS[k]) { onLockedCharClick(k); return; }
  // 我方不能编入未解锁的角色（敌方不受限）
  if (BSSEL.side === 'my' && bwMyCharLocked(k)) { onLockedCharClick(k); return; }
  const rnd = (BSSEL.side === 'my') ? BRAWL.myRnd : BRAWL.foeRnd;
  if (rnd) { titleToast('这一队已设为随机 —— 先点「随机」关掉随机再编成'); return; }
  const t = brawlTeamArr(BSSEL.side);
  const i = BSSEL.idx;
  const j = t.indexOf(k);
  if (j >= 0 && j !== i) {
    // 同一队里不允许重复角色：已存在就与它交换位置
    const tmp = t[j]; t[j] = t[i]; t[i] = tmp;
  } else {
    t[i] = k;
  }
  if (NETG.room) ROOM.draftNotice = '';
  brawlSetupSync();
}
function brawlClearSlot(side, i) {
  if (NETG.room && NETG.myTeam) return;
  if (bwNetLocked(side)) return;
  if (side === 'my' ? BRAWL.myRnd : BRAWL.foeRnd) return;
  brawlTeamArr(side)[i] = null;
  brawlSetupSync();
}
function brawlMoveSlot(side, i, d) {
  if (NETG.room && NETG.myTeam) return;
  if (bwNetLocked(side)) return;
  if (side === 'my' ? BRAWL.myRnd : BRAWL.foeRnd) { titleToast('随机队伍不能调整顺位'); return; }
  const t = brawlTeamArr(side);
  const j = i + d;
  if (j < 0 || j > 2) return;
  const tmp = t[j]; t[j] = t[i]; t[i] = tmp;
  BSSEL.side = side; BSSEL.idx = j;
  brawlSetupSync();
}
function bwRandomThree(side) {
  // 我方的随机编成不能抽到未解锁的角色；敌方照常参与随机
  // 「敬请期待」的角色尚未开放，敌我双方随机都不抽（与解锁状态无关）
  let pool = BW_KEYS.filter(bwCanPick).filter((k) => !COMING_SOON_CHARS[k]);
  if (side === 'my') pool = pool.filter((k) => !bwMyCharLocked(k));
  const pick = [];
  while (pick.length < 3 && pool.length) {
    pick.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  return pick;
}
function bwSameLineup(a, b) { return a.length === b.length && a.every((k, i) => k === b[i]); }
/* 整队随机开关：打开＝这一队三个位置全变问号，真实阵容藏到入场 */
function brawlToggleRandom(side) {
  if (bwNetLocked(side)) return;
  if (NETG.room) { friendToggleRandom(); return; }   // 联机：只管自己这一队，阵容在确认出战时才抽
  const isMy = side === 'my';
  const on = !(isMy ? BRAWL.myRnd : BRAWL.foeRnd);
  if (isMy) {
    BRAWL.myRnd = on;
    if (on) {
      BRAWL.myKeep = (BRAWL.myTeam || []).slice(0, 3);
      BRAWL.myHidden = bwRandomThree('my');
    } else {
      if (BRAWL.myKeep) BRAWL.myTeam = BRAWL.myKeep.slice(0, 3);
      BRAWL.myKeep = null; BRAWL.myHidden = null;
    }
  } else {
    BRAWL.foeRnd = on;
    if (on) {
      BRAWL.foeKeep = (BRAWL.foeTeam || []).slice(0, 3);
      BRAWL.foeHidden = bwRandomThree('foe');
    } else {
      if (BRAWL.foeKeep) BRAWL.foeTeam = BRAWL.foeKeep.slice(0, 3);
      BRAWL.foeKeep = null; BRAWL.foeHidden = null;
    }
  }
  BSSEL.side = side;
  bwAnimKey = null;
  brawlSetupSync();
}
function brawlRandomMine() { brawlToggleRandom('my'); }
function brawlRandomFoe() { brawlToggleRandom('foe'); }
function brawlClear() {
  if (bwNetLocked(BSSEL.side)) return;
  const t = brawlTeamArr(BSSEL.side);
  t[0] = null; t[1] = null; t[2] = null;
  brawlSetupSync();
}
let bwScale = 1;      // 编成界面当前的整体缩放（2K/4K 屏会大于 1，画布分辨率要跟着提）
function fitBrawlScale() {
  const el = document.getElementById('brawlSetup');
  const card = document.getElementById('bwCard');
  if (!el || !card || !el.clientWidth) return;
  // 量 .bw-fit 而不是 overlay：overlay 带 14px/10px 内边距，直接除会把卡片撑出屏幕
  const box = el.querySelector('.bw-fit');
  const bw = (box && box.clientWidth) || el.clientWidth;
  const bh = (box && box.clientHeight) || el.clientHeight;
  // 和战场一样按 16:9 铺满窗口（2K 屏上约 2.6 倍），而不是固定 1.32 封顶
  if (!bw || !bh) return;
  const s = Math.floor(Math.min(bw / 960, bh / 540, 4) * 100000) / 100000;
  const transform = 'scale(' + s + ')';
  if (card.style.transform !== transform) card.style.transform = transform;
  if (Math.abs(s - bwScale) > 0.02) {
    bwScale = s;
    brawlDrawActor();
    brawlPaintBg();
  }
}
function titleBrawl() {
  if (window.ToyUnlock) window.ToyUnlock.onEnterGame();
  document.getElementById('titleScreen').style.display = 'none';
  document.getElementById('start').style.display = 'none';
  document.getElementById('end').style.display = 'none';
  if (!NETG.room && !bwUsableTeam(BRAWL.myTeam)) BRAWL.myTeam = ['gojo', 'yuji', 'toji'];
  else BRAWL.myTeam = bwPadTeam(BRAWL.myTeam);
  if (!NETG.room && !bwUsableTeam(BRAWL.foeTeam)) BRAWL.foeTeam = ['kashimo', 'hakari', 'yuta'];
  else BRAWL.foeTeam = bwPadTeam(BRAWL.foeTeam);
  BSSEL.side = 'my';
  BSSEL.idx = Math.max(0, BRAWL.myTeam.indexOf(null));
  const el = document.getElementById('brawlSetup');
  el.style.display = 'flex';
  brawlPaintBg();
  brawlBuildRail();
  brawlSetupSync();
  // 已连上对手：进界面就向对面要一次阵容（否则先连上的一方进得晚，那一栏是空的）
  try { bwNetCastSetup(true, true); } catch (e) {}
  fitBrawlScale();
  bgmClosePanel();
}
// 编成界面的夜景背景：复用故事模式选人界面的同一张画（paintSelBg 支持传入画布）
function brawlPaintBg() {
  const cv = document.getElementById('bwBg');
  if (!cv) return;
  if (!cv.width || cv.width < 10 || !cv.clientWidth) return;
  try { paintSelBg(cv, Math.min(1.6, Math.max(1, bwScale))); } catch (e) {}
}
function brawlBackToTitle() {
  brawlCloseStageModal();
  if (leaveFriendDraft()) return;
  document.getElementById('brawlSetup').style.display = 'none';
  showTitle();
}
function brawlQuitToTitle() {
  netBye();                 // 联机时先告诉对面「我走了」，单机 / 双人直接空过
  bwRestoreOwnTeams();      // 同上：别把对局里的 A 侧阵容带回标题界面
  setPaused(false);
  mode = 'story';
  if (!gojo || !sukuna) resetGame();
  document.getElementById('brawlSetup').style.display = 'none';
  document.getElementById('end').style.display = 'none';
  showTitle();
}
function brawlBackToSetup() {
  if (netReturnRoom()) return;
  netBye();                 // 联机时先告诉对面「我走了」，单机 / 双人直接空过
  bwRestoreOwnTeams();      // 联机刚打完：把 myTeam/foeTeam 换回本机视角（见该函数注释）
  setPaused(false);
  mode = 'story';
  if (!gojo || !sukuna) resetGame();
  state = 'start';
  // 从「训练场 · 暴君甚尔」退回编成：高专结界的场地状态要一起撤掉
  HY_DUEL.on = false; HY_DUEL.train = false; HY_DUEL.over = false;
  HY_DUEL.map = null; HY_DUEL.mapId = null;
  hyDuelOn = false; hyDuelSprK = 1;
  tbossClearPlats(); hyBgmKey = '';
  TRAIN.enemy = 'dummy'; TRAIN.live = false; TRAIN.aiHold = false;
  document.getElementById('end').style.display = 'none';
  if (!bwUsableTeam(BRAWL.myTeam)) BRAWL.myTeam = ['gojo', 'yuji', 'toji'];
  else BRAWL.myTeam = bwPadTeam(BRAWL.myTeam);
  if (!bwUsableTeam(BRAWL.foeTeam)) BRAWL.foeTeam = ['kashimo', 'hakari', 'yuta'];
  else BRAWL.foeTeam = bwPadTeam(BRAWL.foeTeam);
  BSSEL.side = 'my'; BSSEL.idx = 0;
  bwBanPicking = '';
  // 打完一场回到编成：直接展示刚打完的真实阵容，随机开关归位
  BRAWL.myRnd = false; BRAWL.foeRnd = false;
  BRAWL.myKeep = null; BRAWL.foeKeep = null;
  BRAWL.myHidden = null; BRAWL.foeHidden = null;
  bwAnimKey = null;
  const el = document.getElementById('brawlSetup');
  el.style.display = 'flex';
  brawlPaintBg();
  brawlBuildRail();
  brawlSetupSync();
  fitBrawlScale();
}
function brawlStartMatch() {
  if (NET.on && NET.state === 'ready') { netBrawlStart(); return; }
  if (bwBanPicking) {
    titleToast('请选择要禁用的角色，或再点一次禁用取消');
    return;
  }
  bwCleanTeams();
  // 本地双人：1P 编完了点同一个按钮 = 交给 2P（这一步还不算开战）
  if (P2.on && BSSEL.side === 'my') {
    const my = (BRAWL.myTeam || []).filter(Boolean);
    if (!BRAWL.myRnd && my.length < 1) { titleToast('1P 至少要选 1 名角色'); return; }
    const seen = {}; let dup = false;
    for (const k of my) { if (seen[k]) dup = true; seen[k] = 1; }
    if (dup) { titleToast('1P 队伍里有重复角色'); return; }
    P2.step = 'p2';
    BSSEL.side = 'foe';
    BSSEL.idx = Math.max(0, (BRAWL.foeTeam || []).indexOf(null));
    bwAnimKey = null;
    brawlSetupSync();
    titleToast('1P 编成完成 · 请 2P 选择角色');
    return;
  }
  if (P2.on) {
    const foe = (BRAWL.foeTeam || []).filter(Boolean);
    if (!BRAWL.foeRnd && foe.length < 1) { titleToast('2P 至少要选 1 名角色'); return; }
    const seen2 = {}; let dup2 = false;
    for (const k of foe) { if (seen2[k]) dup2 = true; seen2[k] = 1; }
    if (dup2) { titleToast('2P 队伍里有重复角色'); return; }
  }
  // 整队随机：真实阵容在开战时才定下来，编成界面只显示问号
  if (BRAWL.myRnd) {
    BRAWL.myTeam = (BRAWL.myHidden || bwRandomThree('my')).slice(0, 3);
  } else {
    const my = BRAWL.myTeam.filter(Boolean);
    if (my.length < 1) { titleToast('我方至少要选 1 名角色（1V1 / 3V1 / 1V3 都可以）'); return; }
    const uniq = {}; let dup = false;
    for (const k of my) { if (uniq[k]) dup = true; uniq[k] = 1; }
    if (dup) { titleToast('我方队伍里有重复角色'); return; }
    BRAWL.myTeam = my.slice(0, 3);
  }
  // 兜底：我方阵容里若混进了未解锁的角色（旧数据 / 中途掉线后重进），换成可用角色
  if (BRAWL.myTeam.some(bwMyCharLocked)) {
    const spare = BW_KEYS.filter((k) => bwCanPick(k) && !bwMyCharLocked(k) && BRAWL.myTeam.indexOf(k) < 0);
    let si = 0;
    BRAWL.myTeam = BRAWL.myTeam.map((k) => (bwMyCharLocked(k) ? (spare[si++] || 'gojo') : k));
  }
  if (BRAWL.foeRnd) {
    BRAWL.foeTeam = (BRAWL.foeHidden || bwRandomThree('foe')).slice(0, 3);
  } else {
    const foe = BRAWL.foeTeam.filter(Boolean);
    if (foe.length < 1) { titleToast('对手队伍至少要选 1 名角色（可以点「随机敌方」）'); return; }
    BRAWL.foeTeam = foe.slice(0, 3);
  }
  brawlCloseStageModal();
  BRAWL_STAGE.active = brawlResolveStage(BRAWL_STAGE.pick);
  startBrawlWithTeams();
}
function startBrawlWithTeams() {
  closeSkinPanel();
  brawlCloseStageModal();
  BRAWL.reveal = { A: {}, B: {} };
  BRAWL.carryOver = true;        // 残血继承是本模式的固定规则（已去掉开关）
  BRAWL.round = 0; BRAWL.myIdx = 0; BRAWL.foeIdx = 0;
  BRAWL.scoreMy = 0; BRAWL.scoreFoe = 0;
  BRAWL.matchWinner = null;
  // 上一场留下的换人倒计时 / 末局胜方：现在读之前都会重新赋值，但联机要求「两端开局状态逐字相同」，
  // 打过一局的那台机器不能比刚打开的那台多带任何东西（dettest 的「脏实例」会查这个）。
  BRAWL.lastWinner = null; BRAWL.endT = 0;
  BRAWL.history = []; BRAWL.carry = null;
  BRAWL.onceUsed = { A: {}, B: {} };         // 新的一场 3v3：强运 / 术式解放 / 诅咒之王 重新可用
  BRAWL.sealed = { A: {}, B: {} };           // 新的一场 3v3：被献祭的咒灵重新可用
  mode = 'brawl';
  replayFrozen = false; endFrozen = false; clearEndTimer();
  document.getElementById('brawlSetup').style.display = 'none';
  tryFullscreen();
  // 入场曲目：乱斗模式不跟角色挂钩，由 brawlEnterRound 每局随机抽一首。
  brawlEnterRound(0);
}
function brawlRestartMatch() {
  // 联机对局的两端各有一份模拟：「重新开始」必须两边同时归零，单方面重开只会让帧号错开。
  if (NETG.on || NETG.started) {
    return;
  }
  BRAWL_STAGE.active = brawlResolveStage(BRAWL_STAGE.pick);
  setPaused(false);
  replayFrozen = false; endFrozen = false; clearEndTimer();
  document.getElementById('end').style.display = 'none';
  mode = 'brawl';
  BRAWL.reveal = { A: {}, B: {} };
  BRAWL.round = 0; BRAWL.myIdx = 0; BRAWL.foeIdx = 0;
  BRAWL.scoreMy = 0; BRAWL.scoreFoe = 0;
  BRAWL.matchWinner = null;
  BRAWL.lastWinner = null; BRAWL.endT = 0;
  BRAWL.history = []; BRAWL.carry = null;
  BRAWL.onceUsed = { A: {}, B: {} };
  BRAWL.sealed = { A: {}, B: {} };
  brawlEnterRound(0, undefined, true);
}
// WebView 工具栏、全屏和转屏可能只改变容器尺寸；旧端由 fitCanvas / fitViewportUI 兜底。
window.addEventListener('resize', () => {
  if (!brawlSetupVisible()) return;
  if (typeof window.__fitCanvasBox === 'function') window.__fitCanvasBox();
  fitBrawlScale();
});
if (typeof ResizeObserver === 'function') {
  const box = document.querySelector('#brawlSetup .bw-fit');
  if (box) new ResizeObserver(fitBrawlScale).observe(box);
}
