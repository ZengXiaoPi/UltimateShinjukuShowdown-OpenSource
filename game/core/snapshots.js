// 两个相邻逻辑帧。快照中的 owner、target、cast 和阵营别名必须仍指向同一实体。
// 不保留源对象的强引用，重开或换人后即使位置相同也不能串帧。
const battleSnapshots=(()=>{
  const ids=new WeakMap();
  let serial=0, previous=null, current=null;
  function identity(obj) {
    if (!obj) return 0;
    if (!ids.has(obj)) ids.set(obj,++serial);
    return ids.get(obj);
  }

  const moving=['A','B','ALLY','mahoraga'];
  const groups=['projectiles','gtUnits','mgUnits','mahitoHumans','mahitoCharas',
    'mahitoKikons','jogoMeteors','floaters','yutaSwords'];
  function visitMotion(world,visit) {
    for (const key of moving) if (world[key]) visit(world[key]);
    for (const key of groups) for (const item of world[key]) if (item) visit(item);
  }
  function mix(a,b,k) { return a+(b-a)*k; }
  function interpolatePose(before,pose,k) {
    if (!before || !pose) return pose;
    const result={...pose};
    for (const part of ['armA','armB','legA','legB','lean','bob','lunge','catFlow']) {
      if (Number.isFinite(before[part]) && Number.isFinite(pose[part])) {
        result[part]=mix(before[part],pose[part],k);
      }
    }
    return Object.freeze(result);
  }

  function copyFrame(source,prior,k) {
    const seen=new Map(), motion=prior ? new Map() : null;
    if (prior) visitMotion(prior,obj=>motion.set(identity(obj),obj));
    // 静态配置按引用比较。地图对象由场景模块管理，含离屏画布。
    const shared=new Set([source.difficulty,source.HY_DUEL.map,source.HY_DUEL.mapLib]);
    // 子帧复用已冻结且与坐标无关的数据，避免重复复制训练记录和战报。
    if (prior) {
      shared.add(source.TRAIN.log);
      shared.add(source.BRAWL.history);
      shared.add(source.announcements);
    }
    function copy(obj) {
      if (!obj || typeof obj!=='object' || shared.has(obj)) return obj;
      if (seen.has(obj)) return seen.get(obj);
      if (Array.isArray(obj)) {
        const arr=[];
        seen.set(obj,arr);
        for (const value of obj) arr.push(copy(value));
        return Object.freeze(arr);
      }
      if (obj instanceof Map || obj instanceof Set) {
        const out=obj instanceof Map ? new Map() : new Set();
        seen.set(obj,out);
        obj.forEach((v,key)=>{
          if (obj instanceof Map) out.set(copy(key),copy(v));
          else out.add(copy(v));
        });
        return out;
      }
      if (ArrayBuffer.isView(obj)) {
        const buffer=obj instanceof DataView
          ? new DataView(obj.buffer.slice(obj.byteOffset,obj.byteOffset+obj.byteLength))
          : obj.slice();
        seen.set(obj,buffer);
        return buffer;
      }
      const proto=Object.getPrototypeOf(obj);
      if (proto!==Object.prototype && proto!==null) return obj;
      const node=proto===null ? Object.create(null) : {};
      seen.set(obj,node);
      for (const key of Object.keys(obj)) node[key]=copy(obj[key]);
      const old=motion && motion.get(ids.get(obj));
      // 传送、瞬移、换招导致的大幅跳变直接使用当前帧。
      if (old && old.key===node.key && Math.hypot(old.x-node.x,old.y-node.y)<=64) {
        node.x=mix(old.x,node.x,k);
        node.y=mix(old.y,node.y,k);
      }
      if (obj===source && prior) {
        for (const key of ['camZoom','camZX','camZY']) node[key]=mix(prior[key],node[key],k);
      }
      if (obj===source.HY_DUEL && prior) node.camX=mix(prior.HY_DUEL.camX,node.camX,k);
      return Object.freeze(node);
    }
    const world=copy(source);
    function transfer(obj) {
      if (!obj || !seen.has(obj)) return;
      const node=seen.get(obj);
      ids.set(node,identity(obj));
      if (obj!==source.A && obj!==source.B && obj!==source.mahoraga && obj!==source.ALLY) return;
      const old=motion && motion.get(ids.get(node));
      for (const table of [animationFrames,catPoseCache]) {
        const record=table.get(obj);
        if (!record) continue;
        const last=old && table.get(old);
        const pose=last ? interpolatePose(last.pose,record.pose,k) : copy(record.pose);
        table.set(node,{...record,pose});
      }
      for (const table of [naokoGlassFx,naokoSweepFx,naokoRushFinish]) {
        if (table.has(obj)) table.set(node,copy(table.get(obj)));
      }
      if (obj.naoyaImpactFx && naokoRushFx.has(obj.naoyaImpactFx)) {
        naokoRushFx.add(node.naoyaImpactFx);
      }
    }
    visitMotion(source,transfer);
    if (source.clash) ids.set(world.clash,identity(source.clash));
    return world;
  }
  function reset() { previous=current=null; }
  function capture() { return copyFrame(battleBindings(),null,1); }
  function publish() {
    const next=capture();
    previous=current && next.battleFrame===current.battleFrame+1 &&
      next.mode===current.mode && next.state==='play' && current.state==='play' &&
      !next.duelFilm && !current.duelFilm && !next.mahoCine && !current.mahoCine &&
      identity(next.A)===identity(current.A) && identity(next.B)===identity(current.B)
      ? current : null;
    current=next;
  }
  function sample(alpha) {
    if (!current) publish();
    if (!previous || !(alpha<1)) return current;
    return copyFrame(current,previous,Math.max(0,alpha));
  }
  return Object.freeze({reset,publish,capture,sample,identity});
})();
