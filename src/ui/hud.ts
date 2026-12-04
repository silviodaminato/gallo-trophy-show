export type Hud = {
  setScore(n: number): void;
  setLevel(n: number): void;
  setLives(n: number): void;
  showForkLabels(show: boolean): void;
  flash(text: string, ms?: number): void;
  dispose(): void;
};

const FONT = 'Georgia, "Times New Roman", serif';
const TEXT = `font-family:${FONT};color:#34275d;font-weight:bold;text-shadow:0 1px 0 rgba(248,224,153,.8);`;

function el(tag: string, css: string, parent: HTMLElement, data?: string): HTMLElement {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (data) e.dataset.hud = data;
  parent.appendChild(e);
  return e;
}

/** HUD in DOM sovrapposto al canvas: non intercetta i tocchi. */
export function createHud(container: HTMLElement): Hud {
  const root = el('div', 'position:absolute;inset:0;pointer-events:none;overflow:hidden;', container);

  // effetto lo-fi: vignettatura, grana e cornice "da gioco in tv"
  el('div', 'position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(30,15,5,.28) 100%);', root);
  el(
    'div',
    'position:absolute;inset:0;opacity:.09;background-image:radial-gradient(#000 1px,transparent 1px),radial-gradient(#fff 1px,transparent 1px);background-size:3px 3px,5px 5px;background-position:0 0,2px 2px;',
    root,
  );
  el('div', 'position:absolute;inset:0;border:clamp(6px,1.6vmin,14px) solid #34275d;border-radius:clamp(14px,3vmin,28px);box-shadow:inset 0 0 0 3px rgba(248,224,153,.7);', root);

  const title = el('div', `${TEXT}position:absolute;left:3.2%;top:3.4%;font-size:clamp(14px,2.6vmin,24px);`, root);
  title.textContent = 'GALLO TROPHY SHOW';
  const level = el('div', `${TEXT}position:absolute;left:3.2%;top:3.4%;margin-top:clamp(20px,3.6vmin,32px);font-size:clamp(12px,2.1vmin,19px);`, root, 'level');
  const score = el('div', `${TEXT}position:absolute;right:3.2%;top:3.4%;font-size:clamp(14px,2.6vmin,24px);`, root, 'score');
  const eggsBox = el('div', 'position:absolute;right:3.2%;top:3.4%;margin-top:clamp(24px,4.2vmin,40px);display:flex;gap:6px;', root, 'eggs');

  // fork choice: two big arrows, one on each side
  const hint = el('div', 'position:absolute;left:0;right:0;top:0;bottom:0;display:none;', root, 'hint');
  for (const side of ['left', 'right'] as const) {
    const arrow = el('div', `position:absolute;${side}:5%;bottom:16%;width:clamp(64px,16vmin,130px);height:clamp(64px,16vmin,130px);`, hint, `arrow-${side}`);
    const points = side === 'left' ? '70,10 20,50 70,90 70,65 92,65 92,35 70,35' : '30,10 80,50 30,90 30,65 8,65 8,35 30,35';
    arrow.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%"><polygon points="${points}" fill="#f8e099" stroke="#34275d" stroke-width="6" stroke-linejoin="round"/></svg>`;
  }

  const banner = el('div', `${TEXT}position:absolute;left:0;right:0;top:22%;text-align:center;font-size:clamp(26px,6.5vmin,56px);opacity:0;transition:opacity .25s;`, root, 'banner');

  const eggs: HTMLElement[] = [];
  for (let i = 0; i < 3; i++) {
    eggs.push(
      el('span', 'display:inline-block;width:clamp(12px,2.2vmin,20px);height:clamp(16px,2.9vmin,26px);border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#f8e099;border:3px solid #34275d;box-sizing:border-box;', eggsBox),
    );
  }

  let flashTimer = 0;
  return {
    setScore(n) {
      score.textContent = `PUNTI ${n}`;
    },
    setLevel(n) {
      level.textContent = `LIVELLO ${n}`;
    },
    setLives(n) {
      eggs.forEach((e, i) => {
        e.style.opacity = i < n ? '1' : '0.25';
        e.style.background = i < n ? '#f8e099' : '#d8b86a';
      });
    },
    showForkLabels(show) {
      hint.style.display = show ? 'block' : 'none';
    },
    flash(text, ms = 700) {
      banner.textContent = text;
      banner.style.opacity = '1';
      window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => {
        banner.style.opacity = '0';
      }, ms);
    },
    dispose() {
      window.clearTimeout(flashTimer);
      root.remove();
    },
  };
}
