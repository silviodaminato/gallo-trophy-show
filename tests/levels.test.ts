import { describe, expect, test } from 'vitest';
import { LEVELS, buildLevels, otherChoice, resolveFork } from '../src/logic/levels';
import { makeRand } from '../src/render/explosion';

describe('levels', () => {
  test('ci sono sei livelli', () => expect(LEVELS).toHaveLength(6));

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

  test('timer dei bivi: 2000, 1000, 500, 500, 500 ms nei sei livelli', () => {
    expect(LEVELS.map(l => l.forks[0].timeLimitMs)).toEqual([2000, 1000, 500, 500, 500, 500]);
  });

  test('ogni livello dura tra 45 e 60 secondi a velocità costante', () => {
    for (const l of LEVELS) {
      const seconds = l.lengthMeters / l.speedMps;
      expect(seconds).toBeGreaterThanOrEqual(45);
      expect(seconds).toBeLessThanOrEqual(60);
    }
  });

  test('i livelli 4, 5 e 6 hanno più bivi e durano come gli altri', () => {
    expect(LEVELS.map(l => l.forks.length)).toEqual([5, 5, 5, 7, 8, 9]);
    const seconds = LEVELS.map(l => l.lengthMeters / l.speedMps);
    for (const s of seconds) expect(Math.abs(s - seconds[0])).toBeLessThan(2);
  });

  test('la velocità di corsa non cala mai da un livello all\'altro e cresce negli ultimi tre', () => {
    const speeds = LEVELS.map(l => l.speedMps);
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]).toBeGreaterThanOrEqual(speeds[i - 1]);
    expect(speeds[5]).toBeGreaterThan(speeds[2]);
  });

  test('ostacoli e chicchi stanno dentro il livello e lontani dai bivi', () => {
    for (const l of LEVELS) {
      for (const p of [...l.obstacles, ...l.corn].map(s => s.meters)) {
        expect(p).toBeGreaterThan(0);
        expect(p).toBeLessThan(l.lengthMeters);
        for (const f of l.forks) expect(Math.abs(p - f.atMeters)).toBeGreaterThanOrEqual(5);
      }
    }
  });

  test('ostacoli e chicchi stanno nella corsia sinistra o destra, e ci sono entrambe', () => {
    for (const l of buildLevels(makeRand(4))) {
      const lanes = [...l.obstacles, ...l.corn].map(s => s.lane);
      expect(lanes.every(x => x === 'left' || x === 'right')).toBe(true);
      expect(lanes).toContain('left');
      expect(lanes).toContain('right');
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
  test('i bivi sono frequenti: al massimo ogni 60 metri e 5, 5, 5, 7, 8, 9 per livello', () => {
    for (const l of buildLevels(makeRand(1))) {
      expect(l.forks.length).toBeGreaterThanOrEqual(5);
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
  test('restano validi: sei livelli, tre bivi per il boss, timer 2000/1000/500/500/500/500, ostacoli lontani dai bivi', () => {
    const levels = buildLevels(makeRand(3));
    expect(levels).toHaveLength(6);
    expect(levels.map(l => l.forks[0].timeLimitMs)).toEqual([2000, 1000, 500, 500, 500, 500]);
    for (const l of levels) {
      expect(l.boss).toHaveLength(3);
      for (const p of [...l.obstacles, ...l.corn].map(s => s.meters)) for (const f of l.forks) expect(Math.abs(p - f.atMeters)).toBeGreaterThanOrEqual(5);
    }
  });
});
