// ---------- 角色选择界面 ----------
// 角色介绍只用文字描述手感与机制，不出现任何具体数值
;
/* ---------- 选人界面：战术终端风（战绩卡大图 / 随机选人 / 未开放的难度档） ---------- */
/* kard/ 下的文件名和角色 key 对不上的四个别名 */
const SEL_KARD_ALIAS = { yuji: 'itadori', hakari: 'kinji', yuta: 'okkotsu', ryomen: 'sukuna', miwa: 'kasumi' };
const CHARACTER_SKINS = {
  gojo: [{ id:'summer', name:'夏日闲游', art:'kard/gojo2.jpg', model:'gojoSwim', condition:'通关怀玉篇并达成「怀玉不折」' },
         { id:'gojoCat', name:'苍眸喵姬', characterName:'五条悟子', art:'kard/gojo3.jpg', model:'gojoCat', noCheckin:true, condition:'包月充电 ≥18元' },
         { id:'youth', name:'苍蓝所栖', art:'kard/gojo4.jpg', model:'gojoYouth', noCheckin:true, toyUnlock:'gojoHy', condition:'指定视频一键三连' }],
  miwa: [{ id:'summer', name:'水色绮遇', art:'kard/kasumi2.jpg', model:'miwaSwimsuit', condition:'给指定视频三连', toyUnlock:'miwaSwimsuit' },
         { id:'yukata', name:'夏祭猫影', art:'kard/kasumi3.jpg', model:'miwaCatYukata', condition:'给指定视频三连，同时解锁 3 个猫猫表情', toyUnlock:'miwaCatYukata', noCheckin:true }],
  todo: [{ id: 'maoniang', name: '豪腕猫武', art: 'kard/todo2.jpg', model: 'todoMaoniang' }],
  yuki: [{ id:'maoniang', name:'铃音喵语', art:'kard/yuki2.jpg', model:'yukiMaoniang' }],
  naoya: [{ id:'naoko', name:'全都是杂口', characterName:'禅院直子', art:'kard/naoko.jpg', model:'naoko', condition:'给指定视频三连，同时解锁 4 个直子表情', toyUnlock:'naoko', noCheckin:true }]
};
const equippedSkins = Object.create(null);
function toyAuthorPreview() {
  // Offline build: treat every local player as a full-access player.
  return true;
}
function toyFullAccess() {
  return true;
}
function naokoLocalPreview() {
  return false;
}
function catSkinAccess() {
  return true;
}
function characterSkinVisible(skin) {
  return !!skin;
}
function youthVideoReady(){ return true; }
function characterSkinUnlocked(skin) {
  if (!skin || skin.comingSoon || !characterSkinVisible(skin)) return false;
  return true;
}
// 联机外观仅供展示，不把试穿标记写入装备、权益或云档。
function netSkinFor(key, id, side) {
  if(key==='gojo'&&id==='youth'&&!youthVideoReady())return null;
  if (key === 'gojo' && (id === 'gojo_cat' || id === 'gojoCat')) {
    const remote = ROOM.peer && (side === 'A' || side === 'B') && side !== ROOM.side;
    if (!remote && !catSkinAccess()) return null;
    return CHARACTER_SKINS.gojo.find(s => s.id === 'gojoCat' && !s.comingSoon) || null;
  }
  if (key === 'naoya' && id === 'naoko_preview' && (side === 'A' || side === 'B')) {
    if (side === ROOM.side ? !toyAuthorPreview() : !ROOM.peer) return null;
    return CHARACTER_SKINS.naoya.find(s => s.id === 'naoko') || null;
  }
  return (CHARACTER_SKINS[key] || []).find(s => !s.comingSoon && s.id === id && characterSkinVisible(s)) || null;
}
function sanitizeSkinLoadout(value, team = Object.keys(CHARACTER_SKINS), side) {
  const loadout = Object.create(null);
  for (const key of team) {
    const id = value && value[key];
    if (netSkinFor(key, id, side)) loadout[key] = key === 'gojo' && id === 'gojo_cat' ? 'gojoCat' : id;
  }
  return loadout;
}
function localSkinLoadout(team) {
  const loadout = Object.create(null);
  for (const key of team) {
    const skin = equippedSkin(key);
    if (skin && !skin.comingSoon && !(skin.id === 'naoko' && naokoLocalPreview())) loadout[key] = skin.id;
  }
  return loadout;
}
function matchCharacterSkin(key, side) {
  if(activityTrial&&train()&&!NETG.on&&!replayOn&&side==='A'&&key===activityTrial.key)return activityTrial.skin;
  if(replayOn&&!REW.on&&!NETG.on&&side==='A'&&LAST_REC&&LAST_REC.cfg.charKey===key&&typeof LAST_REC.cfg.storySkin==='string'){
    return (CHARACTER_SKINS[key]||[]).find(s=>s.id===LAST_REC.cfg.storySkin&&characterSkinVisible(s)&&(s.id!=='gojoCat'||catSkinAccess()))||null;
  }
  if (!NETG.on) return side === 'A' || localBrawlTwoPlayers() ? equippedSkin(key) : null;
  const id = NETG.matchSkins && NETG.matchSkins[side] && NETG.matchSkins[side][key];
  return netSkinFor(key, id, side);
}
function equippedSkin(k) {
  if (!CHARACTER_SKINS[k]) return null;
  if (equippedSkins[k] === undefined) {
    try { equippedSkins[k] = localStorage.getItem('xxjz.skin.' + k) || ''; }
    catch (_) { equippedSkins[k] = ''; }
  }
  return CHARACTER_SKINS[k].find(skin => skin.id === equippedSkins[k] && characterSkinUnlocked(skin)) || null;
}
function baseKardUrl(k) { return 'kard/' + (SEL_KARD_ALIAS[k] || k) + '.jpg'; }
function characterSkinField(skin, field) { return skin ? skin[field] : undefined; }
function characterDisplayName(k, skin = equippedSkin(k)) {
  return characterSkinField(skin, 'characterName') || (CHARS[k] && CHARS[k].name) || '—';
}
function matchDisplayName(k, side) { return characterDisplayName(k, matchCharacterSkin(k, side)); }
function selKardUrl(k) { return characterSkinField(equippedSkin(k), 'art') || baseKardUrl(k); }
function characterDisplayTag(k, skin = equippedSkin(k)) { return characterSkinField(skin, 'name') || (CHARS[k] && CHARS[k].tag) || ''; }
// 两个选人页共用一份换装状态。死灭洄游重绘档案时会替换 bwInfo 的子节点。
var skinPanel, bwSkinTab;
function closeSkinPanel() {
  const p=skinPanel;if(!p)return;
  skinPanel=null;cancelAnimationFrame(p.frame);
  p.actor.classList.remove('fmodel');p.canvas.remove();p.menu.remove();
  p.prof.classList.remove('fitting');p.badge.setAttribute('aria-expanded','false');
}
function mountSkinTabs(badge,k,bw) {
  const prof=bw?document.getElementById('bwInfo'):document.querySelector('#start .sel-prof');
  if(!prof)return;
  let tabs=badge.parentElement;
  if(!tabs||!tabs.classList.contains('lookTabs')){
    tabs=document.createElement('div');tabs.className='lookTabs';
    tabs.innerHTML='<button type="button">战术档案</button>';
    tabs.firstChild.onclick=closeSkinPanel;tabs.appendChild(badge);
  }
  if(tabs.parentElement!==prof)prof.appendChild(tabs);
  tabs.firstChild.disabled=badge.hidden;
  const p=skinPanel;if(!p||p.badge!==badge)return;
  if(badge.hidden||p.key!==k||(bw&&p.side!==BSSEL.side)){closeSkinPanel();return}
  if(p.menu.parentElement!==prof){prof.appendChild(p.menu);p.rail.scrollLeft=p.left}
  syncSkinPanel(p);
}
function syncSkinPanel(p) {
  if(!p||p!==skinPanel)return;
  const worn=equippedSkin(p.key),model=worn?worn.model:p.key;
  p.options.forEach(({skin,option})=>{
    const active=skin.id===(worn?worn.id:''),locked=!!skin.id&&!characterSkinUnlocked(skin);
    option.classList.toggle('locked',locked);option.disabled=!!skin.comingSoon&&locked;
    option.setAttribute('aria-pressed',String(active));
    option.setAttribute('aria-label',skin.name+(active?'，已穿戴':locked?'，未解锁，查看活动':''));
  });
  if(p.model===model)return;
  p.model=model;p.actor.classList.toggle('fmodel',!!model&&p.preview);
  cancelAnimationFrame(p.frame);
  if(!p.preview){p.canvas.remove();return}
  const canvas=p.canvas;canvas.className='fitCanvas';canvas.width=1048;canvas.height=590;
  p.actor.appendChild(canvas);
  const scale=(model.startsWith('todo')?5:5.7)*(RIG.CHARS[model].gameScale||RIG_SCALE);
  const idle=model==='naoko'?'naoya':model.startsWith('miwa')?'miwa':model;
  const color=getComputedStyle(p.actor).getPropertyValue('--acc');
  function draw(t){
    if(skinPanel!==p)return;
    if(!p.actor.getClientRects().length){closeSkinPanel();return}
    renderer.ui.paint(canvas,c=>{
      c.clearRect(0,0,1048,590);
      c.save();c.translate(524,510);c.fillStyle='#07061499';
      c.beginPath();c.ellipse(0,0,158,14,0,0,Math.PI*2);c.fill();c.strokeStyle=color;c.stroke();
      c.scale(scale,scale);RIG.draw(c,model,null,RIG.idleOf(idle,t/1000));c.restore();
    });
    p.frame=requestAnimationFrame(draw);
  }
  p.frame=requestAnimationFrame(draw);
}
function bindSkinRail(p){
  const rail=p.rail;if(p.options.length<=4)return;
  rail.classList.add('more');let down=null,moved=false;
  rail.onscroll=()=>{if(rail.isConnected)p.left=rail.scrollLeft};
  rail.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    e.preventDefault();e.stopPropagation();if(!down)rail.scrollLeft+=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?rail.clientWidth:1);
  },{passive:false});
  rail.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;moved=false;down={id:e.pointerId,x:e.clientX,left:rail.scrollLeft,scale:rail.offsetWidth/rail.getBoundingClientRect().width};if(e.pointerType!=='touch')e.target.setPointerCapture(e.pointerId)};
  rail.onpointermove=e=>{if(!down||down.id!==e.pointerId)return;const dx=down.x-e.clientX;if(!moved&&Math.abs(dx)<6)return;moved=true;if(e.pointerType==='touch')return;rail.classList.add('dragging');rail.scrollLeft=down.left+dx*down.scale};
  rail.onpointerup=rail.onpointercancel=rail.onlostpointercapture=e=>{if(!down||down.id!==e.pointerId)return;down=null;rail.classList.remove('dragging')};
  rail.addEventListener('click',e=>{if(moved&&e.detail){e.stopImmediatePropagation();e.preventDefault()}},true);
}
function toggleCharacterSkins(k, badge, refresh) {
  const bw=badge.id==='bwSkinButton';
  if(badge.hidden||!CHARACTER_SKINS[k]||(bw&&(!bwSideCanEquipSkin(BSSEL.side)||brawlFocusKey()!==k)))return;
  if (bw ? bwMyCharLocked(k) : charLockedKey(k)) { onLockedCharClick(k); return; }
  if(skinPanel&&skinPanel.badge===badge&&skinPanel.key===k){if(refresh)syncSkinPanel(skinPanel);return}
  closeSkinPanel();
  const menu = document.createElement('div');
  menu.className = 'skin-card-menu ward';
  menu.dataset.character = k;
  menu.setAttribute('aria-label', CHARS[k].name + '的皮肤');
  menu.innerHTML='<div class="views"><button type="button" aria-label="切换到模型"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 6h15l-4-4M18 14H3l4 4"/></svg></button></div><div class="rail"></div>';
  const p=skinPanel={key:k,side:bw?BSSEL.side:null,menu,badge,prof:badge.parentElement.parentElement,actor:document.querySelector(bw?'.bw-hero':'#start .sel-actor'),rail:menu.lastChild,options:[],canvas:document.createElement('canvas'),preview:false,left:0};
  const toggle=menu.querySelector('.views button');
  toggle.onclick=()=>{p.preview=!p.preview;toggle.setAttribute('aria-label',p.preview?'切换到立绘':'切换到模型');p.model=null;syncSkinPanel(p)};
  const choices = [{ id: '', name: '原版', art: baseKardUrl(k) }, ...CHARACTER_SKINS[k].filter(characterSkinVisible)];
  for (const skin of choices) {
    const option = document.createElement('button');
    option.type = 'button';
    option.style.setProperty('--poster','url("'+skin.art+'")');
    option.dataset.skin=skin.id;
    const label = document.createElement('span');
    label.textContent = skin.name;
    option.append(document.createElement('b'),label);p.options.push({skin,option});
    option.onclick = event => {
      event.stopPropagation();
      if(p!==skinPanel||badge.hidden||(bw?BSSEL.side!==p.side||!bwSideCanEquipSkin(p.side)||brawlFocusKey()!==k||bwMyCharLocked(k):charKey!==k||charLockedKey(k)))return;
      if (skin.id&&!characterSkinUnlocked(skin)) {
        const routed=window.ActivityHub&&ActivityHub.openItem(skin.toyUnlock||skin.model);
        if(!routed&&window.CheckinRewards&&CheckinRewards.skinDay(skin)&&window.ActivityHub){ActivityHub.open();return}
        const profile = window.ToyProfileSync;
        if (skin.model === 'gojoSwim' && profile && profile.ready()) {
          if (option.dataset.syncing) return;
          option.dataset.syncing = '1';
          if(!routed)titleToast('正在查询「怀玉不折」云档…');
          profile.sync(true, true).then(ok => {
            delete option.dataset.syncing;
            if(routed)return;
            if (characterSkinUnlocked(skin)) titleToast('已恢复「夏日闲游」，可重新选择皮肤。');
            else titleToast(ok ? skin.condition : '暂未能核对怀玉云档，请稍后再试。');
          });
        } else if(routed)return;
        else titleToast(skin.condition || (window.CheckinRewards && '在「活动」签到 ' + window.CheckinRewards.skinDay(skin) + ' 天解锁'));
        return;
      }
      equippedSkins[k] = skin.id;
      if (!skin.comingSoon && !(skin.id === 'naoko' && naokoLocalPreview())) {
        try { localStorage.setItem('xxjz.skin.' + k, skin.id); if (window.ToyProfileSync) window.ToyProfileSync.notify('wear'); } catch (_) {}
      }
      if (NETG.room) {
        const skins = localSkinLoadout(Object.keys(CHARACTER_SKINS));
        if (NETG.on && NETG.matchSkins) {
          const side = NETG.mySide === 'B' ? 'B' : 'A';
          NETG.matchSkins[side] = sanitizeSkinLoadout(skins, side === 'A' ? BRAWL.myTeam : BRAWL.foeTeam, side);
        }
        netSend({ t:'skinLoadout', skins });
      }
      syncSkinPanel(p);
      if (document.getElementById('charRow')) buildCharButtons();
      if (charKey === k) renderSelArt(k);
      if (brawlSetupVisible()) brawlSetupSync();
    };
    p.rail.appendChild(option);
  }
  menu.onclick = event => event.stopPropagation();
  p.prof.appendChild(menu);p.prof.classList.add('fitting');syncSkinPanel(p);bindSkinRail(p);
  const selected=p.rail.querySelector('[aria-pressed=true]');
  if(selected&&choices.length>4)p.rail.scrollLeft=Math.max(0,selected.offsetLeft+selected.offsetWidth+11-p.rail.clientWidth);
  badge.setAttribute('aria-expanded','true');
}
window.addEventListener('xxjz-author-preview-change', () => {
  const menu = document.querySelector('.skin-card-menu');
  const badge = menu && menu.parentElement.querySelector('.skin-entry');
  if (badge) toggleCharacterSkins(menu.dataset.character, badge, true);
  const selectScreen = document.getElementById('start');
  if (charKey && CHARACTER_SKINS[charKey] && selectScreen && selectScreen.getClientRects().length) renderSelArt(charKey);
});
function canApplyToyProfile() { return state === 'start' && !NETG.room && !touchEditOpen && !keyListen; }
window.addEventListener('xxjz-toy-profile-applied', e => {
  const parts = e.detail;
  if (parts.includes('p1')) loadKeys();
  if (parts.includes('p2')) loadKeys2();
  if (keysOpen && (parts.includes('p1') || parts.includes('p2'))) renderKeyList();
  if (parts.includes('touch')) { loadTouchLayout(); joyReset(); layoutTouchUI(); }
  if (parts.includes('wear')) for (const k of Object.keys(equippedSkins)) delete equippedSkins[k];
  if (canApplyToyProfile() && (parts.includes('wear') || parts.includes('progress'))) {
    const select = document.getElementById('start');
    if (select && select.getClientRects().length) applyCharLock();
    const menu = document.querySelector('.skin-card-menu');
    const badge = menu && menu.parentElement.querySelector('.skin-entry');
    if (badge) toggleCharacterSkins(menu.dataset.character, badge, true);
  }
});
document.addEventListener('click', event => {
  if (!skinPanel||event.target.closest('.lookTabs,.skin-card-menu,#eventCenter'))return;
  closeSkinPanel();
},true);
document.addEventListener('keydown',e=>{
  if(!skinPanel||document.querySelector('#eventCenter[open]'))return;
  if(!skinPanel.prof.getClientRects().length){closeSkinPanel();return}
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeSkinPanel()}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();e.stopImmediatePropagation();skinPanel.rail.scrollLeft+=e.key==='ArrowLeft'?-90:90;
  }
},true);
/* 中间大立绘：整张 contain 不裁切；图挂了退化成角色色光晕。
   ★ 换人绝不闪：旧图一直显示到新图解码完成，再一次性替换 src；全程不摘 .in（opacity 恒 1）。
     原来的写法是先 remove('in') 淡出再等 onload 淡入，中间必有一帧黑底，看着就是「闪一下」。
     selArtToken 用来丢弃过期回调：连点/快速换人时，只有最后一次请求的图能落地。 */
