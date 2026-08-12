const SWAT_BAD = [
  { emoji: '🪰', name: 'муха' },
  { emoji: '🐝', name: 'пчела' },
  { emoji: '🦟', name: 'комар' },
];

const SWAT_GOOD = [
  { emoji: '🦋', name: 'бабочка' },
  { emoji: '🐞', name: 'божья коровка' },
];

const SWAT_MAX_INSECTS = 6;
const SWAT_SPAWN_MS = 1400;
const SWAT_SWAT_COOLDOWN_MS = 420;
const SWAT_HIT_RADIUS = 72;

let swatInsects = [];
let swatRunning = false;
let swatAnimFrame = 0;
let swatLastSpawn = 0;
let swatLastSwat = 0;
let swatLocked = false;

function openSwatGame() {
  if (!isSwatUnlocked(gameState)) {
    showToast(`Нужно ${SWAT_UNLOCK_STARS} ⭐ — собирай звёздочки!`);
    return;
  }
  showOverlay('swat');
  document.getElementById('swat-complete').classList.add('hidden');
  document.getElementById('swat-play').classList.remove('hidden');
  swatLocked = false;

  if (gameState.swatCompleted && gameState.swatScore >= SWAT_TARGET_SCORE) {
    showSwatComplete(false);
    return;
  }

  if (gameState.swatScore >= SWAT_TARGET_SCORE && !gameState.swatCompleted) {
    onSwatWin();
    return;
  }

  startSwatSession();
}

function startSwatSession() {
  stopSwatSession();
  syncSwatScoreFromState();
  updateSwatUI();
  hideSwatFeedback();
  swatRunning = true;
  swatLastSpawn = performance.now() - SWAT_SPAWN_MS;
  swatAnimFrame = requestAnimationFrame(swatLoop);
}

function stopSwatSession() {
  swatRunning = false;
  if (swatAnimFrame) cancelAnimationFrame(swatAnimFrame);
  swatAnimFrame = 0;
  clearSwatInsects();
}

function syncSwatScoreFromState() {
  if (typeof gameState.swatScore !== 'number') gameState.swatScore = 0;
}

function saveSwatScore() {
  gameState.swatScore = Math.max(0, gameState.swatScore);
  saveState(gameState);
}

function updateSwatUI() {
  document.getElementById('swat-score').textContent = gameState.swatScore;
}

function clearSwatInsects() {
  swatInsects.forEach((bug) => bug.el.remove());
  swatInsects = [];
}

function spawnSwatInsect() {
  const arena = document.getElementById('swat-arena');
  if (!arena || swatInsects.length >= SWAT_MAX_INSECTS) return;

  const rect = arena.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  if (w < 40 || h < 40) return;

  const isBad = Math.random() < 0.62;
  const pool = isBad ? SWAT_BAD : SWAT_GOOD;
  const kind = pool[Math.floor(Math.random() * pool.length)];
  const edge = Math.floor(Math.random() * 4);
  let x;
  let y;
  let vx;
  let vy;
  const speed = 38 + Math.random() * 42;

  if (edge === 0) {
    x = Math.random() * w;
    y = -24;
    vx = (Math.random() - 0.5) * 30;
    vy = speed;
  } else if (edge === 1) {
    x = w + 24;
    y = Math.random() * h;
    vx = -speed;
    vy = (Math.random() - 0.5) * 30;
  } else if (edge === 2) {
    x = Math.random() * w;
    y = h + 24;
    vx = (Math.random() - 0.5) * 30;
    vy = -speed;
  } else {
    x = -24;
    y = Math.random() * h;
    vx = speed;
    vy = (Math.random() - 0.5) * 30;
  }

  const el = document.createElement('span');
  el.className = `swat-insect ${isBad ? 'swat-insect-bad' : 'swat-insect-good'}`;
  el.textContent = kind.emoji;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', kind.name);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  arena.appendChild(el);

  swatInsects.push({
    el,
    kind: isBad ? 'bad' : 'good',
    x,
    y,
    vx,
    vy,
    wobble: Math.random() * Math.PI * 2,
  });
}

function swatLoop(now) {
  if (!swatRunning) return;

  const arena = document.getElementById('swat-arena');
  if (!arena) return;
  const rect = arena.getBoundingClientRect();
  const dt = 1 / 60;

  if (now - swatLastSpawn >= SWAT_SPAWN_MS) {
    spawnSwatInsect();
    swatLastSpawn = now;
  }

  swatInsects = swatInsects.filter((bug) => {
    bug.wobble += dt * 4;
    bug.x += bug.vx * dt + Math.sin(bug.wobble) * 0.6;
    bug.y += bug.vy * dt + Math.cos(bug.wobble * 0.8) * 0.4;
    bug.el.style.left = `${bug.x}px`;
    bug.el.style.top = `${bug.y}px`;

    const margin = 40;
    if (bug.x < -margin || bug.x > rect.width + margin || bug.y < -margin || bug.y > rect.height + margin) {
      bug.el.remove();
      return false;
    }
    return true;
  });

  swatAnimFrame = requestAnimationFrame(swatLoop);
}

