import { describe, expect, test } from 'vitest';
import { PIROUETTE_MS, pirouettePose } from '../src/render/pirouette';

describe('pirouettePose', () => {
  test('all\'inizio: fermo, ali giù', () => {
    expect(pirouettePose(0, 'left')).toEqual({ spin: 0, wingsUp: 0 });
  });
  test('a metà le ali sono del tutto alzate', () => {
    expect(pirouettePose(0.5, 'left').wingsUp).toBeCloseTo(1, 5);
  });
  test('alla fine: un giro completo e ali di nuovo giù', () => {
    const end = pirouettePose(1, 'left');
    expect(Math.abs(end.spin)).toBeCloseTo(Math.PI * 2, 5);
    expect(end.wingsUp).toBeCloseTo(0, 5);
  });
  test('gira verso il lato scelto: opposti per sinistra e destra', () => {
    expect(pirouettePose(0.5, 'left').spin).toBeCloseTo(-pirouettePose(0.5, 'right').spin, 5);
    expect(pirouettePose(0.5, 'left').spin).not.toBe(0);
  });
  test('il giro non torna mai indietro', () => {
    let prev = 0;
    for (let i = 0; i <= 100; i++) {
      const spin = Math.abs(pirouettePose(i / 100, 'right').spin);
      expect(spin).toBeGreaterThanOrEqual(prev);
      prev = spin;
    }
  });
  test('valori fuori da 0..1 vengono limitati e la durata è positiva', () => {
    expect(pirouettePose(-1, 'left')).toEqual(pirouettePose(0, 'left'));
    expect(pirouettePose(5, 'left')).toEqual(pirouettePose(1, 'left'));
    expect(PIROUETTE_MS).toBeGreaterThan(0);
  });
});