let selArtToken = 0;
function renderSelArt(k) {
  const img = document.getElementById('selArt');
  if (!img) return;
  const box = document.querySelector('.sel-actor');
  const name = document.getElementById('selName');
  if (name) name.textContent = characterDisplayName(k);
  const tag = document.getElementById('selTag');
  if (tag) tag.textContent = characterDisplayTag(k);
  const skinButton = document.getElementById('selSkinButton');
  if (skinButton) {
    skinButton.hidden = !CHARACTER_SKINS[k] || !CHARACTER_SKINS[k].some(characterSkinVisible) || charLockedKey(k);
    skinButton.onclick = () => toggleCharacterSkins(k, skinButton);
    mountSkinTabs(skinButton,k,false);
  }
  if (document.getElementById('start').style.display!=='flex') return;
  const url = selKardUrl(k);
  // ★ 先让所有在途的预加载回调过期，再判断能不能省事：
  //   快速连切时「当前 src 恰好是目标」并不安全 —— 期间可能还有别人的图正要落地，
  //   若不递增 token，那个过期回调会把大图改成倒数第二个人。
  const tk = ++selArtToken;
  if (img.getAttribute('src') === url && img.complete && img.naturalWidth) {
    img.classList.add('in');
    return;
  }
  const pre = new Image();
  pre.onload = () => {
    if (tk !== selArtToken) return;
    img.onload = null; img.onerror = null;
    img.src = url;                    // 已在缓存且解码完，同步换图无空窗
    img.classList.add('in');        // 首次进入才有 0.28s 淡入；换人时 opacity 一直是 1
    if (box) box.style.background = '';
  };
  pre.onerror = () => {
    if (tk !== selArtToken) return;
    img.classList.remove('in');
    img.removeAttribute('src');
    const c = CHARS[k];
    if (box && c) box.style.background = 'radial-gradient(circle at 50% 58%, ' + hexA(c.color, .30) + ' 0%, rgba(14,9,26,0) 72%)';
  };
  pre.src = url;
}
/* RANDOM 的可选池 = 选人界面真正能点到的角色（左快捷栏 ∪ 阵营抽屉），再滤掉未解锁的。
   ★ 绝不能用 Object.keys(CHARS)：那里面还有 mahoraga（伏黑惠战死后才由它接手的隐藏角色）
     以及外观专用 key，它们都不在名录里，抽到就等于把隐藏角色提前放出来了。
     乱斗那边用的是显式 BW_KEYS，本来就没这个问题。 */
