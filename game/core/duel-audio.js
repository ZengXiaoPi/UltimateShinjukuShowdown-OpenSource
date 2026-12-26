const todoDuelMusic = new Audio('bgm/todo-duel.m4a');
todoDuelMusic.preload = 'none';
let todoDuelMusicSeq = null;
let todoDuelPreviousMusic = null;
let todoDuelMusicPending = null;
let todoDuelMusicFailed = null;
function restoreTodoDuelBgm() {
  const previous = todoDuelPreviousMusic;
  todoDuelPreviousMusic = null;
  if (previous && ['play', 'win', 'lose'].includes(state)) bgmPlay(previous);
}
function syncTodoDuelMusic() {
  const seeking = replayOn && replaySeekTarget !== null;
  const seq = state === 'play' && !seeking ? todoActiveDuel() : null;
  const tail = !seq && !seeking && state === 'play' && todoDuelPreviousMusic &&
    todoDuelMusicSeq && !todoDuelMusic.ended && frame >= todoDuelMusicSeq.start + TODO_DUEL_FRAMES;
  const active = settings.bgm > 0 ? (seq || (tail ? todoDuelMusicSeq : null)) : null;
  if (todoDuelMusicSeq !== active) {
    todoDuelMusic.pause();
    todoDuelMusicPending = null;
    todoDuelMusicFailed = null;
    todoDuelMusicSeq = active;
    if (settings.bgm > 0) restoreTodoDuelBgm();
    else {
      if (todoDuelPreviousMusic) bgmResumeOnVolume = true;
      todoDuelPreviousMusic = null;
    }
  }
  if (!active || todoDuelMusicFailed === active) return;
  todoDuelMusic.volume = BGM_VOLUME * settings.bgm;
  if (paused) { todoDuelMusic.pause(); return; }
  if (todoDuelMusic.error || (!tail && todoDuelMusic.ended && todoDuelPreviousMusic)) {
    todoDuelMusicFailed = active;
    restoreTodoDuelBgm();
    return;
  }
  if (todoDuelMusic.readyState < 3) {
    if (todoDuelPreviousMusic) restoreTodoDuelBgm();
    return;
  }
  if (!todoDuelPreviousMusic && (!bgmAudio || bgmAudio.paused)) return;
  if (todoDuelMusicPending) return;
  if (!tail) {
    const elapsed = (frame - active.start) / 60;
    if (elapsed >= 11) return;
    todoDuelMusic.playbackRate = replayOn ? replaySpeed : 1;
    if (Math.abs(todoDuelMusic.currentTime - elapsed) > .18) todoDuelMusic.currentTime = elapsed;
  }
  if (todoDuelPreviousMusic && !todoDuelMusic.paused) return;
  const previous = todoDuelPreviousMusic || bgmAudio;
  const attempt = todoDuelMusic.play();
  todoDuelMusicPending = attempt;
  attempt.then(() => {
    if (todoDuelMusicPending !== attempt) return;
    todoDuelMusicPending = null;
    if (paused || !(settings.bgm > 0) || state !== 'play' ||
        (todoActiveDuel() !== active && !tail) || todoDuelMusic.paused) {
      todoDuelMusic.pause();
      return;
    }
    todoDuelPreviousMusic = previous;
    previous.pause();
  }, () => {
    if (todoDuelMusicPending !== attempt) return;
    todoDuelMusicPending = null;
    if (!paused) todoDuelMusicFailed = active;
    restoreTodoDuelBgm();
  });
}
