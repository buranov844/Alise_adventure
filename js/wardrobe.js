let gameState = loadState();

function updateAliseAppearance() {
  updateAlise3DOutfit();
}

function renderWardrobeItems() {
  WardrobePreview.start();
  WardrobePreview.updateOutfit();
  renderItemGrid('hats', HATS, gameState.hat, (id) => selectHat(id));
  renderItemGrid('accessories', ACCESSORIES, gameState.accessory, (id) => selectAccessory(id));
}

function renderItemGrid(type, items, selectedId, onSelect) {
  const container = document.getElementById(`items-${type}`);
  if (!container) return;
  container.innerHTML = '';

  items.forEach((item) => {
    const unlocked = item.id === 'none' || isUnlocked(gameState, item.id);
    const selected = selectedId === item.id;
    const card = document.createElement('button');
    card.className = 'item-card' + (selected ? ' selected' : '') + (!unlocked ? ' locked-item' : '');
    card.innerHTML = `
      <span class="item-emoji">${item.emoji}</span>
      <span class="item-name">${item.name}</span>
      ${!unlocked ? `<span class="item-cost">${item.cost} ⭐</span>` : ''}
      ${item.ability ? `<span class="item-ability">${item.ability}</span>` : ''}
    `;

    card.addEventListener('click', () => {
      playClick();
      if (!unlocked) {
        if (canAfford(gameState, item.cost)) {
          gameState.stars -= item.cost;
          unlockItem(gameState, item.id);
          onSelect(item.id);
          saveState(gameState);
          updateStarsDisplay();
          renderWardrobeItems();
          showToast(`Открыто: ${item.name}!`);
        } else {
          showToast('Нужно больше звёздочек ⭐');
        }
        return;
      }
      onSelect(item.id);
      saveState(gameState);
      renderWardrobeItems();
    });

    container.appendChild(card);
  });
}

function selectHat(id) {
  gameState.hat = id;
  updateAliseAppearance();
  updateAlise3DOutfit();
}

function selectAccessory(id) {
  gameState.accessory = id;
  updateAliseAppearance();
  updateAlise3DOutfit();
}

function initWardrobeTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`items-${btn.dataset.tab}`).classList.add('active');
    });
  });
}
