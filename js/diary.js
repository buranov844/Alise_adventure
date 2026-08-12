const DIARY_STICKERS = [
  { id: 'garden', emoji: '🌸', name: 'Сад' },
  { id: 'counting', emoji: '🔢', name: 'Счёт' },
  { id: 'swat', emoji: '🪰', name: 'Мухи' },
  { id: 'rainbow', emoji: '🌈', name: 'Радуга' },
  { id: 'cloud', emoji: '☁️', name: 'Облака' },
  { id: 'rocket', emoji: '🚀', name: 'Ракета' },
  { id: 'free-garden', emoji: '🏺', name: 'Ваза' },
  { id: 'gift', emoji: '💐', name: 'Подарок' },
];

function ensureDiary(state) {
  if (!Array.isArray(state.diaryStickers)) state.diaryStickers = [];
}

function addDiarySticker(id) {
  ensureDiary(gameState);
  if (!gameState.diaryStickers.includes(id)) {
    gameState.diaryStickers.push(id);
    saveState(gameState);
  }
}

function openDiary() {
  playZoneJingle('diary');
  showOverlay('diary');
  renderDiary();
}

function renderDiary() {
  ensureDiary(gameState);
  const grid = document.getElementById('diary-stickers');
  if (!grid) return;
  grid.innerHTML = '';
  DIARY_STICKERS.forEach((st) => {
    const got = gameState.diaryStickers.includes(st.id);
    const card = document.createElement('div');
    card.className = 'diary-sticker' + (got ? ' got' : ' locked');
    card.innerHTML = `
      <span class="diary-sticker-emoji">${got ? st.emoji : '❓'}</span>
      <span class="diary-sticker-name">${st.name}</span>
    `;
    grid.appendChild(card);
  });
  document.getElementById('diary-count').textContent = gameState.diaryStickers.length;
}

function initDiary() {
  document.getElementById('btn-diary')?.addEventListener('click', () => {
    playClick();
    openDiary();
  });
  document.getElementById('btn-diary-home')?.addEventListener('click', () => {
    playClick();
    hideOverlay('diary');
  });
}
