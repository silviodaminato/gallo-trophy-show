import { describe, expect, test } from 'vitest';
import { jumpPose } from '../src/render/jumpPose';

describe('jumpPose', () => {
  test('a terra: niente capovolta, ali chiuse', () => {
    expect(jumpPose(0)).toEqual({ flip: 0, wingOpen: 0 });
  });
  test('a metà salto le ali sono del tutto aperte', () => {
    expect(jumpPose(0.5).wingOpen).toBeCloseTo(1, 5);
  });
  test('alla fine le ali sono richiuse e la capovolta è un giro completo', () => {
    const end = jumpPose(1);
    expect(end.wingOpen).toBeCloseTo(0, 5);
    expect(end.flip).toBeCloseTo(Math.PI * 2, 5);
  });
  test('la capovolta non torna mai indietro', () => {
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const { flip } = jumpPose(i / 100);
      expect(flip).toBeGreaterThanOrEqual(prev);
      prev = flip;
    }
  });
  test('all\'inizio e alla fine del salto il gallo è ancora dritto', () => {
    expect(jumpPose(0.05).flip).toBeLessThan(0.05);
    expect(jumpPose(0.95).flip).toBeCloseTo(Math.PI * 2, 5);
  });
  test('valori fuori da 0..1 vengono limitati', () => {
    expect(jumpPose(-2)).toEqual(jumpPose(0));
    expect(jumpPose(9)).toEqual(jumpPose(1));
  });
});