function selSelectableKeys() {
  const seen = {}, out = [];
  const add = (k) => { if (k !== 'mahoraga' && CHARS[k] && !seen[k]) { seen[k] = 1; out.push(k); } };
  CHAR_RAIL_ORDER.forEach(add);
  CHAR_FACTIONS.forEach(g => g.keys.forEach(add));
  return out.filter(k => !charLockedKey(k));
}
/* RANDOM：只在已解锁角色里抽，尽量不抽到当前这个 */
function selectRandomChar() {
  const pool = selSelectableKeys();
  if (!pool.length) { titleToast('暂无可选角色'); return; }
  let k = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && k === charKey) k = pool[(pool.indexOf(k) + 1) % pool.length];
  selectChar(k);
  titleToast('RANDOM / ' + CHARS[k].name);
}
/* 「？？？」：全屏血色谶语「时 机 未 到」，绝不写进 DIFF、也不改选中态 */
function showOmenFx(parts = ['时', '机', '未', '到']) {
  let fx = document.getElementById('omenFx');
  if (!fx) {
    fx = document.createElement('div');
    fx.id = 'omenFx';
    fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<div class="glow"></div><div class="word"></div>';
    document.body.appendChild(fx);
  }
  const word = fx.querySelector('.word');
  word.textContent = '';
  fx.classList.toggle('long', parts.join('').length > 4);
  for (const part of parts) {
    const glyph = document.createElement('span');
    glyph.textContent = part;
    word.appendChild(glyph);
  }
  clearTimeout(showOmenFx._t);
  fx.classList.remove('show');
  void fx.offsetWidth;               // 强制重排：连点时从头重播动画
  fx.classList.add('show');
  showOmenFx._t = setTimeout(() => fx.classList.remove('show'), 1900);
}
function selectDiffLocked() { showOmenFx(); }

