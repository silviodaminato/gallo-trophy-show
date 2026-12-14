import type { Choice } from '../logic/levels';

/** Metri di visuale davanti al gallo oltre i quali gli oggetti non si vedono. */
export const DEFAULT_VIEW_METERS = 90;
/** Metri dietro al gallo entro cui un oggetto è ancora visibile. */
export const BEHIND_METERS = 3;

/** Posizione sull'asse z: davanti al gallo è negativa, dietro è positiva. */
export function itemZ(itemMeters: number, positionMeters: number): number {
  return -(itemMeters - positionMeters);
}

export function isVisibleAhead(itemMeters: number, positionMeters: number, viewMeters = DEFAULT_VIEW_METERS): boolean {
  const ahead = itemMeters - positionMeters;
  return ahead >= -BEHIND_METERS && ahead <= viewMeters;
}

export function branchDirection(choice: Choice): -1 | 1 {
  return choice === 'left' ? -1 : 1;
}

/** Distance of the left and right lanes from the center of the road, in meters. */
export const LANE_X = 1.2;

/** Sideways position of a lane (`null`: the center of the road, used at forks). */
export function laneX(lane: Choice | null): number {
  return lane === null ? 0 : branchDirection(lane) * LANE_X;
}

/** Angolo di apertura dei due rami, in radianti. */
export const BRANCH_ANGLE = 0.3;

/** Punto sul ramo `choice`, a `alongMeters` metri dall'incrocio (che sta nell'origine). */
export function branchPoint(choice: Choice, alongMeters: number): { x: number; z: number } {
  const dir = branchDirection(choice);
  return {
    x: dir * Math.sin(BRANCH_ANGLE) * alongMeters,
    z: -Math.cos(BRANCH_ANGLE) * alongMeters,
  };
}

/** How far along the wrong branch the fox starts running at a fork, in meters. */
const FOX_START_ALONG = 60;
/** Where the fox stops when time runs out: on the wrong branch, right beside the rooster. */
const FOX_STOP_ALONG = 2.2;

/**
 * The fox that stands for the fork timer: the rooster is already at the junction and the fox runs
 * down the wrong branch toward it. `remaining01` is the time left (1 at the start, 0 when it runs
 * out); `heading` is the rotation around y for a model that faces +z.
 */
export function foxApproach(wrongSide: Choice, remaining01: number): { x: number; z: number; heading: number } {
  const r = Math.min(1, Math.max(0, remaining01));
  const p = branchPoint(wrongSide, FOX_STOP_ALONG + r * (FOX_START_ALONG - FOX_STOP_ALONG));
  return { x: p.x, z: p.z, heading: Math.atan2(-branchDirection(wrongSide) * Math.sin(BRANCH_ANGLE), Math.cos(BRANCH_ANGLE)) };
}

type Vec3 = { x: number; y: number; z: number };

/** Telecamera di gioco: dietro e sopra il gallo, guarda lungo la strada. */
export const GAME_CAMERA: { position: Vec3; target: Vec3 } = {
  position: { x: 0, y: 2.7, z: 4.8 },
  target: { x: 0, y: 1.2, z: -10 },
};

/** Il gallo, attorno a cui gira la telecamera nell'introduzione. */
const ORBIT_CENTER: Vec3 = { x: 0, y: 1.0, z: 0 };
const smoothstep = (e0: number, e1: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
};

/**
 * Telecamera durante il giro di presentazione. `t` va da 0 a 1: parte e finisce nella visuale
 * di gioco, e nel mezzo fa un giro completo attorno al gallo (passando davanti, ai lati e dietro).
 */
