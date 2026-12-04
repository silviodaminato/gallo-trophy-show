import type { Choice } from '../logic/levels';

/** Durata della piroetta di Giangallo quando sceglie una direzione. */
export const PIROUETTE_MS = 800;

const smoothstep = (e0: number, e1: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
};

/**
 * Posa durante la piroetta. `progress` va da 0 a 1. `spin` è la rotazione attorno all'asse verticale
 * in radianti (un giro completo, verso il lato scelto); `wingsUp` è quanto le ali sono alzate sopra la testa, da 0 a 1.
 */
export function pirouettePose(progress: number, choice: Choice): { spin: number; wingsUp: number } {
  const p = Math.min(1, Math.max(0, progress));
  const dir = choice === 'left' ? 1 : -1;
  return {
    spin: dir * Math.PI * 2 * smoothstep(0.1, 0.9, p),
    wingsUp: smoothstep(0, 0.2, p) * (1 - smoothstep(0.8, 1, p)),
  };
}
