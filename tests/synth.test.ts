import { describe, expect, test } from 'vitest';
import { createSynth } from '../src/audio/synth';

describe('synth', () => {
  test('play prima di unlock non fa nulla e non lancia errori', () => {
    const s = createSynth();
    expect(() => s.play('pick')).not.toThrow();
  });
  test('unlock senza AudioContext disponibile non lancia errori', () => {
    const s = createSynth();
    expect(() => s.unlock()).not.toThrow();
    expect(() => s.play('win')).not.toThrow();
  });
  test('l\'esplosione suona: crea oscillatori quando l\'audio è attivo', () => {
    const created: unknown[] = [];
    const node = () => ({ connect: (n: unknown) => n, start() {}, stop() {}, frequency: { value: 0 }, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '' });
    class FakeCtx {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator() { const o = node(); created.push(o); return o; }
      createGain() { return node(); }
    }
    (globalThis as { AudioContext?: unknown }).AudioContext = FakeCtx;
    try {
      const s = createSynth();
      s.unlock();
      s.play('boom');
      expect(created.length).toBeGreaterThanOrEqual(2);
    } finally {
      delete (globalThis as { AudioContext?: unknown }).AudioContext;
    }
  });
});
