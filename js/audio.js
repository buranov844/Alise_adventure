/* global gameState, getAudio, playTone, playSuccess */

let ambientNodes = null;
let ambientWorld = null;
let footstepTimer = 0;

const FLOWER_TONES = {
  daisy: [740, 880],
  tulip: [660, 784],
  sunflower: [523, 659, 784],
  rose: [698, 880],
  lavender: [587, 740],
  poppy: [622, 784],
  lily: [784, 988],
};

function playFootstep() {
  if (!gameState.soundOn) return;
  playTone(180 + Math.random() * 40, 0.04, 'triangle', 0.035);
}

function tickFootsteps(dt, moving) {
  if (!moving) {
    footstepTimer = 0;
    return;
  }
  footstepTimer += dt;
  if (footstepTimer >= 0.32) {
    footstepTimer = 0;
    playFootstep();
  }
}

function playFlowerCollect(type) {
  const tones = FLOWER_TONES[type] || [660, 880];
  tones.forEach((f, i) => setTimeout(() => playTone(f, 0.09, 'sine', 0.07), i * 70));
}

function playZoneJingle(zoneId) {
  const jingles = {
    garden: [392, 494, 587],
    counting: [523, 659, 784, 988],
    wardrobe: [440, 554, 659],
    swat: [330, 392, 440],
    rainbow: [523, 659, 784, 988],
    cloud: [587, 740, 880],
    rocket: [392, 523, 659, 784],
    diary: [659, 784, 988],
  };
  (jingles[zoneId] || [523, 659]).forEach((f, i) => setTimeout(() => playTone(f, 0.12, 'sine', 0.06), i * 90));
}

function playVictoryFanfare() {
  [523, 659, 784, 988, 784, 988].forEach((f, i) => setTimeout(() => playTone(f, 0.18, 'triangle', 0.07), i * 110));
}

function stopAmbient() {
  if (!ambientNodes) return;
  try {
    ambientNodes.gain.gain.exponentialRampToValueAtTime(0.001, ambientNodes.ctx.currentTime + 0.4);
    setTimeout(() => {
      ambientNodes.osc.forEach((o) => { try { o.stop(); } catch { /* noop */ } });
      ambientNodes = null;
      ambientWorld = null;
    }, 450);
  } catch {
    ambientNodes = null;
    ambientWorld = null;
  }
}

function startAmbient(world) {
  if (!gameState.soundOn) return;
  if (ambientWorld === world && ambientNodes) return;
  stopAmbient();

  const ctx = getAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();

  const gain = ctx.createGain();
  gain.gain.value = 0.001;
  gain.connect(ctx.destination);
  gain.gain.linearRampToValueAtTime(world === 'garden' ? 0.018 : 0.014, ctx.currentTime + 1.2);

  const osc = [];
  const freqs = world === 'garden'
    ? [220, 330, 440]
    : world === 'free-garden'
      ? [196, 294, 392]
      : [165, 247, 330];

  freqs.forEach((freq, i) => {
    const o = ctx.createOscillator();
    o.type = i === 0 ? 'sine' : 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = 0.35 / freqs.length;
    o.connect(g);
    g.connect(gain);
    o.start();
    osc.push(o);
  });

  ambientNodes = { ctx, gain, osc };
  ambientWorld = world;
}
