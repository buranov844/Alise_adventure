const STORAGE_KEY = 'alise-adventure-v1';

const DEFAULT_STATE = {
  stars: 0,
  hat: 'flower-crown',
  accessory: 'backpack',
  unlockedItems: ['flower-crown', 'panama', 'backpack'],
  gardenCompleted: false,
  countingTask: 0,
  countingCompleted: false,
  countingStarsMilestone: 0,
  vaseBouquet: [],
  soundOn: true,
};

const HATS = [
  { id: 'none', emoji: '✖️', name: 'Без шапки', cost: 0 },
  { id: 'flower-crown', emoji: '🌸', name: 'Цветочный венок', cost: 0 },
  { id: 'crown', emoji: '👑', name: 'Корона', cost: 3 },
  { id: 'bunny-ears', emoji: '🐰', name: 'Заячьи ушки', cost: 2 },
  { id: 'cat-ears', emoji: '🐱', name: 'Кошачьи ушки', cost: 2 },
  { id: 'witch-hat', emoji: '🧙', name: 'Шляпа волшебницы', cost: 4 },
  { id: 'sauna-hat', emoji: '🎩', name: 'Шапка для сауны', cost: 2 },
  { id: 'panama', emoji: '👒', name: 'Панамка', cost: 0 },
  { id: 'cap', emoji: '🧢', name: 'Кепка', cost: 2 },
  { id: 'doctor-hat', emoji: '👩‍⚕️', name: 'Шапочка доктора', cost: 3 },
];

const ACCESSORIES = [
  { id: 'none', emoji: '✖️', name: 'Без аксессуара', cost: 0 },
  { id: 'backpack', emoji: '🎒', name: 'Рюкзачок', cost: 0 },
  { id: 'purse', emoji: '👜', name: 'Сумочка', cost: 2 },
  { id: 'balloon', emoji: '🎈', name: 'Воздушный шарик', cost: 2 },
  { id: 'wand', emoji: '🪄', name: 'Волшебная палочка', cost: 4, ability: 'Превращает предметы' },
  { id: 'umbrella', emoji: '🌂', name: 'Зонтик', cost: 2 },
  { id: 'net', emoji: '🦋', name: 'Сачок', cost: 3 },
  { id: 'magnifier', emoji: '🔍', name: 'Лупа', cost: 4, ability: 'Находит секреты' },
  { id: 'wings', emoji: '🦋', name: 'Крылья', cost: 5, ability: 'Можно летать' },
  { id: 'binoculars', emoji: '🔭', name: 'Бинокль', cost: 4, ability: 'Видит спрятанное' },
];

const GIFT_MESSAGES = {
  mom: 'Мама Настя очень рада! 💕',
  dad: 'Папа Слава улыбается! 😊',
  denka: 'Дэнька хихикает! 👶',
  elvis: 'Элвис мурчит! 🐱',
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, unlockedItems: [...DEFAULT_STATE.unlockedItems] };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      unlockedItems: parsed.unlockedItems || [...DEFAULT_STATE.unlockedItems],
      vaseBouquet: Array.isArray(parsed.vaseBouquet) ? [...parsed.vaseBouquet] : [],
    };
  } catch {
    return { ...DEFAULT_STATE, unlockedItems: [...DEFAULT_STATE.unlockedItems] };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getItem(type, id) {
  const list = type === 'hats' ? HATS : ACCESSORIES;
  return list.find((item) => item.id === id);
}

function isUnlocked(state, id) {
  return state.unlockedItems.includes(id);
}

function canAfford(state, cost) {
  return state.stars >= cost;
}

function unlockItem(state, id) {
  if (!state.unlockedItems.includes(id)) {
    state.unlockedItems.push(id);
  }
}

function addStars(state, amount) {
  state.stars += amount;
}

function renderItemEmoji(type, id) {
  if (!id || id === 'none') return '';
  const item = getItem(type, id);
  return item ? item.emoji : '';
}
