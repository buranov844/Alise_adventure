/* global THREE, gameState, renderItemEmoji, BOUQUET_GOALS, gardenCounts, bouquetReady, collectFlower3D, resetGarden, isBouquetComplete, updateGardenUI, playCollect, playClick, showToast, showOverlay, hideOverlay, freeBouquetSession, collectFreeFlower3D, enterFreeGarden, exitFreeGardenToHub, getBouquetListForDisplay, FREE_FLOWER_TYPES */

const Game3D = {
  // Лёгкий режим — быстрее на слабых видеокартах
  PERF: { shadows: false, pixelRatioMax: 1.25, antialias: false },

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
  BOUNDS: { minX: -9, maxX: 9, minZ: -9, maxZ: 9 },
  stick: { x: 0, z: 0 },
  particles: [],
  camOffset: new THREE.Vector3(0, 10, 11),

  init() {
    this.container = document.getElementById('game3d-container');
    this.clock = new THREE.Clock();

    this.scene = new THREE.Scene();
    this.scene.background = this.makeSkyTexture('#ffd7e7', '#fff8dc');
    this.scene.fog = new THREE.Fog(0xffeadf, 24, 55);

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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = this.PERF.shadows;
    if (this.PERF.shadows) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.container.appendChild(this.renderer.domElement);

    this.createPlayer();
    this.setupLights();
    this.setupInput();
    this.loadWorld('hub');

    window.addEventListener('resize', () => this.onResize());
    this.animate();
  },

  setupLights() {
    const skyLight = new THREE.HemisphereLight(0xfff4e8, 0x708c68, 1.45);
    this.scene.add(skyLight);

    const sun = new THREE.DirectionalLight(0xfff0d2, 2.0);
    sun.position.set(8, 14, 6);
    if (this.PERF.shadows) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(512, 512);
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 40;
      sun.shadow.camera.left = -15;
      sun.shadow.camera.right = 15;
      sun.shadow.camera.top = 15;
      sun.shadow.camera.bottom = -15;
    }
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xb8d4ff, 0.65);
    fill.position.set(-6, 8, -4);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe0ec, 0.4);
    rim.position.set(0, 5, -10);
    this.scene.add(rim);
  },

  makeSkyTexture(top, bottom) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 256);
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
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = y % 64 === 0 ? '#efd2ae' : '#dbb88f';
        ctx.fillRect(0, y, 256, 30);
        ctx.strokeStyle = 'rgba(119,72,43,.2)';
        ctx.strokeRect(0, y, 256, 31);
        const offset = y % 64 === 0 ? 90 : 20;
        ctx.beginPath();
        ctx.moveTo(offset, y);
        ctx.lineTo(offset, y + 31);
        ctx.stroke();
      }
    } else if (kind === 'grass') {
      ctx.fillStyle = '#80c878';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 380; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.strokeStyle = i % 3 === 0 ? '#5fae62' : '#a0dc83';
        ctx.beginPath();
        ctx.moveTo(x, y + 4);
        ctx.lineTo(x + (Math.random() - 0.5) * 4, y);
        ctx.stroke();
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
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return texture;
  },

  material(color, roughness = 0.72, metalness = 0) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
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
  },

  buildAliseCharacter(rootGroup) {
    const bodyPivot = new THREE.Group();
    const skin = this.pixarMat(0xffdcc8, 0.74, 0xffc0a8, 0.07);
    const hairMat = this.pixarMat(0xf0c84a, 0.82);
    const hairLight = this.pixarMat(0xfae078, 0.78);
    const hairShadow = this.pixarMat(0xd8a830, 0.85);
    const blouse = this.pixarMat(0xfffaf5, 0.68);
    const collarMat = this.pixarMat(0xffffff, 0.45);
    const skirtMat = this.pixarMat(0x7a4898, 0.7);
    const sockMat = this.pixarMat(0xb898d8, 0.72);
    const pinkBow = this.pixarMat(0xff8ec0, 0.55);
    const eyeBlue = this.pixarMat(0x3d8fd4, 0.4);
    const flowerDot = this.pixarMat(0xffffff, 0.5);
    const blush = this.pixarMat(0xff9eb8, 0.9, 0xff7090, 0.25);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    bodyPivot.add(shadow);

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
    skirt.castShadow = true;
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
    torso.castShadow = true;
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
    head.castShadow = true;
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

    this.addPixarEye(bodyPivot, -0.13, 1.46, 0.34, eyeBlue);
    this.addPixarEye(bodyPivot, 0.13, 1.46, 0.34, eyeBlue);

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
    return { bodyPivot, legL, legR, armL, armR, bouquetGroup, hatSprite, accSprite };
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
    upper.castShadow = true;
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.078, len * (lowerIsSock ? 0.38 : 0.52), 8),
      lowerMat
    );
    lower.position.y = -len * 0.72;
    lower.castShadow = true;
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
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), skinMat);
    hand.position.y = -0.34;
    pivot.add(arm, hand);
    pivot.rotation.z = side * 0.2;
    return pivot;
  },

  updatePlayerOutfit() {
    if (!this.hatSprite || !this.accSprite) return;
    this.applyOutfit(this.hatSprite, this.accSprite);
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
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = '48px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 32, 36);
    const tex = new THREE.CanvasTexture(canvas);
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
  },

  add(obj) {
    this.scene.add(obj);
    this.worldObjects.push(obj);
    return obj;
  },

  loadWorld(name) {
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
      this.scene.background = this.makeSkyTexture('#efc9d9', '#fff5e8');
      this.scene.fog.color.set(0xffeadf);
      this.buildHub();
      document.getElementById('location-label').textContent = '🏠 Комната Алиски';
      document.getElementById('bouquet-hud').classList.add('hidden');
      document.getElementById('free-garden-hud').classList.add('hidden');
      this.BOUNDS = { minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 };
    } else if (name === 'garden') {
      this.scene.background = this.makeSkyTexture('#75c8ff', '#e9fbff');
      this.scene.fog.color.set(0xd6f3df);
      this.buildGarden();
      document.getElementById('location-label').textContent = '🌳 Сад — собери букет!';
      document.getElementById('bouquet-hud').classList.remove('hidden');
      document.getElementById('free-garden-hud').classList.add('hidden');
      this.BOUNDS = { minX: -11, maxX: 11, minZ: -11, maxZ: 11 };
      resetGarden();
    } else if (name === 'free-garden') {
      this.scene.background = this.makeSkyTexture('#87d4ff', '#f0fff8');
      this.scene.fog.color.set(0xd6f3df);
      this.buildFreeGarden();
      document.getElementById('location-label').textContent = '🏺 Цветочный сад — собери, как хочешь!';
      document.getElementById('bouquet-hud').classList.add('hidden');
      document.getElementById('free-garden-hud').classList.remove('hidden');
      this.BOUNDS = { minX: -13, maxX: 13, minZ: -13, maxZ: 13 };
    }
    this.updateHandBouquet();
    if (name === 'hub') this.updateVaseBouquet();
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
      new THREE.MeshLambertMaterial({ color: 0x3a8a3a })
    );
    stem.position.y = 0.25;
    group.add(stem);

    const petalMaterial = new THREE.MeshStandardMaterial({
      color: colors[type] || 0xffffff,
      roughness: 0.55,
      emissive: colors[type] || 0xffffff,
      emissiveIntensity: 0.08,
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
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), this.material(centerColor, 0.5));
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
      new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.72 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.add(floor);

    // Rug
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), this.material(0xf7a9c5, 0.95));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.025, 0);
    rug.receiveShadow = true;
    this.add(rug);
    const rugTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.18, 0.08, 10, 48),
      this.material(0xffe8f0, 0.9)
    );
    rugTrim.rotation.x = Math.PI / 2;
    rugTrim.position.y = 0.04;
    this.add(rugTrim);

    // Walls — бежевые обои с белыми и золотистыми звёздочками
    const wallTex = this.makePatternTexture('wallpaper');
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(2.5, 1.2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 0.2), wallMat);
    backWall.position.set(0, 2.5, -6);
    backWall.receiveShadow = true;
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
        color: 0x9edaff, emissive: 0x438ec2, emissiveIntensity: 0.25,
        transparent: true, opacity: 0.9, roughness: 0.15, metalness: 0.05,
      })
    );
    glass.position.set(0, 2.8, -5.84);
    this.add(glass);
    const frameMat = this.material(0xffffff, 0.5);
    [[0, 3.86, 3.2, 0.12], [0, 1.74, 3.2, 0.12], [-1.46, 2.8, 0.12, 2.2],
      [1.46, 2.8, 0.12, 2.2], [0, 2.8, 0.09, 2.1], [0, 2.8, 3, 0.09]]
      .forEach(([x, y, w, h]) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), frameMat);
        frame.position.set(x, y, -5.72);
        frame.castShadow = true;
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
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    this.add(deskTop);
    [[-1.02, -0.38], [1.02, -0.38], [-1.02, 0.38], [1.02, 0.38]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.73, 0.1), deskMat);
      leg.position.set(lx, 0.365, -4.05 + lz);
      leg.castShadow = true;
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
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.6, 3), this.material(0xf7b4ce, 0.85));
    bed.position.set(-3.5, 0.3, -3);
    bed.castShadow = true;
    this.add(bed);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.3, 0.8),
      this.material(0xfffdf8, 0.98)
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
    wardrobe.castShadow = true;
    this.add(wardrobe);
    [-0.43, 0.43].forEach((x) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.65, 0.08), this.material(0xd6a274, 0.62));
      door.position.set(4 + x, 1.55, -3.47);
      door.castShadow = true;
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
    nightstand.castShadow = true;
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
        color: 0x66ba70, emissive: 0x2f8b4e, emissiveIntensity: 0.35, roughness: 0.5,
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

    // Locked location signs (decorative)
    const lockedLocs = [
      { emoji: '🌲', x: -5, z: 4 },
      { emoji: '🌈', x: 5, z: 4 },
      { emoji: '☁️', x: -5, z: -1 },
      { emoji: '🚀', x: 5, z: -1 },
    ];
    lockedLocs.forEach(({ emoji, x, z }) => {
      const sign = this.makeEmojiSprite(emoji, 0.7);
      sign.position.set(x, 1.5, z);
      this.add(sign);
      const lock = this.makeEmojiSprite('🔒', 0.4);
      lock.position.set(x, 0.8, z);
      this.add(lock);
    });

    this.addHubDetails();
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
    lampLight.castShadow = true;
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
    shelf.castShadow = true;
    this.add(shelf);
    [0xff6b9d, 0x6bb8f0, 0xffe08a, 0x7ecf72].forEach((col, i) => {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.5 + i * 0.05, 0.3),
        new THREE.MeshLambertMaterial({ color: col })
      );
      book.position.set(5.3 + i * 0.28, 0.5 + i * 0.15, 0);
      this.add(book);
    });

    // Picture frame on wall
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.9, 0.08),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    frame.position.set(-2, 2.5, -5.85);
    this.add(frame);
    const picHeart = this.makeEmojiSprite('💕', 0.45);
    picHeart.position.set(-2, 2.5, -5.75);
    this.add(picHeart);

    // Floating stars (ambient)
    for (let i = 0; i < 6; i++) {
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
    bed.receiveShadow = true;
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
    // Ground
    const grassTexture = this.makePatternTexture('grass');
    grassTexture.repeat.set(8, 8);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24, 12, 12),
      new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.add(ground);

    // Path
    const pathTexture = this.makePatternTexture('path');
    pathTexture.repeat.set(1, 5);
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 8),
      new THREE.MeshStandardMaterial({ map: pathTexture, roughness: 1 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.01, 6);
    this.add(path);

    // Fence posts around garden
    for (let i = -11; i <= 11; i += 2.2) {
      [-11, 11].forEach((z) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6),
          new THREE.MeshLambertMaterial({ color: 0xc4956a })
        );
        post.position.set(i, 0.6, z);
        post.castShadow = true;
        this.add(post);
      });
      [-11, 11].forEach((x) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6),
          new THREE.MeshLambertMaterial({ color: 0xc4956a })
        );
        post.position.set(x, 0.6, i);
        post.castShadow = true;
        this.add(post);
      });
    }
    // Horizontal fence rails make the fence read as a real object
    [-11, 11].forEach((z) => {
      [0.42, 0.82].forEach((y) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 0.1), this.material(0xc69060, 0.78));
        rail.position.set(0, y, z);
        rail.castShadow = true;
        this.add(rail);
      });
    });
    [-11, 11].forEach((x) => {
      [0.42, 0.82].forEach((y) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 22), this.material(0xc69060, 0.78));
        rail.position.set(x, y, 0);
        rail.castShadow = true;
        this.add(rail);
      });
    });

    // Trees
    const treePositions = [
      [-8, -8], [8, -8], [-9, 5], [9, 5], [-7, 9], [7, 9], [0, -9],
    ];
    treePositions.forEach(([x, z]) => this.addTree(x, z));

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
      action: () => { playClick(); this.loadWorld('hub'); },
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
      new THREE.PlaneGeometry(28, 28, 14, 14),
      new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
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
    benchSeat.castShadow = true;
    this.add(benchSeat);
    [-0.7, 0.7].forEach((x) => {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.5, 0.5),
        new THREE.MeshLambertMaterial({ color: 0x8b6914 })
      );
      leg.position.set(-6 + x, 0.25, 2);
      this.add(leg);
    });

    // Bushes
    [[-4, -3], [5, -2], [3, 4], [-7, 6]].forEach(([x, z]) => {
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(0.6 + Math.random() * 0.3, 8, 8),
        new THREE.MeshLambertMaterial({ color: 0x4a9a4a })
      );
      bush.position.set(x, 0.4, z);
      bush.scale.y = 0.7;
      bush.castShadow = true;
      this.add(bush);
    });

    // Mushrooms
    [[2, -4], [-3, 5], [6, 3]].forEach(([x, z]) => {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.15, 6),
        new THREE.MeshLambertMaterial({ color: 0xfff5ee })
      );
      stem.position.set(x, 0.08, z);
      this.add(stem);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 8, 8),
        new THREE.MeshLambertMaterial({ color: 0xff6b6b })
      );
      cap.position.set(x, 0.2, z);
      cap.scale.y = 0.6;
      this.add(cap);
    });

    // Butterflies
    if (!this.ambientSprites) this.ambientSprites = [];
    for (let i = 0; i < 5; i++) {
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

    // Clouds in sky
    [[-5, 8, -5], [6, 9, -3], [0, 10, -8]].forEach(([x, y, z]) => {
      const cloud = new THREE.Group();
      [0, 0.5, -0.4].forEach((ox, i) => {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.8 + i * 0.2, 8, 8),
          new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
        );
        puff.position.set(ox, 0, 0);
        cloud.add(puff);
      });
      cloud.position.set(x, y, z);
      this.add(cloud);
    });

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
      new THREE.CylinderGeometry(0.25, 0.35, 1.8, 8),
      this.material(0x8b5a2b, 0.95)
    );
    trunk.position.set(x, 0.9, z);
    trunk.castShadow = true;
    this.add(trunk);

    [[0, 2.65, 0, 1.15], [-0.7, 2.45, 0.05, 0.85], [0.7, 2.45, 0, 0.9],
      [0, 3.25, 0, 0.8]].forEach(([ox, y, oz, size], i) => {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(size, 14, 12),
        this.material(i % 2 ? 0x55ad58 : 0x68bf62, 0.92)
      );
      crown.position.set(x + ox, y, z + oz);
      crown.castShadow = true;
      crown.receiveShadow = true;
      this.add(crown);
    });
    for (let i = 0; i < 4; i++) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), this.material(0xff6b78, 0.45));
      fruit.position.set(
        x + (Math.random() - 0.5) * 1.5,
        2.35 + Math.random() * 1.25,
        z + 0.65
      );
      fruit.castShadow = true;
      this.add(fruit);
    }
  },

  spawnGardenFlowers() {
    const types = [];
    for (let i = 0; i < BOUQUET_GOALS.daisy + 3; i++) types.push('daisy');
    for (let i = 0; i < BOUQUET_GOALS.tulip + 2; i++) types.push('tulip');
    for (let i = 0; i < BOUQUET_GOALS.sunflower + 2; i++) types.push('sunflower');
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

    if (moving) {
      const len = Math.sqrt(dx * dx + dz * dz);
      const mx = dx / len;
      const mz = dz / len;

      this.player.position.x += mx * this.SPEED * dt;
      this.player.position.z += mz * this.SPEED * dt;

      // Face walk direction
      this.targetAngle = Math.atan2(mx, mz);
      let diff = this.targetAngle - this.playerAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerAngle += diff * Math.min(1, 14 * dt);
      this.player.rotation.y = this.playerAngle;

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

      if (Math.random() < 0.15) {
        this.spawnSparkle(
          this.player.position.x + (Math.random() - 0.5) * 0.4,
          0.08,
          this.player.position.z + (Math.random() - 0.5) * 0.4,
          0xffb8d0,
          0.4
        );
      }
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
        const scale = s.userData.baseScale + Math.sin(t * 2.7) * 0.1;
        s.scale.setScalar(scale);
        if (s.material) s.material.opacity = 0.25 + (Math.sin(t * 2.7) + 1) * 0.08;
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
    let active = null;

    this.zones.forEach((zone) => {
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
          if (this._activeZone && !this.paused) {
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
      if (dist < 1.2) {
        if (this.world === 'free-garden') {
          collectFreeFlower3D(flower);
        } else {
          collectFlower3D(flower);
        }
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

  setPaused(val) {
    this.paused = val;
  },

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    this.updateMovement(dt);
    this.updateCamera();
    this.updateZones();
    this.updateFlowers(dt);
    this.updateParticles(dt);
    this.updateElvis(dt);
    this.updateElvisSprite();
    this.updateAmbient(dt);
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

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
