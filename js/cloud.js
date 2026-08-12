const CLOUD_TARGET = 15;
const CLOUD_STAR_REWARD = 2;
const CLOUD_SPAWN_MS = 900;
const CLOUD_MAX = 5;

let cloudScore = 0;
let cloudRunning = false;
let cloudAnim = 0;
let cloudLastSpawn = 0;
let cloudLocked = false;
let cloudItems = [];

function openCloudGame() {
  if (!isCloudUnlocked(gameState)) {
    showToast(`Нужно ${CLOUD_UNLOCK_STARS} ⭐ — собирай звёздочки!`);
    return;
  }
  playZoneJingle('cloud');
  showOverlay('cloud');
  document.getElementById('cloud-complete').classList.add('hidden');
  document.getElementById('cloud-play').classList.remove('hidden');
  cloudLocked = false;

  if (gameState.cloudCompleted && cloudScoreFromState() >= CLOUD_TARGET) {
    showCloudComplete(false);
    return;
  }

  if (cloudScoreFromState() >= CLOUD_TARGET && !gameState.cloudCompleted) {
    onCloudWin();
    return;
  }

  startCloudSession();
}

function cloudScoreFromState() {
  return typeof gameState.cloudScore === 'number' ? gameState.cloudScore : 0;
}

function startCloudSession() {
  stopCloudSession();
  cloudScore = cloudScoreFromState();
  updateCloudUI();
  cloudRunning = true;
  cloudLastSpawn = performance.now() - CLOUD_SPAWN_MS;
  cloudAnim = requestAnimationFrame(cloudLoop);
}

function stopCloudSession() {
  cloudRunning = false;
  if (cloudAnim) cancelAnimationFrame(cloudAnim);
  cloudAnim = 0;
  cloudItems.forEach((c) => c.el.remove());
  cloudItems = [];
}

function updateCloudUI() {
  document.getElementById('cloud-score').textContent = cloudScore;
}

function spawnCloud() {
  const arena = document.getElementById('cloud-arena');
  if (!arena || cloudItems.length >= CLOUD_MAX) return;
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'cloud-catch';
  el.textContent = ['☁️', '🌤️', '⛅'][Math.floor(Math.random() * 3)];
  const size = 48 + Math.random() * 28;
  el.style.fontSize = `${size}px`;
  el.style.left = `${8 + Math.random() * 72}%`;
  el.style.top = `${10 + Math.random() * 55}%`;
  const speed = 0.4 + Math.random() * 0.6;
  el.addEventListener('click', () => catchCloud(el));
  arena.appendChild(el);
  cloudItems.push({ el, speed, drift: (Math.random() - 0.5) * 0.3 });
}

function catchCloud(el) {
  if (cloudLocked) return;
  playCollect();
  cloudScore += 1;
  gameState.cloudScore = cloudScore;
  saveState(gameState);
  updateCloudUI();
  el.classList.add('cloud-popped');
  setTimeout(() => el.remove(), 200);
  cloudItems = cloudItems.filter((c) => c.el !== el);
  if (cloudScore >= CLOUD_TARGET) {
    cloudLocked = true;
    setTimeout(onCloudWin, 400);
  }
}

function cloudLoop(now) {
  if (!cloudRunning) return;
  if (now - cloudLastSpawn > CLOUD_SPAWN_MS) {
    cloudLastSpawn = now;
    spawnCloud();
  }
  cloudItems.forEach((c) => {
    const top = parseFloat(c.el.style.top) + c.speed * 0.08;
    const left = parseFloat(c.el.style.left) + c.drift * 0.05;
    c.el.style.top = `${top}%`;
    c.el.style.left = `${left}%`;
    if (top > 95) {
      c.el.remove();
      c.el._gone = true;
    }
  });
  cloudItems = cloudItems.filter((c) => !c.el._gone);
  cloudAnim = requestAnimationFrame(cloudLoop);
}

function onCloudWin() {
  stopCloudSession();
  gameState.cloudCompleted = true;
  gameState.cloudScore = CLOUD_TARGET;
  addStars(gameState, CLOUD_STAR_REWARD);
  addDiarySticker('cloud');
  saveState(gameState);
  updateStarsDisplay();
  playVictoryFanfare();
  showCloudComplete(true);
}

function showCloudComplete(withReward) {
  document.getElementById('cloud-play').classList.add('hidden');
  document.getElementById('cloud-complete').classList.remove('hidden');
  document.getElementById('cloud-complete-sub').textContent = withReward
    ? `+${CLOUD_STAR_REWARD} ⭐! Облака пойманы!`
    : 'Ты уже ловила облака — попробуй ракету! 🚀';
}

function initCloudGame() {
  document.getElementById('btn-cloud-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('cloud');
  });
  document.getElementById('btn-cloud-done-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('cloud');
  });
  document.getElementById('btn-cloud-replay')?.addEventListener('click', () => {
    playClick();
    gameState.cloudCompleted = false;
    gameState.cloudScore = 0;
    saveState(gameState);
    cloudLocked = false;
    document.getElementById('cloud-complete').classList.add('hidden');
    document.getElementById('cloud-play').classList.remove('hidden');
    startCloudSession();
  });
}
