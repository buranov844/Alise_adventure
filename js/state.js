const STORAGE_KEY = 'alise-adventure-v1';

const SWAT_UNLOCK_STARS = 6;
const SWAT_TARGET_SCORE = 20;
const SWAT_STAR_REWARD = 2;

const RAINBOW_UNLOCK_STARS = 4;
const CLOUD_UNLOCK_STARS = 8;
const ROCKET_UNLOCK_STARS = 12;

const DEFAULT_STATE = {
  stars: 0,
  hat: 'flower-crown',
  accessory: 'backpack',
  unlockedItems: ['flower-crown', 'panama', 'backpack'],
  gardenCompleted: false,
  gardenQuestIndex: 1,
  gardenGoals: null,
  gardenCounts: { daisy: 0, tulip: 0, sunflower: 0 },
  gardenBouquetReady: false,
  countingTask: 0,
  countingCompleted: false,
  countingStarsMilestone: 0,
  swatUnlocked: false,
  swatScore: 0,
  swatCompleted: false,
  rainbowUnlocked: false,
  rainbowScore: 0,
  rainbowCompleted: false,
  cloudUnlocked: false,
  cloudScore: 0,
  cloudCompleted: false,
  rocketUnlocked: false,
  rocketScore: 0,
  rocketCompleted: false,
  vaseBouquet: [],
  diaryStickers: [],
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
    const merged = {
      ...DEFAULT_STATE,
      ...parsed,
      unlockedItems: parsed.unlockedItems || [...DEFAULT_STATE.unlockedItems],
      vaseBouquet: Array.isArray(parsed.vaseBouquet) ? [...parsed.vaseBouquet] : [],
      gardenCounts: parsed.gardenCounts
        ? { daisy: 0, tulip: 0, sunflower: 0, ...parsed.gardenCounts }
        : { daisy: 0, tulip: 0, sunflower: 0 },
      gardenGoals: parsed.gardenGoals || null,
      swatScore: typeof parsed.swatScore === 'number' ? parsed.swatScore : 0,
      diaryStickers: Array.isArray(parsed.diaryStickers) ? [...parsed.diaryStickers] : [],
    };
    if (merged.stars >= SWAT_UNLOCK_STARS) merged.swatUnlocked = true;
    if (merged.stars >= RAINBOW_UNLOCK_STARS) merged.rainbowUnlocked = true;
    if (merged.stars >= CLOUD_UNLOCK_STARS) merged.cloudUnlocked = true;
    if (merged.stars >= ROCKET_UNLOCK_STARS) merged.rocketUnlocked = true;
    return merged;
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
  if (state.stars >= SWAT_UNLOCK_STARS) state.swatUnlocked = true;
  if (state.stars >= RAINBOW_UNLOCK_STARS) state.rainbowUnlocked = true;
  if (state.stars >= CLOUD_UNLOCK_STARS) state.cloudUnlocked = true;
  if (state.stars >= ROCKET_UNLOCK_STARS) state.rocketUnlocked = true;
  if (typeof onStarsAdded === 'function') onStarsAdded(amount);
}

function isRainbowUnlocked(state) {
  return !!(state.rainbowUnlocked || state.stars >= RAINBOW_UNLOCK_STARS);
}

function isCloudUnlocked(state) {
  return !!(state.cloudUnlocked || state.stars >= CLOUD_UNLOCK_STARS);
}

function isRocketUnlocked(state) {
  return !!(state.rocketUnlocked || state.stars >= ROCKET_UNLOCK_STARS);
}

function isSwatUnlocked(state) {
  return !!(state.swatUnlocked || state.stars >= SWAT_UNLOCK_STARS);
}

function renderItemEmoji(type, id) {
  if (!id || id === 'none') return '';
  const item = getItem(type, id);
  return item ? item.emoji : '';
}
