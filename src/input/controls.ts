import type { Choice } from '../logic/levels';
import type { CameraKeys } from '../render/layout';

export type ChoiceGate = {
  open(onChoice: (c: Choice) => void): void;
  push(c: Choice): void;
  close(): void;
};

/** Accetta una sola scelta per volta: dopo open() vale la prima push(), le altre sono ignorate. */
export function createChoiceGate(): ChoiceGate {
  let handler: ((c: Choice) => void) | null = null;
  return {
    open(onChoice) {
      handler = onChoice;
    },
    push(c) {
      const h = handler;
      if (!h) return;
      handler = null;
      h(c);
    },
    close() {
      handler = null;
    },
  };
}

/** Un tasto tenuto premuto genera eventi ripetuti: solo la prima pressione vale come scelta. */
export function isFreshPress(e: { repeat?: boolean }): boolean {
  return !e.repeat;
}

type Rect = { left: number; top: number; width: number; height: number };

/** Tocco nella metà bassa del riquadro: sinistra o destra. Nella metà alta non conta. */
export function touchSide(x: number, y: number, rect: Rect): Choice | null {
  if (y < rect.top + rect.height / 2) return null;
  return x < rect.left + rect.width / 2 ? 'left' : 'right';
}

/** Frecce da tastiera e tocco sulla metà bassa di `target`. Restituisce la funzione che toglie i listener. */
export function bindInputs(target: HTMLElement, gate: ChoiceGate): () => void {
  const onKey = (e: KeyboardEvent) => {
    const choice: Choice | null = e.key === 'ArrowLeft' ? 'left' : e.key === 'ArrowRight' ? 'right' : null;
    if (!choice) return;
    e.preventDefault();
    if (isFreshPress(e)) gate.push(choice);
  };
  const onPointer = (e: PointerEvent) => {
    const side = touchSide(e.clientX, e.clientY, target.getBoundingClientRect());
    if (side) gate.push(side);
  };
  window.addEventListener('keydown', onKey);
  target.addEventListener('pointerdown', onPointer);
  return () => {
    window.removeEventListener('keydown', onKey);
    target.removeEventListener('pointerdown', onPointer);
  };
}

/** A/D/W/S per posizione fisica del tasto (valgono con qualsiasi layout di tastiera). */
export function cameraKeyFor(code: string): keyof CameraKeys | null {
  switch (code) {
    case 'KeyA': return 'left';
    case 'KeyD': return 'right';
    case 'KeyW': return 'in';
    case 'KeyS': return 'out';
    default: return null;
  }
}

/** Tiene traccia dei tasti A/D/W/S premuti. `keys()` dice lo stato attuale; `dispose()` toglie i listener. */
export function bindCameraKeys(): { keys(): CameraKeys; dispose(): void } {
  const down: CameraKeys = { left: false, right: false, in: false, out: false };
  const onDown = (e: KeyboardEvent) => {
    const k = cameraKeyFor(e.code);
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    down[k] = true;
  };
  const onUp = (e: KeyboardEvent) => {
    const k = cameraKeyFor(e.code);
    if (k) down[k] = false;
  };
  const release = () => {
    down.left = down.right = down.in = down.out = false;
  };
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', release);
  return {
    keys: () => down,
    dispose() {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', release);
    },
  };
}