/* ---------- 选人界面：技能说明改为「点技能看详情」 ----------
   默认只列键位 + 技能名的紧凑条，详细说明集中在下方固定详情框里，
   不再一次铺满整个右栏；详情框三种态：引导 / 单条 / 全部（框内滚动）。
   ★ 说明原文仍留在 .sk-d / .sk-passive p 里（只是 CSS 隐藏）：
     renderPanel 换人时会重建 DOM，selSkillSync 按当前态重新取文字，
     所以切角色时展开态与查看的技能都会跟着保留下来。 */
let selSkillMode = 'hint';      // 'hint' | 'one' | 'all'
let selSkillCur = '';           // 'one' 态下正在查看的 slot

function selSkillPick(el) {
  const slot = el && el.getAttribute ? (el.getAttribute('data-slot') || '') : '';
  if (!slot || (selSkillMode === 'one' && selSkillCur === slot)) { selSkillClose(); return; }
  selSkillMode = 'one';
  selSkillCur = slot;
  selSkillSync();
}
function selSkillClose() {
  selSkillMode = 'hint';
  selSkillCur = '';
  selSkillSync();
}
function selSkillToggleAll() {
  selSkillMode = (selSkillMode === 'all') ? 'hint' : 'all';
  if (selSkillMode !== 'all') selSkillCur = '';
  selSkillSync();
}
function selSkillItemOf(el) {
  const kEl = el.querySelector('.sk-k');
  const nEl = el.querySelector('.sk-n') || el.querySelector('h6');
  const dEl = el.querySelector('.sk-d') || el.querySelector('p');
  return {
    key: kEl ? (kEl.classList.contains('sp') ? '空格' : kEl.textContent) : '',
    sp: !!(kEl && kEl.classList.contains('sp')),
    name: nEl ? nEl.textContent : '',
    desc: dEl ? dEl.textContent : '',
    ex: !!el.querySelector('.sk-ex')
  };
}
function selSkillKeyNode(d) {
  const kb = document.createElement('span');
  kb.className = 'sk-k' + (d.sp ? ' sp' : '');
  if (d.sp) { const i = document.createElement('i'); kb.appendChild(i); }
  else kb.textContent = d.key;
  return kb;
}
function selSkillSync() {
  const panel = document.getElementById('skillPanel');
  const box = document.getElementById('skDetail');
  if (!panel || !box) return;
  const all = selSkillMode === 'all', one = selSkillMode === 'one';
  const cards = [].slice.call(panel.querySelectorAll('.sk-card, .sk-passive'));
  for (const el of cards) el.classList.toggle('cur', one && el.getAttribute('data-slot') === selSkillCur);
  const btn = document.getElementById('skAllBtn');
  if (btn) {
    btn.textContent = all ? '收 起 全 部' : '全 部 展 开';
    btn.classList.toggle('on', all);
  }
  const head = box.querySelector('.sk-dt-head');
  const body = box.querySelector('.sk-dt-body');
  const hKey = box.querySelector('.sk-dt-key');
  const hName = box.querySelector('.sk-dt-name');
  const hEx = box.querySelector('.sk-dt-ex');
  const hClose = box.querySelector('.sk-dt-close');
  box.classList.toggle('has', all || one);
  if (head) head.style.display = (all || one) ? '' : 'none';
  if (!body) return;
  body.textContent = '';
  if (all) {
    if (hKey) hKey.style.display = 'none';
    if (hName) hName.textContent = 'ALL SKILLS / 全部技能';
    if (hEx) hEx.style.display = 'none';
    if (hClose) hClose.textContent = '收起全部 ×';
    for (const el of cards) {
      const d = selSkillItemOf(el);
      const item = document.createElement('div'); item.className = 'sk-dt-item';
      const ih = document.createElement('div'); ih.className = 'sk-dt-item-h';
      ih.appendChild(selSkillKeyNode(d));
      const nb = document.createElement('b'); nb.textContent = d.name; ih.appendChild(nb);
      if (d.ex) { const ex = document.createElement('em'); ex.className = 'sk-ex sk-dt-ex'; ex.textContent = '蓄力'; ih.appendChild(ex); }
      item.appendChild(ih);
      const ib = document.createElement('div'); ib.className = 'sk-dt-item-d'; ib.textContent = d.desc;
      item.appendChild(ib);
      body.appendChild(item);
    }
  } else if (one) {
    const cur = cards.filter(function (el) { return el.getAttribute('data-slot') === selSkillCur; })[0];
    if (!cur) { selSkillClose(); return; }
    const d = selSkillItemOf(cur);
    if (hKey) {
      hKey.style.display = '';
      hKey.textContent = '';
      hKey.className = 'sk-k sk-dt-key' + (d.sp ? ' sp' : '');
      if (d.sp) { const i = document.createElement('i'); hKey.appendChild(i); }
      else hKey.textContent = d.key;
    }
    if (hName) hName.textContent = d.name;
    if (hEx) hEx.style.display = d.ex ? '' : 'none';
    if (hClose) hClose.textContent = '点击收起 ×';
    const bd = document.createElement('div'); bd.className = 'sk-dt-text'; bd.textContent = d.desc;
    body.appendChild(bd);
  } else {
    const tip = document.createElement('div'); tip.className = 'sk-dt-tip';
    const t1 = document.createElement('b'); t1.textContent = '技 能 档 案';
    const t0 = document.createElement('i'); t0.textContent = '6 SKILLS · 1 PASSIVE';
    const t2 = document.createElement('span'); t2.textContent = '点击技能查看完整说明';
    tip.appendChild(t1); tip.appendChild(t0); tip.appendChild(t2);
    body.appendChild(tip);
  }
  body.classList.remove('in');
  void body.offsetWidth;          // 强制重排，切换内容时重播淡入
  body.classList.add('in');
}

/* ---------- 选人界面：技能浮层 + 战斗参数 ----------
   数据全部取自 CHARS[key]：技能【名称 / 冷却 / 说明】、passive，以及五项战斗参数。
   cd / charge 在角色数据里以「帧」存储，这里统一按 60 帧 = 1 秒换算后再展示。 */
