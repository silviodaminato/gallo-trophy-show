import * as THREE from 'three';
import type { pirouettePose } from './pirouette';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const COLORS = {
  brown: 0xc9ae62, // ocra: corpo, testa e collo
  cream: 0xf8e099,
  red: 0xff4628,
  orange: 0xf8e099, // ali, penne e zampe in giallo crema
  yellow: 0xf2c94c,
  dark: 0x34275d, // blu notte
  green: 0x5e8a3a,
  teal: 0x5f96c1, // azzurro: penna centrale della coda
  grey: 0xcac9c8,
  fox: 0xff4628,
};

/** Materiale a facce piatte: dà l'aspetto low-poly. */
export function flat(color: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

/** Materiale a sfumatura morbida, per le forme organiche (corpo, testa, penne). */
export function smooth(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04 });
}

/** Penna ricurva a falce: sale, si piega e ricade dietro il gallo (verso la telecamera, +z). */
function sickle(color: number, back: number, length: number, bend: number, lateral: number): THREE.Mesh {
  const SEG = 28;
  const RING = 9;
  // rises and arcs backward (+z); `back` fans the sickles out lengthwise, `lateral` keeps them apart sideways
  const at = (t: number) => new THREE.Vector3(lateral, length * (1.2 * t - 0.45 * t * t), back * t + bend * t * t);
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8))), SEG, 0.06, 8, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.floor(i / RING) / SEG);
    const c = at(t);
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).sub(c).multiplyScalar(1.7 - t * 1.3);
    pos.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, smooth(color));
}

export function ellipsoid(color: number, rx: number, ry: number, rz: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), smooth(color));
  m.scale.set(rx, ry, rz);
  return m;
}

function cone(color: number, radius: number, height: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.ConeGeometry(radius, height, 16), smooth(color));
}

function cylinder(color: number, radius: number, height: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 16), smooth(color));
}

type Leg = THREE.Group;

const featherMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.05 });

/**
 * Una penna vera: lama a foglia (stretta alla base e alla punta), leggermente concava e ricurva,
 * con sfumatura di colore dalla base alla punta. Punta lungo +y, si piega verso +z.
 */
function feather(len: number, width: number, curl: number, base: number, tip: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(1, 1, 3, 8);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cb = new THREE.Color(base);
  const ct = new THREE.Color(tip);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2; // -1..1 attraverso la penna
    const v = pos.getY(i) + 0.5; // 0..1 dalla base alla punta
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.7)), 0.7) + 1e-4;
    pos.setXYZ(i, u * w, v * len, curl * v * v * len + 0.14 * width * u * u);
    c.copy(cb).lerp(ct, Math.min(1, v * 1.15)).multiplyScalar(0.86 + 0.14 * Math.abs(u));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, featherMat);
}

/** Mette `m` in `pos`, con l'asse della penna lungo `dir` e la concavità verso `outward`. */
function aim(m: THREE.Object3D, pos: THREE.Vector3, dir: THREE.Vector3, outward: THREE.Vector3): void {
  const y = dir.clone().normalize();
  const z = outward.clone().sub(y.clone().multiplyScalar(outward.dot(y))).normalize();
  const x = y.clone().cross(z);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  m.position.copy(pos);
}

