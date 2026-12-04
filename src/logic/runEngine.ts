import { resolveFork, type Choice, type Fork } from './levels';

/** Un frame più lungo di così (es. scheda in secondo piano) viene trattato come se durasse questo. */
export const MAX_TICK_MS = 100;

/** `choice` è il lato scelto, o `null` se il tempo è scaduto. */
export type ForkOutcome = { result: 'good' | 'bad'; timedOut: boolean; choice: Choice | null };

export type ForkRound = {
  tick(deltaMs: number): void;
  choose(c: Choice): void;
  readonly remainingMs: number;
};

/** Un bivio: si risolve una sola volta, con una scelta o allo scadere del tempo. */
export function createForkRound(fork: Fork, onResolved: (o: ForkOutcome) => void): ForkRound {
  let remaining = fork.timeLimitMs;
  let done = false;

  const finish = (choice: Choice | null) => {
    if (done) return;
    done = true;
    onResolved({ result: resolveFork(fork, choice), timedOut: choice === null, choice });
  };

  return {
    tick(deltaMs) {
      if (done) return;
      remaining -= Math.min(Math.max(deltaMs, 0), MAX_TICK_MS);
      if (remaining <= 0) {
        remaining = 0;
        finish(null);
      }
    },
    choose(c) {
      finish(c);
    },
    get remainingMs() {
      return remaining;
    },
  };
}

/** Il boss si batte indovinando i bivi in ordine: un errore fa ripetere lo stesso bivio. */
export function nextBossIndex(index: number, result: 'good' | 'bad'): number {
  return result === 'good' ? index + 1 : index;
}

export type Jumper = {
  press(): void;
  tick(deltaMs: number): void;
  readonly airborne: boolean;
  /** Altezza del salto da 0 (a terra) a 1 (apice). */
  readonly height: number;
  /** Avanzamento del salto da 0 (stacco) a 1 (atterraggio); 0 a terra. */
  readonly progress: number;
};

export function createJumper(durationMs = 600): Jumper {
  let elapsed = 0;
  let airborne = false;
  return {
    press() {
      if (airborne) return;
      airborne = true;
      elapsed = 0;
    },
    tick(deltaMs) {
      if (!airborne) return;
      elapsed += Math.min(Math.max(deltaMs, 0), MAX_TICK_MS);
      if (elapsed >= durationMs) {
        airborne = false;
        elapsed = 0;
      }
    },
    get airborne() {
      return airborne;
    },
    get height() {
      return airborne ? Math.sin((elapsed / durationMs) * Math.PI) : 0;
    },
    get progress() {
      return airborne ? elapsed / durationMs : 0;
    },
  };
}