function selSkFrames(frames) {
  return (Math.round(frames / 6) / 10).toFixed(1) + 's';
}
function selSkCdText(sk) {
  if (!sk) return '';
  const out = [];
  if (sk.cd) out.push('CD ' + selSkFrames(sk.cd));
  if (sk.charge) out.push('蓄力 ' + selSkFrames(sk.charge));
  return out.join(' · ');
}
let selSkPopSlot = '';
function selSkPopHide() {
  selSkPopSlot = '';
  const pop = document.getElementById('skPopup');
  if (pop) pop.classList.remove('on');
  const cards = document.querySelectorAll('#skillPanel .sk-card');
  for (const el of cards) el.classList.remove('cur');
}
function selSkPopToggle(el) {
  const slot = (el && el.getAttribute) ? (el.getAttribute('data-slot') || '') : '';
  const c = CHARS[charKey];
  const pop = document.getElementById('skPopup');
  if (!slot || !c || !pop) return;
  if (selSkPopSlot === slot) { selSkPopHide(); return; }     // 再点一次收起
  const sk = slot === 'passive' ? null : c.skills[slot];
  const kEl = pop.querySelector('.sk-pop-k');
  const nEl = pop.querySelector('.sk-pop-n');
  const cEl = pop.querySelector('.sk-pop-cd');
  const dEl = pop.querySelector('.sk-pop-d');
  const badge = el.querySelector('.sk-k');
  if (kEl) kEl.textContent = slot === 'passive' ? '被' : (badge ? badge.textContent : '');
  if (nEl) nEl.textContent = slot === 'passive' ? 'PASSIVE / 被动' : (sk ? sk.name : '');
  if (cEl) cEl.textContent = slot === 'passive' ? '' : selSkCdText(sk);
  if (dEl) dEl.textContent = slot === 'passive' ? c.passive : (sk ? sk.desc : '');
  selSkPopSlot = slot;
  for (const o of document.querySelectorAll('#skillPanel .sk-card')) o.classList.toggle('cur', o === el);
  pop.classList.add('on');
  /* 贴着被点的那条技能浮出：优先放上方，空间不够就放到下方 */
  const wrap = document.querySelector('#start .sel-wrap');
  if (wrap && wrap.getBoundingClientRect) {
    const wr = wrap.getBoundingClientRect();
    const sc = (wr.width / 960) || 1;
    const r = el.getBoundingClientRect();
    const pw = pop.offsetWidth / sc, ph = pop.offsetHeight / sc;
    let left = (r.left - wr.left) / sc;
    let top = (r.top - wr.top) / sc - ph - 6;
    if (top < 44) top = (r.bottom - wr.top) / sc + 6;
    left = Math.max(186, Math.min(710 - pw, left));   // 只在中间栏内浮，不压到右侧按钮区
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }
}
document.addEventListener('click', function (e) {
  if (!selSkPopSlot) return;
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('#skPopup') || t.closest('#skillPanel')) return;
  selSkPopHide();
});
/* 五项战斗参数：生命上限 / 普攻攻击力 / 移动速度 / 跳跃段数。
   普攻伤害取战斗里 J 键实际使用的 J_DMG[key]，不另行估值。 */
function selParamRow(label, val, pct) {
  const w = pct === 0 ? 0 : Math.max(3, Math.min(100, Math.round(pct)));
  return '<div class="p-row"><span class="bl">' + label + '</span>' +
    '<span class="bt"><i style="width:' + w + '%"></i></span><b>' + val + '</b></div>';
}
/* 选人界面的「普攻攻击」= 局内一拳真正结算的数字（一律以战斗代码为准）：
   虎杖的普攻打的是「迳庭拳」，一次挥拳两段、每段 18（见 tickSlashes）；
   五条悟的普攻吃他自己的 +20% 被动（playerDmgMult → GOJO_DMG_MULT）；
   其余角色就是 J_DMG 本身 —— 鹿紫云的 +25%、秤金次的血线加成、日车的罪证层数
   都是局内条件加成，不写进基础值。 */
function selAtkInfo(k) {
  if (k === 'yuji') return { label: '18×2', num: 36 };
  const base = J_DMG[k] || 24;
  const num = k === 'gojo' ? Math.round(base * GOJO_DMG_MULT) : base;
  return { label: String(num), num: num };
}
const CHAR_OPERATION_DIFFICULTY = {
  gojo: 1, yuji: 0, naoya: 1,
  choso: 2, yuki: 2, geto: 2, todo: 2, ryomen: 2, hakari: 2, yuta: 3, mahoraga: 2, uraume: 2,
  kashimo: 4, jogo: 3, toji: 3, megumi: 3,
  higuruma: 4,
  miwa: 5, mahito: 3,
};
function selParamRows(k) {
  const c = CHARS[k];
  if (!c) return '';
  const atk = selAtkInfo(k);
  return selParamRow('生命上限', c.hp, c.hp / 1500 * 100) +
    selParamRow('普攻攻击', atk.label, atk.num / 40 * 100) +
    selParamRow('移动速度', c.speed, c.speed / 6 * 100) +
    selParamRow('跳跃段数', c.jumps, c.jumps / 4 * 100) +
    selParamRow('操作难度', CHAR_OPERATION_DIFFICULTY[k], CHAR_OPERATION_DIFFICULTY[k] * 20);
}

function renderPanel(k, noAnim) {
  const c = CHARS[k], s = c.skills, f = PANEL[k] || {};
  const nameEl = document.getElementById('selName');
  const tagEl = document.getElementById('selTag');
  if (nameEl) nameEl.textContent = characterDisplayName(k);
  if (tagEl) tagEl.textContent = c.tag;
  const cards = [
    ['q', s.q, f.q],
    ['e', s.e, f.e],
    ['f', s.f, f.f, s.f.charge ? '（蓄力）' : ''],
    ['r', s.r, f.r],
    ['atk', s.atk, f.atk],
    ['blink', s.blink, f.blink],
  ];
  let html = '';
  for (const [slot, sk, txt, extra] of cards) {
    html += '<div class="sk-card" data-slot="' + slot + '" onclick="selSkPopToggle(this)">' +
      (keyLabel(slot) === '空格' ? '<span class="sk-k sp"><i></i></span>' : '<span class="sk-k">' + keyLabel(slot) + '</span>') +
      '<span class="sk-n">' + sk.name + '</span>' + (extra ? '<em class="sk-ex">蓄力</em>' : '') +
      '<span class="sk-d">' + (txt || '') + '</span>' +
    '</div>';
  }
  html += '<div class="sk-passive" data-slot="passive" onclick="selSkPopToggle(this)"><h6>PASSIVE / 被动</h6><p>' + (f.passive || c.passive) + '</p></div>';
  const panel = document.getElementById('skillPanel');
  if (panel) panel.innerHTML = html;
  selSkPopHide();          // 换人后关掉技能浮层，避免残留上一位角色的说明

  /* 编成号（NO.01..）/ 被动摘要 / 五项战斗参数 */
  const noEl = document.getElementById('selNo');
  if (noEl) {
    const no = CHAR_RAIL_ORDER.indexOf(k) + 1;
    noEl.textContent = 'NO.' + (no > 0 ? String(no).padStart(2, '0') : '--');
  }
  const pvEl = document.getElementById('selPassive');
  if (pvEl) {
    pvEl.textContent = '';
    const pb = document.createElement('b');
    pb.textContent = 'PASSIVE';
    pvEl.appendChild(pb);
    pvEl.appendChild(document.createTextNode('　' + (f.passive || c.passive)));
  }
  const prEl = document.getElementById('selParams');
  if (prEl) prEl.innerHTML = selParamRows(k);

  // 人物脚下的角色专属色光晕
  const glow = document.getElementById('selGlow');
  if (glow) {
    glow.style.background = 'radial-gradient(circle at 50% 62%, ' + hexA(c.color, 0.46) +
      ' 0%, ' + hexA(c.color, 0.16) + ' 44%, rgba(0,0,0,0) 72%)';
  }
  /* 立绘下方的阵营 / 未解锁提示，以及战绩卡大图，都跟着换人刷新 */
  const facEl = document.getElementById('selFac');
  if (facEl) {
    let fac = '—';
    for (let gi = 0; gi < CHAR_FACTIONS.length; gi++) {
      if (CHAR_FACTIONS[gi].keys.indexOf(k) >= 0) { fac = CHAR_FACTIONS[gi].name; break; }
    }
    facEl.textContent = fac;
  }
  const lkEl = document.getElementById('selLock');
  if (lkEl) lkEl.textContent = charLockedKey(k) ? '· ' + (COMING_SOON_CHARS[k] || LOCKED_CHARS[k] || '未解锁') : '';
  renderSelArt(k);
  /* 战术终端风改用静态战绩卡，旧的 RIG 待机 / 交叉淡入动画已停用。
     ★ 千万别再调 crossFadeActor()：它会用行内 display:block 把 CSS 里恒 none 的 #selGhost
       亮出来，换人时会闪出一块旧角色残影。换人无空窗全靠 renderSelArt 的预加载。
     noAnim 参数保留只是兼容 selectChar 的调用签名。 */
}