/** Unisce tutte le mesh di `root` in poche mesh (una per colore, una per le penne): meno chiamate di disegno. */
function bake(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const meshes: THREE.Mesh[] = [];
  root.traverse(o => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const buckets = new Map<string, { geos: THREE.BufferGeometry[]; material: THREE.Material }>();
  for (const m of meshes) {
    const geo = m.geometry.clone();
    geo.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    const mat = m.material as THREE.MeshStandardMaterial;
    const key = mat.vertexColors ? 'feathers' : String(mat.color.getHex());
    const bucket = buckets.get(key) ?? { geos: [], material: mat };
    bucket.geos.push(geo);
    buckets.set(key, bucket);
  }
  root.clear();
  for (const { geos, material } of buckets.values()) {
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    root.add(mesh);
  }
}

/** Una penna staccata (per l'esplosione): sfumatura da `base` a `tip`. */
export function featherPiece(base: number, tip: number): THREE.Mesh {
  return feather(0.4, 0.1, 0.25, base, tip);
}

const SCALE_YELLOW = 0xd9a52c;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function makeLeg(x: number, footZ: number): Leg {
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.5, 0);
  // calzoni di penne sulla coscia
  const thigh = ellipsoid(COLORS.brown, 0.11, 0.17, 0.12);
  thigh.position.y = -0.02;
  pivot.add(thigh);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const f = feather(0.2, 0.05, 0.1, COLORS.brown, COLORS.cream);
    aim(f, v3(Math.cos(a) * 0.08, 0.04, Math.sin(a) * 0.08), v3(Math.cos(a) * 0.1, -1, Math.sin(a) * 0.1), v3(Math.cos(a), 0, Math.sin(a)));
    pivot.add(f);
  }
  const shin = cylinder(COLORS.yellow, 0.045, 0.48);
  shin.position.y = -0.26;
  pivot.add(shin);
  for (let i = 0; i < 8; i++) {
    const ring = cylinder(SCALE_YELLOW, 0.052, 0.014);
    ring.position.y = -0.1 - i * 0.05;
    pivot.add(ring);
  }
  const spur = cone(SCALE_YELLOW, 0.028, 0.12);
  spur.position.set(0, -0.3, 0.07);
  spur.rotation.x = 2.2;
  pivot.add(spur);
  const toeAngles: [number, number][] = [[-0.55, 0.22], [0, 0.26], [0.55, 0.22], [Math.PI, 0.12]];
  for (const [angle, length] of toeAngles) {
    const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, length, 4, 8), smooth(COLORS.yellow));
    toe.rotation.x = Math.PI / 2;
    toe.rotation.z = angle;
    const dx = Math.sin(angle) * -(length / 2 + 0.02);
    const dz = footZ - Math.cos(angle) * (length / 2 + 0.02);
    toe.position.set(dx, -0.5, dz);
    pivot.add(toe);
    const claw = cone(COLORS.dark, 0.022, 0.07);
    claw.rotation.x = -Math.PI / 2;
    claw.rotation.z = angle;
    claw.position.set(Math.sin(angle) * -(length + 0.05), -0.5, footZ - Math.cos(angle) * (length + 0.05));
    pivot.add(claw);
  }
  bake(pivot);
  return pivot;
}

