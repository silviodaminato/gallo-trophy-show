export type SoundName = 'pick' | 'hit' | 'good' | 'bad' | 'win' | 'boom';

export type Synth = {
  unlock(): void;
  play(name: SoundName): void;
};

type Note = { freq: number; start: number; dur: number; type?: OscillatorType; gain?: number };

const SOUNDS: Record<SoundName, Note[]> = {
  pick: [{ freq: 660, start: 0, dur: 0.07, type: 'triangle' }, { freq: 880, start: 0.06, dur: 0.09, type: 'triangle' }],
  hit: [{ freq: 180, start: 0, dur: 0.18, type: 'sawtooth', gain: 0.18 }, { freq: 120, start: 0.1, dur: 0.22, type: 'sawtooth', gain: 0.18 }],
  good: [{ freq: 523, start: 0, dur: 0.1 }, { freq: 659, start: 0.1, dur: 0.1 }, { freq: 784, start: 0.2, dur: 0.16 }],
  bad: [{ freq: 330, start: 0, dur: 0.14, type: 'square', gain: 0.12 }, { freq: 247, start: 0.14, dur: 0.24, type: 'square', gain: 0.12 }],
  boom: [
    { freq: 300, start: 0, dur: 0.12, type: 'sawtooth', gain: 0.2 },
    { freq: 110, start: 0, dur: 0.5, type: 'sawtooth', gain: 0.3 },
    { freq: 70, start: 0.03, dur: 0.8, type: 'square', gain: 0.25 },
    { freq: 45, start: 0.08, dur: 0.9, type: 'sine', gain: 0.3 },
  ],
  win: [
    { freq: 523, start: 0, dur: 0.12 }, { freq: 659, start: 0.12, dur: 0.12 },
    { freq: 784, start: 0.24, dur: 0.12 }, { freq: 1047, start: 0.36, dur: 0.3 },
  ],
};

/** Effetti sonori originali generati con WebAudio: nessun file esterno. */
export function createSynth(): Synth {
  let ctx: AudioContext | null = null;

  return {
    unlock() {
      try {
        const Ctor: typeof AudioContext | undefined =
          (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
          (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        ctx ??= new Ctor();
        if (ctx.state === 'suspended') void ctx.resume();
      } catch {
        ctx = null;
      }
    },
    play(name) {
      if (!ctx) return;
      try {
        const t0 = ctx.currentTime;
        for (const n of SOUNDS[name]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = n.type ?? 'sine';
          osc.frequency.value = n.freq;
          const peak = n.gain ?? 0.15;
          g.gain.setValueAtTime(0.0001, t0 + n.start);
          g.gain.exponentialRampToValueAtTime(peak, t0 + n.start + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.start + n.dur);
          osc.connect(g).connect(ctx.destination);
          osc.start(t0 + n.start);
          osc.stop(t0 + n.start + n.dur + 0.02);
        }
      } catch {
        // l'audio non deve mai interrompere il gioco
      }
    },
  };
}