/* ---------- 选人界面：大立绘 + 待机动画 ---------- */
let selT = 0;
const selAnim = { t: 1, ghost: 0 };   // t: 新人滑入进度(0→1)  ghost: 残影不透明度(1→0)
const selPose = {};
function drawSelActor() {
  const cv = document.getElementById('selActor');
  if (!cv || !cv.clientWidth || !cv.clientHeight) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // 滑入：从左侧 -150px 处淡入
  const eIn = 1 - Math.pow(1 - Math.min(1, selAnim.t), 3);
  ctx.save();
  ctx.globalAlpha = eIn;
  ctx.translate((1 - eIn) * -150, 0);
  const key = RIG.CHARS[charKey] ? charKey : 'gojo';
  const gs = RIG.CHARS[key].gameScale || RIG_SCALE;
  const sc0 = ((h * 0.94) / 91) * 0.95;       // 实测素体在 sc=1 时约 91px 高
  // 四臂这类宽体型 / 长刀只长在一边的角色：按实测外框挪正并等比缩，保证不被画布左右裁掉
  const fit = RIG.fitPortrait(key, sc0, gs, w);
  const sc = sc0 * fit.s;
  const ox = fit.dx * sc * gs;
  const cur = selPose[key] || (selPose[key] = RIG.blank());
  const pose = RIG.blend(cur, RIG.poseIdle(key, selT), 0.24);   // 待机：呼吸 + 重心浮动
  // 脚下阴影
  ctx.save();
  const sh = ctx.createRadialGradient(w / 2, h * 0.975, 2, w / 2, h * 0.975, w * 0.30);
  sh.addColorStop(0, 'rgba(0,0,0,.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.975, w * 0.30, h * 0.035, 0, 0, 6.2832);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(w / 2 + ox, h * 0.985);
  ctx.scale(sc * gs, sc * gs);
  RIG.draw(ctx, key, null, pose);
  ctx.restore();
  ctx.restore();          // 收掉滑入用的 save
}
// 切人：旧人物往右滑出并淡掉，新人物从左边滑进来
function crossFadeActor() {
  /* 战绩卡大图模式下短路：#selActor / #selGhost 在 CSS 里恒 display:none，
     这里若继续跑会用行内 display:block 把残影 canvas 亮出来，换人闪一下。 */
  if (document.getElementById('selArt')) return;
  const cv = document.getElementById('selActor');
  const gh = document.getElementById('selGhost');
  if (!cv || !gh || !cv.width || !cv.height) return;
  gh.width = cv.width; gh.height = cv.height;
  const g = gh.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, gh.width, gh.height);
  g.drawImage(cv, 0, 0);
  // 残影：立刻显示，随后由 selLoop 逐帧向右滑出并淡掉
  gh.style.display = 'block';
  gh.style.opacity = '1';
  gh.style.transform = 'translateX(0)';
  selAnim.ghost = 1;
  selAnim.t = 0;                    // 新人物从左边重新滑入
}

