import * as THREE from 'three';
import { otherChoice, type Choice, type Level } from '../logic/levels';
import { BRANCH_ANGLE, GAME_CAMERA, branchDirection, branchPoint, foxApproach, isVisibleAhead, itemZ, laneX, orbitPose, rigPose, type CameraRig } from './layout';
import { createExplosion, explosionDone, makeRand, stepParticles, type Particle } from './explosion';
import { PIROUETTE_MS, pirouettePose } from './pirouette';
import { THEMES, themeFor, type Obstacle, type Scenery, type Theme } from './themes';
import { COLORS, animateFox, animateRooster, createFox, createHen, createRooster, featherPiece, flat, smooth } from './rooster';

export type World = {
  loadLevel(level: Level): void;
  setPosition(meters: number): void;
  setJumpHeight(h01: number): void;
  /** Moves the rooster to the left or right lane (`null`: center of the road). */
  setLane(lane: Choice | null): void;
  /** Giangallo esplode in una nuvola di penne e scintille. */
  explode(): void;
  /** Brings Giangallo back after `explode()`: clears the explosion and shows the rooster again. */
  revive(): void;
  /** Giangallo alza le ali e fa una piroetta verso il lato scelto. */
  pirouette(choice: Choice): void;
  /** Giangallo ruota sull'asse longitudinale (rotolata laterale) verso il lato scelto. */
  roll(choice: Choice): void;
  setRunning(running: boolean): void;
  markDone(kind: 'corn' | 'obstacle', index: number): void;
  /** Draws the junction at `forkMeters` along the road while it is ahead (`null`: no junction, plain road). */
  announceFork(forkMeters: number | null): void;
  /** Il gallo è all'incrocio: `good` è il lato giusto, sull'altro compare una volpe. */
  showFork(good: Choice): void;
  /** Time left at the fork (1 at the start, 0 when out): the fox runs toward the rooster as it drops. */
  setForkProgress(remaining01: number): void;
  hideFork(): void;
  showBoss(): void;
  hideBoss(): void;
  /** Giro di presentazione attorno al gallo: `t` da 0 a 1; `null` torna alla visuale di gioco. */
  setCameraOrbit(t: number | null): void;
  /** Telecamera libera (A/D/W/S) durante la partita. */
  setCameraRig(rig: CameraRig): void;
  render(timeMs: number): void;
  resize(): void;
  dispose(): void;
};

export type WorldOptions = { onContextLost?: () => void };

type Item = { mesh: THREE.Object3D; meters: number; lane: Choice; done: boolean };

const ROAD_WIDTH = 5;
const SCENERY_SPACING = 9;
const SCENERY_SLOTS = 14;
const STRIPE_SPACING = 6;
const STRIPE_SLOTS = 20;
const LANTERN_SPACING = 12;
const LANTERN_SLOTS = 9;
const LANTERN_X = 3.4;
const LEAF_COUNT = 40;
const STAR_COUNT = 140;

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
    tier.userData.shade = (i + seed) % 3;
    tier.position.y = y;
    tier.rotation.y = hash(seed + i) * Math.PI;
    tier.castShadow = true;
    t.add(tier);
  });
  // cespugli, ciuffi d'erba e fiori attorno al piede
  for (let i = 0; i < 4; i++) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.4 + hash(seed + i * 9) * 0.3, 12, 9), flat(greens[(i + 1) % 3]));
    bush.userData.shade = (i + 1) % 3;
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
    blade.userData.shade = 2;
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

function makePumpkin(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), flat(0xe8731a));
  body.scale.set(1.25, 0.85, 1.1);
  body.position.y = 0.2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.28, 6), flat(0x5e8a3a));
  stem.position.y = 0.9;
  g.add(body, stem);
  return g;
}

function makeSnowman(): THREE.Group {
  const g = new THREE.Group();
  const snow = (r: number, y: number) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), flat(0xf4f8fb));
    b.position.y = y;
    g.add(b);
  };
  snow(0.62, 0.35);
  snow(0.45, 1.0);
  snow(0.3, 1.5);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), flat(0xe8731a));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.5, 0.38);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 10), flat(0x2a2a3a));
  hat.position.y = 1.85;
  g.add(nose, hat);
  g.position.y = -0.1;
  return g;
}