export function orbitPose(t: number): { position: Vec3; target: Vec3 } {
  const k = Math.min(1, Math.max(0, t));
  const angle = smoothstep(0, 1, k) * Math.PI * 2; // parte e arriva piano
  const bump = Math.sin(Math.PI * k);
  const radius = GAME_CAMERA.position.z - 1.2 * bump;
  const position = {
    x: Math.sin(angle) * radius,
    y: GAME_CAMERA.position.y - 0.9 * bump + 0.5 * Math.sin(2 * Math.PI * k) ** 2,
    z: Math.cos(angle) * radius,
  };
  // lo sguardo passa dalla strada al gallo e poi torna alla strada
  const w = 1 - smoothstep(0, 0.12, k) * (1 - smoothstep(0.88, 1, k));
  const lerp = (a: number, b: number) => a + (b - a) * w;
  const target = {
    x: lerp(ORBIT_CENTER.x, GAME_CAMERA.target.x),
    y: lerp(ORBIT_CENTER.y, GAME_CAMERA.target.y),
    z: lerp(ORBIT_CENTER.z, GAME_CAMERA.target.z),
  };
  return { position, target };
}

/** Quanto dura il tempo che resta del giro quando parte dal punto `from` (0..1), mai meno di `minMs`. */
export function introDurationMs(from: number, fullMs: number, minMs: number): number {
  const f = Math.min(1, Math.max(0, from));
  return Math.max(minMs, fullMs * (1 - f));
}

/** Telecamera libera attorno al gallo, guidata da A/D/W/S durante la partita. */
export type CameraRig = { yaw: number; distance: number };
export type CameraKeys = { left: boolean; right: boolean; in: boolean; out: boolean };

export const DEFAULT_RIG: CameraRig = { yaw: 0, distance: GAME_CAMERA.position.z };
const MIN_DISTANCE = 2;
const MAX_DISTANCE = 12;
const YAW_SPEED = 1.6; // radianti al secondo
const ZOOM_SPEED = 5; // metri al secondo
const MAX_STEP_MS = 100;
/** Altezza della telecamera in funzione della distanza: a 4,8 m vale 2,7 m, come in gioco. */
const rigHeight = (distance: number) => ORBIT_CENTER.y + (GAME_CAMERA.position.y - ORBIT_CENTER.y) * (distance / GAME_CAMERA.position.z);

const wrapAngle = (a: number) => {
  const twoPi = Math.PI * 2;
  let x = (a + Math.PI) % twoPi;
  if (x < 0) x += twoPi;
  return x - Math.PI;
};

/** Fa avanzare la telecamera libera di `dtMs` con i tasti premuti. */
export function stepRig(rig: CameraRig, keys: CameraKeys, dtMs: number): CameraRig {
  const dt = Math.min(Math.max(dtMs, 0), MAX_STEP_MS) / 1000;
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const zoom = (keys.out ? 1 : 0) - (keys.in ? 1 : 0);
  if (turn === 0 && zoom === 0) return rig;
  return {
    yaw: wrapAngle(rig.yaw + turn * YAW_SPEED * dt),
    distance: Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, rig.distance + zoom * ZOOM_SPEED * dt)),
  };
}

/** Posizione e sguardo della telecamera libera. Dietro al gallo guarda lungo la strada, altrove guarda lui. */
export function rigPose(rig: CameraRig): { position: Vec3; target: Vec3 } {
  const position = {
    x: Math.sin(rig.yaw) * rig.distance,
    y: rigHeight(rig.distance),
    z: Math.cos(rig.yaw) * rig.distance,
  };
  // dietro al gallo si guarda lungo la strada; appena si ruota, lo sguardo torna su di lui così resta in quadro
  const w = Math.max(0, Math.cos(rig.yaw)) ** 8;
  const mix = (a: number, b: number) => a + (b - a) * w;
  return {
    position,
    target: {
      x: mix(ORBIT_CENTER.x, GAME_CAMERA.target.x),
      y: mix(ORBIT_CENTER.y, GAME_CAMERA.target.y),
      z: mix(ORBIT_CENTER.z, GAME_CAMERA.target.z),
    },
  };
}