/* ---------- 选人界面的城市夜景（一次性绘制） ---------- */
function paintSelBg(target, resScale) {
  const cv = target || document.getElementById('selBg');
  if (!cv || !cv.clientWidth || !cv.clientHeight) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1) * (resScale || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  const stamp=[w,h,dpr,!!renderer.device].join('/');
  if (cv.renderStamp===stamp) return;
  cv.renderStamp=stamp;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  renderer.ui.paint(cv,c=>{
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    // 夜空
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0d0a1e');
    sky.addColorStop(0.42, '#1a1130');
    sky.addColorStop(0.72, '#231438');
    sky.addColorStop(1, '#08060f');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);

    // 月亮 + 光晕
    const mx = w * 0.60, my = h * 0.105, mr = Math.max(14, h * 0.040);
    const halo = c.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 5.2);
    halo.addColorStop(0, 'rgba(255,244,214,.34)');
    halo.addColorStop(0.35, 'rgba(210,190,255,.12)');
    halo.addColorStop(1, 'rgba(120,110,200,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(mx, my, mr * 5.2, 0, 6.2832); c.fill();
    const moon = c.createRadialGradient(mx - mr * .3, my - mr * .35, mr * .2, mx, my, mr);
    moon.addColorStop(0, '#fffdf2');
    moon.addColorStop(1, '#e3d7b6');
    c.fillStyle = moon;
    c.beginPath(); c.arc(mx, my, mr, 0, 6.2832); c.fill();

    // 概率哈希，保证每次画出来的城市一样
    const hsh = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

    // ---- 地平线（人物就站在这条线上） ----
    const horizon = h * 0.77;
    // 地平线后的天光
    const hz = c.createLinearGradient(0, horizon - h * 0.20, 0, horizon);
    hz.addColorStop(0, 'rgba(120,110,210,0)');
    hz.addColorStop(0.6, 'rgba(130,110,220,.16)');
    hz.addColorStop(1, 'rgba(170,150,255,.28)');
    c.fillStyle = hz;
    c.fillRect(0, horizon - h * 0.20, w, h * 0.20);

    // ---- 楼群：全部立在水平线上，只是远近不同 ----
    const layers = [
      { base: horizon + h * 0.005, col: '#1d1738', win: 'rgba(150,190,255,.18)', gap: 52, hMin: .07, hMax: .20 },
      { base: horizon + h * 0.012, col: '#151129', win: 'rgba(255,214,150,.22)', gap: 66, hMin: .09, hMax: .26 },
      { base: horizon + h * 0.020, col: '#0b0916', win: 'rgba(160,210,255,.26)', gap: 84, hMin: .11, hMax: .32 }
    ];
    layers.forEach((L, li) => {
      const baseY = L.base;
      let x = -40;
      let i = 0;
      while (x < w + 40) {
        const bw = L.gap * (0.7 + hsh(i, li + 3) * 0.8);
        const bh = h * (L.hMin + hsh(i, li + 7) * (L.hMax - L.hMin));
        c.fillStyle = L.col;
        c.fillRect(x, baseY - bh, bw, bh);
        if (hsh(i, li + 11) > 0.78) c.fillRect(x + bw * 0.5 - 1, baseY - bh - h * 0.03, 2, h * 0.03);
        c.fillStyle = L.win;
        const cols = Math.max(1, Math.floor(bw / 11));
        const rows = Math.max(1, Math.floor(bh / 13));
        for (let cx2 = 0; cx2 < cols; cx2++) {
          for (let ry = 0; ry < rows; ry++) {
            if (hsh(i * 13 + cx2 * 7 + ry * 3, li + 17) > 0.72) {
              c.fillRect(x + 4 + cx2 * 11, baseY - bh + 6 + ry * 13, 4, 5);
            }
          }
        }
        x += bw + L.gap * 0.28;
        i++;
      }
    });

    // ---- 地面：从地平线往前的广场 ----
    const gnd = c.createLinearGradient(0, horizon, 0, h);
    gnd.addColorStop(0, '#241a3c');
    gnd.addColorStop(0.25, '#181129');
    gnd.addColorStop(1, '#0a0812');
    c.fillStyle = gnd;
    c.fillRect(0, horizon, w, h - horizon);

    // 地平线的一道亮边
    const edge = c.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, 'rgba(150,140,255,0)');
    edge.addColorStop(0.45, 'rgba(170,160,255,.45)');
    edge.addColorStop(0.72, 'rgba(190,170,255,.30)');
    edge.addColorStop(1, 'rgba(150,140,255,0)');
    c.fillStyle = edge;
    c.fillRect(0, horizon - 1.5, w, 3);

    // 地面上的光斑（远处密、近处疏，做出透视）
    for (let i = 0; i < 26; i++) {
      const t2 = hsh(i, 41);                       // 0 = 远处, 1 = 近处
      const gy = horizon + (h - horizon) * (0.08 + t2 * 0.86);
      const gx = hsh(i, 43) * w;
      const rr = (3 + t2 * 26) * (0.6 + hsh(i, 47) * 0.8);
      const gl = c.createRadialGradient(gx, gy, 0, gx, gy, rr);
      const warm = hsh(i, 53) > 0.5;
      gl.addColorStop(0, warm ? 'rgba(255,214,150,.16)' : 'rgba(150,190,255,.16)');
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gl;
      c.beginPath(); c.ellipse(gx, gy, rr, rr * 0.5, 0, 0, 6.2832); c.fill();
    }

    // 地面上的透视网格（很淡，只用来托住画面）
    c.save();
    c.strokeStyle = 'rgba(140,130,230,.10)';
    c.lineWidth = 1;
    for (let i = 1; i <= 6; i++) {
      const t2 = i / 6;
      const yy = horizon + Math.pow(t2, 1.7) * (h - horizon);
      c.beginPath(); c.moveTo(0, yy); c.lineTo(w, yy); c.stroke();
    }
    for (let i = -6; i <= 6; i++) {
      c.beginPath();
      c.moveTo(w / 2 + i * w * 0.055, horizon);
      c.lineTo(w / 2 + i * w * 0.26, h);
      c.stroke();
    }
    c.restore();

    // 底部压暗，保证按钮读得清
    const fog = c.createLinearGradient(0, h * 0.80, 0, h);
    fog.addColorStop(0, 'rgba(8,6,14,0)');
    fog.addColorStop(1, 'rgba(6,5,12,.88)');
    c.fillStyle = fog;
    c.fillRect(0, h * 0.80, w, h * 0.20);

    // 整体压一层冷紫，和游戏夜景统一
    const tint = c.createLinearGradient(0, 0, w, h);
    tint.addColorStop(0, 'rgba(40,60,140,.16)');
    tint.addColorStop(0.5, 'rgba(60,40,120,.06)');
    tint.addColorStop(1, 'rgba(80,30,90,.14)');
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
  });
}
function selLoop() {
  if (getComputedStyle(document.getElementById('selActor')).display==='none') return;
  requestAnimationFrame(selLoop);
  if (state !== 'start') return;
  const el = document.getElementById('start');
  if (!el || el.style.display === 'none') return;
  selT += 1 / 60;
  if (selAnim.t < 1) selAnim.t = Math.min(1, selAnim.t + 1 / 18);
  if (selAnim.ghost > 0) {
    selAnim.ghost = Math.max(0, selAnim.ghost - 1 / 20);
    const gh = document.getElementById('selGhost');
    if (gh) {
      gh.style.opacity = String(selAnim.ghost);
      gh.style.transform = 'translateX(' + ((1 - selAnim.ghost) * 150).toFixed(1) + 'px)';
      if (selAnim.ghost === 0) {
        gh.style.display = 'none';
        const g2 = gh.getContext('2d');
        g2.setTransform(1, 0, 0, 1, 0, 0);
        g2.clearRect(0, 0, gh.width, gh.height);
      }
    }
  }
  drawSelActor();
}

/* ============================================================
   隐藏角色 · 解锁（条件由 toy-unlock.js 管，这里只管判定与界面）
   ------------------------------------------------------------
   ryomen 两面宿傩 —— 关注 UP 主后解锁
   geto   夏油杰   —— 给指定视频一键三连后解锁
   未解锁时：剧情选人、乱斗编成、随机编成都拿不到；
   乱斗「敌方」不受影响（对手照样可以随机到他们）。
   ============================================================ */
// 需要解锁的角色 → 卡片上那行小字
const LOCKED_CHARS = { ryomen: '关注解锁', geto: '三连解锁', naoya: '三连解锁', miwa: '三连解锁', todo: '三连解锁', uraume: '三连解锁', yuki: '三连解锁', choso: '三连解锁' };
// 敬请期待：永久锁定，不参与解锁模块，点击只弹血色大字。
// ★ 单独一张表、绝不塞进 LOCKED_CHARS —— isUnlocked() 对未配置的 key 会回退到宿傩，
//   一旦宿傩解锁，塞进去的角色会被误判为已解锁。
const COMING_SOON_CHARS = {};
function charLockedKey(k) {
  if (COMING_SOON_CHARS[k]) return true;   // 敬请期待：任何情况下都锁定
  // Offline build: every playable character is unlocked by default.
  return false;
}
// 锁形图标（inline SVG，避免依赖字体里的 emoji）
const LOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M7.5 10V7.2a4.5 4.5 0 0 1 9 0V10"/>' +
  '<rect x="4.6" y="10" width="14.8" height="10.4" rx="2.4"/>' +
  '<path d="M12 13.8v3"/></svg>';
// 锁定角标：图标 + 「关注解锁 / 三连解锁」
// 「敬请期待」的角色只显示锁形图标，不挂文字
function lockMask(k) {
  const tip = COMING_SOON_CHARS[k] ? '' : (LOCKED_CHARS[k] || '解锁');
  return '<div class="ck-mask">' + LOCK_ICON +
    (tip ? '<span class="ck-tip">' + tip + '</span>' : '') + '</div>';
}
// 活动按角色键定位，不依赖活动排序。
// 「敬请期待」的角色不弹解锁面板，改弹和「？？？」难度同款的全屏血色大字
function onLockedCharClick(k) {
  if (COMING_SOON_CHARS[k]) { showOmenFx(['敬', '请', '期', '待']); return; }
  if (window.ActivityHub && ActivityHub.openItem(k)) return;
  titleToast((CHARS[k] && CHARS[k].name ? CHARS[k].name : '该角色') + ' 需要解锁后才能使用');
}
// 保留旧名作兼容（toy.js 加载后会覆盖它，所以内部入口一律用 onLockedCharClick）
function openCharUnlock(k) { onLockedCharClick(k); }
// 解锁状态变化后重建两处界面的锁定态（选人界面 / 乱斗编成界面）
function applyCharLock() {
  if(activityTrial&&train())return;
  if (charLockedKey(charKey)) charKey = 'gojo';
  if (document.getElementById('charRow')) { buildCharButtons(); selectChar(charKey); }
  if (document.getElementById('brawlSetup') && brawlSetupVisible()) brawlSetupSync();
}
window.applyCharLock = applyCharLock;
window.applySukunaLock = applyCharLock;   // 旧钩子名保留，toy-unlock.js 两个都认