/** Saguaro-style cactus; parts are tagged with a foliage shade so the theme can recolor them. */
function makeCactus(seed: number): THREE.Group {
  const g = new THREE.Group();
  const part = (geo: THREE.BufferGeometry, shade: number, x: number, y: number, z = 0) => {
    const m = new THREE.Mesh(geo, flat(0x5a8a44));
    m.userData.shade = shade;
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const height = 2.6 + hash(seed) * 1.6;
  part(new THREE.CylinderGeometry(0.3, 0.34, height, 10), 1, 0, height / 2);
  part(new THREE.SphereGeometry(0.3, 10, 8), 1, 0, height);
  for (const side of [-1, 1]) {
    const armY = height * (0.4 + hash(seed + side * 3) * 0.2);
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.7, 8), 0, side * 0.55, armY).rotation.z = Math.PI / 2;
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.8 + hash(seed + side) * 0.5, 8), 2, side * 0.9, armY + 0.4);
  }
  // a few dry grass tufts at the foot
  for (let i = 0; i < 5; i++) {
    const a = hash(seed * 5 + i * 2.3) * Math.PI * 2;
    part(new THREE.ConeGeometry(0.07, 0.35, 5), 2, Math.cos(a) * (0.8 + hash(seed + i) * 0.8), 0.17, Math.sin(a) * (0.8 + hash(seed + i) * 0.8));
  }
  return g;
}

/** Jagged black rocks, tagged with foliage shades so the theme can recolor them. */
function makeSpikes(seed: number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const h = 1.6 + hash(seed + i * 3) * 3.2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.45 + hash(seed * 2 + i) * 0.5, h, 5), flat(0x2a1c1a));
    spike.userData.shade = i % 3;
    const a = hash(seed * 5 + i * 1.9) * Math.PI * 2;
    spike.position.set(Math.cos(a) * (0.2 + i * 0.35), h / 2, Math.sin(a) * (0.2 + i * 0.35));
    spike.rotation.set((hash(seed + i) - 0.5) * 0.3, 0, (hash(seed * 3 + i) - 0.5) * 0.3);
    spike.castShadow = true;
    g.add(spike);
  }
  return g;
}

/** A huge smoking volcano on the horizon, unaffected by fog so it stays visible. */
function makeVolcano(): { group: THREE.Group; glow: THREE.Mesh } {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(75, 70, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x1c1210, fog: false }));
  body.position.y = 35;
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(14, 22, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff6a1a, fog: false }));
  crater.position.y = 69;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(34, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xff5a14, fog: false, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  glow.position.y = 72;
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(22, 14, 10), new THREE.MeshBasicMaterial({ color: 0x2a1a18, fog: false, transparent: true, opacity: 0.75 }));
  smoke.position.set(8, 96, 0);
  smoke.scale.set(1.5, 1, 1);
  const smoke2 = smoke.clone();
  smoke2.position.set(-14, 118, 0);
  smoke2.scale.set(1.8, 0.9, 1);
  group.add(body, crater, glow, smoke, smoke2);
  group.position.set(30, 0, -210);
  return { group, glow };
}

