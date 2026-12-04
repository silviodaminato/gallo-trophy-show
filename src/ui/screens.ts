import { DEFAULT_NAME, addEntry, formatLeaderboardRow, loadLeaderboard, sanitizeName, type Entry } from '../logic/leaderboard';
import { LEVELS } from '../logic/levels';
import { createWorld } from '../render/world';

const FONT = 'Georgia, "Times New Roman", serif';
const TEXT = `font-family:${FONT};color:#34275d;text-align:center;`;

function ensureStyles(): void {
  if (document.getElementById('gts-style')) return;
  const s = document.createElement('style');
  s.id = 'gts-style';
  s.textContent = '@keyframes gts-blink{0%,100%{opacity:1}50%{opacity:.35}}';
  document.head.appendChild(s);
}

function box(parent: HTMLElement, css: string): HTMLElement {
  const d = document.createElement('div');
  d.style.cssText = css;
  parent.appendChild(d);
  return d;
}

function button(parent: HTMLElement, label: string, bg: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = `font:bold clamp(18px,4vmin,30px) ${FONT};color:#f8e099;background:${bg};border:0;border-radius:10px;padding:10px 22px;cursor:pointer;pointer-events:auto;`;
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

const FRAME = 'position:absolute;inset:0;border:clamp(6px,1.6vmin,14px) solid #34275d;border-radius:clamp(14px,3vmin,28px);box-shadow:inset 0 0 0 3px rgba(248,224,153,.7);pointer-events:none;';

/** Messaggio a tutto schermo, per esempio quando WebGL non è disponibile. */
export function showMessage(container: HTMLElement, text: string): () => void {
  const root = box(container, `${TEXT}position:absolute;inset:0;background:#f8e099;display:flex;align-items:center;justify-content:center;padding:8vmin;font-size:clamp(18px,3.4vmin,28px);`);
  root.textContent = text;
  box(root, FRAME);
  return () => root.remove();
}

/** Durata di un giro completo della telecamera nel menu. */
const MENU_ORBIT_MS = 10000;

/** Menu con Giangallo che corre sullo sfondo. Il primo tocco o tasto avvia la partita. */
/** `onStart` riceve il punto del giro di telecamera (0..1) a cui era arrivato il menu. */
export function showMenu(container: HTMLElement, onStart: (orbitPhase: number) => void): () => void {
  ensureStyles();
  const world = createWorld(container);
  world.loadLevel(LEVELS[0]);
  let position = 0;
  let orbitMs = 0;
  let last = performance.now();
  let rafId = 0;
  const frame = (now: number) => {
    const dt = Math.min(Math.max(now - last, 0), 100);
    position += 4 * (dt / 1000);
    // la telecamera gira di continuo attorno a Giangallo, fin dal caricamento della pagina
    orbitMs = (orbitMs + dt) % MENU_ORBIT_MS;
    world.setCameraOrbit(orbitMs / MENU_ORBIT_MS);
    last = now;
    world.setPosition(position);
    world.render(now);
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);

  const root = box(container, 'position:absolute;inset:0;pointer-events:none;');
  box(root, FRAME);
  const title = box(root, `${TEXT}position:absolute;left:0;right:0;top:9%;font-weight:bold;font-size:clamp(28px,8.5vmin,76px);text-shadow:0 2px 0 rgba(248,224,153,.9);`);
  title.textContent = 'GALLO TROPHY SHOW';
  const sub = box(root, `${TEXT}position:absolute;left:0;right:0;top:9%;margin-top:clamp(40px,11vmin,100px);font-style:italic;font-size:clamp(16px,3.6vmin,32px);color:#34275d;`);
  sub.textContent = 'con Giangallo';
  const best = loadLeaderboard()[0];
  if (best) {
    const rec = box(root, `${TEXT}position:absolute;left:0;right:0;top:9%;margin-top:clamp(70px,17vmin,150px);font-size:clamp(14px,3vmin,24px);`);
    rec.textContent = `RECORD  ${best.name}  ${best.score}`;
  }
  const prompt = box(root, `${TEXT}position:absolute;left:0;right:0;top:9%;margin-top:clamp(100px,27vmin,240px);font-weight:bold;font-size:clamp(18px,4vmin,32px);color:#ff4628;text-shadow:0 0 6px #34275d,0 2px 0 #34275d,0 0 2px #34275d;animation:gts-blink 1.4s infinite;`);
  prompt.textContent = 'Tocca lo schermo o premi un tasto per giocare';

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', start);
    container.removeEventListener('pointerdown', start);
    root.remove();
    world.dispose();
  };
  function start() {
    const phase = orbitMs / MENU_ORBIT_MS;
    cleanup();
    onStart(phase);
  }
  window.addEventListener('keydown', start);
  container.addEventListener('pointerdown', start);
  return cleanup;
}

