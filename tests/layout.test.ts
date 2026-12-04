import { describe, expect, test } from 'vitest';
import { BRANCH_ANGLE, GAME_CAMERA, branchDirection, branchPoint, foxApproach, isVisibleAhead, itemZ, orbitPose, introDurationMs, DEFAULT_RIG, stepRig, rigPose } from '../src/render/layout';

describe('layout', () => {
  test('itemZ: davanti è negativo, dietro è positivo', () => {
    expect(itemZ(100, 90)).toBe(-10);
    expect(itemZ(90, 100)).toBe(10);
  });
  test('isVisibleAhead rispetta i limiti', () => {
    expect(isVisibleAhead(100, 90)).toBe(true);
    expect(isVisibleAhead(200, 90)).toBe(false);
    expect(isVisibleAhead(80, 90)).toBe(false);
  });
  test('isVisibleAhead accetta una distanza di vista personalizzata', () => {
    expect(isVisibleAhead(150, 90, 100)).toBe(true);
    expect(isVisibleAhead(200, 90, 100)).toBe(false);
  });
  test('branchDirection', () => {
    expect(branchDirection('left')).toBe(-1);
    expect(branchDirection('right')).toBe(1);
  });
});

describe('branchPoint', () => {
  test('un punto sul ramo destro sta a destra e davanti all\'inizio del bivio', () => {
    const p = branchPoint('right', 10);
    expect(p.x).toBeCloseTo(Math.sin(BRANCH_ANGLE) * 10);
    expect(p.z).toBeCloseTo(-Math.cos(BRANCH_ANGLE) * 10);
  });
  test('il ramo sinistro è lo specchio di quello destro', () => {
    const l = branchPoint('left', 10);
    const r = branchPoint('right', 10);
    expect(l.x).toBeCloseTo(-r.x);
    expect(l.z).toBeCloseTo(r.z);
  });
  test('a distanza zero coincide con l\'inizio del bivio', () => {
    const p = branchPoint('left', 0);
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(0);
  });

  describe('orbitPose (giro a 360° prima della partita)', () => {
    test('all\'inizio e alla fine coincide con la visuale di gioco', () => {
      for (const t of [0, 1]) {
        const pose = orbitPose(t);
        expect(pose.position.x).toBeCloseTo(GAME_CAMERA.position.x, 5);
        expect(pose.position.y).toBeCloseTo(GAME_CAMERA.position.y, 5);
        expect(pose.position.z).toBeCloseTo(GAME_CAMERA.position.z, 5);
        expect(pose.target.z).toBeCloseTo(GAME_CAMERA.target.z, 5);
      }
    });
    test('a metà giro la telecamera è davanti al gallo e lo guarda', () => {
      const pose = orbitPose(0.5);
      expect(pose.position.z).toBeLessThan(-2);
      expect(Math.abs(pose.target.x)).toBeLessThan(0.01);
      expect(Math.abs(pose.target.z)).toBeLessThan(0.01);
    });
    test('a un quarto e tre quarti passa ai lati opposti', () => {
      expect(orbitPose(0.25).position.x * orbitPose(0.75).position.x).toBeLessThan(0);
    });
    test('fa un giro completo: tocca tutti e quattro i lati', () => {
      let minX = 0, maxX = 0, minZ = 0, maxZ = 0;
      for (let i = 0; i <= 100; i++) {
        const { position } = orbitPose(i / 100);
        minX = Math.min(minX, position.x); maxX = Math.max(maxX, position.x);
        minZ = Math.min(minZ, position.z); maxZ = Math.max(maxZ, position.z);
      }
      expect(minX).toBeLessThan(-2); expect(maxX).toBeGreaterThan(2);
      expect(minZ).toBeLessThan(-2); expect(maxZ).toBeGreaterThan(2);
    });
    test('t fuori da 0..1 viene limitato', () => {
      expect(orbitPose(-3).position.z).toBeCloseTo(orbitPose(0).position.z, 5);
      expect(orbitPose(9).position.z).toBeCloseTo(orbitPose(1).position.z, 5);
    });
  });

  describe('introDurationMs (giro che continua dal menu)', () => {
    test('dall\'inizio dura per intero', () => {
      expect(introDurationMs(0, 5000, 1500)).toBe(5000);
    });
    test('a metà giro dura la metà', () => {
      expect(introDurationMs(0.5, 5000, 1500)).toBe(2500);
    });
    test('quasi alla fine non scende sotto il minimo', () => {
      expect(introDurationMs(0.98, 5000, 1500)).toBe(1500);
    });
    test('valori fuori da 0..1 vengono limitati', () => {
      expect(introDurationMs(-1, 5000, 1500)).toBe(5000);
      expect(introDurationMs(7, 5000, 1500)).toBe(1500);
    });
  });

  describe('telecamera libera (A/D/W/S)', () => {
    const none = { left: false, right: false, in: false, out: false };
    test('la posizione di partenza coincide con la visuale di gioco', () => {
      const pose = rigPose(DEFAULT_RIG);
      expect(pose.position.x).toBeCloseTo(GAME_CAMERA.position.x, 5);
      expect(pose.position.y).toBeCloseTo(GAME_CAMERA.position.y, 5);
      expect(pose.position.z).toBeCloseTo(GAME_CAMERA.position.z, 5);
      expect(pose.target.z).toBeCloseTo(GAME_CAMERA.target.z, 5);
    });
    test('senza tasti non si muove nulla', () => {
      expect(stepRig(DEFAULT_RIG, none, 500)).toEqual(DEFAULT_RIG);
    });
    test('destra sposta la telecamera a destra, sinistra a sinistra', () => {
      expect(rigPose(stepRig(DEFAULT_RIG, { ...none, right: true }, 300)).position.x).toBeGreaterThan(0.5);
      expect(rigPose(stepRig(DEFAULT_RIG, { ...none, left: true }, 300)).position.x).toBeLessThan(-0.5);
    });
    test('destra e sinistra insieme si annullano', () => {
      expect(stepRig(DEFAULT_RIG, { ...none, left: true, right: true }, 300)).toEqual(DEFAULT_RIG);
    });
    test('il movimento dipende dal tempo trascorso', () => {
      const a = stepRig(DEFAULT_RIG, { ...none, right: true }, 40).yaw;
      const b = stepRig(DEFAULT_RIG, { ...none, right: true }, 80).yaw;
      expect(b).toBeCloseTo(a * 2, 5);
    });
    test('tenendo premuto si fa il giro completo e l\'angolo resta tra -π e π', () => {
      let rig = DEFAULT_RIG;
      for (let i = 0; i < 400; i++) {
        rig = stepRig(rig, { ...none, right: true }, 50);
        expect(Math.abs(rig.yaw)).toBeLessThanOrEqual(Math.PI + 1e-9);
      }
    });
    test('avvicinarsi e allontanarsi hanno un limite', () => {
      let near = DEFAULT_RIG;
      let far = DEFAULT_RIG;
      for (let i = 0; i < 200; i++) {
        near = stepRig(near, { ...none, in: true }, 100);
        far = stepRig(far, { ...none, out: true }, 100);
      }
      expect(near.distance).toBeGreaterThanOrEqual(2);
      expect(near.distance).toBeLessThan(DEFAULT_RIG.distance);
      expect(far.distance).toBeLessThanOrEqual(12);
      expect(far.distance).toBeGreaterThan(DEFAULT_RIG.distance);
    });
    test('un tick lunghissimo non fa salti: il tempo è limitato', () => {
      const long = stepRig(DEFAULT_RIG, { ...none, right: true }, 60000).yaw;
      const capped = stepRig(DEFAULT_RIG, { ...none, right: true }, 100).yaw;
      expect(long).toBeCloseTo(capped, 5);
    });
    test('guardando il gallo da davanti lo sguardo è sul gallo', () => {
      const pose = rigPose({ yaw: Math.PI, distance: 4.8 });
      expect(Math.abs(pose.target.z)).toBeLessThan(0.01);
    });
  });
});

