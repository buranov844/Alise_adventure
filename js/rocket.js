const ROCKET_TARGET = 10;
const ROCKET_STAR_REWARD = 2;
const ROCKET_SPEED = 4.5;

let rocketScore = 0;
let rocketRunning = false;
let rocketAnim = 0;
let rocketPos = { x: 50, y: 70 };
let rocketStars = [];
let rocketKeys = {};
let rocketLocked = false;

function openRocketGame() {
  if (!isRocketUnlocked(gameState)) {
    showToast(`Нужно ${ROCKET_UNLOCK_STARS} ⭐ — собирай звёздочки!`);
    return;
  }
  playZoneJingle('rocket');
  showOverlay('rocket');
  document.getElementById('rocket-complete').classList.add('hidden');
  document.getElementById('rocket-play').classList.remove('hidden');
  rocketLocked = false;

  if (gameState.rocketCompleted && rocketScoreFromState() >= ROCKET_TARGET) {
    showRocketComplete(false);
    return;
  }

  if (rocketScoreFromState() >= ROCKET_TARGET && !gameState.rocketCompleted) {
    onRocketWin();
    return;
  }

  startRocketSession();
}

function rocketScoreFromState() {
  return typeof gameState.rocketScore === 'number' ? gameState.rocketScore : 0;
}

function startRocketSession() {
  stopRocketSession();
  rocketScore = rocketScoreFromState();
  rocketPos = { x: 50, y: 70 };
  updateRocketUI();
  spawnRocketStar();
  rocketRunning = true;
  rocketAnim = requestAnimationFrame(rocketLoop);
}

function stopRocketSession() {
  rocketRunning = false;
  if (rocketAnim) cancelAnimationFrame(rocketAnim);
  rocketAnim = 0;
  rocketStars.forEach((s) => s.el.remove());
  rocketStars = [];
}

function updateRocketUI() {
  document.getElementById('rocket-score').textContent = rocketScore;
  const ship = document.getElementById('rocket-ship');
  if (ship) {
    ship.style.left = `${rocketPos.x}%`;
    ship.style.top = `${rocketPos.y}%`;
  }
}

function spawnRocketStar() {
  const arena = document.getElementById('rocket-arena');
  if (!arena) return;
  const el = document.createElement('span');
  el.className = 'rocket-star';
  el.textContent = '⭐';
  el.style.left = `${15 + Math.random() * 70}%`;
  el.style.top = `${10 + Math.random() * 45}%`;
  arena.appendChild(el);
  rocketStars.push({ el, x: parseFloat(el.style.left), y: parseFloat(el.style.top) });
}

function rocketLoop() {
  if (!rocketRunning) return;
  let dx = 0;
  let dy = 0;
  if (rocketKeys.left) dx -= 1;
  if (rocketKeys.right) dx += 1;
  if (rocketKeys.up) dy -= 1;
  if (rocketKeys.down) dy += 1;
  if (dx || dy) {
    const len = Math.sqrt(dx * dx + dy * dy);
    rocketPos.x = Math.max(5, Math.min(90, rocketPos.x + (dx / len) * ROCKET_SPEED * 0.35));
    rocketPos.y = Math.max(15, Math.min(85, rocketPos.y + (dy / len) * ROCKET_SPEED * 0.35));
    updateRocketUI();
  }

  rocketStars.forEach((s) => {
    const dist = Math.hypot(rocketPos.x - s.x, rocketPos.y - s.y);
    if (dist < 8) {
      playCollect();
      rocketScore += 1;
      gameState.rocketScore = rocketScore;
      saveState(gameState);
      updateRocketUI();
      s.el.classList.add('rocket-star-got');
      setTimeout(() => s.el.remove(), 150);
      s.gone = true;
      if (rocketScore >= ROCKET_TARGET) {
        rocketLocked = true;
        setTimeout(onRocketWin, 400);
      } else {
        setTimeout(spawnRocketStar, 300);
      }
    }
  });
  rocketStars = rocketStars.filter((s) => !s.gone);

  rocketAnim = requestAnimationFrame(rocketLoop);
}

function onRocketWin() {
  stopRocketSession();
  gameState.rocketCompleted = true;
  gameState.rocketScore = ROCKET_TARGET;
  addStars(gameState, ROCKET_STAR_REWARD);
  addDiarySticker('rocket');
  saveState(gameState);
  updateStarsDisplay();
  playVictoryFanfare();
  showRocketComplete(true);
}

function showRocketComplete(withReward) {
  document.getElementById('rocket-play').classList.add('hidden');
  document.getElementById('rocket-complete').classList.remove('hidden');
  document.getElementById('rocket-complete-sub').textContent = withReward
    ? `+${ROCKET_STAR_REWARD} ⭐! Космос покорён!`
    : 'Ты уже летала на ракете — отлично!';
}

function initRocketGame() {
  const onKey = (e, down) => {
    if (document.getElementById('screen-rocket').classList.contains('hidden')) return;
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    const k = map[e.key];
    if (k) {
      e.preventDefault();
      rocketKeys[k] = down;
    }
  };
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));

  document.getElementById('btn-rocket-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('rocket');
  });
  document.getElementById('btn-rocket-done-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('rocket');
  });
  document.getElementById('btn-rocket-replay')?.addEventListener('click', () => {
    playClick();
    gameState.rocketCompleted = false;
    gameState.rocketScore = 0;
    saveState(gameState);
    rocketLocked = false;
    document.getElementById('rocket-complete').classList.add('hidden');
    document.getElementById('rocket-play').classList.remove('hidden');
    startRocketSession();
  });
}
