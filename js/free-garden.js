const FREE_FLOWER_TYPES = ['daisy', 'tulip', 'sunflower', 'rose', 'lavender', 'poppy', 'lily'];

const FREE_FLOWER_LABELS = {
  daisy: '🌼', tulip: '🌷', sunflower: '🌻', rose: '🌹',
  lavender: '💜', poppy: '🌺', lily: '🤍',
};

let freeBouquetSession = [];

function resetFreeBouquetSession() {
  freeBouquetSession = [];
  updateFreeGardenUI();
  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();
}

function collectFreeFlower3D(flowerMesh) {
  if (flowerMesh.userData.collected) return;
  playCollect();
  flowerMesh.userData.collected = true;
  flowerMesh.visible = false;
  freeBouquetSession.push(flowerMesh.userData.type);
  updateFreeGardenUI();
  if (Game3D.updateHandBouquet) Game3D.updateHandBouquet();
}

function updateFreeGardenUI() {
  const el = document.getElementById('free-bouquet-count');
  if (el) el.textContent = freeBouquetSession.length;
}

function enterFreeGarden() {
  resetFreeBouquetSession();
  Game3D.loadWorld('free-garden');
}

function exitFreeGardenToHub() {
  if (freeBouquetSession.length > 0) {
    gameState.vaseBouquet = [...freeBouquetSession];
    saveState(gameState);
    addDiarySticker('free-garden');
    showToast(`Букет из ${freeBouquetSession.length} цветов в вазе! 💐`);
  }
  Game3D.loadWorld('hub');
}

function getBouquetListForDisplay(list) {
  return Array.isArray(list) ? list : [];
}