function warmModels(keys) {
  for (const id of ['mahoraga-reference','rika-closed','rika-open']) {
    if (id!=='mahoraga-reference' && !keys.includes('yuta')) continue;
    const img=document.getElementById(id);
    if(img && !img.hasAttribute('src')) img.src=img.dataset.src;
  }
}
function selectChar(k) {
  if (k==='yuta') warmModels([k]);
  // 该角色未解锁：不切人，直接拉起它的解锁面板
  if (charLockedKey(k)) { onLockedCharClick(k); return; }
  // 重复点已选中的角色：照常刷新面板，但不重播切人的淡出 / 淡入
  const same = (k === charKey);
  const c = CHARS[k];
  if (!c) return;
  renderPanel(k, same);
  charKey = k;
  const cards = document.querySelectorAll('.char-btn, .cd-card');
  for (let index = 0; index < cards.length; index++) {
    const card = cards[index];
    if (card.dataset.c === k) card.classList.add('sel');
    else card.classList.remove('sel');
  }
  document.getElementById('vsLine').textContent = c.tag + '·' + c.name + '　VS　史上最强·两面宿傩';
  applyCharLabels();
}
// ---------- 选人界面：左侧快捷栏 + 按阵营分组的展开抽屉 ----------
// 栏里按「出场优先级」排（宿傩、虎杖靠前）；抽屉里按阵营分组 —— 两边顺序可以不一致。
// ★ 东堂葵（敬请期待 / 还没做完）压到两个列表的最末尾；抽屉里仍留在「高专」组、排该组最后。
const CHAR_RAIL_ORDER = ['gojo', 'ryomen', 'yuji', 'megumi', 'yuta', 'miwa', 'todo', 'higuruma', 'hakari', 'uraume', 'kashimo', 'naoya', 'toji', 'geto', 'jogo', 'mahito', 'yuki', 'choso'];
const CHAR_FACTIONS = [
  { name: '高专',   keys: ['gojo', 'yuji', 'yuta', 'miwa', 'hakari', 'megumi', 'todo'] },
  { name: '咒术师', keys: ['higuruma', 'kashimo', 'naoya', 'yuki', 'choso'] },
  { name: '诅咒师', keys: ['ryomen', 'toji', 'geto', 'uraume'] },
  { name: '咒灵',   keys: ['jogo', 'mahito'] },
];
const CHAR_SLOT_COLS = 5;    // 抽屉里每行的角色位（固定 5 个，别改小数，靠 grid 均分）
const CHAR_SLOT_ROWS = 2;    // 每个阵营预留两行 → 上限 10 位
let charDrawerOpen = false;
// 一张角色卡的内部结构（栏里和抽屉里共用，只有外层尺寸不同）
function charCardInner(k, drawer) {
  const locked = charLockedKey(k);
  return (drawer ? '<canvas class="char-portrait" width="132" height="164"></canvas>' :
    '<img class="char-art" loading="lazy" src="' + selKardUrl(k).replace('kard/','kard/thumb/') + '" alt="">') +
    (locked ? lockMask(k) : '') +
    (window.Dec24 ? Dec24.mark(k) : '') +
    '<div class="char-name">' + characterDisplayName(k) + '</div>';
}
function buildCharButtons() {
  const roster = document.querySelector('#start .sel-roster');
  if (roster) roster.dataset.unitCount = CHAR_RAIL_ORDER.length;
  // ① 左侧快捷栏：保留滚动，玩家想慢慢翻也行
  const row = document.getElementById('charRow');
  if (row) {
    row.innerHTML = '';
    for (const k of CHAR_RAIL_ORDER) {
      if (!CHARS[k]) continue;
      const locked = charLockedKey(k);
      const b = document.createElement('div');
      b.className = 'char-btn' + (k === charKey && !locked ? ' sel' : '') + (locked ? ' locked' : '');
      b.dataset.c = k;
      b.innerHTML = charCardInner(k);
      b.onclick = () => selectChar(k);
      row.appendChild(b);

    }
  }
  // ② 抽屉：按阵营分组，一行一组
  const box = document.getElementById('charGroups');
  if (box) {
    let n = 0;
    box.innerHTML = '';
    for (const g of CHAR_FACTIONS) {
      const wrap = document.createElement('div');
      wrap.className = 'cd-group';
      // 一行 5 个位置、每个阵营预留两行：格数是固定的，人少时空位只是留白，不加占位方块
      wrap.innerHTML = '<div class="cd-glabel">' + g.name +
        '<i>' + g.keys.length + ' / ' + (CHAR_SLOT_COLS * CHAR_SLOT_ROWS) + ' 位</i><em></em></div>' +
        '<div class="cd-grid"></div>';
      const rowEl = wrap.querySelector('.cd-grid');
      for (const k of g.keys) {
        if (!CHARS[k]) continue;
        const locked = charLockedKey(k);
        const c = document.createElement('div');
        c.className = 'cd-card' + (k === charKey && !locked ? ' sel' : '') + (locked ? ' locked' : '');
        c.dataset.c = k;
        c.innerHTML = charCardInner(k,true);
        // 先收抽屉再选人：角色没解锁时会弹解锁面板，别让抽屉压在它上面
        c.onclick = () => { closeCharDrawer(); selectChar(k); };
        rowEl.appendChild(c);
        if (charDrawerOpen) drawCharPortrait(c.querySelector('canvas'), k, equippedSkin(k));
        n++;
      }
      box.appendChild(wrap);
    }
    const sub = document.getElementById('charSub');
    if (sub) sub.textContent = '全部 ' + n + ' 位 · ' + CHAR_FACTIONS.length + ' 个阵营';
  }
}
function toggleCharDrawer() { charDrawerOpen ? closeCharDrawer() : openCharDrawer(); }
function openCharDrawer() {
  charDrawerOpen = true;
  for (const card of document.querySelectorAll('#charGroups .cd-card')) {
    const canvas=card.querySelector('canvas'), k=card.dataset.c;
    if (canvas && !canvas.dataset.painted) {
      drawCharPortrait(canvas,k,equippedSkin(k));
      canvas.dataset.painted='1';
    }
  }
  const d = document.getElementById('charDrawer');
  const m = document.getElementById('charMask');
  const t = document.getElementById('charTab');
  if (d) d.classList.add('open');
  if (m) m.classList.add('open');
  if (t) { t.classList.add('open'); t.innerHTML = '<span>收</span><span>起</span><b>‹</b>'; }
}
function closeCharDrawer() {
  charDrawerOpen = false;
  const d = document.getElementById('charDrawer');
  const m = document.getElementById('charMask');
  const t = document.getElementById('charTab');
  if (d) d.classList.remove('open');
  if (m) m.classList.remove('open');
  if (t) { t.classList.remove('open'); t.innerHTML = '<span>展</span><span>开</span><b>›</b>'; }
}

// 交流群群号：点一下复制到剪贴板
// （网页里直接点号码是加不了群的，腾讯那个加群链接需要群 key，所以复制是最实用的做法）
(function () {
  const el = document.getElementById('qqNum');
  if (!el) return;
  const QQ = '1131650353';
  let timer = null;
  function copied() {
    el.textContent = '已复制 ✓';
    el.classList.add('copied');
    clearTimeout(timer);
    timer = setTimeout(() => { el.textContent = QQ; el.classList.remove('copied'); }, 1100);
  }
  function fallback() {
    const ta = document.createElement('textarea');
    ta.value = QQ; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); copied(); } catch (e) {}
    document.body.removeChild(ta);
  }
  el.onclick = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(QQ).then(copied, fallback);
    } else fallback();
  };
})();
