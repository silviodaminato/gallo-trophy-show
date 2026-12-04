import * as THREE from 'three';
import { otherChoice, type Choice, type Level } from '../logic/levels';
import { BRANCH_ANGLE, FORK_START_Z, GAME_CAMERA, branchDirection, branchPoint, isVisibleAhead, itemZ, orbitPose, rigPose, type CameraRig } from './layout';
import { createExplosion, explosionDone, makeRand, stepParticles, type Particle } from './explosion';
import { PIROUETTE_MS, pirouettePose } from './pirouette';
import { COLORS, animateRooster, createFox, createHen, createRooster, featherPiece, flat, smooth } from './rooster';

export type World = {
  loadLevel(level: Level): void;
  setPosition(meters: number): void;
  setJumpHeight(h01: number): void;
  /** Giangallo esplode in una nuvola di penne e scintille. */
  explode(): void;
  /** Giangallo alza le ali e fa una piroetta verso il lato scelto. */
  pirouette(choice: Choice): void;
  /** Avanzamento del salto (0..1) per aprire le ali e fare la capovolta; 0 a terra. */
  setJumpProgress(p01: number): void;
  setRunning(running: boolean): void;
  markDone(kind: 'corn' | 'obstacle', index: number): void;
  /** Apre il bivio; `good` è il lato giusto: sull'altro compare una volpe. */
  showFork(good: Choice): void;
  hideFork(): void;
  showBoss(): void;
  hideBoss(): void;
  moveBossAway(): void;
  /** Giro di presentazione attorno al gallo: `t` da 0 a 1; `null` torna alla visuale di gioco. */
  setCameraOrbit(t: number | null): void;
  /** Telecamera libera (A/D/W/S) durante la partita. */
  setCameraRig(rig: CameraRig): void;
  render(timeMs: number): void;
  resize(): void;
  dispose(): void;
};

export type WorldOptions = { onContextLost?: () => void };

type Item = { mesh: THREE.Object3D; meters: number; done: boolean };

const SKY = 0x5f96c1;
const ROAD_WIDTH = 5;
const SCENERY_SPACING = 9;
const SCENERY_SLOTS = 14;
const STRIPE_SPACING = 6;
const STRIPE_SLOTS = 20;

/** Numero pseudo-casuale ma fisso tra 0 e 1, per piazzare gli alberi sempre allo stesso modo. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

/** Texture a rumore generata al volo: nessun file esterno. */
function noiseTexture(base: string, spots: string[], repeatX: number, repeatY: number, size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < size * 6; i++) {
      ctx.fillStyle = spots[i % spots.length];
      const r = 0.6 + hash(i * 3.1) * 2.2;
      ctx.globalAlpha = 0.25 + hash(i * 7.7) * 0.4;
      ctx.beginPath();
      ctx.arc(hash(i * 1.7) * size, hash(i * 5.3) * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeTree(seed: number): THREE.Group {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.6, 12), smooth(COLORS.brown));
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  t.add(trunk);
  // cinque piani di chioma con due verdi alternati e leggera rotazione
  const greens = [0x4f7a32, 0x5e8a3a, 0x6c9a44];
  [[1.35, 1.5, 1.7], [1.15, 1.45, 2.4], [0.95, 1.4, 3.1], [0.7, 1.3, 3.75], [0.42, 1.1, 4.3]].forEach(([r, h, y], i) => {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), flat(greens[(i + seed) % 3]));
    tier.position.y = y;
    tier.rotation.y = hash(seed + i) * Math.PI;
    tier.castShadow = true;
    t.add(tier);
  });
  // cespugli, ciuffi d'erba e fiori attorno al piede
  for (let i = 0; i < 4; i++) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.4 + hash(seed + i * 9) * 0.3, 12, 9), flat(greens[(i + 1) % 3]));
    bush.scale.y = 0.65;
    const a = hash(seed * 3 + i) * Math.PI * 2;
    bush.position.set(Math.cos(a) * 1.5, 0.2, Math.sin(a) * 1.5);
    bush.castShadow = true;
    t.add(bush);
  }
  for (let i = 0; i < 10; i++) {
    const a = hash(seed * 5 + i * 2.3) * Math.PI * 2;
    const d = 1.2 + hash(seed * 7 + i) * 1.8;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 5), flat(0x6c9a44));
    blade.position.set(x, 0.2, z);
    t.add(blade);
    if (i % 3 === 0) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), flat([COLORS.red, COLORS.cream, COLORS.yellow][(i / 3) % 3]));
      flower.position.set(x + 0.12, 0.16, z);
      t.add(flower);
    }
  }
  return t;
}