/** Fine partita: nome per la classifica, poi classifica e "Rigioca". */
export function showGameOver(container: HTMLElement, r: { score: number; won: boolean }, onReplay: () => void): () => void {
  const root = box(container, `${TEXT}position:absolute;inset:0;background:#f8e099;overflow:auto;`);
  box(root, FRAME);
  const content = box(root, 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(8px,2vmin,18px);padding:6vmin;');

  const heading = box(content, 'font-weight:bold;font-size:clamp(26px,7vmin,56px);');
  heading.textContent = r.won ? 'GIANGALLO HA VINTO!' : 'GAME OVER';
  const points = box(content, 'font-weight:bold;font-size:clamp(20px,4.8vmin,36px);color:#ff4628;');
  points.textContent = `PUNTI ${r.score}`;

  const form = box(content, 'display:flex;flex-direction:column;align-items:center;gap:clamp(8px,2vmin,16px);');
  const label = box(form, 'font-size:clamp(14px,3vmin,24px);');
  label.textContent = 'Il tuo nome per la classifica:';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = DEFAULT_NAME;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Il tuo nome');
  input.style.cssText = `width:min(260px,70vw);font:bold clamp(20px,4.4vmin,32px) ${FONT};text-align:center;text-transform:uppercase;padding:6px;border:3px solid #34275d;border-radius:10px;background:#f8e099;color:#34275d;`;
  form.appendChild(input);

  let saved = false;
  let cleaned = false;
  const listeners: Array<() => void> = [];

  const save = () => {
    if (saved) return;
    saved = true;
    const entry: Entry = { name: sanitizeName(input.value), score: r.score, date: new Date().toISOString() };
    const list = addEntry(entry);
    form.remove();
    const mine = list.findIndex(e => e.date === entry.date && e.name === entry.name && e.score === entry.score);
    const title = box(content, 'font-weight:bold;font-size:clamp(18px,4vmin,28px);');
    title.textContent = 'CLASSIFICA';
    const rows = box(content, `font-family:monospace;white-space:pre;font-size:clamp(14px,3.2vmin,24px);line-height:1.35;`);
    const shown = list.slice(0, 5);
    const nameWidth = Math.max(...shown.map(e => e.name.length));
    shown.forEach((e, i) => {
      const row = box(rows, i === mine ? 'color:#ff4628;font-weight:bold;' : '');
      row.textContent = formatLeaderboardRow(i, e, nameWidth);
    });
    const again = button(content, 'RIGIOCA', '#ff4628', () => replay());
    again.disabled = true;
    window.setTimeout(() => {
      again.disabled = false;
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Enter' || ev.key === ' ') replay();
      };
      window.addEventListener('keydown', onKey);
      listeners.push(() => window.removeEventListener('keydown', onKey));
    }, 400);
  };

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    listeners.forEach(f => f());
    root.remove();
  };
  function replay() {
    cleanup();
    onReplay();
  }

  button(form, 'SALVA', '#34275d', save);
  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') save();
  });
  input.focus();
  input.select();
  return cleanup;
}
