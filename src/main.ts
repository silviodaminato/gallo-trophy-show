/// <reference types="vite/client" />
import { createSynth } from './audio/synth';
import { startPlay, type PlayResult } from './game/play';
import { showGameOver, showMenu, showMessage } from './ui/screens';

const root = document.getElementById('game') as HTMLElement;
const synth = createSynth();
let stopCurrent: () => void = () => {};

const NO_3D = 'Il tuo browser non riesce a mostrare il gioco 3D (WebGL non è disponibile). Prova con Chrome, Safari o Firefox aggiornati.';
const LOST_3D = 'La grafica 3D si è interrotta. Ricarica la pagina per continuare a giocare.';

function guard(open: () => () => void): void {
  stopCurrent();
  try {
    stopCurrent = open();
  } catch (e) {
    stopCurrent = showMessage(root, e instanceof Error && e.message === 'WEBGL_UNAVAILABLE' ? NO_3D : LOST_3D);
  }
}

function goMenu(): void {
  guard(() =>
    showMenu(root, orbitPhase => {
      synth.unlock();
      goPlay(orbitPhase);
    }),
  );
}

function goPlay(introFrom?: number): void {
  guard(() =>
    startPlay({
      container: root,
      synth,
      introFrom,
      onEnd: goGameOver,
      onContextLost: () => guard(() => showMessage(root, LOST_3D)),
    }),
  );
}

function goGameOver(r: PlayResult): void {
  guard(() => showGameOver(root, r, goPlay));
}

goMenu();

// Come app (PWA): dopo la prima visita il gioco si apre anche senza rete.
// Solo nella versione compilata: durante lo sviluppo una cache vecchia darebbe solo fastidi.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // senza service worker il gioco funziona lo stesso, solo non offline
    });
  });
}
