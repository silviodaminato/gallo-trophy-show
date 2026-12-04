import { describe, expect, test } from 'vitest';
import { MAX_TICK_MS, createForkRound, createJumper, nextBossIndex } from '../src/logic/runEngine';
import type { Fork, Choice } from '../src/logic/levels';

const fork: Fork = { atMeters: 10, good: 'left', timeLimitMs: 4000 };

function round() {
  const outcomes: { result: 'good' | 'bad'; timedOut: boolean; choice: Choice | null }[] = [];
  const r = createForkRound(fork, o => outcomes.push(o));
  return { r, outcomes };
}

describe('forkRound', () => {
  test('scelta giusta risolve good, una volta sola', () => {
    const { r, outcomes } = round();
    r.choose('left');
    r.choose('right');
    expect(outcomes).toEqual([{ result: 'good', timedOut: false, choice: 'left' }]);
  });
  test('scelta sbagliata risolve bad senza timeout', () => {
    const { r, outcomes } = round();
    r.choose('right' as Choice);
    expect(outcomes).toEqual([{ result: 'bad', timedOut: false, choice: 'right' }]);
  });
  test('il timer scaduto risolve bad una sola volta, anche con molti tick', () => {
    const { r, outcomes } = round();
    for (let i = 0; i < 100; i++) r.tick(MAX_TICK_MS);
    expect(outcomes).toEqual([{ result: 'bad', timedOut: true, choice: null }]);
  });
  test('dopo la scadenza una scelta tardiva viene ignorata', () => {
    const { r, outcomes } = round();
    for (let i = 0; i < 100; i++) r.tick(MAX_TICK_MS);
    r.choose('left');
    expect(outcomes).toHaveLength(1);
  });
  test('un tick enorme (scheda in secondo piano) viene limitato e non fa scadere il timer', () => {
    const { r, outcomes } = round();
    r.tick(60000);
    expect(outcomes).toEqual([]);
    expect(r.remainingMs).toBe(fork.timeLimitMs - MAX_TICK_MS);
  });
});

describe('nextBossIndex', () => {
  test('good avanza, bad ripete lo stesso bivio', () => {
    expect(nextBossIndex(0, 'good')).toBe(1);
    expect(nextBossIndex(1, 'bad')).toBe(1);
    expect(nextBossIndex(2, 'good')).toBe(3);
  });
});

describe('jumper', () => {
  test('parte a terra, un press lo alza, finisce dopo la durata', () => {
    const j = createJumper(600);
    expect(j.airborne).toBe(false);
    j.press();
    expect(j.airborne).toBe(true);
    j.tick(MAX_TICK_MS);
    expect(j.airborne).toBe(true);
    for (let i = 0; i < 6; i++) j.tick(MAX_TICK_MS);
    expect(j.airborne).toBe(false);
  });
  test('un secondo press in aria non ricomincia il salto', () => {
    const j = createJumper(600);
    j.press();
    for (let i = 0; i < 5; i++) j.tick(MAX_TICK_MS);
    j.press();
    j.tick(MAX_TICK_MS);
    j.tick(MAX_TICK_MS);
    expect(j.airborne).toBe(false);
  });
});

describe('jumper.progress', () => {
  test('a terra vale 0, a metà salto 0,5, dopo l\'atterraggio torna a 0', () => {
    const j = createJumper(600);
    expect(j.progress).toBe(0);
    j.press();
    for (let i = 0; i < 3; i++) j.tick(MAX_TICK_MS);
    expect(j.progress).toBeCloseTo(0.5, 5);
    for (let i = 0; i < 4; i++) j.tick(MAX_TICK_MS);
    expect(j.progress).toBe(0);
  });
  test('cresce sempre durante il salto', () => {
    const j = createJumper(600);
    j.press();
    let prev = 0;
    for (let i = 0; i < 5; i++) {
      j.tick(MAX_TICK_MS);
      expect(j.progress).toBeGreaterThan(prev);
      prev = j.progress;
    }
  });
});
