const RAINBOW_COLORS = [
  { id: 'red', name: 'красный', css: '#ff4466', emoji: '🔴' },
  { id: 'orange', name: 'оранжевый', css: '#ff8833', emoji: '🟠' },
  { id: 'yellow', name: 'жёлтый', css: '#ffd040', emoji: '🟡' },
  { id: 'green', name: 'зелёный', css: '#48c858', emoji: '🟢' },
  { id: 'blue', name: 'синий', css: '#48a8ff', emoji: '🔵' },
  { id: 'purple', name: 'фиолетовый', css: '#b57edc', emoji: '🟣' },
];

const RAINBOW_ROUNDS = 8;
const RAINBOW_STAR_REWARD = 2;

let rainbowRound = 0;
let rainbowTarget = null;
let rainbowLocked = false;

function openRainbowGame() {
  if (!isRainbowUnlocked(gameState)) {
    showToast(`Нужно ${RAINBOW_UNLOCK_STARS} ⭐ — собирай звёздочки!`);
    return;
  }
  playZoneJingle('rainbow');
  showOverlay('rainbow');
  document.getElementById('rainbow-complete').classList.add('hidden');
  document.getElementById('rainbow-play').classList.remove('hidden');
  rainbowLocked = false;

  if (gameState.rainbowCompleted) {
    showRainbowComplete(false);
    return;
  }

  rainbowRound = gameState.rainbowScore || 0;
  if (rainbowRound >= RAINBOW_ROUNDS) {
    onRainbowWin();
    return;
  }
  nextRainbowRound();
}

function nextRainbowRound() {
  document.getElementById('rainbow-progress').textContent =
    `Раунд ${rainbowRound + 1} из ${RAINBOW_ROUNDS}`;
  const pool = [...RAINBOW_COLORS].sort(() => Math.random() - 0.5).slice(0, 4);
  rainbowTarget = pool[Math.floor(Math.random() * pool.length)];
  document.getElementById('rainbow-prompt').textContent =
    `Найди цвет: ${rainbowTarget.name}!`;

  const grid = document.getElementById('rainbow-choices');
  grid.innerHTML = '';
  pool.sort(() => Math.random() - 0.5).forEach((col) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rainbow-color-btn';
    btn.style.background = col.css;
    btn.setAttribute('aria-label', col.name);
    btn.textContent = col.emoji;
    btn.addEventListener('click', () => pickRainbowColor(col));
    grid.appendChild(btn);
  });
  hideRainbowFeedback();
}

function pickRainbowColor(col) {
  if (rainbowLocked) return;
  rainbowLocked = true;
  if (col.id === rainbowTarget.id) {
    playCollect();
    rainbowRound += 1;
    gameState.rainbowScore = rainbowRound;
    saveState(gameState);
    showRainbowFeedback('Молодец! ✨', true);
    if (rainbowRound >= RAINBOW_ROUNDS) {
      setTimeout(onRainbowWin, 600);
    } else {
      setTimeout(() => {
        rainbowLocked = false;
        nextRainbowRound();
      }, 700);
    }
  } else {
    playTone(220, 0.15, 'sawtooth', 0.05);
    showRainbowFeedback('Попробуй ещё! 💕', false);
    setTimeout(() => { rainbowLocked = false; }, 500);
  }
}

function showRainbowFeedback(msg, ok) {
  const el = document.getElementById('rainbow-feedback');
  el.textContent = msg;
  el.className = 'rainbow-feedback' + (ok ? ' ok' : ' miss');
  el.classList.remove('hidden');
}

function hideRainbowFeedback() {
  document.getElementById('rainbow-feedback').classList.add('hidden');
}

function onRainbowWin() {
  gameState.rainbowCompleted = true;
  gameState.rainbowScore = RAINBOW_ROUNDS;
  addStars(gameState, RAINBOW_STAR_REWARD);
  addDiarySticker('rainbow');
  saveState(gameState);
  updateStarsDisplay();
  playVictoryFanfare();
  showRainbowComplete(true);
}

function showRainbowComplete(withReward) {
  document.getElementById('rainbow-play').classList.add('hidden');
  document.getElementById('rainbow-complete').classList.remove('hidden');
  document.getElementById('rainbow-complete-sub').textContent = withReward
    ? `+${RAINBOW_STAR_REWARD} ⭐! Ты знаешь все цвета!`
    : 'Ты уже прошла радугу — играй в другие зоны!';
}

function initRainbowGame() {
  document.getElementById('btn-rainbow-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('rainbow');
  });
  document.getElementById('btn-rainbow-done-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('rainbow');
  });
  document.getElementById('btn-rainbow-replay')?.addEventListener('click', () => {
    playClick();
    gameState.rainbowCompleted = false;
    gameState.rainbowScore = 0;
    saveState(gameState);
    rainbowRound = 0;
    document.getElementById('rainbow-complete').classList.add('hidden');
    document.getElementById('rainbow-play').classList.remove('hidden');
    nextRainbowRound();
  });
}
