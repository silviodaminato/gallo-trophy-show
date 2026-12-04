import { describe, expect, test } from 'vitest';
import { cameraKeyFor, createChoiceGate, isFreshPress, touchSide } from '../src/input/controls';

describe('choice gate', () => {
  test('solo la prima scelta conta', () => {
    const g = createChoiceGate();
    const got: string[] = [];
    g.open(c => got.push(c));
    g.push('left');
    g.push('right');
    expect(got).toEqual(['left']);
  });
  test('prima di open non arriva nulla', () => {
    const g = createChoiceGate();
    const got: string[] = [];
    g.push('left');
    g.open(c => got.push(c));
    expect(got).toEqual([]);
  });
  test('dopo close non arriva nulla', () => {
    const g = createChoiceGate();
    const got: string[] = [];
    g.open(c => got.push(c));
    g.close();
    g.push('left');
    expect(got).toEqual([]);
  });
  test('un nuovo open riabilita la scelta', () => {
    const g = createChoiceGate();
    const got: string[] = [];
    g.open(c => got.push(c));
    g.push('left');
    g.open(c => got.push(c));
    g.push('right');
    expect(got).toEqual(['left', 'right']);
  });
});

describe('isFreshPress', () => {
  test('un tasto che si ripete perché tenuto premuto non conta come scelta', () => {
    expect(isFreshPress({ repeat: true })).toBe(false);
  });
  test('una nuova pressione conta', () => {
    expect(isFreshPress({ repeat: false })).toBe(true);
    expect(isFreshPress({})).toBe(true);
  });
});

describe('touchSide', () => {
  const rect = { left: 0, top: 0, width: 100, height: 100 };
  test('metà alta: nessuna scelta', () => {
    expect(touchSide(20, 10, rect)).toBeNull();
  });
  test('basso a sinistra: left', () => {
    expect(touchSide(20, 80, rect)).toBe('left');
  });
  test('basso a destra: right', () => {
    expect(touchSide(70, 80, rect)).toBe('right');
  });
  test('tiene conto della posizione del riquadro', () => {
    const moved = { left: 200, top: 100, width: 100, height: 100 };
    expect(touchSide(210, 190, moved)).toBe('left');
    expect(touchSide(290, 190, moved)).toBe('right');
    expect(touchSide(210, 120, moved)).toBeNull();
  });
});

describe('tasti della telecamera', () => {
  test('A/D/W/S, per posizione fisica del tasto', () => {
    expect(cameraKeyFor('KeyA')).toBe('left');
    expect(cameraKeyFor('KeyD')).toBe('right');
    expect(cameraKeyFor('KeyW')).toBe('in');
    expect(cameraKeyFor('KeyS')).toBe('out');
  });
  test('gli altri tasti, comprese le frecce, non muovono la telecamera', () => {
    expect(cameraKeyFor('ArrowLeft')).toBeNull();
    expect(cameraKeyFor('Space')).toBeNull();
    expect(cameraKeyFor('KeyQ')).toBeNull();
  });
});
