const COUNT_TYPES = [
  { id: 'apple', emoji: '🍎', name: 'яблочки', prompt: 'Сосчитай яблочки:' },
  { id: 'strawberry', emoji: '🍓', name: 'клубнички', prompt: 'Сосчитай клубнички:' },
  { id: 'flower', emoji: '🌸', name: 'цветочки', prompt: 'Сосчитай цветочки:' },
  { id: 'ball', emoji: '⚽', name: 'мячики', prompt: 'Сосчитай мячики:' },
  { id: 'ladybug', emoji: '🐞', name: 'божьих коровок', prompt: 'Сосчитай божьих коровок:' },
];

const COUNTING_TASKS = [
  { type: 0, count: 3 }, { type: 1, count: 7 }, { type: 2, count: 5 },
  { type: 3, count: 9 }, { type: 4, count: 12 }, { type: 0, count: 14 },
  { type: 1, count: 2 }, { type: 2, count: 11 }, { type: 3, count: 8 },
  { type: 4, count: 15 }, { type: 0, count: 4 }, { type: 1, count: 10 },
  { type: 2, count: 6 }, { type: 3, count: 13 }, { type: 4, count: 1 },
  { type: 0, count: 9 }, { type: 1, count: 7 }, { type: 2, count: 12 },
  { type: 3, count: 5 }, { type: 4, count: 8 },
];

let countingLocked = false;

function openCountingGame() {
  if (typeof gameState.countingTask !== 'number') gameState.countingTask = 0;
  showOverlay('counting');
  document.getElementById('counting-complete').classList.add('hidden');
  document.getElementById('counting-play').classList.remove('hidden');
  countingLocked = false;
  if (gameState.countingTask >= COUNTING_TASKS.length) {
    showCountingComplete(false);
  } else {
    renderCountingTask(gameState.countingTask);
  }
}

function renderCountingTask(index) {
  const task = COUNTING_TASKS[index];
  const type = COUNT_TYPES[task.type];
  const progress = document.getElementById('counting-progress');
  const prompt = document.getElementById('counting-prompt');
  const items = document.getElementById('counting-items');
  const input = document.getElementById('counting-input');
  const feedback = document.getElementById('counting-feedback');

  progress.textContent = `Задача ${index + 1} из ${COUNTING_TASKS.length}`;
  prompt.textContent = type.prompt;
  items.innerHTML = '';
  for (let i = 0; i < task.count; i++) {
    const span = document.createElement('span');
    span.className = 'counting-item';
    span.textContent = type.emoji;
    span.style.animationDelay = `${(i % 8) * 0.04}s`;
    items.appendChild(span);
  }

  input.value = '';
  input.disabled = false;
  feedback.className = 'counting-feedback hidden';
  feedback.textContent = '';
  document.getElementById('counting-submit').disabled = false;
  setTimeout(() => input.focus(), 80);
}

function showCountingFeedback(correct) {
  const feedback = document.getElementById('counting-feedback');
  feedback.classList.remove('hidden', 'counting-feedback-ok', 'counting-feedback-bad');
  feedback.classList.add(correct ? 'counting-feedback-ok' : 'counting-feedback-bad');
  feedback.textContent = correct ? '✅ Молодец!' : '❌ Попробуй ещё раз';
}

function awardCountingStars(completedCount) {
  const milestone = Math.floor(completedCount / 5);
  const awarded = gameState.countingStarsMilestone || 0;
  if (milestone > awarded) {
    gameState.countingStarsMilestone = milestone;
    addStars(gameState, 2);
    saveState(gameState);
    updateStarsDisplay();
    showToast('+2 звёздочки! ⭐');
  }
}

function showCountingComplete(justFinished) {
  document.getElementById('counting-play').classList.add('hidden');
  document.getElementById('counting-complete').classList.remove('hidden');
  if (justFinished && !gameState.countingCompleted) {
    gameState.countingCompleted = true;
    addDiarySticker('counting');
    saveState(gameState);
  }
}

function submitCountingAnswer() {
  if (countingLocked) return;
  const index = gameState.countingTask;
  if (index >= COUNTING_TASKS.length) return;

  const input = document.getElementById('counting-input');
  const raw = input.value.trim();
  if (!raw) {
    showToast('Введи число на клавиатуре');
    return;
  }

  const answer = parseInt(raw, 10);
  if (Number.isNaN(answer)) {
    showToast('Нужно число от 1 до 15');
    return;
  }

  const correct = answer === COUNTING_TASKS[index].count;
  showCountingFeedback(correct);
  playClick();

  if (correct) {
    countingLocked = true;
    input.disabled = true;
    document.getElementById('counting-submit').disabled = true;
    playSuccess();
    setTimeout(() => {
      gameState.countingTask = index + 1;
      awardCountingStars(gameState.countingTask);
      saveState(gameState);
      countingLocked = false;
      if (gameState.countingTask >= COUNTING_TASKS.length) {
        showCountingComplete(true);
      } else {
        renderCountingTask(gameState.countingTask);
      }
    }, 1400);
  }
}

function initCountingGame() {
  document.getElementById('btn-counting-home').addEventListener('click', () => {
    playClick();
    hideOverlay('counting');
  });

  document.getElementById('btn-counting-done-home').addEventListener('click', () => {
    playClick();
    hideOverlay('counting');
  });

  document.getElementById('counting-submit').addEventListener('click', () => {
    submitCountingAnswer();
  });

  document.getElementById('counting-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCountingAnswer();
    }
  });
}
