function netMyNick() {
  try { return netFixText((window.ToyRank && window.ToyRank._nick && window.ToyRank._nick()) || ''); } catch (e) { return ''; }
}
/* B站接口偶尔把 UTF-8 字节按 Latin-1 吐回来，中文就成了 «Ìhéh» 这种乱码。
   这里按 UTF-8 重新解一次；解不出来就原样返回，绝不吞掉内容。 */
function netFixText(s) {
  s = String(s == null ? '' : s);
  if (!s || !/[\u0080-\u00ff]/.test(s)) return s;
  try {
    const bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i) & 0xff;
    const out = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return out || s;
  } catch (e) { return s; }
}

// Offline mode shared hooks. Local 2P does not open sockets.
const NET = {on:false, logs:[]};
const NET_ACTS = [];


function p1Act(act) {
  if (!act||duelFilm) return;
  if (act === 'trainReset') { trainResetFromInput(); return; }
  if (gojo.hp <= 0 || naoyaRushCaught(gojo) || naoyaRushLocked(gojo)) return;
  // 虎杖领域 · 音游判定：这一下如果是「瞬移键」，就当打一拍；别的按键一律作废
  if (clashActive()) { if (act === 'blink') clashTap(); return; }
  if (brawlVoidLocked(gojo)) { useSkill(act); return; }
  if (yrCounterAllowed(gojo, act)) { useSkill(act); return; }
  if (yrActive()) { if (act === 'blink') yrJudgeFor('A'); return; }
  const spearFree = act === 'r' && gojo.key === 'toji' && brawl() && BRAWL.phase === 'fight';
  if (brawl() && brawlPlayerLocked() && !spearFree) return;
  if (gojo.ryoHeld > 0) return;
  if (act === 'jump') tryJump();
  else if (act === 'blink' || act === 'q' || act === 'e' || act === 'f' || act === 'r' || act === 'atk') useSkill(act);
}
