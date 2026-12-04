const smoothstep = (e0: number, e1: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
};

/**
 * Posa di Giangallo durante il salto. `progress` va da 0 (stacca) a 1 (atterra).
 * `flip` è la capovolta in avanti in radianti (un giro completo a metà salto, dritto all'inizio e alla fine);
 * `wingOpen` è l'apertura delle ali da 0 (chiuse) a 1 (spalancate).
 */
export function jumpPose(progress: number): { flip: number; wingOpen: number } {
  const p = Math.min(1, Math.max(0, progress));
  return {
    flip: Math.PI * 2 * smoothstep(0.12, 0.88, p),
    wingOpen: smoothstep(0, 0.18, p) * (1 - smoothstep(0.78, 1, p)),
  };
}