export function createWorld(container: HTMLElement, options: WorldOptions = {}): World {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    throw new Error('WEBGL_UNAVAILABLE');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;';
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    options.onContextLost?.();
  });
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 35, 115);
  scene.add(new THREE.HemisphereLight(0xfff3d6, 0x6b8a3e, 1.15));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(-6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -34, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);
  sun.target.position.set(0, 0, -10);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
  const placeCamera = (pose: { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } }) => {
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
  };
  placeCamera(GAME_CAMERA);

  const grassTex = noiseTexture('#7a9a4a', ['#6b8c3e', '#8aab55', '#5f8035'], 100, 125);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 500), new THREE.MeshLambertMaterial({ map: grassTex }));
  ground.receiveShadow = true;
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.01, -200);
  scene.add(ground);

  const roadTex = noiseTexture('#cac9c8', ['#b5b3b0', '#dedcd9', '#a29f9a'], 2, 40);
  const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
  const nearRoad = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.04, 20), roadMat);
  nearRoad.position.set(0, 0, (6 + FORK_START_Z) / 2);
  const farLength = 220;
  const farRoad = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.04, farLength), roadMat);
  farRoad.position.set(0, 0, FORK_START_Z - farLength / 2);
  nearRoad.receiveShadow = true;
  farRoad.receiveShadow = true;
  scene.add(nearRoad, farRoad);

  const rooster = createRooster();
  rooster.traverse(o => { o.castShadow = true; });
  scene.add(rooster);

  const stripes: THREE.Mesh[] = Array.from({ length: STRIPE_SLOTS }, () => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 2.2), flat(COLORS.cream));
    s.position.y = 0.03;
    scene.add(s);
    return s;
  });
  const trees: THREE.Group[] = Array.from({ length: SCENERY_SLOTS }, (_, i) => {
    const t = makeTree(i + 1);
    scene.add(t);
    return t;
  });

  // bivio: la strada si apre in due rami
  const forkGroup = new THREE.Group();
  forkGroup.visible = false;
  for (const choice of ['left', 'right'] as Choice[]) {
    const dir = branchDirection(choice);
    const length = 120;
    const branch = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH * 0.9, 0.045, length), roadMat);
    branch.rotation.y = -dir * BRANCH_ANGLE;
    const mid = branchPoint(choice, length / 2);
    branch.position.set(mid.x, 0.005, mid.z);
    forkGroup.add(branch);
  }
  // la volpe che segnala la strada sbagliata
  const trapFox = createFox();
  trapFox.scale.setScalar(2);
  forkGroup.add(trapFox);
  scene.add(forkGroup);

  const fox = createFox();
  const hen = createHen();
  fox.scale.setScalar(1.9);
  hen.scale.setScalar(1.7);
  fox.position.set(40, 0, -18);
  hen.position.set(2.6, 0, -22);
  hen.visible = false;
  fox.visible = false;
  scene.add(fox, hen);
  let bossMode: 'hidden' | 'in' | 'out' = 'hidden';
  let jumpProgress = 0;
  const boom = new THREE.Group();
  scene.add(boom);
  let exploded = false;
  let boomAgeMs = 0;
  let particles: Particle[] = [];
  let pieces: THREE.Object3D[] = [];
  let fireball: THREE.Mesh | null = null;
  let smoke: THREE.Mesh[] = [];
  let pirouetteState: { choice: Choice; startMs: number } | null = null;

  let items: { corn: Item[]; obstacle: Item[] } = { corn: [], obstacle: [] };
  let position = 0;
  let running = true;
  let lastTime = 0;

  const clearItems = () => {
    for (const it of [...items.corn, ...items.obstacle]) scene.remove(it.mesh);
    items = { corn: [], obstacle: [] };
  };

  const makeCorn = () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), smooth(COLORS.yellow));
    m.scale.y = 1.5;
    return m;
  };
  const makeRock = () => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), flat(COLORS.grey));
    m.scale.set(1.2, 0.8, 1);
    m.position.y = 0.4;
    return m;
  };

  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 75 : 55;
    camera.updateProjectionMatrix();
  };
  resize();
  // la finestra o lo schermo cambiano (rotazione del telefono): il disegno si adatta
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  observer?.observe(container);
  const onWindowResize = () => resize();
  window.addEventListener('resize', onWindowResize);

  const layout = () => {
    for (const it of items.corn) {
      it.mesh.position.set(0, 0.95, itemZ(it.meters, position));
      it.mesh.visible = !it.done && isVisibleAhead(it.meters, position);
    }
    for (const it of items.obstacle) {
      it.mesh.position.set(0, 0.4, itemZ(it.meters, position));
      it.mesh.visible = !it.done && isVisibleAhead(it.meters, position);
    }
    const sBase = Math.floor(position / STRIPE_SPACING);
    for (let k = 0; k < STRIPE_SLOTS; k++) {
      stripes[k].position.z = itemZ((sBase + k) * STRIPE_SPACING, position);
    }
    const tBase = Math.floor(position / SCENERY_SPACING) - 1;
    for (let k = 0; k < SCENERY_SLOTS; k++) {
      const idx = tBase + k;
      const slot = ((idx % SCENERY_SLOTS) + SCENERY_SLOTS) % SCENERY_SLOTS;
      const tree = trees[slot];
      const side = hash(idx) > 0.5 ? 1 : -1;
      tree.position.set(side * (5 + hash(idx + 7) * 5), 0, itemZ(idx * SCENERY_SPACING, position));
      tree.scale.setScalar(0.8 + hash(idx + 3) * 0.8);
    }
  };

  return {
    loadLevel(level: Level) {
      clearItems();
      items.corn = level.corn.map(m => {
        const mesh = makeCorn();
        scene.add(mesh);
        return { mesh, meters: m, done: false };
      });
      items.obstacle = level.obstacles.map(m => {
        const mesh = makeRock();
        scene.add(mesh);
        return { mesh, meters: m, done: false };
      });
      position = 0;
      layout();
    },
    setPosition(meters: number) {
      position = meters;
      layout();
    },
    setJumpHeight(h01: number) {
      rooster.position.y = h01 * 1.6;
    },
    explode() {
      if (exploded) return;
      exploded = true;
      rooster.visible = false;
      boomAgeMs = 0;
      const origin = { x: rooster.position.x, y: rooster.position.y + 0.9, z: rooster.position.z };
      particles = createExplosion(72, origin, makeRand(Math.floor(performance.now())));
      const looks: [number, number][] = [[COLORS.brown, COLORS.cream], [COLORS.red, 0xb59a50], [COLORS.dark, COLORS.teal]];
      pieces = particles.map(p => {
        const m = p.kind === 3
          ? new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: Math.floor(p.lifeMs) % 2 ? 0xfff2b0 : 0xffc83a }))
          : featherPiece(looks[p.kind][0], looks[p.kind][1]);
        boom.add(m);
        return m;
      });
      fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true }));
      fireball.position.set(origin.x, origin.y, origin.z);
      boom.add(fireball);
      smoke = Array.from({ length: 7 }, (_, i) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), new THREE.MeshLambertMaterial({ color: 0x6a6470, transparent: true, opacity: 0.55 }));
        puff.position.set(origin.x + Math.cos(i * 2.4) * 0.5, origin.y + (i % 3) * 0.2, origin.z + Math.sin(i * 2.4) * 0.5);
        boom.add(puff);
        return puff;
      });
    },
    pirouette(choice: Choice) {
      pirouetteState = { choice, startMs: lastTime };
    },
    setJumpProgress(p01: number) {
      jumpProgress = p01;
    },
    setRunning(r: boolean) {
      running = r;
    },
    markDone(kind, index) {
      const it = items[kind][index];
      if (it) it.done = true;
      layout();
    },
    showFork(good: Choice) {
      const spot = branchPoint(otherChoice(good), 14);
      trapFox.position.set(spot.x, 0, spot.z);
      forkGroup.visible = true;
      farRoad.visible = false;
    },
    hideFork() {
      forkGroup.visible = false;
      farRoad.visible = true;
    },
    showBoss() {
      fox.visible = true;
      hen.visible = true;
      fox.position.x = 40;
      bossMode = 'in';
    },
    hideBoss() {
      fox.visible = false;
      hen.visible = false;
      bossMode = 'hidden';
    },
    moveBossAway() {
      bossMode = 'out';
    },
    setCameraRig(rig: CameraRig) {
      placeCamera(rigPose(rig));
    },
    setCameraOrbit(t: number | null) {
      placeCamera(t === null ? GAME_CAMERA : orbitPose(t));
    },
    render(timeMs: number) {
      const dt = Math.min(Math.max(timeMs - lastTime, 0), 100);
      lastTime = timeMs;
      let pirouette = { spin: 0, wingsUp: 0 };
      if (pirouetteState) {
        const p = (timeMs - pirouetteState.startMs) / PIROUETTE_MS;
        if (p >= 1) pirouetteState = null;
        else pirouette = pirouettePose(p, pirouetteState.choice);
      }
      animateRooster(rooster, timeMs, running && rooster.position.y === 0, jumpProgress, pirouette);
      for (const it of items.corn) it.mesh.rotation.y = timeMs * 0.003;
      if (bossMode === 'in') fox.position.x += (-1.8 - fox.position.x) * Math.min(1, dt * 0.004);
      if (bossMode === 'out') fox.position.x += (-45 - fox.position.x) * Math.min(1, dt * 0.004);
      if (forkGroup.visible) trapFox.position.y = Math.abs(Math.sin(timeMs * 0.005)) * 0.08;
      if (hen.visible) hen.position.y = Math.abs(Math.sin(timeMs * 0.006)) * 0.25;
      let shakeX = 0;
      let shakeY = 0;
      if (exploded) {
        boomAgeMs += dt;
        stepParticles(particles, dt);
        particles.forEach((p, i) => {
          const m = pieces[i];
          m.position.set(p.x, p.y, p.z);
          m.rotation.set(p.rx, p.ry, p.rz);
          const fade = Math.max(0, Math.min(1, (p.lifeMs - p.ageMs) / 250));
          m.scale.setScalar(Math.max(fade, 0.0001));
          m.visible = fade > 0;
        });
        if (fireball) {
          const t = Math.min(1, boomAgeMs / 450);
          fireball.scale.setScalar(0.3 + 1.9 * (1 - (1 - t) ** 2));
          (fireball.material as THREE.MeshBasicMaterial).opacity = 1 - t;
          fireball.visible = t < 1;
        }
        smoke.forEach((puff, i) => {
          const t = Math.min(1, boomAgeMs / 1300);
          puff.position.y += dt * 0.0012 * (1 + (i % 3) * 0.4);
          puff.scale.setScalar(0.6 + t * (1.6 + (i % 2) * 0.6));
          (puff.material as THREE.MeshLambertMaterial).opacity = 0.55 * (1 - t);
        });
        const shake = Math.max(0, 1 - boomAgeMs / 500) * 0.25; // la telecamera trema all'inizio
        shakeX = (Math.random() - 0.5) * shake;
        shakeY = (Math.random() - 0.5) * shake;
        if (explosionDone(particles) && boomAgeMs > 1400) smoke.forEach(s => (s.visible = false));
      }
      camera.position.x += shakeX;
      camera.position.y += shakeY;
      renderer.render(scene, camera);
      camera.position.x -= shakeX;
      camera.position.y -= shakeY;
    },
    resize,
    dispose() {
      observer?.disconnect();
      window.removeEventListener('resize', onWindowResize);
      clearItems();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
