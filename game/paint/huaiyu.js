function drawAlly() {
  const a = ALLY;
  if (!a || a.hp <= 0 || HY_DUEL.allyLeft) return;
  // 他身上不挂任何「无下限」的标识（那只是他说台词时提到的东西）：
  // 光环走 drawCharBody 的 withAura，够用了
  drawCharBody(ctx, a, a.x, a.y, 1, true);
  // 名字：离场飞行时已经升空了，就不再跟着写字，免得拖一条字飞出画面
  if (!HY_DUEL.allyOut) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fc9ff';
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.fillText('五条悟', a.x, a.y - a.h - 10);
    ctx.restore();
  }
}

// 剧情对战的背景：地图比画面大，按 mapScale 铺开、横向跟着五条的站位平移 ——
// 只露出画面的一部分（不再一眼看全整张图），站立点始终和地图对应点对齐。
function drawHyDuelMap() {
  ctx.fillStyle = '#08070c';
  ctx.fillRect(-40, -40, W + 80, H + 80);
  const HM = HY_DUEL.mapLib || window.HuaiyuMaps;
  const map = HY_DUEL.map;
  if (!HM || !map) return;
  const halfW=W/2;
  const sm = HY_DUEL.mapScale;
  // 世界坐标 → 屏幕：screen = world + (W/2 - camX)；地图近景层按同一套相机走
  const camMap = (HY_DUEL.camX - halfW) / sm;
  const metrics = HM.HY || HM.SB || { W: 1440, H: 810, GROUND: 740 };
  const oy = GROUND - metrics.GROUND * sm;          // 地面线压到 GROUND
  ctx.save();
  ctx.translate(0, oy);
  ctx.scale(sm, sm);
  // 把镜头交给地图：远景 / 中景 / 世界层各按 0.22 / 0.55 / 1 的视差跟着走，
  // 横向移动时能看出前后层次（原来整张图一起平移，画面是平的）
  HM.drawScene(ctx, map, { x: camMap, y: 0 }, frame / 60, { w: metrics.W, h: metrics.H, cacheStatic: true });
  ctx.restore();
}
