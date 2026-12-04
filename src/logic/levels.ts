export type Choice = 'left' | 'right';

export type Fork = { atMeters: number; good: Choice; timeLimitMs: number };

export type Level = {
  id: number;
  lengthMeters: number;
  forks: Fork[];
  obstacles: number[];
  corn: number[];
  boss: Fork[];
};

/** Velocità di corsa del gallo, in metri al secondo. */
export const RUN_SPEED_MPS = 6;

const MIN_GAP_FROM_FORK = 5;

function evenly(start: number, end: number, step: number): number[] {
  const out: number[] = [];
  for (let p = start; p < end; p += step) out.push(p);
  return out;
}

/** Lato scelto a sorte. */
const randomSide = (rand: () => number): Choice => (rand() < 0.5 ? 'left' : 'right');

function makeLevel(id: number, lengthMeters: number, forkCount: number, timeLimitMs: number, rand: () => number): Level {
  const spacing = lengthMeters / (forkCount + 1);
  const forks: Fork[] = Array.from({ length: forkCount }, (_, i) => ({
    atMeters: Math.round(spacing * (i + 1)),
    good: randomSide(rand),
    timeLimitMs,
  }));
  const farFromForks = (p: number) => forks.every(f => Math.abs(p - f.atMeters) >= MIN_GAP_FROM_FORK);
  const obstacles = evenly(37, lengthMeters - 10, 53 - id * 3).filter(farFromForks);
  const corn = evenly(11, lengthMeters - 10, 17).filter(farFromForks);
  const boss: Fork[] = [0, 1, 2].map(i => ({
    atMeters: lengthMeters + 10 * (i + 1),
    good: randomSide(rand),
    timeLimitMs,
  }));
  return { id, lengthMeters, forks, obstacles, corn, boss };
}

/**
 * Crea i tre livelli. I bivi sono frequenti (uno ogni ~53 metri, circa ogni 9 secondi) e il lato giusto
 * di ciascuno è casuale: ogni partita ha un percorso diverso. `rand` si può passare per avere sequenze ripetibili.
 */
export function buildLevels(rand: () => number = Math.random): Level[] {
  return [
    makeLevel(1, 800, 14, 4000, rand),
    makeLevel(2, 900, 16, 3500, rand),
    makeLevel(3, 1000, 18, 3000, rand),
  ];
}

/** Livelli generati al caricamento: usati dove basta la struttura. La partita ne crea di nuovi con `buildLevels()`. */
export const LEVELS: Level[] = buildLevels();

export function resolveFork(fork: Fork, choice: Choice | null): 'good' | 'bad' {
  return choice !== null && choice === fork.good ? 'good' : 'bad';
}

/** Il lato opposto: quello sbagliato di un bivio, dato il lato giusto. */
export function otherChoice(c: Choice): Choice {
  return c === 'left' ? 'right' : 'left';
}
