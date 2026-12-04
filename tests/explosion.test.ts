import { describe, expect, test } from 'vitest';
import { createExplosion, explosionDone, makeRand, stepParticles } from '../src/render/explosion';

const origin = { x: 0, y: 1, z: 0 };

describe('explosion', () => {
  test('crea il numero richiesto di pezzi, tutti partono dal centro', () => {
    const ps = createExplosion(40, origin, makeRand(1));
    expect(ps).toHaveLength(40);
    for (const p of ps) expect([p.x, p.y, p.z]).toEqual([0, 1, 0]);
  });
  test('stesso seme, stessa esplosione; semi diversi, esplosioni diverse', () => {
    const a = createExplosion(10, origin, makeRand(7));
    const b = createExplosion(10, origin, makeRand(7));
    const c = createExplosion(10, origin, makeRand(8));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  test('i pezzi partono in tutte le direzioni e si alzano', () => {
    const ps = createExplosion(80, origin, makeRand(3));
    expect(ps.some(p => p.vx > 1)).toBe(true);
    expect(ps.some(p => p.vx < -1)).toBe(true);
    expect(ps.some(p => p.vz > 1)).toBe(true);
    expect(ps.some(p => p.vz < -1)).toBe(true);
    expect(ps.every(p => p.vy > 0)).toBe(true);
  });
  test('si muovono, poi la gravità li fa ricadere', () => {
    const [p] = createExplosion(1, origin, makeRand(5));
    const startVy = p.vy;
    stepParticles([p], 50);
    expect(p.y).toBeGreaterThan(origin.y); // sale
    expect(p.vy).toBeLessThan(startVy); // la gravità lo frena
    let peak = p.y;
    for (let i = 0; i < 60; i++) {
      stepParticles([p], 50);
      peak = Math.max(peak, p.y);
    }
    expect(peak).toBeGreaterThan(origin.y);
    expect(p.y).toBe(0); // alla fine è a terra
  });
  test('non finiscono mai sotto il suolo', () => {
    const ps = createExplosion(60, origin, makeRand(9));
    for (let i = 0; i < 200; i++) {
      stepParticles(ps, 50);
      for (const p of ps) expect(p.y).toBeGreaterThanOrEqual(0);
    }
  });
  test('a terra rallentano fino a fermarsi', () => {
    const ps = createExplosion(30, origin, makeRand(11));
    for (let i = 0; i < 100; i++) stepParticles(ps, 50);
    for (const p of ps) expect(Math.hypot(p.vx, p.vz)).toBeLessThan(0.5);
  });
  test('un tick lunghissimo viene limitato: nessun salto', () => {
    const a = createExplosion(5, origin, makeRand(2));
    const b = createExplosion(5, origin, makeRand(2));
    stepParticles(a, 60000);
    stepParticles(b, 100);
    expect(a).toEqual(b);
  });
  test('alla fine tutti i pezzi sono svaniti', () => {
    const ps = createExplosion(30, origin, makeRand(4));
    expect(explosionDone(ps)).toBe(false);
    for (let i = 0; i < 80; i++) stepParticles(ps, 50);
    expect(explosionDone(ps)).toBe(true);
  });
});
