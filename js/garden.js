const GARDEN_FLOWER_TYPES = ['daisy', 'tulip', 'sunflower'];
const GARDEN_GOAL_MAX = 7;

let gardenCounts = { daisy: 0, tulip: 0, sunflower: 0 };
let bouquetReady = false;

function emptyGardenCounts() {
  return { daisy: 0, tulip: 0, sunflower: 0 };
}

function getGardenGoals() {
  return gameState.gardenGoals || { daisy: 3, tulip: 2, sunflower: 1 };
}

function generateGardenGoals() {
  const pick = () => 1 + Math.floor(Math.random() * GARDEN_GOAL_MAX);
  return { daisy: pick(), tulip: pick(), sunflower: pick() };
}

function ensureGardenQuest() {
  if (!gameState.gardenGoals) {
    gameState.gardenQuestIndex = gameState.gardenQuestIndex || 1;
    gameState.gardenGoals = generateGardenGoals();
    gameState.gardenCounts = emptyGardenCounts();
    gameState.gardenBouquetReady = false;
    saveState(gameState);
  }
  if (!gameState.gardenCounts) {
    gameState.gardenCounts = emptyGardenCounts();
    saveState(gameState);
  }
}

function syncGardenFromState() {
  ensureGardenQuest();
  gardenCounts = { ...gameState.gardenCounts };
  bouquetReady = !!gameState.gardenBouquetReady;
}

function saveGardenToState() {
  gameState.gardenCounts = { ...gardenCounts };
  gameState.gardenBouquetReady = bouquetReady;
  saveState(gameState);
}

function startNextGardenQuest() {
  gameState.gardenQuestIndex = (gameState.gardenQuestIndex || 1) + 1;
  gameState.gardenGoals = generateGardenGoals();
  gameState.gardenCounts = emptyGardenCounts();
  gameState.gardenBouquetReady = false;
  gardenCounts = { ...gameState.gardenCounts };
  bouquetReady = false;
  saveState(gameState);
}

function initGardenSession() {
  syncGardenFromState();
  updateGardenUI();
  if (Game3D.applySavedGardenCollects) Game3D.applySavedGardenCollects();
  document.getElementById('bouquet-complete').classList.add('hidden');
  document.getElementById('dpad').classList.remove('hidden');
  document.getElementById('interact-prompt').classList.add('hidden');

  if (bouquetReady) {
    pauseWorld();
    document.getElementById('dpad').classList.add('hidden');
    document.getElementById('interact-prompt').classList.add('hidden');
    document.getElementById('bouquet-complete').classList.remove('hidden');
  }

  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();
}

function resetGarden() {
  startNextGardenQuest();
  updateGardenUI();
  document.getElementById('bouquet-complete').classList.add('hidden');
  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();
}

function collectFlower3D(flowerMesh) {
  if (flowerMesh.userData.collected || bouquetReady) return;

  const type = flowerMesh.userData.type;
  const goals = getGardenGoals();
  if (gardenCounts[type] >= goals[type]) {
    showToast('Этих цветов уже достаточно!');
    playClick();
    return;
  }

  playCollect();
  flowerMesh.userData.collected = true;
  flowerMesh.visible = false;
  gardenCounts[type]++;
  saveGardenToState();
  updateGardenUI();
  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();

  if (isBouquetComplete()) {
    bouquetReady = true;
    saveGardenToState();
    pauseWorld();
    document.getElementById('dpad').classList.add('hidden');
    document.getElementById('interact-prompt').classList.add('hidden');
    document.getElementById('bouquet-complete').classList.remove('hidden');
    playSuccess();
    addStars(gameState, 2);
    addDiarySticker('garden');
    saveState(gameState);
    updateStarsDisplay();
    showToast('+2 звёздочки! ⭐');
  }
}

function isBouquetComplete() {
  const goals = getGardenGoals();
  return GARDEN_FLOWER_TYPES.every((k) => gardenCounts[k] >= goals[k]);
}

function updateGardenUI() {
  const goals = getGardenGoals();
  const roundLabel = document.getElementById('garden-round-label');
  if (roundLabel) roundLabel.textContent = `Букет №${gameState.gardenQuestIndex || 1}`;

  document.getElementById('count-daisy').textContent = gardenCounts.daisy;
  document.getElementById('count-tulip').textContent = gardenCounts.tulip;
  document.getElementById('count-sunflower').textContent = gardenCounts.sunflower;
  document.getElementById('goal-daisy').textContent = goals.daisy;
  document.getElementById('goal-tulip').textContent = goals.tulip;
  document.getElementById('goal-sunflower').textContent = goals.sunflower;
}

function initGiftScreen() {
  document.getElementById('btn-gift').addEventListener('click', () => {
    playClick();
    document.getElementById('bouquet-complete').classList.add('hidden');
    showOverlay('gift');
    document.getElementById('gift-reaction').classList.add('hidden');
    document.getElementById('btn-home-after-gift').classList.add('hidden');
  });

  document.querySelectorAll('.gift-card').forEach((card) => {
    card.addEventListener('click', () => {
      const member = card.dataset.member;
      if (member === 'elvis') {
        playMeow();
      } else if (member === 'denka') {
        playDenkaGift();
      } else if (member === 'mom') {
        playMomGift();
      } else {
        playSuccess();
      }
      const reaction = document.getElementById('gift-reaction');
      reaction.textContent = GIFT_MESSAGES[member];
      reaction.classList.remove('hidden');
      document.getElementById('btn-home-after-gift').classList.remove('hidden');
      addDiarySticker('gift');
    });
  });

  document.getElementById('btn-home-after-gift').addEventListener('click', () => {
    playClick();
    hideOverlay('gift');
    goToHub();
    resetGarden();
  });
}
