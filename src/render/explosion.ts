export type Particle = {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number;
  vrx: number; vry: number; vrz: number;
  ageMs: number;
  lifeMs: number;
  /** 0-2: penne di colori diversi; 3: scintilla. */
  kind: number;
};

const GRAVITY = 14; // m/s²
const MAX_STEP_MS = 100;

/** Generatore pseudo-casuale con seme (mulberry32): stessa partenza, stessa sequenza. */
export function makeRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` pezzi che partono da `origin` in tutte le direzioni, con una spinta verso l'alto. */
export function createExplosion(count: number, origin: { x: number; y: number; z: number }, rand: () => number): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = rand() * Math.PI * 2;
    const speed = 2.5 + rand() * 5.5;
    const spark = i % 4 === 3;
    return {
      x: origin.x, y: origin.y, z: origin.z,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      vy: 2 + rand() * 5.5,
      rx: rand() * Math.PI * 2, ry: rand() * Math.PI * 2, rz: rand() * Math.PI * 2,
      vrx: (rand() - 0.5) * 14, vry: (rand() - 0.5) * 14, vrz: (rand() - 0.5) * 14,
      ageMs: 0,
      lifeMs: spark ? 500 + rand() * 400 : 1400 + rand() * 800,
      kind: spark ? 3 : i % 3,
    };
  });
}

/** Fa avanzare i pezzi di `dtMs`: gravità, rimbalzo sul suolo, attrito a terra. */
export function stepParticles(ps: Particle[], dtMs: number): void {
  const dt = Math.min(Math.max(dtMs, 0), MAX_STEP_MS) / 1000;
  for (const p of ps) {
    p.ageMs += dt * 1000;
    p.vy -= GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.rx += p.vrx * dt;
    p.ry += p.vry * dt;
    p.rz += p.vrz * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = p.vy < -1.5 ? -p.vy * 0.3 : 0;
      const friction = Math.pow(0.02, dt);
      p.vx *= friction;
      p.vz *= friction;
      p.vrx *= friction;
      p.vry *= friction;
      p.vrz *= friction;
    }
  }
}

export function explosionDone(ps: Particle[]): boolean {
  return ps.every(p => p.ageMs >= p.lifeMs);
}
