export type Hud = {
  setScore(n: number): void;
  setLevel(n: number): void;
  setLives(n: number): void;
  setTimer(ratio: number | null): void;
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

  const timerWrap = el('div', 'position:absolute;left:14%;right:14%;top:clamp(62px,10vmin,92px);height:clamp(8px,1.6vmin,14px);background:rgba(52,39,93,.35);border-radius:8px;display:none;overflow:hidden;', root, 'timer');
  const timerFill = el('div', 'height:100%;width:100%;background:#7a9a4a;', timerWrap);

  const hint = el('div', `${TEXT}position:absolute;left:0;right:0;bottom:7%;text-align:center;font-size:clamp(14px,2.8vmin,26px);display:none;`, root, 'hint');
  hint.textContent = 'Evita la strada con la volpe! Tocca a sinistra o a destra, o usa le frecce';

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
    setTimer(ratio) {
      if (ratio === null) {
        timerWrap.style.display = 'none';
        return;
      }
      const r = Math.min(1, Math.max(0, ratio));
      timerWrap.style.display = 'block';
      timerFill.style.width = `${r * 100}%`;
      timerFill.style.background = r > 0.3 ? '#7a9a4a' : '#ff4628';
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
