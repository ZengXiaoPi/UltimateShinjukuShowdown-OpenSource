// 经典脚本中的技能、HUD 和剧情共用同一批查询函数。只在同步绘制期间
// 将它们绑定到快照，withCast / withFoeLane 在快照内部仍共享引用。
// 新的可变战斗数据要同时加入下面的读取、绑定列表。设备和纹理缓存留在渲染端。
function battleBindings() {
  const {phase,fade,flash}=BGS.night;
  return {
    A,B,seed:RNG_S,fx:FX_S,night:{phase,fade,flash},difficulty:DIFF,
    frame,battleFrame,state,mode,paused,charKey,CAST,mahoraga,ALLY,
    shake,flashAlpha,flashColor,slowmo,camZoom,camZX,camZY,naoyaCamera,
    mahoCine,duelFilm,clash,court,slot,slotIntro,slotPending,slotLast,YR,
    particles,projectiles,floaters,slashes,domains,announcements,fxRings,bfBurst,pillars,
    BEAMS,BEAM_CLASH,kashiTrails,kashiGhosts,kashiLinks,kashiBlasts,tojiSpearT,TBOSS_PLATS,
    jogoVents,jogoMeteors,jogoFires,mahitoHumans,mahitoCharas,mahitoKikons,mahitoShatters,
    mgUnits,gtUnits,yutaSwords,yutaWords,yutaPress,yutaOrbFx,yutaHalo,yutaWave,rikaShow,
    rikaAnim,rikaAnimB,fugaFires,fugaBoss,fugaBeam,ryoGrabs,ryoDim,spaceWarns,
    TRAIN,TRAIN_RESTART_PENDING,DUMMY,BATTLE,P2,BRAWL,BRAWL_RULES,BRAWL_STAGE,
    BW_LANE,_bwLaneA,_bwLaneOn,HY_DUEL,hyDuelOn,hyDuelWide,hyDuelSprK,
    replayClean,replayOn,cheatShowShrineCooldown
  };
}

function bindBattleView(data) {
  ({
    A,B,seed:RNG_S,fx:FX_S,difficulty:DIFF,
    frame,battleFrame,state,mode,paused,charKey,CAST,mahoraga,ALLY,
    shake,flashAlpha,flashColor,slowmo,camZoom,camZX,camZY,naoyaCamera,
    mahoCine,duelFilm,clash,court,slot,slotIntro,slotPending,slotLast,YR,
    particles,projectiles,floaters,slashes,domains,announcements,fxRings,bfBurst,pillars,
    BEAMS,BEAM_CLASH,kashiTrails,kashiGhosts,kashiLinks,kashiBlasts,tojiSpearT,TBOSS_PLATS,
    jogoVents,jogoMeteors,jogoFires,mahitoHumans,mahitoCharas,mahitoKikons,mahitoShatters,
    mgUnits,gtUnits,yutaSwords,yutaWords,yutaPress,yutaOrbFx,yutaHalo,yutaWave,rikaShow,
    rikaAnim,rikaAnimB,fugaFires,fugaBoss,fugaBeam,ryoGrabs,ryoDim,spaceWarns,
    TRAIN,TRAIN_RESTART_PENDING,DUMMY,BATTLE,P2,BRAWL,BRAWL_RULES,BRAWL_STAGE,
    BW_LANE,_bwLaneA,_bwLaneOn,HY_DUEL,hyDuelOn,hyDuelWide,hyDuelSprK,
    replayClean,replayOn,cheatShowShrineCooldown
  }=data);
}

let paintingView=null;
function paintSnapshot(target,view) {
  const live=battleBindings(), previous=ctx, outer=paintingView;
  try {
    paintingView=view;
    ctx=target;
    bindBattleView(view);
    RNG_S=(view.fx ^ Math.imul(view.frame,0x9e3779b1))|0;
    paintGame();
    if (view.countdown) drawFightCountdown(view.countdown,'倒计时结束后继续战斗');
  } finally {
    bindBattleView(live);
    ctx=previous;
    paintingView=outer;
  }
}
