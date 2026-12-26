/* Offline build bridge.
 *
 * The online lobby, ranking, activity, cloud-save and Bilibili SDK modules are
 * intentionally not part of this build. This file supplies the small surface
 * of compatibility stubs still referenced by the local game and provides a
 * local-only "full access" entitlement object.
 *
 * No function here opens a socket or performs an HTTP request.
 */
(function () {
  'use strict';

  window.__OFFLINE_BUILD__ = true;

  /* Compatibility shape for code paths that still inspect the old room state.
     There is no channel, peer, socket or reconnect loop in this build. */
  const ROOM = {
    channel: null, id: '', peer: '', code: '', side: 'A', picks: {}, bans: {}, skins: {},
    draftNotice: '', match: '', lastSeen: 0, keyboard: {}, remoteKeys: {}, remoteTaps: {},
    savedSetup: null, savedClash: null, peerConfig: null, token: '', busy: false,
    lobbySnapshot: '', sharedKeyboard: false, latency: { A: null, B: null },
    mode: 'offline', name: '', locked: false, peerNick: '', lastEmoteAt: 0,
    rules: { hp: 1, secs: 60, rnd: 0, bo: 1, stage: 'shinjuku', bans: 0, blind: 0 },
    rndPick: {}, rndForced: false,
    series: { A: 0, B: 0, over: false, winner: '' },
    rematch: { A: false, B: false }, peerLost: false, reconnect: false,
  };

  /* Local-only entitlement provider: every character, skin, emote, title and
     privilege that used to require a Bilibili follow / charge / video unlock
     is available. These methods never contact a server. */
  const yes = () => true;
  const resolved = (value) => Promise.resolve(value);
  window.ToyUnlock = {
    hasFullAccess: yes,
    isAuthorPreview: yes,
    hasMonthlyCharge: yes,
    youthAvailable: yes,
    isUnlocked: yes,
    isLocked: () => false,
    titleChargeState: yes,
    keys: [],
    activityList: () => [],
    onEnterGame() {},
    refreshMonthlyCharge: () => resolved(true),
    checkRoomCharge: () => resolved({ room: true }),
    checkFollow: () => resolved({ ok: true, author: true }),
    checkEmoteBenefit: () => resolved({ known: true, ok: true, status: 'offline' }),
    openAuthorProfile: () => resolved(false),
    openNaokoVideo: () => resolved(false),
    openMonthlyPanel() {},
    activityGo() {},
    activityVerify: () => resolved({ ok: true }),
    identityCapability: () => ({ supported: false, bound: false }),
  };

  /* Offline stand-ins for names that game.js / finale.js expect from the
     removed room module. None of these touch the network. */
  const noop = () => {};
  window.syncNickView = noop;
  function syncNickView() {}
  function friendNick() { return '玩家'; }
  function friendDisplayNick(name) { return name || '玩家'; }
  function netSend() { return false; }
  function netBye() {}
  function netReturnRoom() { return false; }
  function leaveFriendDraft() { return false; }
  function netCanStep() { return true; }
  function netAfterFrame() { return true; }
  function netWaitTick() {}
  function netApplyFrame() {}
  function netCatchupTick() {}
  function netRoundEnter() {}
  function netOnMatchFinished() {}
  function netPeerName() { return '2P'; }
  function netViewCatchup() { return false; }
  function netTouchTap() {}
  function netBeginMatch() {}
  function netBrawlStart() { return Promise.resolve(false); }
  function netTryResumeSession() {}
  function netWatchdog() {}
  function netRefreshPeerLost() {}
  function netSaveResumeSession() {}
  function netClearResumeSession() {}
  function openFriendRoom() {
    if (typeof sysToast === 'function') sysToast('离线版不包含联机对战。', 2600);
  }
  function closeFriendRoom() {}
  function friendApplyBan() {}
  function friendBanList() { return []; }
  function friendBanLocked() { return false; }
  function friendBanned() { return false; }
  function friendDraftLabel() { return '本地对战'; }
  function friendDraftStatus() { return ''; }
  function friendSetBoRule() {}
  function friendSetRndRule() {}
  function friendToggleBan() {}
  function friendToggleRandom() {}
  function showFriendDraftNotice() {}
  function draftStatusUI() {}
  function syncRematchUI() {}

  /* The game only reads this; leaving it false keeps every local mode on the
     normal single-player / local-2P code path. */
  var draft14 = false;

  /* Expose these as globals for scripts that used the old top-level names. */
  Object.assign(window, {
    syncNickView, friendNick, friendDisplayNick, netSend, netBye, netReturnRoom,
    leaveFriendDraft, netCanStep, netAfterFrame, netWaitTick, netApplyFrame,
    netCatchupTick, netRoundEnter, netOnMatchFinished, netPeerName, netViewCatchup,
    netTouchTap, netBeginMatch, netBrawlStart, netTryResumeSession, netWatchdog,
    netRefreshPeerLost, netSaveResumeSession, netClearResumeSession, openFriendRoom,
    closeFriendRoom, friendApplyBan, friendBanList, friendBanLocked, friendBanned,
    friendDraftLabel, friendDraftStatus, friendSetBoRule, friendSetRndRule,
    friendToggleBan, friendToggleRandom, showFriendDraftNotice, draftStatusUI,
    syncRematchUI,
  });
  /* game.js / finale.js refer to ROOM and draft14 as bare globals. */
  window.ROOM = ROOM;
  window.draft14 = draft14;
})();