function getSwatPoint() {
  const arena = document.getElementById('swat-arena');
  const swatter = document.getElementById('swat-swatter');
  if (!arena || !swatter) return null;
  const arenaRect = arena.getBoundingClientRect();
  const swRect = swatter.getBoundingClientRect();
  return {
    x: swRect.left + swRect.width / 2 - arenaRect.left,
    y: swRect.top + 8 - arenaRect.top,
  };
}

function findSwatTarget(point) {
  let best = null;
  let bestDist = SWAT_HIT_RADIUS;
  swatInsects.forEach((bug) => {
    const dx = bug.x - point.x;
    const dy = bug.y - point.y;
    const dist = Math.hypot(dx, dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = bug;
    }
  });
  return best;
}

function playSwatMiss() {
  playTone(280, 0.06, 'square', 0.04);
}

function playSwatGoodHit() {
  playTone(180, 0.14, 'sawtooth', 0.07);
}

function playSwatBadHit() {
  playCollect();
}

function showSwatFeedback(text, ok) {
  const fb = document.getElementById('swat-feedback');
  fb.textContent = text;
  fb.classList.remove('hidden', 'swat-feedback-ok', 'swat-feedback-bad');
  fb.classList.add(ok ? 'swat-feedback-ok' : 'swat-feedback-bad');
  clearTimeout(showSwatFeedback._timer);
  showSwatFeedback._timer = setTimeout(() => hideSwatFeedback(), 900);
}

function hideSwatFeedback() {
  const fb = document.getElementById('swat-feedback');
  if (fb) fb.classList.add('hidden');
}

function animateSwat() {
  const swatter = document.getElementById('swat-swatter');
  if (!swatter) return;
  swatter.classList.remove('swat-swing');
  void swatter.offsetWidth;
  swatter.classList.add('swat-swing');
}

function removeSwatInsect(bug) {
  const idx = swatInsects.indexOf(bug);
  if (idx >= 0) swatInsects.splice(idx, 1);
  bug.el.classList.add('swat-insect-hit');
  setTimeout(() => bug.el.remove(), 180);
}

function trySwat() {
  if (swatLocked || !swatRunning) return;
  const now = performance.now();
  if (now - swatLastSwat < SWAT_SWAT_COOLDOWN_MS) return;
  swatLastSwat = now;

  animateSwat();
  const point = getSwatPoint();
  if (!point) return;

  const target = findSwatTarget(point);
  if (!target) {
    playSwatMiss();
    showSwatFeedback('Мимо!', false);
    return;
  }

  removeSwatInsect(target);

  if (target.kind === 'bad') {
    gameState.swatScore += 1;
    playSwatBadHit();
    showSwatFeedback('+1 балл!', true);
  } else {
    gameState.swatScore = Math.max(0, gameState.swatScore - 1);
    playSwatGoodHit();
    showSwatFeedback('−1 балл! Это дружелюбное насекомое', false);
  }

  saveSwatScore();
  updateSwatUI();

  if (gameState.swatScore >= SWAT_TARGET_SCORE) {
    onSwatWin();
  }
}

function onSwatWin() {
  swatLocked = true;
  stopSwatSession();
  playSuccess();
  addStars(gameState, SWAT_STAR_REWARD);
  addDiarySticker('swat');
  gameState.swatCompleted = true;
  saveState(gameState);
  updateStarsDisplay();
  showToast(`+${SWAT_STAR_REWARD} звёздочки! ⭐`);
  setTimeout(() => showSwatComplete(true), 700);
}

function showSwatComplete(justFinished) {
  document.getElementById('swat-play').classList.add('hidden');
  document.getElementById('swat-complete').classList.remove('hidden');
  const sub = document.getElementById('swat-complete-sub');
  if (justFinished) {
    sub.textContent = 'Ты отлично охотишься на насекомых! Сыграй ещё — снова будут звёздочки!';
  } else {
    sub.textContent = 'Собери 20 баллов — получишь 2 звёздочки!';
  }
}

function replaySwatGame() {
  gameState.swatScore = 0;
  gameState.swatCompleted = false;
  saveState(gameState);
  document.getElementById('swat-complete').classList.add('hidden');
  document.getElementById('swat-play').classList.remove('hidden');
  swatLocked = false;
  startSwatSession();
}

function initSwatGame() {
  document.getElementById('btn-swat-home').addEventListener('click', () => {
    playClick();
    stopSwatSession();
    hideOverlay('swat');
  });

  document.getElementById('btn-swat-done-home').addEventListener('click', () => {
    playClick();
    stopSwatSession();
    hideOverlay('swat');
  });

  document.getElementById('btn-swat-replay').addEventListener('click', () => {
    playClick();
    replaySwatGame();
  });

  document.getElementById('btn-swat-swat').addEventListener('click', () => {
    trySwat();
  });

  window.addEventListener('keydown', (e) => {
    const screen = document.getElementById('screen-swat');
    if (!screen || screen.classList.contains('hidden')) return;
    if (e.key === ' ') {
      e.preventDefault();
      trySwat();
    }
  });
}