function makeLantern(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6), flat(0x2a2a3a));
  pole.position.y = 1.3;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: COLORS.cream }));
  bulb.position.y = 2.7;
  // fake glow: a bigger translucent sphere, cheaper than a real point light on phones
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 10, 8),
    new THREE.MeshBasicMaterial({ color: COLORS.cream, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  halo.position.y = 2.7;
  g.add(pole, bulb, halo);
  return g;
}

/** Moon and stars, placed far away in the part of the sky the game camera looks at. */
function makeNightSky(): THREE.Group {
  const g = new THREE.Group();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 14), new THREE.MeshBasicMaterial({ color: COLORS.cream, fog: false }));
  moon.position.set(-38, 38, -150);
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(10, 20, 14),
    new THREE.MeshBasicMaterial({ color: COLORS.cream, fog: false, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  glow.position.copy(moon.position);
  const positions: number[] = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    const az = (hash(i * 1.3) - 0.5) * 2.2;
    const el = 0.03 + hash(i * 2.9) * 0.55;
    positions.push(300 * Math.sin(az) * Math.cos(el), 300 * Math.sin(el), -300 * Math.cos(az) * Math.cos(el));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff6d6, size: 2.2, sizeAttenuation: false, fog: false }));
  g.add(moon, glow, stars);
  return g;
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
  const background = new THREE.Color();
  const fog = new THREE.Fog(0, 1, 2);
  scene.background = background;
  scene.fog = fog;
  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);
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

  const groundMat = new THREE.MeshLambertMaterial();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 500), groundMat);
  ground.receiveShadow = true;
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.01, -200);
  scene.add(ground);

  const roadTex = noiseTexture('#cac9c8', ['#b5b3b0', '#dedcd9', '#a29f9a'], 2, 40);
  const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
  const ROAD_BACK_Z = 6;
  const ROAD_LENGTH = 240;
  const road = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.04, 1), roadMat);
  road.receiveShadow = true;
  scene.add(road);
  /** Puts the front end of the straight road at `frontZ`. */
  const setRoadFront = (frontZ: number) => {
    road.scale.z = ROAD_BACK_Z - frontZ;
    road.position.set(0, 0, (ROAD_BACK_Z + frontZ) / 2);
  };
  setRoadFront(ROAD_BACK_Z - ROAD_LENGTH);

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

  const cacti: THREE.Group[] = Array.from({ length: SCENERY_SLOTS }, (_, i) => {
    const c = makeCactus(i + 1);
    scene.add(c);
    return c;
  });

  const spikes: THREE.Group[] = Array.from({ length: SCENERY_SLOTS }, (_, i) => {
    const sp = makeSpikes(i + 1);
    scene.add(sp);
    return sp;
  });
  const sceneries: Record<Scenery, THREE.Group[]> = { pine: trees, cactus: cacti, spike: spikes };

  const nightSky = makeNightSky();
  scene.add(nightSky);
  const volcano = makeVolcano();
  scene.add(volcano.group);
  // lava rivers beside the road: an unlit orange texture that slides toward the camera as the rooster runs
  const LAVA_TILE_METERS = 4;
  const lavaTex = noiseTexture('#ff5a14', ['#ffb030', '#d03a08', '#ff7a20'], 1, ROAD_LENGTH / LAVA_TILE_METERS);
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex });
  const lavas = [-1, 1].map(side => {
    const lava = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, ROAD_LENGTH), lavaMat);
    lava.position.set(side * (ROAD_WIDTH / 2 + 1.9), 0, ROAD_BACK_Z - ROAD_LENGTH / 2);
    scene.add(lava);
    return lava;
  });
  const lanterns: THREE.Group[] = Array.from({ length: LANTERN_SLOTS }, () => {
    const l = makeLantern();
    scene.add(l);
    return l;
  });
  const leaves: THREE.Mesh[] = Array.from({ length: LEAF_COUNT }, () => {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    scene.add(leaf);
    return leaf;
  });

  // junction: the road opens into two branches, drawn at the fork's distance while the rooster runs up to it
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
  scene.add(forkGroup);
  // la volpe che segnala la strada sbagliata, e fa da timer finché il gallo è all'incrocio
  const trapFox = createFox();
  trapFox.scale.setScalar(2);
  trapFox.visible = false;
  scene.add(trapFox);

  const hen = createHen();
  hen.scale.setScalar(1.7);
  hen.position.set(2.6, 0, -22);
  hen.visible = false;
  scene.add(hen);
  let wrongSide: Choice = 'left';
  let forkAtMeters: number | null = null;
  let forkOpen = false;
  let bossShown = false;
  const boom = new THREE.Group();
  scene.add(boom);
  let exploded = false;
  let boomAgeMs = 0;
  let particles: Particle[] = [];
  let pieces: THREE.Object3D[] = [];
  let fireball: THREE.Mesh | null = null;
  let smoke: THREE.Mesh[] = [];
  let pirouetteState: { choice: Choice; startMs: number; roll: boolean } | null = null;
  // lateral move of the rooster: eased over the same time as the hop, so move and roll are one motion
  let laneMove = { from: 0, to: 0, startMs: 0 };

  let items: { corn: Item[]; obstacle: Item[] } = { corn: [], obstacle: [] };
  let position = 0;
  let running = true;
  let lastTime = 0;

  const clearItems = () => {
    for (const it of [...items.corn, ...items.obstacle]) scene.remove(it.mesh);
    items = { corn: [], obstacle: [] };
  };

  // a corn cob: a tapered core covered in rows of staggered kernels (two alternating yellows), wrapped in green husk leaves
  const COB_LEN = 0.9;
  const COB_ROWS = 9;
  const COB_AROUND = 8;
  const cobRadius = (t: number) => 0.2 * (1 - 0.45 * t);
  const kernelGeo = new THREE.SphereGeometry(1, 10, 8);
  const kernelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.02 });
  const coreGeo = new THREE.CylinderGeometry(cobRadius(1) * 0.85, cobRadius(0) * 0.85, COB_LEN, 16);
  const coreMat = smooth(0xc98a1c);
  const huskGeo = new THREE.ConeGeometry(0.13, 0.7, 6);
  const huskMat = new THREE.MeshStandardMaterial({ color: COLORS.green, roughness: 0.8, side: THREE.DoubleSide });
  const kernelColors = [new THREE.Color(0xf7cf3c), new THREE.Color(0xe9b624)];
  const makeCorn = () => {
    const cob = new THREE.Group();
    cob.rotation.z = 0.25;
    cob.add(new THREE.Mesh(coreGeo, coreMat));
    const kernels = new THREE.InstancedMesh(kernelGeo, kernelMat, COB_ROWS * COB_AROUND);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let j = 0; j < COB_ROWS; j++) {
      const t = (j + 0.5) / COB_ROWS;
      const r = cobRadius(t);
      const k = 0.085 * (1 - 0.3 * t);
      for (let i = 0; i < COB_AROUND; i++) {
        const a = ((i + (j % 2) * 0.5) / COB_AROUND) * Math.PI * 2;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
        m.compose(new THREE.Vector3(Math.cos(a) * r, (t - 0.5) * COB_LEN, Math.sin(a) * r), q, new THREE.Vector3(k * 0.8, k * 1.05, k));
        kernels.setMatrixAt(j * COB_AROUND + i, m);
        kernels.setColorAt(j * COB_AROUND + i, kernelColors[(i + j) % 2]);
      }
    }
    cob.add(kernels);
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.position.y = -COB_LEN / 2;
      pivot.rotation.y = (i / 4) * Math.PI * 2 + 0.4;
      const leaf = new THREE.Mesh(huskGeo, huskMat);
      leaf.position.set(0.1, 0.3, 0);
      leaf.rotation.z = -0.3;
      leaf.scale.set(0.4, 1, 1.3);
      pivot.add(leaf);
      cob.add(pivot);
    }
    const holder = new THREE.Group();
    holder.add(cob);
    return holder;
  };
  let theme: Theme | null = null;
  let obstacleKind: Obstacle = 'rock';
  const applyTheme = (t: Theme) => {
    if (t === theme) return;
    theme = t;
    background.setHex(t.sky);
    fog.color.setHex(t.sky);
    fog.near = t.fogNear;
    fog.far = t.fogFar;
    hemi.color.setHex(t.hemiSky);
    hemi.groundColor.setHex(t.hemiGround);
    hemi.intensity = t.hemiIntensity;
    sun.color.setHex(t.sunColor);
    sun.intensity = t.sunIntensity;
    groundMat.map?.dispose();
    groundMat.map = noiseTexture(t.ground.base, t.ground.spots, 100, 125);
    groundMat.needsUpdate = true;
    for (const tree of [...trees, ...cacti, ...spikes]) {
      tree.traverse(o => {
        if (o instanceof THREE.Mesh && o.userData.shade !== undefined) (o.material as THREE.MeshLambertMaterial).color.setHex(t.foliage[o.userData.shade as number]);
      });
    }
    obstacleKind = t.obstacle;
    nightSky.visible = t.moon;
    for (const l of lanterns) l.visible = t.lanterns;
    for (const kind of Object.keys(sceneries) as Scenery[]) for (const g of sceneries[kind]) g.visible = t.scenery === kind;
    volcano.group.visible = t.volcano;
    for (const lava of lavas) lava.visible = t.volcano;
    leaves.forEach((leaf, i) => {
      leaf.visible = t.falling !== null;
      if (t.falling) (leaf.material as THREE.MeshBasicMaterial).color.setHex(t.falling[i % t.falling.length]);
    });
  };
  applyTheme(THEMES[0]);

  const makeObstacle = () => (obstacleKind === 'pumpkin' ? makePumpkin() : obstacleKind === 'snowman' ? makeSnowman() : makeRock());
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

  const FORK_VIEW_METERS = 50;
  let junctionShown = false;
  let junctionZ = 0;
  /** Shows the junction while it is ahead, and ends the straight road where the branches start. */
  const placeJunction = () => {
    const ahead = forkAtMeters === null ? Infinity : forkAtMeters - position;
    junctionShown = ahead >= -0.001 && ahead <= FORK_VIEW_METERS;
    junctionZ = junctionShown ? -ahead : 0;
    forkGroup.visible = junctionShown;
    forkGroup.position.z = junctionZ;
    // during the boss fight the road stays under the hen
    setRoadFront(junctionShown && !bossShown ? junctionZ : ROAD_BACK_Z - ROAD_LENGTH);
  };

  const layout = () => {
    placeJunction();
    for (const it of items.corn) {
      it.mesh.position.set(laneX(it.lane), 0.95, itemZ(it.meters, position));
      it.mesh.visible = !it.done && isVisibleAhead(it.meters, position);
    }
    for (const it of items.obstacle) {
      it.mesh.position.set(laneX(it.lane), 0.4, itemZ(it.meters, position));
      it.mesh.visible = !it.done && isVisibleAhead(it.meters, position);
    }
    const sBase = Math.floor(position / STRIPE_SPACING);
    for (let k = 0; k < STRIPE_SLOTS; k++) {
      stripes[k].position.z = itemZ((sBase + k) * STRIPE_SPACING, position);
      stripes[k].visible = !junctionShown || stripes[k].position.z > junctionZ;
    }
    const tBase = Math.floor(position / SCENERY_SPACING) - 1;
    for (let k = 0; k < SCENERY_SLOTS; k++) {
      const idx = tBase + k;
      const slot = ((idx % SCENERY_SLOTS) + SCENERY_SLOTS) % SCENERY_SLOTS;
      const tree = sceneries[theme?.scenery ?? 'pine'][slot];
      const side = hash(idx) > 0.5 ? 1 : -1;
      tree.position.set(side * (5 + hash(idx + 7) * 5), 0, itemZ(idx * SCENERY_SPACING, position));
      tree.scale.setScalar(0.8 + hash(idx + 3) * 0.8);
    }
    if (theme?.lanterns) {
      const lBase = Math.floor(position / LANTERN_SPACING) - 1;
      for (let k = 0; k < LANTERN_SLOTS; k++) {
        const idx = lBase + k;
        const slot = ((idx % LANTERN_SLOTS) + LANTERN_SLOTS) % LANTERN_SLOTS;
        lanterns[slot].position.set(idx % 2 === 0 ? -LANTERN_X : LANTERN_X, 0, itemZ(idx * LANTERN_SPACING, position));
      }
    }
  };

  const setForkProgress = (remaining01: number) => {
    const p = foxApproach(wrongSide, remaining01);
    trapFox.position.x = p.x;
    trapFox.position.z = p.z;
    trapFox.rotation.y = p.heading;
  };

  return {
    loadLevel(level: Level) {
      applyTheme(themeFor(level.id));
      clearItems();
      items.corn = level.corn.map(({ meters, lane }) => {
        const mesh = makeCorn();
        scene.add(mesh);
        return { mesh, meters, lane, done: false };
      });
      items.obstacle = level.obstacles.map(({ meters, lane }) => {
        const mesh = makeObstacle();
        scene.add(mesh);
        return { mesh, meters, lane, done: false };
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
    setLane(lane: Choice | null) {
      laneMove = { from: rooster.position.x, to: laneX(lane), startMs: lastTime };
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
    revive() {
      exploded = false;
      boomAgeMs = 0;
      boom.clear();
      particles = [];
      pieces = [];
      fireball = null;
      smoke = [];
      rooster.visible = true;
      rooster.position.y = 0;
    },
    pirouette(choice: Choice) {
      pirouetteState = { choice, startMs: lastTime, roll: false };
    },
    roll(choice: Choice) {
      pirouetteState = { choice, startMs: lastTime, roll: true };
    },
    setRunning(r: boolean) {
      running = r;
    },
    markDone(kind, index) {
      const it = items[kind][index];
      if (it) it.done = true;
      layout();
    },
    announceFork(forkMeters: number | null) {
      forkAtMeters = forkMeters;
      layout();
    },
    showFork(good: Choice) {
      wrongSide = otherChoice(good);
      setForkProgress(1);
      forkOpen = true;
      trapFox.visible = true;
    },
    setForkProgress,
    hideFork() {
      forkOpen = false;
      trapFox.visible = false;
    },
    showBoss() {
      hen.visible = true;
      bossShown = true;
      layout();
    },
    hideBoss() {
      hen.visible = false;
      bossShown = false;
      layout();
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
      let pirouette: { spin: number; wingsUp: number; roll?: number } = { spin: 0, wingsUp: 0 };
      if (pirouetteState) {
        const p = (timeMs - pirouetteState.startMs) / PIROUETTE_MS;
        if (p >= 1) pirouetteState = null;
        else {
          const pose = pirouettePose(p, pirouetteState.choice);
          pirouette = pirouetteState.roll ? { spin: 0, wingsUp: pose.wingsUp, roll: pose.spin } : pose;
        }
      }
      if (!exploded) {
        const k = Math.min(1, Math.max(0, (timeMs - laneMove.startMs) / PIROUETTE_MS));
        rooster.position.x = laneMove.from + (laneMove.to - laneMove.from) * k * k * (3 - 2 * k);
      }
      animateRooster(rooster, timeMs, running && rooster.position.y === 0, pirouette);
      for (const it of items.corn) it.mesh.rotation.y = timeMs * 0.003;
      if (theme?.falling) {
        const rising = theme.rising;
        leaves.forEach((leaf, i) => {
          const t = (timeMs / (7000 + hash(i) * 5000) + hash(i * 2.1)) % 1;
          leaf.position.set(-9 + hash(i * 3.3) * 18 + Math.sin(timeMs * 0.0011 + i) * 0.6, rising ? t * 8.2 - 0.2 : 8 - t * 8.2, 1 - hash(i * 5.7) * 22);
          leaf.rotation.set(timeMs * 0.002 + i, timeMs * 0.0013 + i * 2, timeMs * 0.0017);
        });
      }
      if (theme?.volcano) {
        const pulse = Math.sin(timeMs * 0.003);
        hemi.intensity = theme.hemiIntensity * (1 + 0.12 * pulse);
        (volcano.glow.material as THREE.MeshBasicMaterial).opacity = 0.22 + 0.08 * pulse;
        lavaTex.offset.y = position / LAVA_TILE_METERS;
      }
      if (forkOpen) {
        trapFox.position.y = Math.abs(Math.sin(timeMs * 0.02)) * 0.15;
        animateFox(trapFox, timeMs);
      }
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
