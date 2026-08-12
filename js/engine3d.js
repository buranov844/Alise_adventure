/* global THREE, gameState, renderItemEmoji, getGardenGoals, gardenCounts, bouquetReady, collectFlower3D, initGardenSession, saveGardenToState, isBouquetComplete, updateGardenUI, playCollect, playClick, showToast, showOverlay, hideOverlay, freeBouquetSession, collectFreeFlower3D, enterFreeGarden, exitFreeGardenToHub, getBouquetListForDisplay, FREE_FLOWER_TYPES, openSwatGame, isSwatUnlocked, SWAT_UNLOCK_STARS, openRainbowGame, isRainbowUnlocked, RAINBOW_UNLOCK_STARS, openCloudGame, isCloudUnlocked, CLOUD_UNLOCK_STARS, openRocketGame, isRocketUnlocked, ROCKET_UNLOCK_STARS, startAmbient, stopAmbient, tickFootsteps, playFlowerCollect, playZoneJingle */

const Game3D = {
  PERF: { pixelRatioMax: 1, antialias: false },

  container: null,
  renderer: null,
  scene: null,
  camera: null,
  clock: null,
  player: null,
  playerGroup: null,
  hatSprite: null,
  accSprite: null,
  keys: {},
  world: null,
  worldObjects: [],
  flowers: [],
  vaseGroup: null,
  zones: [],
  animId: null,
  paused: false,
  playerAngle: 0,
  targetAngle: 0,
  SPEED: 6,
  BIKE_SPEED: 10.5,
  onBike: false,
  bikeGroup: null,
  BOUNDS: { minX: -9, maxX: 9, minZ: -9, maxZ: 9 },
  stick: { x: 0, z: 0 },
  particles: [],
  _frame: 0,
  camOffset: new THREE.Vector3(0, 10, 11),

  init() {
    this.container = document.getElementById('game3d-container');
    this.clock = new THREE.Clock();

    this.scene = new THREE.Scene();
    this.scene.background = this.makeSkyTexture('#ffd7e7', '#fff8dc', { mid: '#fff0e8' });
    this.scene.fog = new THREE.Fog(0xffeadf, 26, 58);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 100);
    this.camera.position.copy(this.camOffset);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.PERF.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.PERF.pixelRatioMax));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.createPlayer();
    this.setupLights();
    this.setupInput();
    this.loadWorld('hub');

    window.addEventListener('resize', () => this.onResize());
    this.animate();
  },

  setupLights() {
    // Pixar/Disney: мягкий тёплый ключ, прохладная подсветка, нежный контровой
    const skyLight = new THREE.HemisphereLight(0xfff4ee, 0x88b888, 1.5);
    this.scene.add(skyLight);
    this.hemiLight = skyLight;

    const sun = new THREE.DirectionalLight(0xfff0d8, 2.05);
    sun.position.set(8, 14, 6);
    this.scene.add(sun);
    this.sunLight = sun;

    const fill = new THREE.DirectionalLight(0xc8dcff, 0.58);
    fill.position.set(-6, 8, -4);
    this.scene.add(fill);
    this.fillLight = fill;

    const rim = new THREE.DirectionalLight(0xffd8ec, 0.38);
    rim.position.set(0, 5, -10);
    this.scene.add(rim);
    this.rimLight = rim;
  },

  applyWorldAtmosphere(name) {
    if (name === 'hub') {
      this.hemiLight.color.set(0xfff4ea);
      this.hemiLight.groundColor.set(0xc8a888);
      this.hemiLight.intensity = 1.48;
      this.sunLight.color.set(0xffe8c8);
      this.sunLight.intensity = 1.9;
      this.fillLight.color.set(0xffdce8);
      this.fillLight.intensity = 0.42;
      this.scene.fog = new THREE.Fog(0xffeadf, 28, 60);
    } else if (name === 'garden') {
      this.hemiLight.color.set(0xe8f4ff);
      this.hemiLight.groundColor.set(0x68a878);
      this.hemiLight.intensity = 1.58;
      this.sunLight.color.set(0xfff4d8);
      this.sunLight.intensity = 2.1;
      this.fillLight.color.set(0xb8d8ff);
      this.fillLight.intensity = 0.52;
      this.scene.fog = new THREE.Fog(0xd8eedf, 30, 64);
    } else if (name === 'free-garden') {
      this.hemiLight.color.set(0xf0f8ff);
      this.hemiLight.groundColor.set(0x70b080);
      this.hemiLight.intensity = 1.62;
      this.sunLight.color.set(0xfff8e0);
      this.sunLight.intensity = 2.15;
      this.fillLight.color.set(0xc8e8ff);
      this.fillLight.intensity = 0.55;
      this.scene.fog = new THREE.Fog(0xdaf0e4, 32, 66);
    }
  },

  makeSkyTexture(top, bottom, options = {}) {
    const { mid = null, sun = false } = options;
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, top);
    if (mid) gradient.addColorStop(0.42, mid);
    gradient.addColorStop(1, bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 48, 256);

    if (sun) {
      const sunGlow = ctx.createRadialGradient(34, 48, 2, 34, 48, 40);
      sunGlow.addColorStop(0, 'rgba(255,252,240,0.95)');
      sunGlow.addColorStop(0.3, 'rgba(255,235,190,0.55)');
      sunGlow.addColorStop(0.6, 'rgba(255,220,160,0.15)');
      sunGlow.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, 48, 256);
    }

    for (let i = 0; i < (sun ? 5 : 3); i++) {
      const cx = 8 + (i * 17) % 40;
      const cy = 18 + (i * 31) % 90;
      const cloud = ctx.createRadialGradient(cx, cy, 1, cx, cy, 11 + (i % 3) * 4);
      cloud.addColorStop(0, 'rgba(255,255,255,0.42)');
      cloud.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cloud;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 12 + i * 2, 5 + i, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  },

  makePatternTexture(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    if (kind === 'wood') {
      ctx.fillStyle = '#e7c6a0';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 28) {
        const light = y % 56 === 0;
        ctx.fillStyle = light ? '#efd2ae' : '#dbb88f';
        ctx.fillRect(0, y, 256, 26);
        ctx.strokeStyle = light ? 'rgba(119,72,43,.18)' : 'rgba(100,68,40,.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(0, y, 256, 26);
      }
    } else if (kind === 'grass') {
      const patchColors = ['#7ec878', '#8ed888', '#6eb868', '#98dc90'];
      for (let py = 0; py < 256; py += 32) {
        for (let px = 0; px < 256; px += 32) {
          ctx.fillStyle = patchColors[(px + py) % patchColors.length];
          ctx.fillRect(px, py, 32, 32);
        }
      }
      for (let i = 0; i < 360; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.strokeStyle = i % 4 === 0 ? '#5a9a62' : '#b0dc98';
        ctx.lineWidth = i % 5 === 0 ? 1.2 : 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y + 5);
        ctx.lineTo(x + (Math.random() - 0.5) * 4, y);
        ctx.stroke();
      }
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = ['#ffe08a', '#ffb8d0', '#ffffff'][i % 3];
        ctx.beginPath();
        ctx.arc(Math.random() * 256, Math.random() * 256, 1.2 + Math.random() * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'rug') {
      ctx.fillStyle = '#f498b8';
      ctx.fillRect(0, 0, 256, 256);
      const rg = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
      rg.addColorStop(0, '#ffb8d0');
      rg.addColorStop(0.55, '#f088a8');
      rg.addColorStop(1, '#e87098');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(128, 128, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,248,.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(128, 128, 78, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        ctx.fillStyle = i % 2 ? '#ffe8f0' : '#ffc8dc';
        ctx.beginPath();
        ctx.arc(128 + Math.cos(angle) * 92, 128 + Math.sin(angle) * 92, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'wallpaper') {
      ctx.fillStyle = '#e8dcc4';
      ctx.fillRect(0, 0, 256, 256);

      const drawStar = (cx, cy, r, color, rot = 0) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const x = Math.cos(angle) * r;
          const y = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      const stars = [
        [32, 36, 9, '#fffef8', 0.1], [96, 28, 7, '#ffd966', 0.4],
        [168, 44, 8, '#ffffff', 0.2], [228, 32, 6, '#f5c842', 0],
        [56, 108, 6, '#ffd966', 0.3], [140, 96, 10, '#fffef8', 0.15],
        [210, 118, 7, '#ffffff', 0.5], [24, 176, 8, '#ffffff', 0.2],
        [88, 188, 6, '#f5c842', 0.1], [172, 168, 9, '#ffd966', 0.35],
        [236, 190, 7, '#fffef8', 0.25], [48, 236, 7, '#ffffff', 0],
        [128, 228, 8, '#f5c842', 0.2], [200, 244, 6, '#ffd966', 0.4],
      ];
      stars.forEach(([x, y, r, col, rot]) => drawStar(x, y, r, col, rot));
    } else if (kind === 'path') {
      ctx.fillStyle = '#d8bc98';
      ctx.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 4; col++) {
          const ox = col * 64 + (row % 2) * 32;
          const oy = row * 32;
          ctx.fillStyle = (row + col) % 2 ? '#c8a880' : '#e8d0b0';
          ctx.fillRect(ox + 4, oy + 4, 56, 24);
          ctx.strokeStyle = 'rgba(120,88,52,.15)';
          ctx.strokeRect(ox + 4, oy + 4, 56, 24);
        }
      }
    } else {
      ctx.fillStyle = '#ead3ab';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(142,104,68,.12)';
        ctx.beginPath();
        ctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    if (this.renderer) {
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }
    return texture;
  },

  material(color, roughness = 0.65, metalness = 0, emissive = 0x000000, emissiveIntensity = 0) {
    return new THREE.MeshStandardMaterial({
      color, roughness, metalness, emissive, emissiveIntensity,
    });
  },

  glowMat(color, emissiveIntensity = 0.1) {
    const c = new THREE.Color(color);
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.62,
      metalness: 0,
      emissive: c,
      emissiveIntensity,
    });
  },

  pixarMat(color, roughness = 0.58, emissive = 0x000000, emissiveIntensity = 0) {
    return new THREE.MeshStandardMaterial({
      color, roughness, metalness: 0, emissive, emissiveIntensity,
    });
  },

  addFlowerScrunchie(bodyPivot, x, y, z, mat) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), mat);
      petal.position.set(x + Math.cos(angle) * 0.055, y, z + Math.sin(angle) * 0.04);
      petal.scale.set(1.25, 0.55, 0.45);
      bodyPivot.add(petal);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), mat);
    center.position.set(x, y, z);
    bodyPivot.add(center);
  },

  addPixarEye(bodyPivot, x, y, z, irisMat) {
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 10),
      this.pixarMat(0xffffff, 0.35)
    );
    sclera.position.set(x, y, z);
    sclera.scale.set(1.05, 1.22, 0.38);
    bodyPivot.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), irisMat);
    iris.position.set(x, y - 0.01, z + 0.03);
    bodyPivot.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x142038 })
    );
    pupil.position.set(x, y - 0.015, z + 0.055);
    bodyPivot.add(pupil);

    [[-0.022, 0.02], [0.018, -0.012]].forEach(([hx, hy]) => {
      const hi = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      hi.position.set(x + hx, y + hy, z + 0.062);
      bodyPivot.add(hi);
    });

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.102, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
      new THREE.MeshBasicMaterial({ color: 0xe8b8a0 })
    );
    lid.position.set(x, y + 0.018, z + 0.01);
    lid.rotation.x = -0.15;
    lid.scale.set(1.05, 1, 0.4);
    bodyPivot.add(lid);

    for (let i = 0; i < 4; i++) {
      const lash = new THREE.Mesh(
        new THREE.SphereGeometry(0.008, 4, 4),
        new THREE.MeshBasicMaterial({ color: 0x3a2518 })
      );
      lash.position.set(x - 0.04 + i * 0.026, y + 0.055, z + 0.05);
      bodyPivot.add(lash);
    }
    return sclera;
  },

  buildAliseCharacter(rootGroup) {
    const bodyPivot = new THREE.Group();
    const skin = this.pixarMat(0xffdcc8, 0.74, 0xffc0a8, 0.07);
    const hairMat = this.pixarMat(0xf0c84a, 0.82);
    const hairLight = this.pixarMat(0xfae078, 0.78);
    const hairShadow = this.pixarMat(0xd8a830, 0.85);
    const blouse = this.pixarMat(0xfffaf5, 0.68);
    const collarMat = this.pixarMat(0xffffff, 0.45);
    const skirtMat = this.pixarMat(0x7a4898, 0.68, 0x6040a0, 0.06);
    const sockMat = this.pixarMat(0xb898d8, 0.72);
    const pinkBow = this.pixarMat(0xff8ec0, 0.55);
    const eyeBlue = this.pixarMat(0x3d8fd4, 0.4);
    const flowerDot = this.pixarMat(0xffffff, 0.5);
    const blush = this.pixarMat(0xff9eb8, 0.9, 0xff7090, 0.25);

    const legL = this.makeLimb(-0.12, 0.5, skin, sockMat, 0.42, true);
    const legR = this.makeLimb(0.12, 0.5, skin, sockMat, 0.42, true);
    bodyPivot.add(legL, legR);

    const bandage = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.02), this.pixarMat(0xb080d8, 0.65));
    bandage.position.set(0.12, 0.26, 0.1);
    bodyPivot.add(bandage);
    const bandageStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.016, 0),
      this.pixarMat(0xffd54a, 0.35)
    );
    bandageStar.position.set(0.12, 0.26, 0.115);
    bandageStar.scale.set(1, 1, 0.35);
    bodyPivot.add(bandageStar);

    [-0.12, 0.12].forEach((x) => {
      const bearSticker = new THREE.Mesh(
        new THREE.CircleGeometry(0.034, 10),
        this.pixarMat(0xa07030, 0.75)
      );
      bearSticker.position.set(x, 0.17, 0.11);
      bodyPivot.add(bearSticker);
      const bearNose = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 4, 4),
        this.pixarMat(0x5a3820, 0.8)
      );
      bearNose.position.set(x, 0.168, 0.125);
      bodyPivot.add(bearNose);
    });

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.22, 16), skirtMat);
    skirt.position.y = 0.6;
    bodyPivot.add(skirt);
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + ring * 0.3;
        const radius = 0.3 + ring * 0.06;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 5), flowerDot);
        dot.position.set(Math.cos(angle) * radius, 0.56 + ring * 0.08, Math.sin(angle) * radius + 0.05);
        bodyPivot.add(dot);
      }
    }

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 14), blouse);
    torso.position.y = 0.86;
    bodyPivot.add(torso);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const h = (i % 3) * 0.08;
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 5, 5),
        this.pixarMat(i % 2 ? 0xffb0d0 : 0xd898c8, 0.65)
      );
      petal.position.set(Math.cos(angle) * 0.22, 0.78 + h, Math.sin(angle) * 0.22 + 0.04);
      bodyPivot.add(petal);
    }

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const ruffle = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), collarMat);
      ruffle.position.set(Math.cos(angle) * 0.32, 1.0, Math.sin(angle) * 0.32 + 0.05);
      ruffle.scale.set(1.15, 0.32, 0.7);
      bodyPivot.add(ruffle);
    }

    const armL = this.makeArm(-0.32, 0.92, blouse, skin, -1);
    const armR = this.makeArm(0.32, 0.92, blouse, skin, 1);
    [-1, 1].forEach((side) => {
      const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), collarMat);
      cuff.position.set(side * 0.32, 0.6, 0.04);
      cuff.scale.set(1, 0.48, 1);
      bodyPivot.add(cuff);
    });
    bodyPivot.add(armL, armR);

    const bouquetGroup = new THREE.Group();
    bouquetGroup.position.set(0.04, -0.34, 0.14);
    bouquetGroup.rotation.set(-0.45, 0.15, -0.2);
    bouquetGroup.visible = false;
    armR.add(bouquetGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), skin);
    head.position.y = 1.44;
    head.scale.set(1.02, 1.05, 0.96);
    bodyPivot.add(head);

    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 16), hairMat);
    hairTop.position.set(0, 1.58, -0.05);
    hairTop.scale.set(1.1, 0.98, 1.05);
    bodyPivot.add(hairTop);

    const hairFront = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), hairLight);
    hairFront.position.set(0, 1.62, 0.18);
    hairFront.scale.set(1.6, 0.55, 0.7);
    bodyPivot.add(hairFront);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), hairShadow);
    hairBack.position.set(0, 1.42, -0.26);
    hairBack.scale.set(1.25, 1.05, 0.65);
    bodyPivot.add(hairBack);

    for (let w = 0; w < 5; w++) {
      const wave = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), hairLight);
      wave.position.set(-0.18 + w * 0.09, 1.34 - w * 0.02, -0.2 - (w % 2) * 0.04);
      wave.scale.set(0.7, 1.1, 0.55);
      bodyPivot.add(wave);
    }

    [-0.36, 0.36].forEach((x) => {
      const side = x > 0 ? 1 : -1;

      for (let i = 0; i < 5; i++) {
        const braid = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.01, 4, 8), hairMat);
        braid.position.set(x - side * i * 0.015, 1.56 - i * 0.05, 0.1 - i * 0.04);
        braid.rotation.set(0.4, side * 0.5, side * 0.3);
        bodyPivot.add(braid);
      }

      this.addFlowerScrunchie(bodyPivot, x, 1.4, 0.0, pinkBow);

      const tailUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.4, 6, 10), hairMat);
      tailUpper.position.set(x, 1.1, -0.12);
      tailUpper.rotation.set(0.45, 0, side * 0.14);
      bodyPivot.add(tailUpper);

      const tailLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.38, 6, 10), hairLight);
      tailLower.position.set(x + side * 0.02, 0.72, -0.22);
      tailLower.rotation.set(0.58, 0, side * 0.2);
      bodyPivot.add(tailLower);

      const tipX = x + side * 0.03;
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.05 + (side > 0 ? 0.2 : Math.PI + 0.2);
        const curl = new THREE.Mesh(
          new THREE.SphereGeometry(0.05 - i * 0.004, 6, 6),
          i % 2 ? hairMat : hairLight
        );
        curl.position.set(
          tipX + Math.cos(angle) * (0.04 + i * 0.01) * side,
          0.48 - i * 0.022,
          -0.26 + Math.sin(angle) * 0.04
        );
        bodyPivot.add(curl);
      }
    });

    const eyeScleras = [];
    eyeScleras.push(this.addPixarEye(bodyPivot, -0.13, 1.46, 0.34, eyeBlue));
    eyeScleras.push(this.addPixarEye(bodyPivot, 0.13, 1.46, 0.34, eyeBlue));

    [-0.2, 0.2].forEach((x) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), blush);
      cheek.position.set(x, 1.36, 0.28);
      cheek.scale.set(1.1, 0.75, 0.45);
      bodyPivot.add(cheek);
    });

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), this.pixarMat(0xffc8b0, 0.8));
    nose.position.set(0, 1.38, 0.36);
    bodyPivot.add(nose);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xe87888 })
    );
    smile.position.set(0, 1.32, 0.35);
    smile.rotation.x = Math.PI;
    bodyPivot.add(smile);

    const hatSprite = this.makeEmojiSprite('🌸', 0.45);
    hatSprite.position.set(0, 1.88, 0);
    bodyPivot.add(hatSprite);

    const accSprite = this.makeEmojiSprite('🎒', 0.38);
    accSprite.position.set(0, 1.1, -0.3);
    bodyPivot.add(accSprite);

    rootGroup.add(bodyPivot);
    return { bodyPivot, legL, legR, armL, armR, bouquetGroup, hatSprite, accSprite, eyeScleras };
  },

  createPlayer() {
    this.playerGroup = new THREE.Group();
    this.playerAngle = 0;
    this.targetAngle = 0;
    const refs = this.buildAliseCharacter(this.playerGroup);
    Object.assign(this, refs);
    this.scene.add(this.playerGroup);
    this.player = this.playerGroup;
    this.updatePlayerOutfit();
  },

  makeLimb(x, hipY, upperMat, lowerMat, len, lowerIsSock = false) {
    const pivot = new THREE.Group();
    pivot.position.set(x, hipY, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, len * 0.48, 8), upperMat);
    upper.position.y = -len * 0.24;
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.078, len * (lowerIsSock ? 0.38 : 0.52), 8),
      lowerMat
    );
    lower.position.y = -len * 0.72;
    pivot.add(upper, lower);
    if (!lowerIsSock) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.2), lowerMat);
      shoe.position.y = -len - 0.02;
      pivot.add(shoe);
    }
    return pivot;
  },

  makeArm(x, shoulderY, shirtMat, skinMat, side) {
    const pivot = new THREE.Group();
    pivot.position.set(x, shoulderY, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.32, 6), shirtMat);
    arm.position.y = -0.16;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), skinMat);
    hand.position.y = -0.34;
    pivot.add(arm, hand);
    pivot.rotation.z = side * 0.2;
    return pivot;
  },

  updatePlayerOutfit() {
    if (!this.hatSprite || !this.accSprite) return;
    this.applyOutfit(this.hatSprite, this.accSprite);
    if (this.hatHookSprite) {
      const hatEmoji = gameState.hat === 'none' ? '👒' : renderItemEmoji('hats', gameState.hat);
      this.hatHookSprite.material.map = this.makeEmojiSprite(hatEmoji || '🌸', 1).material.map;
      this.hatHookSprite.material.needsUpdate = true;
      this.hatHookSprite.visible = gameState.hat !== 'none';
    }
  },

  applyOutfit(hatSprite, accSprite) {
    if (!hatSprite || !accSprite) return;

    const hatId = gameState.hat;
    const accId = gameState.accessory;

    if (hatId === 'none') {
      hatSprite.visible = false;
    } else {
      hatSprite.visible = true;
      const hat = renderItemEmoji('hats', hatId);
      hatSprite.material.map = this.makeEmojiSprite(hat, 1).material.map;
      hatSprite.material.needsUpdate = true;
      hatSprite.position.set(0, 1.9, 0);
      hatSprite.scale.set(0.45, 0.45, 1);
    }

    if (accId === 'none') {
      accSprite.visible = false;
    } else {
      accSprite.visible = true;
      const acc = renderItemEmoji('accessories', accId);
      accSprite.material.map = this.makeEmojiSprite(acc, 1).material.map;
      accSprite.material.needsUpdate = true;

      const layouts = {
        backpack: { pos: [0, 1.1, -0.3], scale: 0.5 },
        wings: { pos: [0, 1.08, -0.34], scale: 0.56 },
        purse: { pos: [0.3, 0.86, 0.1], scale: 0.3 },
        balloon: { pos: [-0.4, 1.38, 0.08], scale: 0.36 },
        wand: { pos: [0.36, 0.72, 0.18], scale: 0.3 },
        umbrella: { pos: [0.34, 0.68, -0.08], scale: 0.36 },
        net: { pos: [0.38, 0.58, 0.12], scale: 0.34 },
        magnifier: { pos: [0.32, 0.92, 0.16], scale: 0.26 },
        binoculars: { pos: [0, 1.14, 0.22], scale: 0.3 },
      };
      const layout = layouts[accId] || { pos: [0.34, 0.88, 0.12], scale: 0.34 };
      accSprite.position.set(layout.pos[0], layout.pos[1], layout.pos[2]);
      accSprite.scale.set(layout.scale, layout.scale, 1);
    }
  },

  makeEmojiSprite(emoji, size) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.font = '72px "Segoe UI Emoji", "Apple Color Emoji", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 48, 52);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(size, size, 1);
    return sprite;
  },

  clearWorld() {
    this.worldObjects.forEach((obj) => this.scene.remove(obj));
    this.worldObjects = [];
    this.flowers = [];
    this.zones = [];
    this.ambientSprites = [];
    this.elvisSpot = null;
    this.particles.forEach((p) => {
      this.scene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
    });
    this.particles = [];
    this.skydome = null;
    this.onBike = false;
    this.bikeGroup = null;
  },

  add(obj) {
    this.scene.add(obj);
    this.worldObjects.push(obj);
    return obj;
  },

  loadWorld(name) {
    const fromWorld = this.world;
    const keepBike = this.onBike && (
      (fromWorld === 'hub' && name === 'garden') ||
      (fromWorld === 'garden' && name === 'hub')
    );

    this.clearWorld();
    this.world = name;
    this.player.position.set(0, 0, 2);
    this.playerAngle = 0;
    this.targetAngle = 0;
    this.player.rotation.y = 0;
    this._triggeredZone = null;
    this._zoneTimer = 0;
    // Snap camera to player so no wild swing on world change
    this.camera.position.set(
      this.player.position.x + this.camOffset.x,
      this.camOffset.y,
      this.player.position.z + this.camOffset.z
    );
    this.camera.lookAt(this.player.position.x, 1, this.player.position.z);

    if (name === 'hub') {
      this.scene.background = this.makeSkyTexture('#ffd0e8', '#fff5ea', { mid: '#ffe8d4' });
      this.applyWorldAtmosphere('hub');
      this.buildHub();
      document.getElementById('location-label').textContent = '🏠 Комната Алиски';
      document.getElementById('bouquet-hud').classList.add('hidden');
      document.getElementById('free-garden-hud').classList.add('hidden');
      this.BOUNDS = { minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 };
    } else if (name === 'garden') {
      this.scene.background = this.makeSkyTexture('#75c8ff', '#e9fbff', { mid: '#a8dcff', sun: true });
      this.applyWorldAtmosphere('garden');
      this.buildGarden();
      document.getElementById('location-label').textContent = '🌳 Сад — собери букет!';
      document.getElementById('bouquet-hud').classList.remove('hidden');
      document.getElementById('free-garden-hud').classList.add('hidden');
      this.BOUNDS = { minX: -11, maxX: 11, minZ: -11, maxZ: 11 };
      initGardenSession();
    } else if (name === 'free-garden') {
      this.scene.background = this.makeSkyTexture('#87d4ff', '#f0fff8', { mid: '#b8e8ff', sun: true });
      this.applyWorldAtmosphere('free-garden');
      this.buildFreeGarden();
      document.getElementById('location-label').textContent = '🏺 Цветочный сад — собери, как хочешь!';
      document.getElementById('bouquet-hud').classList.add('hidden');
      document.getElementById('free-garden-hud').classList.remove('hidden');
      this.BOUNDS = { minX: -13, maxX: 13, minZ: -13, maxZ: 13 };
    }
    this.updateHandBouquet();
    if (name === 'hub') this.updateVaseBouquet();
    if (typeof startAmbient === 'function') startAmbient(name);

    if (keepBike) {
      const spawn = this.getBikeTransitionSpawn(name);
      this.player.position.set(spawn.x, 0, spawn.z);
      this.playerAngle = spawn.angle;
      this.targetAngle = spawn.angle;
      this.player.rotation.y = spawn.angle;
      if (this.bikeGroup) {
        this.bikeGroup.position.set(spawn.x, 0, spawn.z);
        this.bikeGroup.rotation.y = spawn.angle;
      }
      this.onBike = true;
      this.applyBikePose(true);
    } else {
      this.onBike = false;
      this.applyBikePose(false);
    }
  },

  getBikeTransitionSpawn(worldName) {
    if (worldName === 'garden') return { x: 0, z: 7.5, angle: Math.PI };
    if (worldName === 'hub') return { x: 0, z: 3.6, angle: 0 };
    return { x: 0, z: 2, angle: 0 };
  },

  addBikeZone(x, z) {
    this.bikeGroup = this.createBike(x, z);
    this.add(this.bikeGroup);
    const bikeSign = this.makeEmojiSprite('🚲', 0.55);
    bikeSign.position.set(x, 1.15, z);
    this.add(bikeSign);
    this.zones.push({
      id: 'bike',
      x, z, radius: 1.7,
      label: '🚲 На велосипед!',
      action: () => this.mountBike(),
    });
  },

  getFlowerColors() {
    return {
      daisy: 0xffffff, tulip: 0xff6b9d, sunflower: 0xffd700,
      rose: 0xff4466, lavender: 0xb57edc, poppy: 0xff6633, lily: 0xfff5e8,
    };
  },

  getFlowerCenters() {
    return {
      daisy: 0xffe566, tulip: 0x5a9a4a, sunflower: 0x6b4420,
      rose: 0xff8899, lavender: 0x8866aa, poppy: 0x331111, lily: 0xffe8a0,
    };
  },

  createFlowerGroup(type, x, z) {
    const colors = this.getFlowerColors();
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 0.5, 6),
      this.glowMat(0x3a9848, 0.06)
    );
    stem.position.y = 0.25;
    group.add(stem);

    const flowerColor = colors[type] || 0xffffff;
    const petalMaterial = new THREE.MeshStandardMaterial({
      color: flowerColor,
      roughness: 0.48,
      emissive: flowerColor,
      emissiveIntensity: 0.1,
    });
    const petalCount = type === 'sunflower' ? 8 : 6;
    for (let p = 0; p < petalCount; p++) {
      const angle = (p / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), petalMaterial);
      petal.position.set(Math.cos(angle) * 0.16, 0.55, Math.sin(angle) * 0.16);
      petal.scale.set(1.3, 0.65, 0.8);
      group.add(petal);
    }
    const centerColor = this.getFlowerCenters()[type] || 0xffc928;
    const center = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      this.glowMat(centerColor, 0.12)
    );
    center.position.y = 0.57;
    group.add(center);

    group.userData = { type, collected: false, bobPhase: Math.random() * Math.PI * 2 };
    return group;
  },

  makeMiniBloom(type) {
    const colors = this.getFlowerColors();
    const centers = this.getFlowerCenters();
    const bloom = new THREE.Group();
    const petalMat = new THREE.MeshLambertMaterial({ color: colors[type] || 0xffffff });
    const petalCount = type === 'sunflower' ? 8 : 5;
    const petalSize = type === 'sunflower' ? 0.082 : 0.068;

    for (let p = 0; p < petalCount; p++) {
      const angle = (p / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(petalSize, 6, 6), petalMat);
      petal.position.set(Math.cos(angle) * 0.09, 0, Math.sin(angle) * 0.09);
      petal.scale.set(1.2, 0.5, 0.8);
      bloom.add(petal);
    }
    const center = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 6, 6),
      new THREE.MeshLambertMaterial({ color: centers[type] || 0xffcc00 })
    );
    bloom.add(center);
    return bloom;
  },

  buildBouquetVisual(group, blooms, maxVisible = 6) {
    while (group.children.length) group.remove(group.children[0]);
    if (!blooms.length) return;

    const visible = blooms.slice(0, maxVisible);
    const scaleCount = Math.min(blooms.length, maxVisible);
    const scale = Math.min(1.45, 0.62 + scaleCount * 0.13);
    group.scale.setScalar(scale);

    const stems = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 0.28, 6),
      new THREE.MeshLambertMaterial({ color: 0x3a8a3a })
    );
    stems.position.y = 0.1;
    group.add(stems);

    const ribbon = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.016, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0xff8fb8 })
    );
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.05;
    group.add(ribbon);

    visible.forEach((type, i) => {
      const flower = this.makeMiniBloom(type);
      const angle = (i / Math.max(visible.length - 1, 1)) * 0.9 - 0.45;
      flower.position.set(Math.sin(angle) * 0.09, 0.2 + i * 0.022, Math.cos(angle) * 0.05 + 0.03);
      flower.rotation.y = angle * 0.5;
      group.add(flower);
    });
  },

  updateVaseBouquet() {
    if (!this.vaseGroup) return;
    const blooms = getBouquetListForDisplay(gameState.vaseBouquet);
    this.buildBouquetVisual(this.vaseGroup, blooms, 7);
    this.vaseGroup.visible = blooms.length > 0;
  },

  updateHandBouquet() {
    if (!this.bouquetGroup) return;

    while (this.bouquetGroup.children.length) {
      this.bouquetGroup.remove(this.bouquetGroup.children[0]);
    }

    const isFree = this.world === 'free-garden';
    const blooms = isFree
      ? [...freeBouquetSession]
      : (() => {
          const list = [];
          ['daisy', 'tulip', 'sunflower'].forEach((type) => {
            for (let i = 0; i < gardenCounts[type]; i++) list.push(type);
          });
          return list;
        })();

    if ((!isFree && this.world !== 'garden') || blooms.length === 0) {
      this.bouquetGroup.visible = false;
      if (this.armR) this.armR.userData.holdingBouquet = false;
      return;
    }

    this.bouquetGroup.visible = true;
    if (this.armR) this.armR.userData.holdingBouquet = true;
    this.buildBouquetVisual(this.bouquetGroup, blooms, isFree ? 8 : 6);
  },

  buildHub() {
    // Floor
    const woodTexture = this.makePatternTexture('wood');
    woodTexture.repeat.set(4, 4);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.62, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.add(floor);

    // Ceiling
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.95, emissive: 0xfff0e8, emissiveIntensity: 0.06 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 5;
    this.add(ceiling);

    // Baseboards
    const baseboardMat = this.glowMat(0xfff5ec, 0.04);
    [
      [0, 0.12, -5.88, 12, 0.24, 0.12],
      [-5.88, 0.12, 0, 0.12, 0.24, 12],
      [5.88, 0.12, 0, 0.12, 0.24, 12],
    ].forEach(([x, y, z, w, h, d]) => {
      const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseboardMat);
      board.position.set(x, y, z);
      this.add(board);
    });

    // Rug
    const rugTex = this.makePatternTexture('rug');
    rugTex.repeat.set(1, 1);
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(2.25, 40),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.88 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.025, 0);
    this.add(rug);
    const rugTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.18, 0.08, 10, 40),
      this.glowMat(0xffe0f0, 0.08)
    );
    rugTrim.rotation.x = Math.PI / 2;
    rugTrim.position.y = 0.04;
    this.add(rugTrim);

    // Walls — бежевые обои с белыми и золотистыми звёздочками
    const wallTex = this.makePatternTexture('wallpaper');
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(2.5, 1.2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9, emissive: 0xfff8f0, emissiveIntensity: 0.03 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 0.2), wallMat);
    backWall.position.set(0, 2.5, -6);
    this.add(backWall);

    const sideWallTex = wallTex.clone();
    sideWallTex.repeat.set(2, 1.2);
    sideWallTex.needsUpdate = true;
    const sideWallMat = new THREE.MeshStandardMaterial({ map: sideWallTex, roughness: 0.94 });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5, 12), sideWallMat);
    leftWall.position.set(-6, 2.5, 0);
    this.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5, 12), sideWallMat.clone());
    rightWall.position.set(6, 2.5, 0);
    this.add(rightWall);

    // Window with frame, glass and curtains
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2),
      new THREE.MeshStandardMaterial({
        color: 0x88d8ff, emissive: 0x3a9ad8, emissiveIntensity: 0.42,
        transparent: true, opacity: 0.88, roughness: 0.08, metalness: 0.12,
      })
    );
    glass.position.set(0, 2.8, -5.84);
    this.add(glass);

    // Sunbeam through window (cheap glow plane)
    const sunbeam = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 4.5),
      new THREE.MeshBasicMaterial({
        color: 0xfff0c8, transparent: true, opacity: 0.14, depthWrite: false,
      })
    );
    sunbeam.position.set(0.6, 1.1, -0.5);
    sunbeam.rotation.x = -Math.PI / 2;
    sunbeam.rotation.z = 0.35;
    this.add(sunbeam);
    const frameMat = this.material(0xffffff, 0.5);
    [[0, 3.86, 3.2, 0.12], [0, 1.74, 3.2, 0.12], [-1.46, 2.8, 0.12, 2.2],
      [1.46, 2.8, 0.12, 2.2], [0, 2.8, 0.09, 2.1], [0, 2.8, 3, 0.09]]
      .forEach(([x, y, w, h]) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), frameMat);
        frame.position.set(x, y, -5.72);
        this.add(frame);
      });
    [-1.85, 1.85].forEach((x) => {
      const curtain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.5, 2.8, 16),
        this.material(0xf6a6bd, 0.9)
      );
      curtain.position.set(x, 2.65, -5.55);
      curtain.scale.z = 0.35;
      this.add(curtain);
    });

    // White desk in front of window
    const deskMat = this.material(0xffffff, 0.52);
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 0.95), deskMat);
    deskTop.position.set(0, 0.76, -4.05);
    this.add(deskTop);
    [[-1.02, -0.38], [1.02, -0.38], [-1.02, 0.38], [1.02, 0.38]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.73, 0.1), deskMat);
      leg.position.set(lx, 0.365, -4.05 + lz);
      this.add(leg);
    });

    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.012, 0.44),
      this.material(0xfffef8, 0.85)
    );
    paper.position.set(0.12, 0.802, -4.02);
    paper.rotation.y = -0.12;
    this.add(paper);
    const paperLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.002, 0.008),
      this.material(0xd8e8f8, 0.9)
    );
    [-0.06, 0, 0.06].forEach((dy) => {
      const line = paperLine.clone();
      line.position.set(0.12, 0.808, -4.02 + dy);
      line.rotation.y = -0.12;
      this.add(line);
    });
    const pencil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6),
      this.material(0xffc857, 0.6)
    );
    pencil.position.set(-0.42, 0.815, -3.88);
    pencil.rotation.z = 0.8;
    pencil.rotation.y = 0.3;
    this.add(pencil);

    const deskGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 16),
      new THREE.MeshBasicMaterial({ color: 0x9edaff, transparent: true, opacity: 0.28 })
    );
    deskGlow.rotation.x = -Math.PI / 2;
    deskGlow.position.set(0, 0.03, -3.75);
    deskGlow.userData = { pulse: true, baseScale: 1 };
    this.add(deskGlow);
    this.ambientSprites.push(deskGlow);
    const deskSign = this.makeEmojiSprite('🔢', 0.55);
    deskSign.position.set(0, 1.45, -4.15);
    this.add(deskSign);
    this.zones.push({
      id: 'counting',
      x: 0, z: -3.4, radius: 1.7,
      label: '📝 Считаем!',
      action: () => { playClick(); openCountingGame(); },
    });

    // Bed
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.6, 3), this.glowMat(0xff98b8, 0.06));
    bed.position.set(-3.5, 0.3, -3);
    this.add(bed);
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.12, 2.1),
      this.glowMat(0xffb8d8, 0.05)
    );
    blanket.position.set(-3.5, 0.66, -2.85);
    this.add(blanket);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.3, 0.8),
      this.material(0xfffdf8, 0.88, 0, 0xfff8f0, 0.04)
    );
    pillow.position.set(-3.5, 0.75, -4);
    this.add(pillow);

    // Butterfly wall sconces by the bed (stacked)
    const addButterflySconce = (x, y) => {
      const z = -5.88;
      const mount = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.2, 0.06),
        this.material(0xffefd6, 0.45, 0.18)
      );
      mount.position.set(x, y, z);
      this.add(mount);

      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 16),
        new THREE.MeshStandardMaterial({
          color: 0xffe8c0, emissive: 0xffb860, emissiveIntensity: 1.4,
          transparent: true, opacity: 0.9, side: THREE.DoubleSide,
        })
      );
      glow.position.set(x, y, z + 0.04);
      this.add(glow);

      const wingColors = [0xff8ec8, 0xc8a0ff];
      [[-0.11, 0.06], [0.11, 0.06], [-0.09, -0.07], [0.09, -0.07]].forEach(([wx, wy], i) => {
        const wing = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 8, 8),
          this.material(wingColors[i % 2], 0.75)
        );
        wing.scale.set(1.15, 0.85, 0.22);
        wing.position.set(x + wx, y + wy, z + 0.07);
        this.add(wing);
      });
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022, 0.1, 4, 6),
        this.material(0x4a3525, 0.85)
      );
      body.rotation.x = Math.PI / 2;
      body.position.set(x, y, z + 0.09);
      this.add(body);

      const butterfly = this.makeEmojiSprite('🦋', 0.38);
      butterfly.position.set(x, y, z + 0.12);
      this.add(butterfly);

      const light = new THREE.PointLight(0xffd8a8, 2, 4.5, 2);
      light.position.set(x, y, z + 0.35);
      this.add(light);
    };
    addButterflySconce(-4.85, 1.85);
    addButterflySconce(-4.85, 3.05);

    // Wardrobe
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3, 1), this.material(0xb78059, 0.58));
    wardrobe.position.set(4, 1.5, -4);
    this.add(wardrobe);
    [-0.43, 0.43].forEach((x) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.65, 0.08), this.material(0xd6a274, 0.62));
      door.position.set(4 + x, 1.55, -3.47);
      this.add(door);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), this.material(0xffd166, 0.22, 0.6));
      handle.position.set(4 + x * 0.2, 1.55, -3.39);
      this.add(handle);
    });
    const wardrobeGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.2, 16),
      new THREE.MeshBasicMaterial({ color: 0xff8fb8, transparent: true, opacity: 0.25 })
    );
    wardrobeGlow.rotation.x = -Math.PI / 2;
    wardrobeGlow.position.set(4, 0.03, -2.8);
    this.add(wardrobeGlow);
    this.zones.push({
      id: 'wardrobe',
      x: 4, z: -2.5, radius: 1.8,
      label: '👗 Гардероб',
      action: () => { showOverlay('wardrobe'); renderWardrobeItems(); },
    });

    // Nightstand with vase — portal to free flower garden
    const nsWood = this.material(0xc4956a, 0.65);
    const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.78, 0.58), nsWood);
    nightstand.position.set(5.15, 0.39, 2.15);
    this.add(nightstand);
    const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.3, 0.05), this.material(0xd6a874, 0.62));
    drawer.position.set(5.15, 0.48, 2.44);
    this.add(drawer);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), this.material(0xffd166, 0.25, 0.5));
    knob.position.set(5.15, 0.48, 2.48);
    this.add(knob);

    const vaseBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.19, 0.26, 12),
      this.material(0xd8ecff, 0.35, 0.08)
    );
    vaseBase.position.set(5.15, 0.91, 2.15);
    this.add(vaseBase);
    const vaseNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.12, 12),
      this.material(0xe8f4ff, 0.3, 0.06)
    );
    vaseNeck.position.set(5.15, 1.06, 2.15);
    this.add(vaseNeck);

    this.vaseGroup = new THREE.Group();
    this.vaseGroup.position.set(5.15, 1.1, 2.15);
    this.vaseGroup.scale.setScalar(0.85);
    this.add(this.vaseGroup);
    this.updateVaseBouquet();

    const vaseGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 16),
      new THREE.MeshBasicMaterial({ color: 0xffb8e8, transparent: true, opacity: 0.28 })
    );
    vaseGlow.rotation.x = -Math.PI / 2;
    vaseGlow.position.set(5.15, 0.03, 2.15);
    vaseGlow.userData = { pulse: true, baseScale: 1 };
    this.add(vaseGlow);
    this.ambientSprites.push(vaseGlow);
    const vaseSign = this.makeEmojiSprite('🏺', 0.55);
    vaseSign.position.set(5.15, 1.55, 2.15);
    this.add(vaseSign);
    this.zones.push({
      id: 'free-garden',
      x: 5.15, z: 2.85, radius: 1.5,
      label: '🏺 В цветочный сад',
      action: () => { playClick(); enterFreeGarden(); },
    });

    // Garden door portal
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 3.2, 0.3),
      new THREE.MeshStandardMaterial({
        color: 0x66ba70, emissive: 0x2f8b4e, emissiveIntensity: 0.32, roughness: 0.48,
      })
    );
    doorFrame.position.set(0, 1.6, 5.85);
    this.add(doorFrame);
    const doorGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x7ecf72, transparent: true, opacity: 0.3 })
    );
    doorGlow.rotation.x = -Math.PI / 2;
    doorGlow.position.set(0, 0.03, 4.5);
    doorGlow.userData = { pulse: true, baseScale: 1 };
    this.add(doorGlow);
    this.ambientSprites.push(doorGlow);
    const doorSign = this.makeEmojiSprite('🌳', 0.8);
    doorSign.position.set(0, 3.5, 5.5);
    this.add(doorSign);
    this.zones.push({
      id: 'garden',
      x: 0, z: 4.2, radius: 1.8,
      label: '🌳 В сад!',
      action: () => { playClick(); this.loadWorld('garden'); },
    });

    // Swat insects — unlocks at 6 stars
    const swatX = -5;
    const swatZ = 4;
    const swatSign = this.makeEmojiSprite('🪰', 0.75);
    swatSign.position.set(swatX, 1.5, swatZ);
    this.add(swatSign);
    if (!isSwatUnlocked(gameState)) {
      const swatLock = this.makeEmojiSprite('🔒', 0.4);
      swatLock.position.set(swatX, 0.8, swatZ);
      this.add(swatLock);
    }
    this.zones.push({
      id: 'swat',
      x: swatX, z: swatZ, radius: 1.6,
      label: isSwatUnlocked(gameState)
        ? '🪰 Ловим насекомых!'
        : `🔒 Нужно ${SWAT_UNLOCK_STARS} ⭐`,
      action: () => { playClick(); openSwatGame(); },
    });

    // Bonus zones — rainbow, clouds, rocket
    this.addUnlockZone('rainbow', '🌈', 5, 4, RAINBOW_UNLOCK_STARS, isRainbowUnlocked, openRainbowGame);
    this.addUnlockZone('cloud', '☁️', -5, -1, CLOUD_UNLOCK_STARS, isCloudUnlocked, openCloudGame);
    this.addUnlockZone('rocket', '🚀', 5, -1, ROCKET_UNLOCK_STARS, isRocketUnlocked, openRocketGame);

    // Bike
    this.addBikeZone(-2.2, -3.4);

    this.addHubDetails();
  },

  createBike(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const frameMat = this.glowMat(0xff6b9d, 0.14);
    const accentMat = this.glowMat(0xffd040, 0.12);
    const metalMat = this.glowMat(0xb8c0c8, 0.18);
    const tireMat = this.glowMat(0x3a3a3a, 0.25);
    const whiteMat = this.glowMat(0xffffff, 0.08);

    const makeWheel = (zPos) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.27, zPos);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.055, 8, 18), tireMat);
      tire.rotation.y = Math.PI / 2;
      pivot.add(tire);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 14), whiteMat);
      rim.rotation.y = Math.PI / 2;
      pivot.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8), metalMat);
      hub.rotation.z = Math.PI / 2;
      pivot.add(hub);
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.01), metalMat);
        spoke.rotation.z = (i / 4) * Math.PI;
        pivot.add(spoke);
      }
      return pivot;
    };

    const wheelRear = makeWheel(-0.38);
    const wheelFront = makeWheel(0.52);
    group.add(wheelRear, wheelFront);

    // Training wheels
    [-0.38, 0.52].forEach((zPos) => {
      [-0.22, 0.22].forEach((xOff) => {
        const tw = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), accentMat);
        tw.rotation.y = Math.PI / 2;
        tw.position.set(xOff, 0.09, zPos);
        group.add(tw);
      });
    });

    // Frame tubes
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), frameMat);
    downTube.position.set(0, 0.42, 0.08);
    downTube.rotation.x = -0.55;
    group.add(downTube);

    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 6), frameMat);
    topTube.position.set(0, 0.58, 0.02);
    topTube.rotation.x = 0.35;
    group.add(topTube);

    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6), metalMat);
    seatPost.position.set(0, 0.48, -0.18);
    group.add(seatPost);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.15), accentMat);
    seat.position.set(0, 0.62, -0.18);
    group.add(seat);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 6), metalMat);
    fork.position.set(0, 0.48, 0.48);
    group.add(fork);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), metalMat);
    stem.position.set(0, 0.68, 0.38);
    group.add(stem);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), metalMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.76, 0.38);
    group.add(handlebar);

    const gripL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), frameMat);
    gripL.position.set(-0.26, 0.76, 0.38);
    group.add(gripL);
    const gripR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), frameMat);
    gripR.position.set(0.26, 0.76, 0.38);
    group.add(gripR);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), accentMat);
    bell.position.set(-0.18, 0.78, 0.38);
    group.add(bell);

    const basket = this.makeEmojiSprite('🌸', 0.22);
    basket.position.set(0, 0.82, 0.62);
    group.add(basket);

    const pedals = new THREE.Group();
    pedals.position.set(0, 0.22, 0.05);
    const crank = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.025), metalMat);
    pedals.add(crank);
    const pedalL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.1), accentMat);
    pedalL.position.set(-0.11, 0, 0);
    pedals.add(pedalL);
    const pedalR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.1), accentMat);
    pedalR.position.set(0.11, 0, 0);
    pedals.add(pedalR);
    group.add(pedals);

    group.userData = { wheelFront, wheelRear, pedals };
    return group;
  },

  mountBike() {
    if (this.onBike || !this.bikeGroup || this.paused) return;
    if (this.world !== 'hub' && this.world !== 'garden') return;
    playClick();
    playTone(880, 0.08);
    setTimeout(() => playTone(1100, 0.1), 70);
    this.player.position.x = this.bikeGroup.position.x;
    this.player.position.z = this.bikeGroup.position.z;
    this.playerAngle = this.bikeGroup.rotation.y;
    this.player.rotation.y = this.playerAngle;
    this.onBike = true;
    this.applyBikePose(true);
    showToast('Поехали! 🚲');
  },

  dismountBike() {
    if (!this.onBike) return;
    playClick();
    this.onBike = false;
    this.applyBikePose(false);
    if (this.bikeGroup) {
      this.bikeGroup.position.set(this.player.position.x, 0, this.player.position.z);
      this.bikeGroup.rotation.y = this.playerAngle;
    }
    showToast('Слезла с велосипеда 🚲');
  },

  applyBikePose(on) {
    if (!this.bodyPivot) return;
    if (on) {
      this.bodyPivot.position.y = 0.36;
      if (this.legL) {
        this.legL.rotation.x = -1.38;
        this.legL.rotation.z = -0.5;
      }
      if (this.legR) {
        this.legR.rotation.x = -1.38;
        this.legR.rotation.z = 0.5;
      }
      if (this.armL) {
        this.armL.rotation.x = -1.08;
        this.armL.rotation.z = -0.42;
      }
      if (this.armR && !this.armR.userData.holdingBouquet) {
        this.armR.rotation.x = -1.08;
        this.armR.rotation.z = 0.42;
      }
    } else {
      this.bodyPivot.position.y = 0;
      if (this.legL) {
        this.legL.rotation.x = 0;
        this.legL.rotation.z = 0;
      }
      if (this.legR) {
        this.legR.rotation.x = 0;
        this.legR.rotation.z = 0;
      }
      if (this.armL) {
        this.armL.rotation.x = 0;
        this.armL.rotation.z = 0;
      }
      if (this.armR && !this.armR.userData.holdingBouquet) {
        this.armR.rotation.x = 0;
        this.armR.rotation.z = 0.2;
      }
    }
  },

  updateBike(dt, moving) {
    if (!this.onBike || !this.bikeGroup) return;
    this.bikeGroup.position.set(this.player.position.x, 0, this.player.position.z);
    this.bikeGroup.rotation.y = this.playerAngle;

    const spin = moving ? 9 * dt : 0;
    const { wheelFront, wheelRear, pedals } = this.bikeGroup.userData;
    if (wheelFront) wheelFront.rotation.x += spin;
    if (wheelRear) wheelRear.rotation.x += spin;
    if (pedals) pedals.rotation.x += spin * 1.4;

    if (moving) {
      this.applyBikePose(true);
    }
  },

  isBikeWorld() {
    return this.world === 'hub' || this.world === 'garden';
  },

  addUnlockZone(id, emoji, x, z, unlockStars, isUnlockedFn, openFn) {
    const sign = this.makeEmojiSprite(emoji, 0.7);
    sign.position.set(x, 1.5, z);
    this.add(sign);
    if (!isUnlockedFn(gameState)) {
      const lock = this.makeEmojiSprite('🔒', 0.4);
      lock.position.set(x, 0.8, z);
      this.add(lock);
    }
    this.addPortalParticles(x, z);
    const labels = {
      rainbow: '🌈 Радужные цвета!',
      cloud: '☁️ Ловим облака!',
      rocket: '🚀 Космос!',
    };
    this.zones.push({
      id,
      x, z, radius: 1.6,
      label: isUnlockedFn(gameState) ? labels[id] : `🔒 Нужно ${unlockStars} ⭐`,
      action: () => { playClick(); if (typeof playZoneJingle === 'function') playZoneJingle(id); openFn(); },
    });
  },

  addPortalParticles(x, z) {
    const p = this.makeEmojiSprite('✨', 0.18);
    p.position.set(x, 0.55, z);
    p.userData = { floatPhase: Math.random() * Math.PI * 2, baseY: 0.55, pulse: true, baseScale: 0.18 };
    this.add(p);
    if (!this.ambientSprites) this.ambientSprites = [];
    this.ambientSprites.push(p);
  },

  addFamilyPhoto(x, y, z, rotY, imgPath, fallbackEmoji) {
    const frameGold = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.85, 0.04),
      this.glowMat(0xffd858, 0.12)
    );
    frameGold.position.set(x, y, z);
    frameGold.rotation.y = rotY;
    this.add(frameGold);
    const loader = new THREE.TextureLoader();
    loader.load(
      imgPath,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const photo = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.72),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        photo.position.set(x, y, z + (rotY ? 0.03 : -0.03));
        photo.rotation.y = rotY;
        this.add(photo);
      },
      undefined,
      () => {
        const fallback = this.makeEmojiSprite(fallbackEmoji, 0.45);
        fallback.position.set(x, y, z);
        this.add(fallback);
      }
    );
  },

  ensureSkydome(show) {
    if (show && !this.skydome) {
      const geo = new THREE.SphereGeometry(48, 20, 14);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9ad8ff,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.28,
      });
      this.skydome = new THREE.Mesh(geo, mat);
      this.skydome.position.y = 8;
      this.add(this.skydome);
    }
  },

  addHubDetails() {
    // Lamp with warm glow
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.2, 0.08, 8),
      new THREE.MeshLambertMaterial({ color: 0xc4956a })
    );
    lampBase.position.set(-5.2, 0.04, -4.5);
    this.add(lampBase);
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6),
      new THREE.MeshLambertMaterial({ color: 0xc4956a })
    );
    lampPole.position.set(-5.2, 0.75, -4.5);
    this.add(lampPole);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.4, 8, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xffe08a, emissive: 0xffb544, emissiveIntensity: 1.2,
        roughness: 0.6, side: THREE.DoubleSide,
      })
    );
    lampShade.position.set(-5.2, 1.5, -4.5);
    this.add(lampShade);
    const lampLight = new THREE.PointLight(0xffc96b, 3.4, 7, 2);
    lampLight.position.set(-5.2, 1.35, -4.1);
    this.add(lampLight);

    // Teddy bear on bed
    const bear = this.makeEmojiSprite('🧸', 0.55);
    bear.position.set(-3.2, 0.95, -3.5);
    this.add(bear);

    // Toy dinosaur (from real room)
    const dino = this.makeEmojiSprite('🦕', 0.5);
    dino.position.set(-1.2, 0.35, -1.5);
    this.add(dino);

    // Bookshelf
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.2, 0.4),
      new THREE.MeshLambertMaterial({ color: 0xc4956a })
    );
    shelf.position.set(5.5, 1.1, 0);
    this.add(shelf);
    [0xff5090, 0x48a8ff, 0xffd040, 0x48c858].forEach((col, i) => {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.5 + i * 0.05, 0.3),
        this.glowMat(col, 0.08)
      );
      book.position.set(5.3 + i * 0.28, 0.5 + i * 0.15, 0);
      this.add(book);
    });

    // Picture frames — family photos
    this.addFamilyPhoto(-2, 2.5, -5.78, 0, 'assets/family/mom-nastya.png?v=2', '💕');
    this.addFamilyPhoto(2.2, 2.5, -5.78, 0, 'assets/family/dad-slava.png?v=2', '👨');
    this.addFamilyPhoto(-4.8, 2.2, -2, Math.PI / 2, 'assets/family/denka.png?v=2', '👶');

    // Hat hook near wardrobe
    const hook = new THREE.Mesh(
      new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI),
      this.glowMat(0xc4956a, 0.1)
    );
    hook.position.set(3.6, 2.15, -2.5);
    hook.rotation.z = Math.PI;
    this.add(hook);
    this.hatHookSprite = this.makeEmojiSprite(
      gameState.hat === 'none' ? '🌸' : (renderItemEmoji('hats', gameState.hat) || '🌸'),
      0.32
    );
    this.hatHookSprite.position.set(3.6, 2.05, -2.45);
    this.add(this.hatHookSprite);

    // Floating stars (ambient)
    for (let i = 0; i < 3; i++) {
      const star = this.makeEmojiSprite('⭐', 0.25 + Math.random() * 0.15);
      star.position.set((Math.random() - 0.5) * 8, 2 + Math.random() * 2, (Math.random() - 0.5) * 8);
      star.userData = { floatPhase: Math.random() * Math.PI * 2, baseY: star.position.y };
      this.add(star);
      if (!this.ambientSprites) this.ambientSprites = [];
      this.ambientSprites.push(star);
    }

    this.addElvisSpot();
  },

  addElvisSpot() {
    const spotX = 2.6;
    const spotZ = 2.1;
    const grayBed = this.material(0x8a8a8a, 0.92);
    const grayBedDark = this.material(0x757575, 0.95);

    // Oval pet bed
    const bed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.68, 0.14, 28),
      grayBed
    );
    bed.scale.set(1.35, 1, 1.05);
    bed.position.set(spotX, 0.07, spotZ);
    bed.rotation.y = 0.4;
    this.add(bed);

    const bedRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.06, 10, 28),
      grayBedDark
    );
    bedRim.rotation.x = Math.PI / 2;
    bedRim.scale.set(1.35, 1.05, 1);
    bedRim.position.set(spotX, 0.12, spotZ);
    bedRim.rotation.y = 0.4;
    this.add(bedRim);

    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.52, 0.08, 24),
      this.material(0x9a9a9a, 0.95)
    );
    cushion.scale.set(1.25, 1, 1);
    cushion.position.set(spotX, 0.13, spotZ);
    cushion.rotation.y = 0.4;
    this.add(cushion);

    this.elvisSpot = {
      x: spotX,
      z: spotZ,
      y: 0.28,
      radius: 1.6,
      lastMeow: 0,
      cooldown: 2.8,
      meowing: false,
      meowTimer: 0,
    };
  },

  updateElvisSprite() {
    const el = document.getElementById('elvis-bed-cat');
    if (!el) return;

    const startHidden = document.getElementById('screen-start')?.classList.contains('hidden');
    if (this.world !== 'hub' || this.paused || !startHidden || !this.elvisSpot) {
      el.classList.add('hidden');
      return;
    }

    el.classList.remove('hidden');

    const spot = this.elvisSpot;
    const wobble = Math.sin(performance.now() * 0.002) * 0.015;
    const pos = new THREE.Vector3(spot.x, spot.y + wobble, spot.z);
    pos.project(this.camera);

    const rect = this.container.getBoundingClientRect();
    const x = (pos.x * 0.5 + 0.5) * rect.width + rect.left;
    const y = (-pos.y * 0.5 + 0.5) * rect.height + rect.top;

    el.style.left = `${x}px`;
    el.style.top = `${y}px`;

    el.classList.toggle('meowing', spot.meowing);
  },

  buildGarden() {
    const grassTexture = this.makePatternTexture('grass');
    grassTexture.repeat.set(8, 8);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.92, emissive: 0x286830, emissiveIntensity: 0.04 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.add(ground);

    const pathTexture = this.makePatternTexture('path');
    pathTexture.repeat.set(1, 5);
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 8),
      new THREE.MeshStandardMaterial({ map: pathTexture, roughness: 0.92, emissive: 0x806840, emissiveIntensity: 0.03 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.01, 6);
    this.add(path);

    for (let i = -11; i <= 11; i += 4.4) {
      [-11, 11].forEach((z) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 1.2, 5),
          new THREE.MeshLambertMaterial({ color: 0xc4956a })
        );
        post.position.set(i, 0.6, z);
        this.add(post);
      });
      [-11, 11].forEach((x) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 1.2, 5),
          new THREE.MeshLambertMaterial({ color: 0xc4956a })
        );
        post.position.set(x, 0.6, i);
        this.add(post);
      });
    }

    const treePositions = [
      [-8, -8], [8, -8], [-9, 5], [9, 5],
    ];
    treePositions.forEach(([x, z]) => this.addTree(x, z));

    this.addBikeZone(-2.5, 5.5);
    // Home portal back
    const homeGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 16),
      new THREE.MeshBasicMaterial({ color: 0xffb8d0, transparent: true, opacity: 0.35 })
    );
    homeGlow.rotation.x = -Math.PI / 2;
    homeGlow.position.set(0, 0.03, 10);
    homeGlow.userData = { pulse: true, baseScale: 1 };
    this.add(homeGlow);
    this.ambientSprites.push(homeGlow);
    const homeSign = this.makeEmojiSprite('🏠', 0.9);
    homeSign.position.set(0, 2, 10);
    this.add(homeSign);
    this.zones.push({
      id: 'home',
      x: 0, z: 9, radius: 1.8,
      label: '🏠 Домой',
      action: () => { playClick(); saveGardenToState(); this.loadWorld('hub'); },
    });

    // Flowers
    this.spawnGardenFlowers();
    this.addGardenDetails();
  },

  addFlowerBed(bx, bz, type, count, radius = 1.35) {
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 0.08, 0.08, 16),
      this.material(0x6b4420, 0.92)
    );
    soil.position.set(bx, 0.04, bz);
    this.add(soil);
    const grassRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.05, 0.06, 8, 24),
      this.material(0x5aae5a, 0.88)
    );
    grassRing.rotation.x = Math.PI / 2;
    grassRing.position.set(bx, 0.05, bz);
    this.add(grassRing);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = radius * (0.35 + Math.random() * 0.55);
      const fx = bx + Math.cos(angle) * dist;
      const fz = bz + Math.sin(angle) * dist;
      const flower = this.createFlowerGroup(type, fx, fz);
      this.add(flower);
      this.flowers.push(flower);
    }
  },

  buildFreeGarden() {
    const grassTexture = this.makePatternTexture('grass');
    grassTexture.repeat.set(10, 10);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 28, 10, 10),
      new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.92, emissive: 0x286830, emissiveIntensity: 0.04 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.add(ground);

    const pathTex = this.makePatternTexture('path');
    pathTex.repeat.set(2, 6);
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 10),
      new THREE.MeshStandardMaterial({ map: pathTex, roughness: 1 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.01, 8);
    this.add(path);

    [
      [-7, -6, 'daisy', 9], [0, -7, 'tulip', 10], [7, -6, 'sunflower', 8],
      [-8, 0, 'rose', 9], [-3, 2, 'lavender', 10], [3, 2, 'poppy', 9],
      [8, 0, 'lily', 8], [-6, 6, 'tulip', 9], [0, 6, 'daisy', 10], [6, 6, 'rose', 9],
      [-4, -2, 'sunflower', 7], [4, -2, 'lavender', 8], [7, 5, 'poppy', 8],
    ].forEach(([x, z, type, count]) => this.addFlowerBed(x, z, type, count));

    [[-10, -9], [10, -9], [-11, 4], [11, 4], [0, -10]].forEach(([x, z]) => this.addTree(x, z));

    const homeGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 16),
      new THREE.MeshBasicMaterial({ color: 0xffb8d0, transparent: true, opacity: 0.35 })
    );
    homeGlow.rotation.x = -Math.PI / 2;
    homeGlow.position.set(0, 0.03, 11);
    homeGlow.userData = { pulse: true, baseScale: 1 };
    this.add(homeGlow);
    this.ambientSprites.push(homeGlow);
    const homeSign = this.makeEmojiSprite('🏠', 0.9);
    homeSign.position.set(0, 2, 11);
    this.add(homeSign);
    this.zones.push({
      id: 'home',
      x: 0, z: 10, radius: 2,
      label: '🏠 В комнату с букетом',
      action: () => { playClick(); exitFreeGardenToHub(); },
    });

    if (!this.ambientSprites) this.ambientSprites = [];
    for (let i = 0; i < 6; i++) {
      const bf = this.makeEmojiSprite('🦋', 0.35);
      bf.position.set((Math.random() - 0.5) * 18, 1.2 + Math.random(), (Math.random() - 0.5) * 14);
      bf.userData = {
        floatPhase: Math.random() * Math.PI * 2,
        baseY: bf.position.y,
        baseX: bf.position.x,
        baseZ: bf.position.z,
        wing: true,
      };
      this.add(bf);
      this.ambientSprites.push(bf);
    }
  },

  addGardenDetails() {
    // Bench
    const benchSeat = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.12, 0.6),
      new THREE.MeshLambertMaterial({ color: 0xc4956a })
    );
    benchSeat.position.set(-6, 0.5, 2);
    this.add(benchSeat);
    [-0.7, 0.7].forEach((x) => {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.5, 0.5),
        new THREE.MeshLambertMaterial({ color: 0x8b6914 })
      );
      leg.position.set(-6 + x, 0.25, 2);
      this.add(leg);
    });

    // Bushes — varied greens
    const bushColors = [0x5a9a62, 0x68ad70, 0x4a8a52];
    [[-4, -3], [5, -2], [-7, 6]].forEach(([x, z], i) => {
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 6, 6),
        this.glowMat(bushColors[i % bushColors.length], 0.08)
      );
      bush.position.set(x, 0.38, z);
      bush.scale.y = 0.72;
      this.add(bush);
    });

    [[2, -4], [-3, 5]].forEach(([x, z], i) => {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.15, 6),
        this.material(0xfff8f0, 0.85)
      );
      stem.position.set(x, 0.08, z);
      this.add(stem);
      const capColors = [0xff5566, 0xff8844, 0xff6688, 0xffaa44];
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        this.glowMat(capColors[i % capColors.length], 0.1)
      );
      cap.position.set(x, 0.21, z);
      cap.scale.y = 0.58;
      this.add(cap);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 4, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      dot.position.set(x + 0.05, 0.28, z + 0.04);
      this.add(dot);
    });

    if (!this.ambientSprites) this.ambientSprites = [];
    for (let i = 0; i < 2; i++) {
      const bf = this.makeEmojiSprite('🦋', 0.35);
      bf.position.set((Math.random() - 0.5) * 14, 1.2 + Math.random(), (Math.random() - 0.5) * 12);
      bf.userData = {
        floatPhase: Math.random() * Math.PI * 2,
        baseY: bf.position.y,
        baseX: bf.position.x,
        baseZ: bf.position.z,
        wing: true,
      };
      this.add(bf);
      this.ambientSprites.push(bf);
    }

    // Extra decorative flowers on ground (not collectible)
    for (let i = 0; i < 12; i++) {
      const x = (Math.random() - 0.5) * 20;
      const z = (Math.random() - 0.5) * 18;
      const deco = this.makeEmojiSprite(['🌸', '🌺', '💮'][i % 3], 0.3);
      deco.position.set(x, 0.2, z);
      this.add(deco);
    }
  },

  addTree(x, z) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.35, 1.8, 6),
      this.glowMat(0x9a6838, 0.04)
    );
    trunk.position.set(x, 0.9, z);
    this.add(trunk);

    const crownColors = [0x55ad58, 0x68bf62, 0x48a050];
    [[0, 2.65, 0, 1.15], [0, 3.25, 0, 0.8]].forEach(([ox, y, oz, size], i) => {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(size, 8, 8),
        this.glowMat(crownColors[i % crownColors.length], 0.1)
      );
      crown.position.set(x + ox, y, z + oz);
      this.add(crown);
    });
  },

  spawnGardenFlowers() {
    const goals = getGardenGoals();
    const types = [];
    for (let i = 0; i < goals.daisy + 4; i++) types.push('daisy');
    for (let i = 0; i < goals.tulip + 3; i++) types.push('tulip');
    for (let i = 0; i < goals.sunflower + 3; i++) types.push('sunflower');
    types.sort(() => Math.random() - 0.5);

    types.forEach((type) => {
      let x, z, tries = 0;
      do {
        x = (Math.random() - 0.5) * 18;
        z = (Math.random() - 0.5) * 16 - 1;
        tries++;
      } while (Math.abs(x) < 2 && z > 7 && tries < 20);

      const group = this.createFlowerGroup(type, x, z);
      this.add(group);
      this.flowers.push(group);
    });
  },

  applySavedGardenCollects() {
    ['daisy', 'tulip', 'sunflower'].forEach((type) => {
      let remaining = gardenCounts[type] || 0;
      for (const flower of this.flowers) {
        if (remaining <= 0) break;
        if (flower.userData.type !== type || flower.userData.collected) continue;
        flower.userData.collected = true;
        flower.visible = false;
        remaining--;
      }
    });
  },

  setupInput() {
    const keyMap = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right',
    };

    window.addEventListener('keydown', (e) => {
      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        this.keys[dir] = true;
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && this.onBike && !this.paused) {
        e.preventDefault();
        this.dismountBike();
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && this._activeZone && !this.paused) {
        e.preventDefault();
        playClick();
        this.spawnBurst(this.player.position.x, 1.2, this.player.position.z, 0xffb8d0);
        this._activeZone.action();
      }
    });
    window.addEventListener('keyup', (e) => {
      const dir = keyMap[e.key];
      if (!dir) return;
      this.keys[dir] = false;
    });

    // On-screen D-pad (mouse + touch)
    const dpad = document.getElementById('dpad');
    if (!dpad) return;

    const setDir = (dir, pressed) => {
      this.keys[dir] = pressed;
      const btn = dpad.querySelector(`[data-dir="${dir}"]`);
      if (btn) btn.classList.toggle('pressed', pressed);
    };

    dpad.querySelectorAll('.dpad-btn').forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (e) => {
        e.preventDefault();
        setDir(dir, true);
      };
      const release = (e) => {
        e.preventDefault();
        setDir(dir, false);
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('pointercancel', release);
    });
  },

  getMoveInput() {
    let dx = 0;
    let dz = 0;
    // Screen-relative: up = toward top of screen (-Z), right = +X
    if (this.keys.up) dz -= 1;
    if (this.keys.down) dz += 1;
    if (this.keys.left) dx -= 1;
    if (this.keys.right) dx += 1;
    return { dx, dz };
  },

  updateMovement(dt) {
    if (this.paused) return;

    const { dx, dz } = this.getMoveInput();
    const moving = dx !== 0 || dz !== 0;
    this._playerMoving = moving;
    if (moving) this._idleTime = 0;

    if (typeof tickFootsteps === 'function') tickFootsteps(dt, moving && !this.onBike);

    const speed = this.onBike ? this.BIKE_SPEED : this.SPEED;

    if (moving) {
      const len = Math.sqrt(dx * dx + dz * dz);
      const mx = dx / len;
      const mz = dz / len;

      this.player.position.x += mx * speed * dt;
      this.player.position.z += mz * speed * dt;

      // Face walk direction
      this.targetAngle = Math.atan2(mx, mz);
      let diff = this.targetAngle - this.playerAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerAngle += diff * Math.min(1, 14 * dt);
      this.player.rotation.y = this.playerAngle;

      if (this.onBike) {
        this.updateBike(dt, true);
      } else {
        // Walk bob + leg/arm swing
        const t = this.clock.elapsedTime * 12;
        const swing = Math.sin(t) * 0.55;
        if (this.bodyPivot) this.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.04;
        if (this.legL) this.legL.rotation.x = swing;
        if (this.legR) this.legR.rotation.x = -swing;
        if (this.armL) this.armL.rotation.x = -swing * 0.7;
        if (this.armR?.userData.holdingBouquet) {
          this.armR.rotation.x = -0.82 + swing * 0.22;
          this.armR.rotation.z = 0.3;
        } else {
          this.armR.rotation.x = swing * 0.7;
          this.armR.rotation.z = 0.2;
        }

        if (Math.random() < 0.08) {
          this.spawnSparkle(
            this.player.position.x + (Math.random() - 0.5) * 0.4,
            0.08,
            this.player.position.z + (Math.random() - 0.5) * 0.4,
            0xffb8d0,
            0.4
          );
        }
      }
    } else {
      if (this.onBike) {
        this.updateBike(dt, false);
        this.applyBikePose(true);
      } else {
        if (this.bodyPivot) this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0, 0.2);
        const damp = 0.82;
        if (this.legL) this.legL.rotation.x *= damp;
        if (this.legR) this.legR.rotation.x *= damp;
        if (this.armR?.userData.holdingBouquet) {
          this.armR.rotation.x = THREE.MathUtils.lerp(this.armR.rotation.x, -0.82, 0.15);
          this.armR.rotation.z = THREE.MathUtils.lerp(this.armR.rotation.z, 0.3, 0.15);
        } else {
          this.armR.rotation.z = THREE.MathUtils.lerp(this.armR.rotation.z, 0.2, 0.15);
        }
        if (this.armL) this.armL.rotation.x *= damp;
      }
    }

    this.player.position.x = THREE.MathUtils.clamp(this.player.position.x, this.BOUNDS.minX, this.BOUNDS.maxX);
    this.player.position.z = THREE.MathUtils.clamp(this.player.position.z, this.BOUNDS.minZ, this.BOUNDS.maxZ);
  },

  updateCamera() {
    // Fixed isometric angle — camera never spins with the character
    const p = this.player.position;
    const desired = new THREE.Vector3(
      p.x + this.camOffset.x,
      this.camOffset.y,
      p.z + this.camOffset.z
    );
    this.camera.position.lerp(desired, 0.12);
    this.camera.lookAt(p.x, 1.1, p.z);
  },

  spawnSparkle(x, y, z, color = 0xffe08a, life = 0.8) {
    if (this.particles.length > 20) return;
    const geo = new THREE.SphereGeometry(0.08 + Math.random() * 0.06, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.userData = {
      vx: (Math.random() - 0.5) * 1.5,
      vy: 1.5 + Math.random() * 2,
      vz: (Math.random() - 0.5) * 1.5,
      life,
      maxLife: life,
    };
    this.scene.add(mesh);
    this.particles.push(mesh);
  },

  spawnBurst(x, y, z, color) {
    for (let i = 0; i < 12; i++) {
      this.spawnSparkle(x, y, z, color, 0.6 + Math.random() * 0.4);
    }
  },

  updateElvis(dt) {
    if (this.world !== 'hub' || !this.elvisSpot || this.paused) return;

    const spot = this.elvisSpot;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const dist = Math.sqrt((px - spot.x) ** 2 + (pz - spot.z) ** 2);

    if (dist < spot.radius) {
      const now = performance.now() / 1000;
      if (now - spot.lastMeow > spot.cooldown) {
        spot.lastMeow = now;
        spot.meowing = true;
        spot.meowTimer = 0.65;
        playMeow();
        showToast('Мур-мур! Элвис мяукает 🐱');
        this.spawnBurst(spot.x, 0.5, spot.z, 0xc8c8c8);
      }
    }

    if (spot.meowing) {
      spot.meowTimer -= dt;
      if (spot.meowTimer <= 0) spot.meowing = false;
    }
  },

  updateAmbient(dt) {
    if (!this.ambientSprites) return;
    const t = this.clock.elapsedTime;
    this.ambientSprites.forEach((s) => {
      if (!s.userData) return;
      if (s.userData.pulse) {
        const scale = s.userData.baseScale + Math.sin(t * 2.7) * 0.12;
        s.scale.setScalar(scale);
        if (s.material) s.material.opacity = 0.28 + (Math.sin(t * 2.7) + 1) * 0.12;
        return;
      }
      if (!Number.isFinite(s.userData.baseY)) return;
      s.position.y = s.userData.baseY + Math.sin(t * 2 + s.userData.floatPhase) * 0.15;
      if (s.userData.wing) {
        s.position.x = s.userData.baseX + Math.sin(t + s.userData.floatPhase) * 2;
        s.position.z = s.userData.baseZ + Math.cos(t * 0.8 + s.userData.floatPhase) * 2;
        s.material.rotation = Math.sin(t * 8) * 0.15;
        s.scale.setScalar(0.35 + Math.sin(t * 10) * 0.04);
      }
    });
  },

  highlightWASD() {
    document.querySelectorAll('.dpad-btn').forEach((btn) => {
      btn.classList.toggle('pressed', !!this.keys[btn.dataset.dir]);
    });
  },

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      const u = p.userData;
      u.life -= dt;
      if (u.life <= 0) {
        this.scene.remove(p);
        p.geometry.dispose();
        p.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.position.x += u.vx * dt;
      p.position.y += u.vy * dt;
      p.position.z += u.vz * dt;
      u.vy -= 4 * dt;
      p.material.opacity = u.life / u.maxLife;
      const s = 0.5 + u.life / u.maxLife;
      p.scale.setScalar(s);
    }
  },

  updateZones() {
    if (this.paused) return;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const prompt = document.getElementById('interact-prompt');

    if (this.onBike && this.isBikeWorld()) {
      prompt.textContent = '🚲 Слезть — нажми Пробел!';
      prompt.classList.remove('hidden');
      prompt.style.pointerEvents = 'auto';
      prompt.style.cursor = 'pointer';
      this._activeZone = null;
      return;
    }

    let active = null;

    this.zones.forEach((zone) => {
      if (zone.id === 'bike' && this.onBike) return;
      const dist = Math.sqrt((px - zone.x) ** 2 + (pz - zone.z) ** 2);
      if (dist < zone.radius) active = zone;
    });

    if (active) {
      prompt.textContent = '✨ ' + active.label + ' — нажми!';
      prompt.classList.remove('hidden');
      prompt.style.pointerEvents = 'auto';
      prompt.style.cursor = 'pointer';
      this._activeZone = active;

      if (!this._promptBound) {
        this._promptBound = true;
        prompt.addEventListener('click', () => {
          if (this.paused) return;
          if (this.onBike) {
            this.dismountBike();
            return;
          }
          if (this._activeZone) {
            playClick();
            this.spawnBurst(this.player.position.x, 1.2, this.player.position.z, 0xffb8d0);
            this._activeZone.action();
          }
        });
      }
    } else {
      prompt.classList.add('hidden');
      prompt.style.pointerEvents = 'none';
      this._activeZone = null;
    }
  },

  updateFlowers(dt) {
    if (this.paused) return;
    if (this.world !== 'garden' && this.world !== 'free-garden') return;
    if (this.world === 'garden' && bouquetReady) return;

    const px = this.player.position.x;
    const pz = this.player.position.z;

    this.flowers.forEach((flower) => {
      if (flower.userData.collected) return;

      flower.userData.bobPhase += dt * 3;
      flower.position.y = Math.sin(flower.userData.bobPhase) * 0.08;
      flower.rotation.y += dt * 0.5;

      const dist = Math.sqrt(
        (px - flower.position.x) ** 2 + (pz - flower.position.z) ** 2
      );
      if (dist < (this.onBike ? 1.5 : 1.2)) {
        const fType = flower.userData.type;
        if (this.world === 'free-garden') {
          collectFreeFlower3D(flower);
        } else {
          collectFlower3D(flower);
        }
        if (typeof playFlowerCollect === 'function') playFlowerCollect(fType);
        const colors = this.getFlowerColors();
        this.spawnBurst(
          flower.position.x, 0.8, flower.position.z,
          colors[flower.userData.type] || 0xffe08a
        );
      }
    });
  },

  onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  },

  updatePlayerIdle(dt) {
    if (this.eyeScleras?.length) {
      this._blinkTimer = (this._blinkTimer ?? 3) - dt;
      if (this._blinkTimer <= 0) {
        this._blinkTimer = 2.5 + Math.random() * 3;
        this._blinkActive = 0.12;
      }
      const sy = this._blinkActive > 0 ? 0.06 : 1.22;
      if (this._blinkActive > 0) this._blinkActive -= dt;
      this.eyeScleras.forEach((e) => { e.scale.y = sy; });
    }
    if (!this._playerMoving && this.bodyPivot && !this.paused && !this.onBike) {
      const t = this.clock.elapsedTime;
      this.bodyPivot.position.y = Math.sin(t * 1.4) * 0.012;
    }
    if (this._activeZone && this.armR && !this._playerMoving) {
      const t = this.clock.elapsedTime;
      this.armR.rotation.x = -0.5 + Math.sin(t * 3) * 0.25;
      this.armR.rotation.z = 0.35;
    }
  },

  updateMinimap() {
    const canvas = document.getElementById('minimap');
    if (!canvas) return;
    if (this.paused || this.world !== 'hub') {
      canvas.classList.add('hidden');
      return;
    }
    canvas.classList.remove('hidden');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,248,240,0.92)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffb8d0';
    ctx.strokeRect(1, 1, w - 2, h - 2);
    const scale = w / 12;
    const toX = (x) => (x + 6) * scale;
    const toY = (z) => (z + 6) * scale;
    this.zones.forEach((zone) => {
      ctx.fillStyle = '#ffb8d0';
      ctx.beginPath();
      ctx.arc(toX(zone.x), toY(zone.z), 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    if (!this.onBike && this.bikeGroup) {
      ctx.fillStyle = '#ffd040';
      ctx.beginPath();
      ctx.arc(toX(this.bikeGroup.position.x), toY(this.bikeGroup.position.z), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff5090';
    ctx.beginPath();
    ctx.arc(toX(this.player.position.x), toY(this.player.position.z), 4.5, 0, Math.PI * 2);
    ctx.fill();
  },

  updateIdleHint(dt) {
    const hint = document.getElementById('idle-hint');
    if (!hint || this.paused || this.world !== 'hub' || this.onBike) {
      if (hint) hint.classList.add('hidden');
      return;
    }
    this._idleTime = (this._idleTime || 0) + (this._playerMoving ? 0 : dt);
    if (this._idleTime < 10 || !this.zones.length) {
      hint.classList.add('hidden');
      return;
    }
    let nearest = this.zones[0];
    let minD = Infinity;
    this.zones.forEach((zone) => {
      const d = (this.player.position.x - zone.x) ** 2 + (this.player.position.z - zone.z) ** 2;
      if (d < minD) { minD = d; nearest = zone; }
    });
    const sx = window.innerWidth / 2 + (nearest.x - this.player.position.x) * 32;
    const sy = window.innerHeight / 2 + (nearest.z - this.player.position.z) * 32 - 36;
    hint.style.left = `${Math.max(24, Math.min(window.innerWidth - 48, sx))}px`;
    hint.style.top = `${Math.max(72, Math.min(window.innerHeight - 100, sy))}px`;
    hint.classList.remove('hidden');
  },

  setPaused(val) {
    this.paused = val;
  },

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    this._frame += 1;
    const dt = Math.min(this.clock.getDelta(), 0.05);

    this.updateMovement(dt);
    this.updatePlayerIdle(dt);
    this.updateCamera();
    this.updateZones();
    this.updateFlowers(dt);
    this.updateParticles(dt);
    this.updateElvis(dt);
    this.updateElvisSprite();
    this.updateAmbient(dt);
    this.updateMinimap();
    this.updateIdleHint(dt);
    this.highlightWASD();

    this.renderer.render(this.scene, this.camera);
  },
};

function updateAlise3DOutfit() {
  if (Game3D.updatePlayerOutfit) Game3D.updatePlayerOutfit();
  if (WardrobePreview.updateOutfit) WardrobePreview.updateOutfit();
}

const WardrobePreview = {
  renderer: null,
  scene: null,
  camera: null,
  clock: null,
  hatSprite: null,
  accSprite: null,
  bodyPivot: null,
  animId: null,
  ready: false,

  init() {
    if (this.ready) return;
    const container = document.getElementById('wardrobe-3d-canvas');
    if (!container) return;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xfff5fa);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
    this.cameraCenter = new THREE.Vector3(0, 0.88, 0);
    this.fitCamera();

    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xfff4e8, 0xe8d0f0, 1.35));
    const key = new THREE.DirectionalLight(0xfff0d2, 1.5);
    key.position.set(2, 4, 3);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xb8d4ff, 0.55);
    fill.position.set(-2, 3, 2);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffe0ec, 0.35);
    rim.position.set(0, 2, -4);
    this.scene.add(rim);

    const root = new THREE.Group();
    root.scale.setScalar(0.92);
    root.rotation.y = 0.25;
    this.scene.add(root);

    const refs = Game3D.buildAliseCharacter(root);
    this.bodyPivot = refs.bodyPivot;
    this.hatSprite = refs.hatSprite;
    this.accSprite = refs.accSprite;

    this.clock = new THREE.Clock();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.updateOutfit();
    this.ready = true;
  },

  fitCamera() {
    if (!this.camera) return;
    const container = document.getElementById('wardrobe-3d-canvas');
    const w = container?.clientWidth || 200;
    const h = container?.clientHeight || 360;
    const aspect = w / h;
    const charHeight = 1.95;
    const margin = 1.18;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    let dist = (charHeight / 2 / Math.tan(fovRad / 2)) * margin;
    if (aspect < 0.85) dist *= 1.08;
    this.camera.position.set(0, this.cameraCenter.y, dist);
    this.camera.lookAt(this.cameraCenter);
  },

  resize() {
    const container = document.getElementById('wardrobe-3d-canvas');
    if (!container || !this.renderer) return;
    const w = container.clientWidth || 200;
    const h = container.clientHeight || 360;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.fitCamera();
    this.camera.updateProjectionMatrix();
  },

  updateOutfit() {
    if (!this.ready) return;
    Game3D.applyOutfit(this.hatSprite, this.accSprite);
  },

  start() {
    if (!this.ready) this.init();
    if (!this.renderer || this.animId) return;
    this.resize();
    const tick = () => {
      this.animId = requestAnimationFrame(tick);
      const t = this.clock.getElapsedTime();
      if (this.bodyPivot) {
        this.bodyPivot.rotation.y = 0.25 + Math.sin(t * 0.9) * 0.12;
        this.bodyPivot.position.y = Math.sin(t * 2.2) * 0.015;
      }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  },

  stop() {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  },
};

function startGame3D() {
  Game3D.init();
}

function resumeWorld() {
  Game3D.setPaused(false);
  document.getElementById('dpad').classList.remove('hidden');
}

function pauseWorld() {
  Game3D.setPaused(true);
  // Release stuck keys
  Game3D.keys = {};
}

function goToHub() {
  Game3D.loadWorld('hub');
  resumeWorld();
}
