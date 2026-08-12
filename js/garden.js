const BOUQUET_GOALS = { daisy: 3, tulip: 2, sunflower: 1 };

let gardenCounts = { daisy: 0, tulip: 0, sunflower: 0 };
let bouquetReady = false;

function resetGarden() {
  gardenCounts = { daisy: 0, tulip: 0, sunflower: 0 };
  bouquetReady = false;
  updateGardenUI();
  document.getElementById('bouquet-complete').classList.add('hidden');
  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();
}

function collectFlower3D(flowerMesh) {
  if (flowerMesh.userData.collected || bouquetReady) return;

  const type = flowerMesh.userData.type;
  if (gardenCounts[type] >= BOUQUET_GOALS[type]) {
    showToast('Этих цветов уже достаточно!');
    playClick();
    return;
  }

  playCollect();
  flowerMesh.userData.collected = true;
  flowerMesh.visible = false;
  gardenCounts[type]++;
  updateGardenUI();
  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();

  if (isBouquetComplete()) {
    bouquetReady = true;
    pauseWorld();
    document.getElementById('dpad').classList.add('hidden');
    document.getElementById('interact-prompt').classList.add('hidden');
    document.getElementById('bouquet-complete').classList.remove('hidden');
    playSuccess();
    if (!gameState.gardenCompleted) {
      addStars(gameState, 3);
      gameState.gardenCompleted = true;
      saveState(gameState);
      updateStarsDisplay();
      showToast('+3 звёздочки! ⭐');
    }
  }
}

function isBouquetComplete() {
  return Object.keys(BOUQUET_GOALS).every((k) => gardenCounts[k] >= BOUQUET_GOALS[k]);
}

function updateGardenUI() {
  document.getElementById('count-daisy').textContent = gardenCounts.daisy;
  document.getElementById('count-tulip').textContent = gardenCounts.tulip;
  document.getElementById('count-sunflower').textContent = gardenCounts.sunflower;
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
    });
  });

  document.getElementById('btn-home-after-gift').addEventListener('click', () => {
    playClick();
    hideOverlay('gift');
    goToHub();
    resetGarden();
  });
}
