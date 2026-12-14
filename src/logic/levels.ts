export type Choice = 'left' | 'right';

export type Fork = { atMeters: number; good: Choice; timeLimitMs: number };

/** An obstacle or a corn kernel: where it lies along the road and in which lane (left or right). */
export type Spot = { meters: number; lane: Choice };

export type Level = {
  id: number;
  lengthMeters: number;
  /** Running speed of the rooster in this level, in meters per second. */
  speedMps: number;
  forks: Fork[];
  obstacles: Spot[];
  corn: Spot[];
  boss: Fork[];
};

const MIN_GAP_FROM_FORK = 5;

function evenly(start: number, end: number, step: number): number[] {
  const out: number[] = [];
  for (let p = start; p < end; p += step) out.push(p);
  return out;
}

/** Lato scelto a sorte. */
const randomSide = (rand: () => number): Choice => (rand() < 0.5 ? 'left' : 'right');

function makeLevel(id: number, lengthMeters: number, forkCount: number, timeLimitMs: number, speedMps: number, rand: () => number): Level {
  const spacing = lengthMeters / (forkCount + 1);
  const forks: Fork[] = Array.from({ length: forkCount }, (_, i) => ({
    atMeters: Math.round(spacing * (i + 1)),
    good: randomSide(rand),
    timeLimitMs,
  }));
  const farFromForks = (p: number) => forks.every(f => Math.abs(p - f.atMeters) >= MIN_GAP_FROM_FORK);
  const boss: Fork[] = [0, 1, 2].map(i => ({
    atMeters: lengthMeters + 10 * (i + 1),
    good: randomSide(rand),
    timeLimitMs,
  }));
  const spots = (start: number, step: number): Spot[] =>
    evenly(start, lengthMeters - 10, step).filter(farFromForks).map(meters => ({ meters, lane: randomSide(rand) }));
  const obstacles = spots(37, 53 - id * 3);
  const corn = spots(11, 17);
  return { id, lengthMeters, speedMps, forks, obstacles, corn, boss };
}

/**
 * Crea i sei livelli. I bivi sono frequenti (cinque per livello, uno ogni ~53 metri, circa ogni 9 secondi) e il lato giusto
 * di ciascuno è casuale: ogni partita ha un percorso diverso. `rand` si può passare per avere sequenze ripetibili.
 */
export function buildLevels(rand: () => number = Math.random): Level[] {
  return [
    makeLevel(1, 320, 5, 2000, 6, rand),
    makeLevel(2, 320, 5, 1000, 6, rand),
    makeLevel(3, 320, 5, 500, 6, rand),
    makeLevel(4, 400, 7, 500, 7.5, rand),
    makeLevel(5, 480, 8, 500, 9, rand),
    makeLevel(6, 560, 9, 500, 10.5, rand),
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
