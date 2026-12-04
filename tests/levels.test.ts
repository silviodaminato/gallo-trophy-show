import { describe, expect, test } from 'vitest';
import { LEVELS, RUN_SPEED_MPS, buildLevels, otherChoice, resolveFork } from '../src/logic/levels';
import { makeRand } from '../src/render/explosion';

describe('levels', () => {
  test('ci sono tre livelli', () => expect(LEVELS).toHaveLength(3));

  test('ogni livello ha bivi ordinati per posizione e dentro la lunghezza', () => {
    for (const l of LEVELS) {
      const pos = l.forks.map(f => f.atMeters);
      expect([...pos].sort((a, b) => a - b)).toEqual(pos);
      expect(pos.every(p => p > 0 && p < l.lengthMeters)).toBe(true);
    }
  });

  test('il boss ha esattamente 3 bivi', () => {
    for (const l of LEVELS) expect(l.boss).toHaveLength(3);
  });

  test('timer dei bivi: 4000, 3500, 3000 ms nei tre livelli', () => {
    expect(LEVELS.map(l => l.forks[0].timeLimitMs)).toEqual([4000, 3500, 3000]);
  });

  test('ogni livello dura tra 2 e 3 minuti a velocità costante', () => {
    for (const l of LEVELS) {
      const seconds = l.lengthMeters / RUN_SPEED_MPS;
      expect(seconds).toBeGreaterThanOrEqual(120);
      expect(seconds).toBeLessThanOrEqual(180);
    }
  });

  test('ostacoli e chicchi stanno dentro il livello e lontani dai bivi', () => {
    for (const l of LEVELS) {
      for (const p of [...l.obstacles, ...l.corn]) {
        expect(p).toBeGreaterThan(0);
        expect(p).toBeLessThan(l.lengthMeters);
        for (const f of l.forks) expect(Math.abs(p - f.atMeters)).toBeGreaterThanOrEqual(5);
      }
    }
  });

  test('resolveFork: scelta giusta, sbagliata e timer scaduto', () => {
    const f = { atMeters: 10, good: 'left' as const, timeLimitMs: 4000 };
    expect(resolveFork(f, 'left')).toBe('good');
    expect(resolveFork(f, 'right')).toBe('bad');
    expect(resolveFork(f, null)).toBe('bad');
  });
});

describe('otherChoice', () => {
  test('restituisce il lato opposto', () => {
    expect(otherChoice('left')).toBe('right');
    expect(otherChoice('right')).toBe('left');
  });
  test('il lato sbagliato di un bivio è l\'opposto di quello giusto', () => {
    for (const l of LEVELS) for (const f of [...l.forks, ...l.boss]) {
      expect(resolveFork(f, otherChoice(f.good))).toBe('bad');
    }
  });
});

describe('buildLevels: bivi frequenti e direzione casuale', () => {
  test('i bivi sono frequenti: al massimo ogni 60 metri e almeno 14 per livello', () => {
    for (const l of buildLevels(makeRand(1))) {
      expect(l.forks.length).toBeGreaterThanOrEqual(14);
      const stops = [0, ...l.forks.map(f => f.atMeters), l.lengthMeters];
      for (let i = 1; i < stops.length; i++) expect(stops[i] - stops[i - 1]).toBeLessThanOrEqual(60);
    }
  });
  test('la direzione giusta è casuale: escono sia destra sia sinistra, in ordine non regolare', () => {
    for (const l of buildLevels(makeRand(2))) {
      const sides = [...l.forks, ...l.boss].map(f => f.good);
      expect(sides).toContain('left');
      expect(sides).toContain('right');
      const alternating = sides.every((s, i) => i === 0 || s !== sides[i - 1]);
      expect(alternating).toBe(false);
    }
  });
  test('stesso seme, stesso percorso; semi diversi, percorsi diversi', () => {
    const sides = (seed: number) => buildLevels(makeRand(seed)).map(l => l.forks.map(f => f.good).join(''));
    expect(sides(5)).toEqual(sides(5));
    expect(sides(5)).not.toEqual(sides(6));
  });
  test('ogni partita nuova ha un percorso diverso (con Math.random)', () => {
    const seen = new Set(Array.from({ length: 8 }, () => buildLevels().map(l => l.forks.map(f => f.good).join('')).join('|')));
    expect(seen.size).toBeGreaterThan(1);
  });
  test('restano validi: tre livelli, tre bivi per il boss, timer 4000/3500/3000, ostacoli lontani dai bivi', () => {
    const levels = buildLevels(makeRand(3));
    expect(levels).toHaveLength(3);
    expect(levels.map(l => l.forks[0].timeLimitMs)).toEqual([4000, 3500, 3000]);
    for (const l of levels) {
      expect(l.boss).toHaveLength(3);
      for (const p of [...l.obstacles, ...l.corn]) for (const f of l.forks) expect(Math.abs(p - f.atMeters)).toBeGreaterThanOrEqual(5);
    }
  });
});
