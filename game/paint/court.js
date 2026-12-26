const COURT_GOLD = '#e8c46a';
function courtInner(d) {
  const t = d.t, dur = d.dur || (COURT_INTRO + COURT_DUR);
  const intro = d.intro || 0;
  // 渐入：整座法庭从黑暗里「涨」出来（前 intro 帧），而不是啪一下切景
  const fadeIn = intro > 0 ? Math.min(1, Math.pow(t / intro, 0.75)) : Math.min(1, t / 20);
  const fadeOut = t > dur - 30 ? Math.max(0, (dur - t) / 30) : 1;
  const a = fadeIn * fadeOut;
  if (a <= 0.01) return;
  const cx = W / 2;
  ctx.save();
  ctx.globalAlpha = a;
  // ① 昏暗的木质法庭
  const bg = ctx.createLinearGradient(0, 0, 0, GROUND + 40);
  bg.addColorStop(0, '#0c0805'); bg.addColorStop(0.5, '#241708'); bg.addColorStop(1, '#3c2712');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, GROUND + 46);
  ctx.strokeStyle = 'rgba(140,100,52,.22)'; ctx.lineWidth = 1.3;
  for (let x = 26; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, GROUND - 60); ctx.stroke(); }
  for (let y = 56; y < GROUND - 60; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // 后墙中央的金匾
  ctx.fillStyle = 'rgba(20,12,4,.72)';
  ctx.fillRect(cx - 74, 46, 148, 54);
  ctx.strokeStyle = hexA(COURT_GOLD, .6); ctx.lineWidth = 2;
  ctx.strokeRect(cx - 74, 46, 148, 54);
  ctx.fillStyle = COURT_GOLD; ctx.font = 'bold 30px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('正 義', cx, 74);
  // 两侧立柱
  for (const sd of [-1, 1]) {
    const px = cx + sd * 400;
    ctx.fillStyle = 'rgba(30,19,8,.85)';
    ctx.fillRect(px - 34, 24, 68, GROUND - 20);
    ctx.strokeStyle = 'rgba(160,116,60,.4)'; ctx.lineWidth = 2;
    ctx.strokeRect(px - 34, 24, 68, GROUND - 20);
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(px - 34, 60 + k * 100); ctx.lineTo(px + 34, 60 + k * 100); ctx.stroke(); }
  }
  ctx.restore();

  // ② 辩护席（左）与被告席（右）
  drawCourtDesk(150, '辩 护 席', '#ffd76a', a);
  drawCourtDesk(W - 150, '被 告 席', '#ff9a6a', a);
  // 被告席上方悬着的断头台阴影
  ctx.save();
  ctx.globalAlpha = a * 0.45;
  ctx.fillStyle = '#000';
  ctx.fillRect(W - 150 - 3, GROUND - 336, 6, 36);
  ctx.beginPath();
  ctx.moveTo(W - 150 - 56, GROUND - 300);
  ctx.lineTo(W - 150 + 56, GROUND - 300);
  ctx.lineTo(W - 150 + 26, GROUND - 234);
  ctx.lineTo(W - 150 - 26, GROUND - 234);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // ③ 审判者（天平式神）
  drawJudgeman(cx, GROUND - 96, d, a);

  // ④ 中央审判席长桌（盖住审判者下半身）
  ctx.save();
  ctx.globalAlpha = a;
  const bx = cx - 176, by = GROUND - 92, bw = 352, bh = 92;
  const wood = ctx.createLinearGradient(0, by, 0, by + bh);
  wood.addColorStop(0, '#4a2f16'); wood.addColorStop(1, '#1c1106');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(bx - 12, by); ctx.lineTo(bx + bw + 12, by);
  ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = hexA(COURT_GOLD, .65); ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(bx - 12, by); ctx.lineTo(bx + bw + 12, by); ctx.stroke();
  ctx.fillStyle = COURT_GOLD; ctx.font = 'bold 17px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('审 判 席', cx, by + 30);
  ctx.restore();

  // ⑤ 领域名
  ctx.save();
  ctx.globalAlpha = a * 0.8;
  ctx.fillStyle = COURT_GOLD; ctx.font = 'bold 19px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('诛 伏 赐 死', cx, 132);
  ctx.restore();

  // 渐入收尾：从四周收拢的黑暗 + 旋转的暗金棱线，把整座法庭「拉」到眼前
  if (intro > 0 && t <= intro) {
    const ik = 1 - t / intro;                      // 1 → 0
    ctx.save();
    const vg = ctx.createRadialGradient(cx, 300, 120, cx, 300, 640);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.96)');
    ctx.globalAlpha = ik * 0.9;
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = ik * 0.5;
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a0 = i * (Math.PI * 2 / 14) + frame * 0.03;
      const r0 = 120 + 470 * ik;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * r0, 300 + Math.sin(a0) * r0 * 0.6);
      ctx.lineTo(cx + Math.cos(a0) * (r0 - 96), 300 + Math.sin(a0) * (r0 - 96) * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }
}
// 法庭两侧的长桌（辩护席 / 被告席）
// 诛伏赐死：从日车身上展开的法庭
function drawCourt(d) {
  const o = d.owner || gojo;
  domainReveal(d, o.x, o.y - o.h * 0.5, function () { courtInner(d); });
}