describe('foxApproach', () => {
  test('all\'inizio la volpe è lontana sul ramo sbagliato, dal lato giusto', () => {
    const right = foxApproach('right', 1);
    expect(right.x).toBeGreaterThan(5);
    expect(right.z).toBeLessThan(-14);
    expect(foxApproach('left', 1).x).toBeCloseTo(-right.x);
  });
  test('a tempo scaduto è sul ramo sbagliato, accanto al gallo che sta all\'incrocio', () => {
    const p = foxApproach('left', 0);
    expect(p.x).toBeLessThan(0);
    expect(Math.abs(p.x)).toBeLessThan(2);
    expect(p.z).toBeLessThan(0);
    expect(p.z).toBeGreaterThan(-3);
  });
  test('sta sempre sul ramo sbagliato e si avvicina senza mai tornare indietro', () => {
    let lastZ = -Infinity;
    for (let r = 1; r >= 0; r -= 0.05) {
      const p = foxApproach('right', r);
      expect(p.x).toBeGreaterThan(0);
      expect(p.z).toBeGreaterThanOrEqual(lastZ - 1e-9);
      lastZ = p.z;
    }
  });
  test('sul ramo guarda verso il gallo, cioè verso l\'interno della strada', () => {
    expect(foxApproach('right', 0.9).heading).toBeLessThan(0);
    expect(foxApproach('left', 0.9).heading).toBeGreaterThan(0);
  });
  test('valori fuori da 0..1 vengono limitati', () => {
    expect(foxApproach('left', 5)).toEqual(foxApproach('left', 1));
    expect(foxApproach('left', -5)).toEqual(foxApproach('left', 0));
    expect(branchDirection('right')).toBe(1);
  });
});
