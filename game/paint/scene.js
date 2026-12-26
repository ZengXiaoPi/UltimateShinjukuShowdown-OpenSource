let lastPurityFrame=null,purityWorldFrame=null,capturePurityWorld=false;
function battleFilmOn(){
  return !!(state==='draw'||TRAIN_RESTART_PENDING==='draw'||state==='play'&&(duelFilm||mahoCine)||
    state==='win'&&B&&(B.filmFinish||B.eightEnd||B.yutaEnd||B.jogoWin)||
    state==='lose'&&A&&(A.jogoEnd||A.summonCut||A.cutEnd));
}
let filmControlsHidden=false;
function syncFilmControls(hidden){
  if(filmControlsHidden===hidden)return;
  filmControlsHidden=hidden;
  document.documentElement.classList.toggle('battle-film',hidden);
  if(hidden){TRAIN_BTNS.length=0;HY_TRAIN_BTNS.length=0;}
}
// 即时重绘（切换画质、暂停、跳转）需要反映两次 tick 之间的操作。
function render(countdown,view) {
  if (document.hidden) return;
  const snapshot=view || battleSnapshots.capture();
  renderer.submit(countdown ? Object.freeze({...snapshot,countdown}) : snapshot,paintSnapshot);
}
function paintGame() {
  syncFilmControls(battleFilmOn());
  // 跳帧回放和预览跳转只衔接本局同一次炮击的世界层。
  const entry=duelFilm && duelFilm.id==='yuta' && duelFilm.beam && duelFilm.beam.t>1 &&
    lastPurityFrame===duelFilm.beam.startFrame ? purityWorldFrame : null;
  if (!duelFilm) lastPurityFrame=null;
  capturePurityWorld=false;
  if (!battleEntitiesReady()) {
    while (ctxDepth > 0) renderer.fallback.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    return;
  }
  syncBattleClock();
  // ★ 上一帧若因异常漏掉了 restore()，裁剪区 / 透明度 / 混合模式会一直留到现在 ——
  //   这里先按计数把它补回去（正常帧一次都不会执行）。
  while (ctxDepth > 0) renderer.fallback.restore();          // restore() 自己会减 ctxDepth，别在这里再减一次
  // ★ 擦屏由 render 自己兜底，绝不能指望「背景层 / 领域层顺带把屏擦了」。
  //   领域完全展开时背景会被跳过，整屏只靠它那张不透明贴图来擦；贴图一旦没画出来
  //   （低端机烘焙失败、尺寸被系统拒绝），从那一帧起画面就再也没被擦过 ——
  //   空的「信息洪流」逐帧叠成一片白、乳白烟环一圈圈转出错位重影、连 UI 文字都糊成好几层。
  //   clearRect 是这里唯一不会失败的一步（1920×1080 约 0.05ms）。
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); // 逻辑坐标 → 2倍物理像素
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;                 // 阴影模糊是这里最贵的状态：漏一档，后面每一次描边都要多算一遍
  ctx.shadowColor = 'transparent';
  if(state==='draw'||TRAIN_RESTART_PENDING==='draw'){ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);return;}
  if(state==='play'&&duelFilm&&duelFilm.id==='yuki'){drawDuelFilm(duelFilm);return;}
  const projection=state==='win'?B.projectionEnd:duelFilm&&duelFilm.id==='naoya'?duelFilm:null;
  if(projection){drawDuelFilm(projection);return;}
  const severed=state==='lose'?A.cutEnd:duelFilm&&(duelFilm.id==='gojoCut'||duelFilm.id==='netCut')?duelFilm:null;
  if(severed){drawDuelFilm(severed);return;}
  const farewell=state==='lose'?A.jogoEnd:state==='win'?B.jogoWin:duelFilm&&duelFilm.id==='jogo'?duelFilm:null;
  if(farewell){
    if(farewell.t<28)renderBattleScene();
    drawDuelFilm(farewell);return;
  }
  renderBattleScene();
  if(duelFilm&&entry&&(!entry.handle || (ctx.device && !entry.dead))&&duelFilm.t<12){
    const k=duelFilm.t/12;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1-k*k*(3-2*k);
    ctx.drawImage(entry,0,0,cv.width,cv.height);ctx.restore();
  }
}
function renderBattleScene(){
  const cinematic=battleFilmOn(),showHUD=!cinematic&&!replayClean;
  // 纯爱炮即将触发处决时，过渡底片只取世界层，不能带上前一帧的血条和按钮。
  const purity=!cinematic&&state==='play'&&A.key==='yuta'&&B.abyss&&B.phase===2&&!B.spaceSlashUsed&&B.hp<=B.maxHp*.01+16&&beamOf(A,'purity');
  capturePurityWorld=!!purity;
  const activeFilm=duelFilm&&state==='play'&&duelFilm.id!=='jogo'?duelFilm:state==='win'&&B?(B.eightEnd||B.yutaEnd||B.gojoEnd||B.miwaEnd||null):null;
  const shotKeys=activeFilm&&(activeFilm.id==='yuta'?yutaShotKeys:activeFilm.id==='gojo'?gojoShotKeys:null);
  const reunion=shotKeys?Object.assign({},activeFilm,{clock:activeFilm.t,t:duelShotFrame(activeFilm.t,shotKeys)}):activeFilm;
  const riposte=reunion&&reunion.id==='miwa';
  const absorb=reunion&&reunion.id==='kashimo';
  const verdict=reunion&&reunion.id==='higuruma';
  const rush=reunion&&reunion.id==='yuji'?eightPose(reunion):null;
  const fake=reunion&&reunion.id==='ryomen';
  const ambush=reunion&&reunion.id==='yuta';
  const filmT=reunion?reunion.t:0;
  if(reunion&&!absorb&&!verdict&&!rush&&!fake&&!ambush&&filmT<(riposte?38:24)){
    ctx.save();ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
    if(filmT<10){ctx.globalAlpha=1-filmT/10;ctx.strokeStyle='#fff3f1';ctx.lineWidth=3-.25*filmT;ctx.beginPath();ctx.moveTo(0,H*.59);ctx.lineTo(W,H*.41);ctx.stroke();}
    if(riposte&&filmT>=6){
      const k=clamp((filmT-6)/8,0,1),x=480,y=H/2;
      ctx.globalAlpha=clamp((35-filmT)/16,0,1);
      ctx.strokeStyle='#ff3a53';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,H*.59);ctx.lineTo(W,H*.41);ctx.stroke();
      ctx.strokeStyle='#baf6ff';ctx.lineWidth=2+5*(1-k);ctx.beginPath();ctx.moveTo(x-345*reunion.side,y+279);ctx.lineTo(x+(k*690-345)*reunion.side,y+279-k*558);ctx.stroke();
      if(k>.5){ctx.fillStyle='#efffff';ctx.globalAlpha=Math.max(0,1-(filmT-11)/7);ctx.fillRect(0,0,W,H);}
    }
    ctx.restore();return;
  }
  const inShot=!!reunion;
  if(mahoCine&&mahoCine.intercept){drawSummonIntercept(mahoCine);return;}
  if(state==='lose'&&A&&A.summonCut){ctx.fillStyle='#070408';ctx.fillRect(0,0,W,H);return;}
  const clashScene = clash ? drawClashScene(clash) : null;
  const todoCamera = todoActiveDuel();
  const todoStageAlpha = todoCamera ? clamp(((todoCamera.end == null ? todoCamera.start + TODO_DUEL_FRAMES : todoCamera.end) - frame) / 20, 0, 1) : 0;
  const camera = todoCamera
    ? { x: todoCamera.center, y: todoCamera.ground - 42, start: todoCamera.start, end: todoCamera.end == null ? frame + 22 : todoCamera.end }
    : naoyaCamera;
  const pierceA = A && A.naoyaPierceCamera, pierceB = B && B.naoyaPierceCamera;
  const pierce = pierceB && (!pierceA || pierceB.frame > pierceA.frame) ? pierceB : pierceA;
  const pierceAge = pierce ? frame - pierce.frame : Infinity;
  const blend = camera ? clamp(Math.min((frame-camera.start)/22,(camera.end-frame)/22),0,1) : 0;
  const ease = blend * blend * (3-2*blend);
  const rushKick = naoyaRushCameraKick();
  const reducedWorld=ctx.device && !cinematic && Q_AUTO.level>=4;
  if (reducedWorld) ctx.device.worldScale=Q_AUTO.level===4?.8:.65;
  ctx.save();
  const renderShake = shake * (1 - .76 * ease);
  if (!clashScene && !ease && renderShake > 0.5) ctx.translate(rand(-renderShake, renderShake), rand(-renderShake, renderShake));
  if (!clashScene && !ease && rushKick) ctx.translate(rushKick, 0);
  ctx.save();
  if (reducedWorld) {
    const d=ctx.device;
    const w=Math.round(cv.width*d.worldScale),h=Math.round(cv.height*d.worldScale);
    const t=d.resources.texture('world',w,h,true);
    d.stack.push(d.target);
    d.bind(t);
    d.clear();
  }
  let skyStorm=sukuna && Kamutoke.active(sukuna);
  let stormView=null;
  if(absorb&&skyStorm){
    const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
    const push=smooth((filmT-5)/69)*(1-smooth((filmT-174)/44));
    const up=smooth((filmT-193)/40)*(1-smooth((filmT-244)/38));
    const base=skyStorm.zoom,near=2.48+.49*smooth((filmT-76)/90),high=1.76;
    const z=base*(1-push-up)+near*push+high*up;
    const tx=clamp(W/2-(A.x+(B.x-A.x)*.035)*near,W-(W+skyStorm.extra)*near,skyStorm.extra*near);
    const dx=(W/2)*(1-base)*(1-push-up)+tx*push+(W/2-B.x*high)*up;
    const dy=GROUND*(1-base)*(1-push-up)+(H*.55-(A.y-38)*near)*push+(H*.45-(B.y-52)*high)*up;
    stormView={dx,dy,z};ctx.translate(dx,dy);ctx.scale(z,z);
    // 只推进落雷的画面余效，不触发下一帧雷暴逻辑。
    const age=Math.floor(filmT*.44);
    skyStorm=Object.assign({},skyStorm,{t:skyStorm.t+age,flash:Math.max(0,skyStorm.flash-age),bolts:age<42?skyStorm.bolts:[]});
  }else if(inShot){
    const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
    if(ambush){
      const pan=smooth((filmT-36)/40),back=.45*smooth((filmT-207)/46),push=smooth((reunion.clock-124)/24);
      const age=reunion.clock-DUEL_FILMS.yuta.impact,drive=smooth((age+6)/6)*(1-smooth((age-8)/27));
      const kick=age<0?0:Math.exp(-age/6);
      const zoom=1.38*smooth((filmT-4)/26)+.46*pan+.45*push+.52*drive;
      const z=1+zoom*(1-back);
      const cx=(reunion.rx+reunion.side*38)*(1-pan)+(reunion.bx+reunion.side*(12+23*push-26*drive))*pan;
      const cy=GROUND-83+28*pan+12*back+6*drive;
      const q=(1-back)*Math.min(1,zoom/1.38),full=1+Math.max(1.38,zoom);
      ctx.translate(q*clamp(W/2-cx*full-reunion.side*15*kick*Math.cos(age*1.47),W*(1-full),0),q*clamp(H*.53-cy*full+6*kick*Math.sin(age*2),H*(1-full),0));ctx.scale(z,z);
    }else if(fake){
      const focus=smooth((filmT-16)/26),back=smooth((filmT-119)/29);
      const z=1+(.58*smooth(filmT/16)+1.89*focus)*(1-back);
      const cx=reunion.from+(reunion.to-reunion.from)*focus;
      ctx.translate(clamp(W/2-cx*z,W*(1-z),0),clamp(H*.54-(B.y-56)*z,H*(1-z),0));ctx.scale(z,z);
    }else if(rush){
      const close=smooth(filmT/23),wide=smooth((filmT-99)/21)-smooth((filmT-151)/21),finish=smooth((filmT-184)/40);
      const split=smooth((filmT-171)/13)*(1-smooth((filmT-195)/23));
      const z=1+close*(1.46-.95*wide+.32*smooth((filmT-157)/14)+.55*finish-.82*split);
      const j=(rush.last?15:6)*Math.max(0,1-rush.age/7);
      const cx=(rush.ax+rush.bx)*.5+reunion.side*(16*finish+37*split),cy=GROUND-55-rush.lift*.57+14*finish-33*split;
      ctx.translate(clamp(W/2-cx*z,W*(1-z),0)+j*Math.sin(filmT*2.1),clamp(H*.55-cy*z,H*(1-z),0)+j*Math.cos(filmT*2.43));ctx.scale(z,z);
    }else if(verdict){
      const push=smooth(filmT/53),pull=smooth((filmT-77)/55),bench=smooth((filmT-133)/48),back=smooth((filmT-203)/65);
      const z=1+push*(1-back)*(1.68-.51*pull+.52*bench);
      const focus=(B.x-46)*(1-pull)+W/2*(pull-bench)+(A.x+40)*bench;
      const fy=GROUND-57-45*(pull-bench);
      ctx.translate(clamp(W/2-z*focus,W*(1-z),0),clamp(H*.56-z*fy,H*(1-z),0));ctx.scale(z,z);
    }else if(riposte){
      const ask=smooth((filmT-58)/48),reply=smooth((filmT-128)/48),stand=smooth((filmT-210)/76);
      const finish=smooth((filmT-311)/34),cut=smooth((filmT-340)/22);
      const target=A.x+(B.x-A.x)*(ask-reply);
      const z0=clamp(710/(Math.abs(B.x-A.x)+135),1,2.14);
      const z=3.02-.48*ask+.73*reply,xf=(x,k)=>clamp(W/2-x*k,W*(1-k),0);
      const scale=(z*(1-stand)+z0*stand)*(1-finish)+2.32*finish;
      const offset=(xf(target,z)*(1-stand)+xf((A.x+B.x)/2,z0)*stand)*(1-finish)+xf((reunion.to+B.x)/2,2.32)*finish;
      const zoom=scale+.77*cut,hit=filmT-384;
      const jolt=hit>=0&&hit<12?9*Math.cos(hit*1.65)*(1-hit/12):0;
      ctx.translate(offset*(1-cut)+xf(B.x,zoom)*cut,(GROUND+22)*(1-zoom)-cut*32+jolt);ctx.scale(zoom,zoom);
    }else{
      // 台词结束才抬镜，正身悬空，接苍赫近景。
      const reveal=smooth((reunion.clock-172)/43);
      const close=3.42+.35*smooth((filmT-24)/108)+.33*smooth((filmT-175)/61);
      const beat=reunion.clock-222;
      const near=smooth((beat+4)/37),wide=smooth((beat-98)/30),up=smooth((beat-188)/92);
      const pan=-38*near+76*smooth((beat-39)/42)-38*wide;
      const impact=smooth((beat-396)/4)*(1-smooth((beat-400)/15));
      const z=close+(3.85-close)*reveal+1.72*near-.85*wide-1.1*up+.44*impact;
      const focus=GROUND-45-179*reveal-10*near-37*up;
      ctx.translate(clamp(W/2-(reunion.bx+pan)*z,W*(1-z),0)+5*impact*Math.sin(filmT*2),
        clamp(H*.51-focus*z,H*(1-z),0)+4*impact*Math.cos(filmT*2));
      ctx.scale(z,z);
    }
  }else if (skyStorm) {
    ctx.translate(W/2,GROUND);ctx.scale(skyStorm.zoom,skyStorm.zoom);ctx.translate(-W/2,-GROUND);
  } else if (clashScene) {
    applyClashCamera(clashScene);
  } else if (ease > 0) {
    const rhythm = todoCamera ? todoStageRhythm(todoCamera) : null;
    const zoom = 1 + ease * (1.25 + (rhythm ? rhythm.beat * .055 + rhythm.hit * .065 : 0));
    const hitPulse = Math.max(0, 1 - (frame - (camera.hitFrame == null ? -Infinity : camera.hitFrame)) / 5);
    const tilt = ease * (rhythm ? rhythm.sway * .008 : .0125 * hitPulse * (camera.hitTilt || 0));
    const dx = ease * (W/2-camera.x) + (1-zoom)*camera.x;
    const dy = ease * (H*.64-camera.y) + (1-zoom)*camera.y;
    const jitter = renderShake > .5 ? renderShake : 0;
    // Clamp against the rotated viewport, including its corners.
    const marginX = (W * (Math.cos(tilt)-1) + H * Math.abs(Math.sin(tilt))) / 2;
    const marginY = (H * (Math.cos(tilt)-1) + W * Math.abs(Math.sin(tilt))) / 2;
    ctx.translate(W/2,H/2);
    ctx.rotate(tilt);
    ctx.translate(-W/2,-H/2);
    ctx.translate(
      clamp(dx + rushKick + (jitter ? rand(-jitter,jitter) : 0), W*(1-zoom)+marginX, -marginX),
      clamp(dy + (jitter ? rand(-jitter,jitter) : 0), H*(1-zoom)+marginY, -marginY)
    );
    ctx.scale(zoom,zoom);
  } else if (pierceAge >= 0 && pierceAge < 12) {
    const zoom = 1 + .085 * Math.sin(Math.PI * (pierceAge + 1) / 13);
    const x = clamp(pierce.x, 0, W), y = clamp(pierce.y, 0, H);
    ctx.translate(x, y); ctx.scale(zoom, zoom); ctx.translate(-x, -y);
  } else if (camZoom > 1.002) {
    ctx.translate(camZX, camZY); ctx.scale(camZoom, camZoom); ctx.translate(-camZX, -camZY);
  } else if (A && A.chosoBeam && !hyDuelOn && !domains.some(d=>d.type==='void' && !d.collapsing)) {
    const beam=A.chosoBeam;
    const entry=clamp(beam.age/5,0,1), exit=clamp((beam.duration-beam.age)/12,0,1);
    const zoom=1+entry*exit*(.028+.05*Math.max(0,1-beam.age/19));
    const x=clamp(A.x+beam.dir*W*.19,W*.18,W*.82), y=clamp(A.y-A.h*.55,H*.30,H*.76);
    ctx.translate(x,y);ctx.scale(zoom,zoom);ctx.translate(-x,-y);
  }
  const voidPresentation = !todoCamera && domains.find(d => d.type === 'void' && !d.collapsing);
  if (!skyStorm && !clashScene && voidPresentation && !voidPresentation.clashSettled && !camera && !(pierceAge >= 0 && pierceAge < 12) && !clashActive()) VOID_REWORK.camera(voidPresentation);
  // 无量空处完全展开后，背景层会被它的不透明底整层盖掉 —— 直接跳过，省下一整屏的绘制
  let voidCovering = false;
  for (const dd of domains) {
    if (dd.type === 'void' || (dd.type === 'clash' && dd.voidFx)) {
      if (voidFullyCovers(clashDomainVisual(dd))) { voidCovering = true; break; }
    }
  }
  if (skyStorm) Kamutoke.sky(skyStorm);
  else if (clashScene) paintClashScene(clashScene);
  else if (todoStageAlpha < 1 && (!voidCovering || todoCamera)) {
    drawBackground();
    if (!ease) drawNaoyaRift();
  }
  if (todoStageAlpha > 0) {
    ctx.save();
    ctx.globalAlpha *= todoStageAlpha * todoStageAlpha * (3 - 2 * todoStageAlpha);
    drawTodoDuelStage(todoCamera);
    ctx.restore();
  }
  drawTojiSpearDark();               // 天逆鉾暗场：紧贴背景层，角色与地面杂物都在它之上
  // 怀玉篇：人物 / 特效属于世界层 —— 跟着相机一起平移，才能被镜头留在身后 / 走出画面，
  // 而不是钉死在屏幕坐标上、到边缘又被硬夹回来
  if (hyDuelOn) { ctx.save(); ctx.translate(W / 2 - HY_DUEL.camX, 0); }
  if (!clashScene && !todoCamera) drawChosoSurgeScene();
  if(ambush){
    const room=domains.find(d=>d.type==='yuta'&&d.owner===A);
    if(room&&reunion.clock<152){
      const age=reunion.clock,remain=Math.min(room.dur-room.t,Math.max(0,152-age));
      drawYutaDomain(Object.assign({},room,{t:room.t+age,dur:room.t+age+remain}));
    }
  }else if(rush){
    const room=domains.find(d=>d.type==='yuji');if(room)drawYujiStation(room);
  }else if(verdict){
    const room=domains.find(d=>d.type==='court');
    if(room)drawCourt(room);
  }else if(!absorb&&!fake)drawEffects(!!todoCamera || !!clashScene);
  drawYukiGaruda();
  drawChosoEffects();
  drawUraumeIce();
  drawMiwaFlashBack();
  if(!riposte)drawMiwaFx(A);
  if (brawl()) drawMiwaFx(B);
  // 幻兽琥珀：整个画面的雷电场景 —— 画在领域特效之上（连伏魔御厨子也压不住它）
  // 雷暴镜头以地面为轴拉远；背景和计时使用原视口，人物、落雷仍走世界坐标。
  if (skyStorm && A.key==='kashimo' && A.amber>0) {
    ctx.save();
    if(stormView){ctx.scale(1/stormView.z,1/stormView.z);ctx.translate(-stormView.dx,-stormView.dy);}
    else{ctx.translate(W/2,GROUND);ctx.scale(1/skyStorm.zoom,1/skyStorm.zoom);ctx.translate(-W/2,-GROUND);}
    drawAmberStormBack(frame+(absorb?Math.floor(filmT*.52):0));
    if (showHUD) drawAmberTimer();
    ctx.restore();
  } else {
    drawAmberStormBack();
    if (showHUD) drawAmberTimer();
  }
  drawKashiGhosts();                 // 穿雷残影（画在电流之下）
  drawKashiTrails();
  if (brawl()) drawBrawlFoeFx();     // 乱斗：AI 侧的穿雷残影 / 电流 / 乙骨特效（地面层）
  drawGtUnits();                 // 夏油杰的咒灵 / 简易领域 / 极之番黑色大炮（压在角色之下）
  if (brawl()) drawTbossGround(); // BOSS 突进：红色长方形预警带（压在角色之下）
  drawNaoyaRecoil(mahoraga, drawMahoraga); // 召唤的魔虚罗始终绘制在玩家角色下方
  if(sukuna && sukuna.abyss) Abyss.world(sukuna);
  if(skyStorm&&!skyStorm.finalFxDone)Kamutoke.bolts(skyStorm);
  // 虎杖领域 · 果冻弹跳：只在外层套一层缩放，人物本身仍按 e.x / e.y 画
  if(inShot)drawDuelFilm(reunion);
  else if (mahoCine) drawMgSinking();
  else {
    drawMgRiddenNue();
    if (!(A && A.naoyaRush)) yrJellyWrap(A, () => drawNaoyaRecoil(A, drawPlayer));
  }
  if (!train()) {                      // 训练场：木桩已提前画在弹幕之下
    if (brawl()) { if (B && B.hp > 0 && !B.naoyaRush) yrJellyWrap(B, () => drawNaoyaRecoil(B, drawBrawlFoe)); }
  }
  if (brawl()) drawBrawlMarkers();     // 头顶阵营倒三角（蓝 = 我方 / 红 = 敌方）
  if (showHUD) drawChosoBeamTimers();
  // 激光蓄力横幅：P1 这一侧以前没有（只有 drawBrawlFoe 里的 B 有），
  // 所以自己开炮时看不到「蓄力中 / 即将释放」。两个方向都补上。
  if (brawl() && A && A.hp > 0) bwLaserWarn(A);
  if (brawl()) drawTbossWorld();       // BOSS：红点瞄准 / 锁链 / 咒具 / 挥砍弧
  if (!inShot && (!train() || TRAIN.live) && !brawl() && sukuna.hp > 0) yrJellyWrap(B, () => drawNaoyaRecoil(B, drawSukuna));
  if (!mahoCine && A && A.naoyaRush) yrJellyWrap(A, drawPlayer);
  if (brawl() && !train() && B && B.hp > 0 && B.naoyaRush) yrJellyWrap(B, drawBrawlFoe);
  drawNaoyaImpact(A);
  drawNaoyaImpact(B);
  drawNaoyaImpact(mahoraga);
  drawNaoyaContactMarks(A);
  drawNaoyaContactMarks(B);
  drawYukiGaruda(true);
  drawNaoyaContactMarks(mahoraga);
  drawUraumeFrost();
  drawTodoBro();                      // 东堂：应援舞台上的小高田
  if (bfBurst && bfBurst.foreground) drawBlackLightning(bfBurst);
  if (brawl()) drawAlly();            // 夏油杰线：AI 队友五条悟（世界层，跟随相机）
  drawMgUnits();                 // 伏黑惠的式神 / 降临茧 / 破屏飞出剪影（故事 + 乱斗都可见）
  drawMgSlowedGoo();             // 嵌合暗翳庭：被拖慢的宿傩 / 魔虚罗脚底那层黑色粘稠物（压在人物之上）
  drawYutaFx();                  // 乙骨：咒言的大字 + 定身的重力压制线
  drawKashiLinks();              // 回授电击 · 抽取 → 凝球 → 反手轰出
  drawKashiBlasts();             // 回授电击 · 第二段：全身过载爆闪
  // 光束：双方各可能有一道（对波时两道都截断在中点）
  for (const b of BEAMS) {
    if (b.done||ambush) continue;
    if (b.kind === 'amber') drawAmberBeam(b); else if (b.kind === 'geto') drawGetoBeam(b); else drawPurityBeam(b);
  }
  drawBeamClash();               // 对波的撞击点：白核 + 放射状电弧
  drawShrineSlashLayer();          // 御厨子预警与刀光：压在霜天和其他世界层效果之上
  drawRyoCutLayer();             // 宿傩的斩击：压在人物之上、UI 之下（含空间错位薄带）
  drawGtRipperIntro();           // 裂口女登场：整屏青色滤镜正在收拢成简易领域
  drawGtLockMarks();             // 游云锁定：被锁目标胸口的红色瞄准环（最后 0.6 秒淡出）
  if (brawl()) drawSpaceWarnBands();   // 乱斗「空间斩」的预警红带：画在人之上、UI 之下
  if (naoyaFrozen(A)) drawNaoyaGlass(A);
  if (naoyaFrozen(B)) drawNaoyaGlass(B);
  if (naoyaFrozen(mahoraga)) drawNaoyaGlass(mahoraga);
  drawNaokoGlass(A);drawNaokoGlass(B);drawNaokoGlass(mahoraga);
  drawMiwaLateCut(A);
  drawMiwaLateCut(B);
  drawMiwaLateCut(mahoraga);
  drawMiwaFlashLine(A);
  if (brawl()) drawMiwaFlashLine(B);
  if (!riposte && miwaFestival(A)) drawMiwaFestivalGuard(A);
  if (brawl() && miwaFestival(B)) drawMiwaFestivalGuard(B);
  if(purity){
    if(ctx.device) purityWorldFrame=GameRender.CaptureRenderer.snapshot(ctx,'purity');
    else {
      if(!purityWorldFrame || purityWorldFrame.handle)purityWorldFrame=document.createElement('canvas');
      if(purityWorldFrame.width!==cv.width||purityWorldFrame.height!==cv.height){purityWorldFrame.width=cv.width;purityWorldFrame.height=cv.height;}
      const layer=purityWorldFrame.getContext('2d');layer.globalCompositeOperation='copy';layer.drawImage(renderer.capture(),0,0);
    }
    lastPurityFrame=purity.startFrame;capturePurityWorld=false;
    ctx.save();drawBattleFloaters();ctx.restore();
  }
  if (!cinematic&&typeof drawFriendEmotes === 'function') drawFriendEmotes();
  if (HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.drawWorldOverlay) {
    window.ShibuyaRogue.drawWorldOverlay(ctx, HY_DUEL.wide || W, GROUND);
  }
  if(!cinematic&&sukuna && sukuna.spaceSlash && sukuna.spaceSlash.aim)drawFinalSlashAim(sukuna.spaceSlash);
  if (hyDuelOn) ctx.restore();         // 世界层相机到此为止，HUD 回到屏幕坐标
  ctx.restore();
  if (reducedWorld) {
    const d=ctx.device,t=d.target;
    d.bind(d.stack.pop());
    ctx.save();
    ctx.setTransform(SCALE,0,0,SCALE,0,0);
    ctx.drawImage(t,0,0,W,H);
    ctx.restore();
  }
  // 暴君偷袭的聚光灯：压在世界层之上、HUD 之下 —— 战场沉下去，血条 / 技能栏照常看得清
  if (brawl()) drawTbossSpotlight();
  // 魔虚罗降临 · 逆吊神降：世界层刚好画完 → 快照交给演出，整屏（含 UI）都由它接管
  if (mahoCine) { ctx.restore(); drawMahoCineFrame(); return; }
  if (!clashScene && !ease && !hyDuelOn) drawNaoyaRift(true);
  drawTojiSpearFx();             // 天逆鉾竖影：压在世界层之上、UI 之下
  drawAmberStormFront();         // 电离风暴前景：紫色的暗角与最亮的雷光，盖住整个世界层
  if(!cinematic)drawAmberCollapseWarn();
  if (showHUD && cheatShowShrineCooldown && state === 'play' && !HY_DUEL.on &&
      (mode === 'story' || trainLive()) && sukuna && sukuna.hp > 0 && !p2On()) {
    const remaining = Math.max(0, sukuna.domainCd || 0);
    const label = remaining > 0 ? (Math.ceil(remaining / 6) / 10).toFixed(1) + ' 秒' :
      sukuna.domainActive > 0 ? '展开中' : '就绪';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(17,12,25,.85)';
    ctx.fillRect(W / 2 - 103, 12, 206, 23);
    ctx.fillStyle = '#f4ca89';
    ctx.fillText('伏魔御厨子 · 冷却 ' + label, W / 2, 28);
    ctx.restore();
  }
  if (showHUD) {
    drawYujiRhythm();              // 虎杖领域 · 音游判定圈（压在世界层之上、HUD 之下）
    if (brawl()) { drawBrawlHud(); drawBrawlCountdown(); } else if (train()) { drawTrainHud(); drawSkillAnnouncements(100); } else drawUI();
  }
  if (HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.drawHudOverlay) {
    window.ShibuyaRogue.drawHudOverlay(ctx, W, H);
  }
  if (showHUD && todoCamera && frame - todoCamera.start < 156) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.lineWidth = 4;
    const tip = '红灯照东堂：点屏／Q／瞬移键（默认空格） · 照小高田：别按';
    ctx.strokeText(tip, W / 2, 235);
    ctx.fillStyle = '#ffd0da';
    ctx.fillText(tip, W / 2, 235);
    ctx.restore();
  }
  if (!todoCamera) drawVoidForeground();          // 无量空处最近的一层情报碎片（前景视差）
  if(showHUD)drawCourtForeground();
  ctx.restore();
  if (flashAlpha > 0) {
    ctx.globalAlpha = clamp(flashAlpha, 0, 1);
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  // 空间斩：最高优先级，画在领域 / UI / 闪白之上（仍跟随屏幕震动）
  ctx.save();
  if (!clashScene && shake > 0.5) ctx.translate(rand(-shake, shake), rand(-shake, shake));
  if(!cinematic)drawSpaceSlashTop();
  if(showHUD && sukuna && sukuna.abyss && !clashScene) Abyss.hud(sukuna);
  drawFugaBeam();                     // 灶·开：横贯全屏的火斩（压在领域 / UI 之上）
  if (showHUD) {
    if (clashScene) drawClashSceneHud(clash, clashScene);
    else if (clash) { if (brawl()) drawBrawlClashUI(); else drawClashUI(); }
  }
  ctx.restore();
  if (!clashScene && voidPresentation && !voidPresentation.clashSettled) VOID_REWORK.flashFrame(voidPresentation);
  if(!reunion)drawRyoDimCut();   // 五条悟的黑场已经表现了切割，近景不再错层。
  if(inShot){
    const line=ambush?yutaFilmLine(reunion.clock):
      fake?(filmT<89?[32,89,'「原来你是这种打算啊？」','#ffb29c']:[89,138,'「不入流的冒牌货。」','#ff785f']):
      rush?(filmT<151?[105,151,'「小鬼！！！！」','#ff937a']:[152,193,'「黑闪！！」','#ff4459']):
      verdict?(filmT<190?[127,190,'「判决生效。」','#ffda83']:[193,261,reunion.tier>=50?'「让我看看吧，你的才能。」':'「……原来如此，倒是有趣。」','#ffb29c']):
      absorb?(filmT<105?[47,105,'「哈哈哈哈哈哈！！」','#b4efff']:filmT<206?[106,206,'「音量给我放大声点啊！！」','#b4efff']:[208,264,'「真是个疯子。」','#ffb29c']):
      riposte?(filmT<146?[84,146,'「报上你的名字。」','#ffb29c']:filmT<219?[151,219,'「三、三轮霞……」','#b4efff']:[222,299,'「三轮霞，我记住了。」','#ffb29c']):filmT<144?[55,144,'「真是令人难忘啊……」','#ffb29c']:filmT<242?[160,242,'「哟，好久不见！」','#b4efff']:[277,333,'「？！」','#ffb29c'];
    const speechT=ambush?reunion.clock:filmT;
    ctx.save();ctx.globalAlpha=ambush&&speechT>=DUEL_FILMS.yuta.lastWord&&speechT<DUEL_FILMS.yuta.impact?1:clamp(Math.min(speechT-line[0],line[1]-speechT)/9,0,1);
    ctx.textAlign='center';ctx.font='bold 26px "Microsoft YaHei"';ctx.lineWidth=5;ctx.strokeStyle='#090612';ctx.fillStyle=line[3];
    if(!settings.hideSubtitles){ctx.strokeText(line[2],W/2,H-34);ctx.fillText(line[2],W/2,H-34);}ctx.restore();
    if(reunion.id==='gojo'){
      const k=reunion.clock-222;
      if(k<421&&!settings.hideSubtitles)drawPurpleVerse(k,reunion.bx);
      if(k>=410){ctx.save();ctx.globalAlpha=clamp((k-410)/13,0,1);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.restore();}
    }
  }
}