/** Giangallo, visto da dietro: guarda verso -z, la coda è verso la telecamera. Origine ai piedi. */
export function createRooster(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  // --- corpo -------------------------------------------------------------------------------
  const trunk = ellipsoid(COLORS.brown, 0.36, 0.34, 0.55);
  trunk.position.set(0, 0.78, 0);
  const breast = ellipsoid(COLORS.brown, 0.3, 0.31, 0.3);
  breast.position.set(0, 0.86, -0.36);
  const belly = ellipsoid(COLORS.cream, 0.27, 0.2, 0.42);
  belly.position.set(0, 0.6, -0.02);
  body.add(trunk, breast, belly);

  // piumaggio a file sovrapposte, dal dorso giù lungo i fianchi
  const GOLD = 0xb59a50;
  for (let r = 0; r < 9; r++) {
    const z = -0.28 + r * 0.09;
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * Math.PI * 1.4;
      const saddle = Math.abs(a) < 0.55 && r > 4; // sella rossa sul dorso
      const tip = saddle ? COLORS.red : (r + i) % 3 === 0 ? COLORS.cream : GOLD;
      // lengthwise rows run along the flank: the lowest loses 80% of its length, the next 64%, then 51%...
      // so the rear-bottom edge of the plumage rounds off instead of ending in a square block
      const trimmed = 1 - 0.8 ** (Math.min(i, n - 1 - i) + 1);
      // the last rows toward the tail are shorter too, so the whole rear of the plumage curves round
      const rear = 1 - 0.45 ** (9 - r);
      const f = feather(0.34 * trimmed * rear, 0.09, 0.12, COLORS.brown, tip);
      aim(
        f,
        v3(Math.sin(a) * 0.37, 0.78 + Math.cos(a) * 0.35, z),
        v3(Math.sin(a) * 0.15, -Math.abs(Math.sin(a)) * 0.3, 1),
        v3(Math.sin(a), Math.cos(a), 0.12),
      );
      body.add(f);
    }
  }

  // --- ali piegate: ognuna è un gruppo con perno alla spalla, così si può aprire ----------------
  const wings: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const shoulder = v3(side * 0.36, 0.95, -0.2);
    const wing = new THREE.Group();
    wing.position.copy(shoulder);
    wing.rotation.order = 'ZYX';
    // base fill, so no gaps show between the feather rows
    const fill = ellipsoid(0x6e4526, 0.04, 0.17, 0.36);
    fill.position.set(side * 0.005, -0.18, 0.34);
    wing.add(fill);
    // long flight feathers: 9 rows whose start and end follow a flat oval (long and low), closing just past
    // the first and last row, so both the front and the rear end of the wing are well rounded
    for (let r = 0; r < 9; r++) {
      const c = (r - 4) * 0.04;
      const half = 0.36 * Math.sqrt(1 - (c / 0.18) ** 2);
      const f = feather(half * 2, 0.08, 0.1, 0x5e3a20, 0x9a6a38); // darker than the body so the wing stands out
      aim(f, v3(side * 0.012, -0.02 - r * 0.04, 0.36 - half), v3(side * 0.06, -0.06 - (r - 4) * 0.03, 1), v3(side, 0, 0.15));
      wing.add(f);
    }
    // shorter covert feathers on top, hiding the base of the flight feathers
    [0.26, 0.38, 0.38, 0.26].forEach((len, r) => {
      const f = feather(len, 0.08, 0.1, 0x7a4f2a, 0xc9a060);
      aim(f, v3(side * 0.035, -0.0825 - r * 0.065, 0.24 - len / 2), v3(side * 0.06, -0.08, 1), v3(side, 0, 0.15));
      wing.add(f);
    });
    bake(wing);
    wings.push(wing);
  }

  // --- collo, mantello di penne, testa --------------------------------------------------------
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.5, 18), smooth(COLORS.brown));
  neck.position.set(0, 1.2, -0.38);
  neck.rotation.x = -0.22;
  body.add(neck);
  for (let ring = 0; ring < 2; ring++) {
    const y = 1.34 - ring * 0.1;
    const cz = -0.38 - (1.2 - y) * 0.22;
    const radius = 0.13 + ring * 0.04;
    const n = 10 + ring * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.3;
      const f = feather(0.22 + ring * 0.02, 0.07, 0.12, COLORS.brown, i % 2 ? COLORS.red : COLORS.cream);
      aim(
        f,
        v3(Math.cos(a) * radius, y, cz + Math.sin(a) * radius),
        v3(Math.cos(a) * 0.45, -1, Math.sin(a) * 0.45 + 0.15),
        v3(Math.cos(a), 0.2, Math.sin(a)),
      );
      body.add(f);
    }
  }
  const head = ellipsoid(COLORS.brown, 0.17, 0.2, 0.22);
  head.position.set(0, 1.45, -0.5);
  body.add(head);
  for (const sx of [-1, 1]) {
    const lobe = ellipsoid(COLORS.cream, 0.035, 0.055, 0.05);
    lobe.position.set(sx * 0.165, 1.4, -0.45);
    // simple eye: one dark glossy ball with a tiny white glint
    const eye = ellipsoid(0x2a1810, 0.035, 0.045, 0.04);
    eye.position.set(sx * 0.138, 1.5, -0.6); // half sunk into the head (surface is at x≈0.145 here)
    const glint = ellipsoid(0xffffff, 0.01, 0.01, 0.01);
    glint.position.set(sx * 0.157, 1.522, -0.622);
    const wattle = ellipsoid(COLORS.red, 0.035, 0.11, 0.045);
    wattle.position.set(sx * 0.04, 1.26, -0.69);
    const nostril = ellipsoid(COLORS.dark, 0.012, 0.012, 0.02);
    nostril.position.set(sx * 0.03, 1.44, -0.78);
    body.add(lobe, eye, glint, wattle, nostril);
  }
  const upperBeak = cone(COLORS.yellow, 0.08, 0.27);
  upperBeak.rotation.x = -Math.PI / 2;
  upperBeak.scale.set(1.15, 1, 0.7);
  upperBeak.position.set(0, 1.435, -0.74);
  const lowerBeak = cone(SCALE_YELLOW, 0.06, 0.18);
  lowerBeak.rotation.x = -Math.PI / 2;
  lowerBeak.scale.set(1.1, 1, 0.55);
  lowerBeak.position.set(0, 1.385, -0.71);
  body.add(upperBeak, lowerBeak);
  // cresta a cinque punte
  const spikes = [0.12, 0.17, 0.2, 0.16, 0.1];
  spikes.forEach((h, i) => {
    const spike = ellipsoid(COLORS.red, 0.04, h * 0.6, 0.05);
    spike.position.set(0, 1.62 + h * 0.45, -0.62 + i * 0.06);
    body.add(spike);
  });
  const ridge = ellipsoid(COLORS.red, 0.045, 0.05, 0.19);
  ridge.position.set(0, 1.62, -0.5);
  body.add(ridge);

  // --- tail: feathers fan out lengthwise (in the side plane), from upright to swept back --------------
  const tail = new THREE.Group();
  tail.position.set(0, 0.95, 0.45);
  const SIDE = v3(1, 0, 0); // feather faces look sideways
  for (let i = 0; i < 9; i++) {
    const k = i - 4;
    const f = feather(0.7 - Math.abs(k) * 0.045, 0.1, 0.3, COLORS.dark, i % 2 ? COLORS.teal : COLORS.dark);
    const a = 0.35 + k * 0.11;
    aim(f, v3(i % 2 ? 0.012 : -0.012, 0, 0), v3(0, Math.cos(a), Math.sin(a) + 0.05), SIDE);
    tail.add(f);
  }
  for (let i = 0; i < 9; i++) {
    const k = i - 4;
    const f = feather(0.38, 0.1, 0.2, COLORS.brown, i % 2 ? COLORS.red : COLORS.cream);
    aim(f, v3(i % 2 ? 0.02 : -0.02, -0.04, k * 0.045), v3(0, 1, 0.4 + k * 0.15), SIDE);
    tail.add(f);
  }
  const sickles = [
    [-0.05, 0.1, 0.8, 0.45, COLORS.dark],
    [0.05, 0.35, 0.95, 0.45, COLORS.teal],
    [-0.05, 0.6, 0.95, 0.4, COLORS.red],
    [0.05, 0.85, 0.8, 0.35, COLORS.dark],
  ] as const;
  for (const [lateral, back, len, bend, col] of sickles) {
    const f = sickle(col, back, len, bend, lateral);
    f.position.set(0, 0.05, 0);
    tail.add(f);
  }
  body.add(tail);

  bake(body);
  body.add(...wings);
  const legL = makeLeg(-0.17, -0.08);
  const legR = makeLeg(0.17, -0.08);
  // la capovolta gira attorno al centro del gallo: perno a mezza altezza
  const spin = new THREE.Group();
  spin.position.y = 0.9;
  const inner = new THREE.Group();
  inner.position.y = -0.9;
  inner.add(body, legL, legR);
  spin.add(inner);
  g.remove(body);
  g.add(spin);
  g.traverse(o => {
    o.castShadow = true;
  });
  g.userData = { body, legL, legR, spin, wingL: wings[0], wingR: wings[1] };
  return g;
}

