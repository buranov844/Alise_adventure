let audioCtx = null;
let meowAudio = null;
let denkaGiftAudio = null;
let momGiftAudio = null;

function getMeowAudio() {
  if (!meowAudio) {
    meowAudio = new Audio('assets/sounds/elvis-meow.mp3');
    meowAudio.preload = 'auto';
  }
  return meowAudio;
}

function getDenkaGiftAudio() {
  if (!denkaGiftAudio) {
    denkaGiftAudio = new Audio('assets/sounds/denka-gift.mp3');
    denkaGiftAudio.preload = 'auto';
  }
  return denkaGiftAudio;
}

function getMomGiftAudio() {
  if (!momGiftAudio) {
    momGiftAudio = new Audio('assets/sounds/mom-gift.ogg');
    momGiftAudio.preload = 'auto';
  }
  return momGiftAudio;
}

function getAudio() {
  if (!gameState.soundOn) return null;
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', volume = 0.08) {
  const ctx = getAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.stop(ctx.currentTime + duration);
}

function playClick() {
  playTone(520, 0.08);
}

function playCollect() {
  playTone(660, 0.1);
  setTimeout(() => playTone(880, 0.12), 80);
}

function playSuccess() {
  [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.15), i * 100));
}

function playMeowSynth() {
  const ctx = getAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';

  osc.frequency.setValueAtTime(680, now);
  osc.frequency.linearRampToValueAtTime(500, now + 0.09);
  osc.frequency.exponentialRampToValueAtTime(260, now + 0.25);
  osc.frequency.exponentialRampToValueAtTime(200, now + 0.52);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.17, now + 0.03);
  gain.gain.setValueAtTime(0.14, now + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.58);
}

function playMeow() {
  if (!gameState.soundOn) return;
  const audio = getMeowAudio();
  audio.volume = 0.85;
  audio.currentTime = 0;
  audio.play().catch(() => playMeowSynth());
}

function playDenkaGift() {
  if (!gameState.soundOn) return;
  const audio = getDenkaGiftAudio();
  audio.volume = 0.85;
  audio.currentTime = 0;
  audio.play().catch(() => playSuccess());
}

function playMomGift() {
  if (!gameState.soundOn) return;
  const audio = getMomGiftAudio();
  audio.volume = 0.85;
  audio.currentTime = 0;
  audio.play().catch(() => playSuccess());
}

function showOverlay(name) {
  pauseWorld();
  document.getElementById(`screen-${name}`).classList.remove('hidden');
  document.getElementById('controls-hint').classList.add('hidden');
  document.getElementById('dpad').classList.add('hidden');
}

function hideOverlay(name) {
  document.getElementById(`screen-${name}`).classList.add('hidden');
  if (name === 'wardrobe' && typeof WardrobePreview !== 'undefined') WardrobePreview.stop();
  document.getElementById('controls-hint').classList.remove('hidden');
  document.getElementById('dpad').classList.remove('hidden');
  resumeWorld();
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2200);
}

function updateStarsDisplay() {
  document.getElementById('stars-count').textContent = gameState.stars;
}

function initNavigation() {
  document.querySelectorAll('.back-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      hideOverlay('wardrobe');
    });
  });

  document.getElementById('sound-toggle').addEventListener('click', () => {
    gameState.soundOn = !gameState.soundOn;
    saveState(gameState);
    document.getElementById('sound-toggle').textContent = gameState.soundOn ? '🔊' : '🔇';
    if (gameState.soundOn) playClick();
  });
}

function init() {
  updateStarsDisplay();
  updateAliseAppearance();
  initWardrobeTabs();
  initGiftScreen();
  initCountingGame();
  initNavigation();
  initStartScreen();
  document.getElementById('sound-toggle').textContent = gameState.soundOn ? '🔊' : '🔇';
  startGame3D();
  pauseWorld();
}

function initStartScreen() {
  document.getElementById('btn-start').addEventListener('click', () => {
    playSuccess();
    document.getElementById('screen-start').classList.add('hidden');
    resumeWorld();
  });
}

document.addEventListener('DOMContentLoaded', init);