// 领域对抗 UI：玩家领域代表色（左）与宿傩红（右）在接触面上互推，连点把接缝推向对方。
// 全程不出现任何具体的对抗数值（无百分比 / 无 CPS / 无倒计时数字）。
function drawClashUI(scene) {
  const c = clash;
  if (!c) return;
  const col = c.cfg.color, foe = CLASH_FOE, cx = W / 2;
  ctx.save();
  ctx.textBaseline = 'middle';

  // ① 压暗 + 两侧结界色渗透
  if (!scene) {
    ctx.fillStyle = 'rgba(4,3,9,0.5)';
    ctx.fillRect(0, 0, W, H);
    const grdL = ctx.createLinearGradient(0, 0, cx, 0);
    grdL.addColorStop(0, hexA(col, 0.42)); grdL.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = grdL; ctx.fillRect(0, 0, cx, H);
    const grdR = ctx.createLinearGradient(W, 0, cx, 0);
    grdR.addColorStop(0, hexA(foe, 0.42)); grdR.addColorStop(1, hexA(foe, 0));
    ctx.fillStyle = grdR; ctx.fillRect(cx, 0, W - cx, H);

  }
  // ② 中央对抗条（结算后淡出）
  if (!scene && (!c.resolved || c.shatter < 30)) {
    const bx = 150, bw = W - 300, by = H / 2 - 26, bh = 42;
    const seam = bx + bw * (c.val / 100);
    const fade = c.resolved ? clamp(1 - c.shatter / 30, 0, 1) : 1;
    ctx.globalAlpha = fade;
    // 轨道
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 5, by - 5, bw + 10, bh + 10);
    // 玩家侧 / 宿傩侧
    ctx.fillStyle = col; ctx.fillRect(bx, by, seam - bx, bh);
    ctx.fillStyle = foe; ctx.fillRect(seam, by, bx + bw - seam, bh);
    // 斜向能量纹
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    for (let x = bx - bh; x < seam; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, by + bh); ctx.lineTo(x + bh, by); ctx.stroke();
    }
    for (let x = seam; x < bx + bw; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, by + bh); ctx.lineTo(x + bh, by); ctx.stroke();
    }
    // 接缝白光（带锯齿）
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 16 + 10 * c.pulse;
    ctx.beginPath();
    for (let y = by - 14; y <= by + bh + 14; y += 7) ctx.lineTo(seam + rand(-3, 3), y);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
    // 两侧标签（镜像对局：同一位角色、同一个领域，用「我方 / 敌方」区分）
    const mirrorClash = (c.cfg.name === '伏魔御厨子');
    ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    ctx.fillStyle = col; ctx.fillText((mirrorClash ? '我方 · ' : '') + matchDisplayName(charKey, 'A') + ' · ' + c.cfg.name, bx, by - 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = foe; ctx.fillText((mirrorClash ? '敌方 · ' : '') + '两面宿傩 · 伏魔御厨子', bx + bw, by - 24);
  }

  // ③ 标题 + 提示（三秒里只能连点）
  ctx.textAlign = 'center';
  if (!c.resolved) {
    // 连点瞬间：接缝处炸开一圈白光，给手感反馈
    if (c.pulse > 0.05) {
      const sr = 26 + (1 - c.pulse) * 60;
      ctx.strokeStyle = hexA('#ffffff', c.pulse * 0.8);
      ctx.lineWidth = 5 * c.pulse + 1;
      ctx.beginPath(); ctx.arc(cx + (c.val / 100 - 0.5) * (W - 300), H / 2 - 5, sr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.font = 'bold 46px "Microsoft YaHei"';
    ctx.fillStyle = '#fff';
    ctx.fillText('领 域 对 抗', cx, 64);
    ctx.font = 'bold 19px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(settings.simpleClash
      ? '按住注入咒力 —— 压过「伏魔御厨子」'
      : '连点注入咒力 —— 压过「伏魔御厨子」', cx, 100);
    // 三秒倒计时条（不显示数字）
    const tr = clamp(1 - c.t / CLASH_DUR, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(cx - 200, 122, 400, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 200, 122, 400 * tr, 6);
    // 操作提示（放在对抗条下方，避开底部技能栏）
    ctx.font = 'bold 22px "Microsoft YaHei"';
    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(frame * 0.16));
    ctx.fillStyle = hexA('#ffffff', pulse);
    ctx.fillText(settings.simpleClash
      ? ('长按压制！　按住 ' + keyLabel('blink') + '（手机长按屏幕）')
      : ('连点压制！　' + keyLabel('blink') + ' / 领域展开'), cx, H / 2 + 66);
  } else {
    // ④ 结算：碎裂多边形 + 冲击环 + 结果字样
    const ra = clamp(c.shatter / 10, 0, 1);
    for (const sh of c.shards) {
      const a = Math.max(0, 1 - sh.t / sh.life);
      ctx.save();
      ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot);
      ctx.fillStyle = hexA(sh.color, a * 0.9);
      ctx.strokeStyle = hexA('#ffffff', a * 0.8); ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < sh.pts.length; i++) {
        const px = sh.pts[i][0] * sh.size, py = sh.pts[i][1] * sh.size;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    for (const r of c.rings) {
      const a = Math.max(0, 1 - r.t / 46);
      if (r.r <= 0) continue;
      ctx.strokeStyle = hexA('#ffffff', a * 0.65); ctx.lineWidth = 4 * a + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    }
    if (c.shatter < 34) {
      ctx.font = 'bold 62px "Microsoft YaHei"';
      ctx.fillStyle = hexA(c.result > 0 ? col : foe, ra);
      ctx.fillText(c.result > 0 ? '结 界 击 碎' : '结 界 崩 解', cx, H / 2 - 110);
    }
  }
  ctx.restore();
}