/**
 * Corsa: ondeggio del corpo e zampe alternate. In pausa il gallo sta fermo.
 * Alla scelta di un bivio alza le ali e fa una piroetta; nel cambio di corsia una rotolata laterale (`pirouette`).
 */
export function animateRooster(
  g: THREE.Group,
  timeMs: number,
  running: boolean,
  pirouette: { spin: number; wingsUp: number; roll?: number } = { spin: 0, wingsUp: 0 },
): void {
  const { body, legL, legR, spin, wingL, wingR } = g.userData as {
    body: THREE.Object3D;
    legL: THREE.Object3D;
    legR: THREE.Object3D;
    spin: THREE.Object3D;
    wingL: THREE.Object3D;
    wingR: THREE.Object3D;
  };
  spin.rotation.z = pirouette.roll ?? 0; // rotolata sull'asse longitudinale
  const up = pirouette.wingsUp; // alzate sopra la testa
  g.rotation.y = pirouette.spin;
  wingR.rotation.y = up * 0.25;
  wingR.rotation.z = up * 1.5;
  wingL.rotation.y = -up * 0.25;
  wingL.rotation.z = -up * 1.5;
  // da alzate le ali sembrano più grandi: penne ventagliate
  wingR.scale.setScalar(1 + up * 0.7);
  wingL.scale.setScalar(1 + up * 0.7);
  if (!running) {
    body.position.y = Math.sin(timeMs * 0.004) * 0.015;
    legL.rotation.x = 0;
    legR.rotation.x = 0;
    return;
  }
  const phase = timeMs * 0.018;
  body.position.y = Math.abs(Math.sin(phase)) * 0.09;
  body.rotation.z = Math.sin(phase) * 0.05;
  legL.rotation.x = Math.sin(phase) * 0.9;
  legR.rotation.x = -Math.sin(phase) * 0.9;
}