function drawCourtDesk(cx, label, colr, a) {
  ctx.save();
  ctx.globalAlpha = a;
  const w = 190, h = 74, x = cx - w / 2, y = GROUND - h;
  const wood = ctx.createLinearGradient(0, y, 0, y + h);
  wood.addColorStop(0, '#422a13'); wood.addColorStop(1, '#180f05');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(x - 12, y); ctx.lineTo(x + w + 12, y);
  ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = hexA(colr, .55); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + w + 12, y); ctx.stroke();
  ctx.fillStyle = 'rgba(10,6,2,.75)';
  ctx.fillRect(cx - 52, y + 16, 104, 26);
  ctx.strokeStyle = hexA(colr, .8); ctx.lineWidth = 1.4;
  ctx.strokeRect(cx - 52, y + 16, 104, 26);
  ctx.fillStyle = colr; ctx.font = 'bold 15px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, y + 30);
  ctx.restore();
}
// 审判者：形似天平的式神（女性化面具 + 缝合的双眼）；死刑宣判时睁眼流血泪
function drawJudgeman(cx, baseY, d, a) {
  const tier = d.tier || 0;
  // 时刻取法庭自己的时钟（域对象的 t 在展开定格时会多跑一截），
  // 这样天平、法槌、宣判横幅才对得上
  const cobj = (typeof court !== 'undefined' && court) ? court : null;
  const ctJ = (cobj ? cobj.t : d.t) - (cobj ? (cobj.intro || 0) : (d.intro || COURT_INTRO));
  const bang = ctJ >= COURT_BANG;
  const guilty = tier >= 10;                       // 10 / 20 / 50 层才算有罪
  // 开庭期间天平一直在左右晃（约 5 个来回），法槌落下才定
  const SWAY_A = 0.058, SWAY_F = 0.155;
  let tilt;
  if (!bang) {
    tilt = Math.sin(ctJ * SWAY_F) * SWAY_A;
  } else {
    const k2 = Math.min(1, (ctJ - COURT_BANG) / 28);
    const e2 = 1 - Math.pow(1 - k2, 3);
    const atBang = Math.sin(COURT_BANG * SWAY_F) * SWAY_A;
    if (guilty) {
      tilt = atBang * (1 - e2) + 0.17 * e2;                        // 有罪：缓缓倒向一边
    } else {
      tilt = atBang * (1 - e2) + Math.sin(ctJ * SWAY_F) * SWAY_A * 0.16 * e2;   // 无罪：不倒，只余一点轻晃
    }
  }
  const headY = 176, pivotY = 246, armLen = 150;
  ctx.save();
  ctx.globalAlpha = a;
  // ① 深色法袍身躯（从横梁展开到审判席之后）
  ctx.fillStyle = '#0d0a09';
  ctx.beginPath();
  ctx.moveTo(cx - 34, headY + 26);
  ctx.quadraticCurveTo(cx - 96, pivotY + 40, cx - 116, baseY + 96);
  ctx.lineTo(cx + 116, baseY + 96);
  ctx.quadraticCurveTo(cx + 96, pivotY + 40, cx + 34, headY + 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,196,106,.32)'; ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 22, headY + 42);
    ctx.quadraticCurveTo(cx + i * 40, pivotY + 60, cx + i * 52, baseY + 92);
    ctx.stroke();
  }
  // ② 天平横梁（宣判后倾倒）
  const ex0 = cx - Math.cos(tilt) * armLen, ey0 = pivotY - Math.sin(tilt) * armLen;
  const ex1 = cx + Math.cos(tilt) * armLen, ey1 = pivotY + Math.sin(tilt) * armLen;
  ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ex0, ey0); ctx.lineTo(ex1, ey1); ctx.stroke();
  ctx.strokeStyle = hexA(COURT_GOLD, .85); ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(ex0, ey0); ctx.lineTo(ex1, ey1); ctx.stroke();
  // ③ 两侧秤盘（链条 + 浅盘）
  for (const pair of [[ex0, ey0], [ex1, ey1]]) {
    const ex = pair[0], ey = pair[1];
    ctx.strokeStyle = hexA(COURT_GOLD, .6); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - 16, ey + 74); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + 16, ey + 74); ctx.stroke();
    ctx.fillStyle = '#1a1410';
    ctx.beginPath(); ctx.ellipse(ex, ey + 78, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(COURT_GOLD, .8); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(ex, ey + 78, 26, 8, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // ④ 中央立柱
  ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(cx, headY + 28); ctx.lineTo(cx, pivotY + 4); ctx.stroke();
  ctx.strokeStyle = hexA(COURT_GOLD, .8); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, headY + 28); ctx.lineTo(cx, pivotY + 4); ctx.stroke();
  // ⑤ 女性化面具
  ctx.fillStyle = '#e9e2d2';
  ctx.beginPath(); ctx.ellipse(cx, headY, 26, 33, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(cx, headY, 26, 33, 0, 0, Math.PI * 2); ctx.stroke();
  const eyeY = headY - 3, eyeDX = 10;
  ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 1.6;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + sd * eyeDX, eyeY, 5.4, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  // 缝合的线（横过双眼的几针）
  ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 1.3;
  for (const sd of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const sx = cx + sd * eyeDX + k * 3.6;
      ctx.beginPath(); ctx.moveTo(sx, eyeY - 5); ctx.lineTo(sx, eyeY + 5); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx + sd * eyeDX - 6.4, eyeY); ctx.lineTo(cx + sd * eyeDX + 6.4, eyeY); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(60,44,32,.75)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx - 6, headY + 15); ctx.lineTo(cx + 6, headY + 15); ctx.stroke();
  // ⑥ 死刑：强行睁眼 + 血泪
  if (bang && tier >= 50) {
    for (const sd of [-1, 1]) {
      ctx.fillStyle = '#c01020';
      ctx.beginPath(); ctx.arc(cx + sd * eyeDX, eyeY, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(190,16,32,.9)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx + sd * eyeDX, eyeY + 3); ctx.lineTo(cx + sd * eyeDX - sd * 1.6, eyeY + 30); ctx.stroke();
      ctx.fillStyle = 'rgba(190,16,32,.85)';
      ctx.beginPath(); ctx.arc(cx + sd * eyeDX - sd * 1.6, eyeY + 32, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
// 宣判结果横幅（画在 UI 之上）
function drawCourtForeground() {
  const c = court;
  const ct = c ? c.t - (c.intro || 0) : 0;          // 相对「开庭完毕」的时刻
  if (!c || ct < COURT_BANG) return;
  const k = Math.min(1, (ct - COURT_BANG) / 14) * (ct > COURT_DUR - 24 ? Math.max(0, (COURT_DUR - ct) / 24) : 1);
  const tier = c.tier;
  let main, sub, colr;
  if (tier >= (brawl() ? BRAWL_CRIME_MAX : CRIME_MAX)) { main = '死　刑'; sub = '解放处刑人之剑　·　封印术式与反转术式（15 秒）'; colr = '#ff5a5a'; }
  else if (tier >= 20) { main = '有　罪'; sub = '封禁反转术式　·　攻击力 -50%（30 秒）'; colr = '#8aff8a'; }
  else if (tier >= 10) { main = '有　罪'; sub = '攻击力 -50%（30 秒）'; colr = '#ffd76a'; }
  else                 { main = '证据不足'; sub = '罪证不满十层 —— 不予量刑（罪证已清空）'; colr = '#9ab8ff'; }
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cy = 292;
  ctx.fillStyle = 'rgba(6,4,10,.6)';
  ctx.fillRect(0, cy - 62, W, 132);
  ctx.strokeStyle = hexA(colr, .7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, cy - 62); ctx.lineTo(W, cy - 62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, cy + 70); ctx.lineTo(W, cy + 70); ctx.stroke();
  ctx.font = 'bold 56px "Microsoft YaHei"';
  ctx.fillStyle = colr;
  ctx.shadowColor = colr; ctx.shadowBlur = 22;
  ctx.fillText(main, W / 2, cy - 14);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 17px "Microsoft YaHei"';
  ctx.fillStyle = '#f0e6cc';
  ctx.fillText(sub, W / 2, cy + 42);
  ctx.restore();
}
