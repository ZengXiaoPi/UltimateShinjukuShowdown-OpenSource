// 新宿决战 · 启动入口。依赖与加载顺序见 index.html 和 game/README.md。
bindSettingsUI();
titleBgm();

loadKeys();                 // 先读回玩家上次改过的键位，再渲染界面（面板里的键名要跟着走）
loadKeys2();                // 2P 的第二套键位（默认方向键 + 数字键区，左右分家）
loadSettings();             // 再读回音量 / 自动领域对抗（说明文字里要显示当前瞬移键，所以放在 loadKeys 之后）
buildCharButtons();
selectChar(charKey);
renderKeyList();

brawlInitSkin();             // 编成界面配色（读上次选的，没选就紫金）
selPalInit();                // 选人界面配色（独立存档，只作用于 #start）
setMobileCtl(mobileCtl);     // 把「读回的存档 / 设备自动判定」结果同步到两个开关与虚拟按键

// Canvas remains the default until the full visual and hardware acceptance pass.
renderer.redraw=()=>{
  if (battleEntitiesReady() && ['play','win','lose'].includes(state)) render();
};
renderer.onStatus=syncBackendUI;
document.getElementById('backendSeg').addEventListener('click',e=>{
  const button=e.target.closest('button[data-backend]');
  if (!button || (button.dataset.backend===settings.backend && !renderer.error)) return;
  settings.backend=button.dataset.backend;
  saveSettings();
  renderer.init(settings.backend);
  Q_AUTO.reset();
  Q_AUTO.level=0;
  if (Q_RT.eff) applyQualityRt(null);
  else renderer.redraw();
  paintSelBg();
});
configureRenderer();

requestAnimationFrame(selLoop);

setInterval(() => {
  if (document.hidden) return;
  if (rafStop) { rafProbe(); return; }
  if (performance.now() - lastLoopAt > 900) startTimerDrive();
}, 500);
requestAnimationFrame(loop);