/** La volpe del boss, rivolta verso la telecamera (+z). */
export function createFox(): THREE.Group {
  const g = new THREE.Group();
  // pelo: ciuffi sulle guance e sul dorso, collo candido
  const chest = ellipsoid(COLORS.cream, 0.28, 0.3, 0.25);
  chest.position.set(0, 0.7, 0.5);
  const whiskerTufts: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const cheek = cone(COLORS.cream, 0.09, 0.25);
    cheek.position.set(sx * 0.27, 0.95, 0.85);
    cheek.rotation.z = -sx * 1.2;
    whiskerTufts.push(cheek);
  }
  g.add(chest, ...whiskerTufts);
  for (let i = 0; i < 6; i++) {
    const tuft = cone(COLORS.red, 0.07, 0.2);
    tuft.position.set(0, 1.12, 0.45 - i * 0.28);
    g.add(tuft);
  }
  const trunk = ellipsoid(COLORS.fox, 0.45, 0.4, 0.8);
  trunk.position.y = 0.75;
  const head = ellipsoid(COLORS.fox, 0.3, 0.28, 0.35);
  head.position.set(0, 1.0, 0.7);
  const snout = ellipsoid(COLORS.cream, 0.14, 0.12, 0.2);
  snout.position.set(0, 0.92, 0.98);
  const nose = ellipsoid(COLORS.dark, 0.05, 0.05, 0.05);
  nose.position.set(0, 0.95, 1.16);
  const earL = cone(COLORS.fox, 0.1, 0.32);
  earL.position.set(-0.2, 1.35, 0.65);
  const earR = earL.clone();
  earR.position.x = 0.2;
  const innerL = cone(COLORS.dark, 0.05, 0.2);
  innerL.position.set(-0.2, 1.3, 0.69);
  const innerR = innerL.clone();
  innerR.position.x = 0.2;
  g.add(innerL, innerR);
  const eyeL = ellipsoid(COLORS.dark, 0.04, 0.04, 0.04);
  eyeL.position.set(-0.13, 1.05, 0.98);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;
  const tail = ellipsoid(COLORS.fox, 0.2, 0.2, 0.6);
  tail.position.set(0, 0.85, -1.0);
  const tip = ellipsoid(COLORS.cream, 0.16, 0.16, 0.2);
  tip.position.set(0, 0.85, -1.5);
  g.add(trunk, head, snout, nose, earL, earR, eyeL, eyeR, tail, tip);
  // each leg hangs from a hip pivot so it can swing when the fox runs: front pair, then rear pair
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.25, 0.4], [0.25, 0.4], [-0.25, -0.4], [0.25, -0.4]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.5, z);
    const leg = cylinder(COLORS.dark, 0.07, 0.5);
    leg.position.y = -0.25;
    pivot.add(leg);
    g.add(pivot);
    legs.push(pivot);
  }
  g.userData = { legs };
  g.scale.setScalar(1.5);
  return g;
}

/** Gallop: the front legs swing together, opposite to the rear legs. */
export function animateFox(g: THREE.Group, timeMs: number): void {
  const { legs } = g.userData as { legs: THREE.Group[] };
  const swing = Math.sin(timeMs * 0.02) * 1.0;
  legs[0].rotation.x = legs[1].rotation.x = swing;
  legs[2].rotation.x = legs[3].rotation.x = -swing;
}

/** La gallina da salvare, rivolta verso la telecamera (+z). */
export function createHen(): THREE.Group {
  const g = new THREE.Group();
  const trunk = ellipsoid(COLORS.brown, 0.35, 0.32, 0.45);
  trunk.position.y = 0.55;
  const head = ellipsoid(COLORS.brown, 0.15, 0.15, 0.16);
  head.position.set(0, 0.92, 0.32);
  const comb = ellipsoid(COLORS.red, 0.04, 0.09, 0.1);
  comb.position.set(0, 1.07, 0.32);
  const beak = cone(COLORS.yellow, 0.05, 0.14);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.9, 0.52);
  const eyeL = ellipsoid(COLORS.dark, 0.03, 0.03, 0.03);
  eyeL.position.set(-0.08, 0.96, 0.44);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  const tail = ellipsoid(COLORS.cream, 0.15, 0.2, 0.1);
  tail.position.set(0, 0.7, -0.45);
  g.add(trunk, head, comb, beak, eyeL, eyeR, tail);
  for (const x of [-0.12, 0.12]) {
    const leg = cylinder(COLORS.orange, 0.04, 0.3);
    leg.position.set(x, 0.15, 0);
    g.add(leg);
  }
  g.scale.setScalar(1.3);
  return g;
}
