# Gallo Trophy Show 3D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Portare il gioco dalla vista 2D di profilo alla vista 3D low-poly da dietro Giangallo, con Three.js, mantenendo regole e logica.

**Architecture:** La logica pura (`src/logic/*`, `src/audio/synth.ts`, `createChoiceGate`) resta invariata. Nuovi strati: `src/render/` (mondo Three.js), `src/game/` (ciclo di gioco che usa runEngine e il mondo), `src/ui/` (HUD, menu, game over in DOM). Phaser e le scene 2D vengono rimossi.

**Tech Stack:** TypeScript, Vite, Three.js, Vitest.

**Spec:** `docs/design.md`

## Global Constraints

- Three.js come base tecnica, scelta dall'utente (sostituisce Phaser).
- Vista da dietro Giangallo, grafica 3D low-poly a facce piatte, lo-fi, non pixel art; modelli e texture generati da codice, nessun file esterno.
- Gira nei browser moderni, anche su telefoni non recentissimi; frecce da tastiera e tocco (metà sinistra/destra della parte bassa dello schermo).
- Un solo giocatore, classifica in localStorage, tre vite (uova), tre livelli, boss a tre bivi.
- Titolo "Gallo Trophy Show", gallo "Giangallo".
- Vietato riprendere elementi protetti dell'originale: leone, nome "Lion", sigla, musica, grafica, personaggi, logo.
- Niente pubblicazione, multigiocatore, server, conduttore.
- Le regole di gioco non cambiano: 3 vite, timer dei bivi 4000/3500/3000 ms, boss = 3 bivi con errore che costa un uovo e ripete il bivio.

## Review Focus

- Tasto tenuto premuto durante la corsa: non sceglie il bivio da solo.
- Due scelte quasi simultanee a un bivio: conta solo la prima (tastiera e tocco insieme).
- Timer del bivio e scheda in secondo piano: il timer scade una sola volta e un frame lungo non fa saltare il gioco.
- localStorage bloccato o corrotto: il gioco parte e la classifica risulta vuota.
- Rotazione del telefono o ridimensionamento: il rendering si adatta e resta giocabile.
- Audio bloccato fino al primo tocco: nessun errore.
- Perdita del contesto WebGL o WebGL assente: messaggio chiaro invece di una pagina vuota.

---

## File Structure

- `src/render/layout.ts`: funzioni pure di posizione nel mondo (testate).
- `src/render/rooster.ts`: modello low-poly di Giangallo visto da dietro, volpe e gallina.
- `src/render/world.ts`: scena Three.js (strada, terreno, nebbia, oggetti, bivio, telecamera).
- `src/input/controls.ts`: `createChoiceGate`, `isFreshPress` (esistenti) e `bindInputs` per il DOM.
- `src/ui/hud.ts`: HUD in DOM (punti, livello, uova, timer, messaggi).
- `src/ui/screens.ts`: menu e game over con classifica.
- `src/game/play.ts`: ciclo di gioco.
- `src/main.ts`: avvio e navigazione tra schermate.
- Da eliminare: `src/scenes/*`, `src/art/textures.ts`, la dipendenza `phaser`.

---

### Task 1: Three.js e funzioni di posizione

**Files:**
- Modify: `package.json` (aggiungi `three` e `@types/three`, togli `phaser`)
- Create: `src/render/layout.ts`, `tests/layout.test.ts`

**Interfaces:**
- Consumes: `Choice` da `src/logic/levels.ts`.
- Produces:
  - `itemZ(itemMeters: number, positionMeters: number): number` = `-(itemMeters - positionMeters)` (davanti = z negativo)
  - `isVisibleAhead(itemMeters: number, positionMeters: number, viewMeters?: number): boolean` (visibile tra 3 m dietro e `viewMeters` davanti, predefinito 90)
  - `branchDirection(choice: Choice): -1 | 1` (`left` → -1, `right` → 1)

- [ ] **Step 1: Scrivi i test che falliscono** in `tests/layout.test.ts`:

```ts
test('itemZ: davanti è negativo, dietro è positivo', () => {
  expect(itemZ(100, 90)).toBe(-10);
  expect(itemZ(90, 100)).toBe(10);
});
test('isVisibleAhead rispetta i limiti', () => {
  expect(isVisibleAhead(100, 90)).toBe(true);
  expect(isVisibleAhead(200, 90)).toBe(false);
  expect(isVisibleAhead(80, 90)).toBe(false);
});
test('branchDirection', () => {
  expect(branchDirection('left')).toBe(-1);
  expect(branchDirection('right')).toBe(1);
});
```

- [ ] **Step 2: Esegui** `npx vitest run tests/layout.test.ts`. Atteso: FAIL.

- [ ] **Step 3: Implementa** le tre funzioni; installa `three` e `@types/three`, disinstalla `phaser`.

- [ ] **Step 4: Esegui** `npx vitest run`. Atteso: PASS sui test di logica (i test che non toccano Phaser). `npx tsc --noEmit` può fallire finché le scene 2D non vengono rimosse (Task 6).

- [ ] **Step 5: Commit** `git commit -am "chore: passa a three.js, funzioni di posizione"`

---

### Task 2: Modelli e mondo 3D

**Files:**
- Create: `src/render/rooster.ts`, `src/render/world.ts`

**Interfaces:**
- Consumes: `Level`, `Fork`, `Choice` (levels), `itemZ`, `isVisibleAhead`, `branchDirection` (layout).
- Produces:
  - `createRooster(): THREE.Group` (Giangallo di spalle: corpo, coda a penne, cresta, zampe; origine ai piedi)
  - `createFox(): THREE.Group`, `createHen(): THREE.Group`
  - `type World = { loadLevel(level: Level): void; setPosition(meters: number): void; setJumpHeight(h01: number): void; markDone(kind: 'corn' | 'obstacle', index: number): void; showFork(): void; hideFork(): void; showBoss(): void; moveBossAway(): void; render(timeMs: number): void; resize(): void; dispose(): void }`
  - `createWorld(container: HTMLElement): World`; se WebGL non è disponibile lancia `Error('WEBGL_UNAVAILABLE')`.

Dettagli: telecamera prospettica dietro e sopra il gallo (circa 3,5 m dietro e 2 m sopra) che guarda verso l'orizzonte; strada chiara con bordi, terreno verde, cielo color crema e nebbia per nascondere la distanza; materiali a facce piatte (`flatShading`); animazione di corsa del gallo (ondeggio e zampe). `showFork` apre la strada in due rami (sinistro e destro) con due cartelli; `hideFork` li chiude. Chicchi e ostacoli sono creati da `loadLevel` e posizionati con `itemZ`, nascosti se `!isVisibleAhead` o già `markDone`.

- [ ] **Step 1: Implementa** `rooster.ts` e `world.ts` con le firme sopra, tutto da codice, senza file esterni.

- [ ] **Step 2: Verifica visiva** con una pagina di prova fuori da `src` (non committata) che chiama `createWorld`, `loadLevel(LEVELS[0])`, `setPosition(30)`, `showFork()`: scatta uno screenshot in Chrome headless e guarda gallo, strada, chicchi, ostacoli e bivio.

- [ ] **Step 3: Commit** `git add -A && git commit -m "feat: modelli e mondo 3D"`

---

### Task 3: Controlli per il DOM

**Files:**
- Modify: `src/input/controls.ts`, `tests/controls.test.ts`

**Interfaces:**
- Consumes: `createChoiceGate`, `isFreshPress` (invariati).
- Produces: `bindInputs(target: HTMLElement, gate: ChoiceGate): () => void` che registra frecce da tastiera (ignora i ripetuti) e tocco: `pointerdown` nella metà sinistra o destra della parte bassa di `target` chiama `gate.push('left' | 'right')`. Restituisce la funzione che toglie i listener.
- Produces anche: `touchSide(x: number, y: number, rect: { left: number; top: number; width: number; height: number }): Choice | null` (pura: `null` nella metà alta, altrimenti `left` o `right`).

- [ ] **Step 1: Scrivi i test che falliscono** per `touchSide`:

```ts
const rect = { left: 0, top: 0, width: 100, height: 100 };
test('metà alta: nessuna scelta', () => expect(touchSide(20, 10, rect)).toBeNull());
test('basso a sinistra: left', () => expect(touchSide(20, 80, rect)).toBe('left'));
test('basso a destra: right', () => expect(touchSide(70, 80, rect)).toBe('right'));
```

- [ ] **Step 2: Esegui** `npx vitest run tests/controls.test.ts`. Atteso: FAIL.

- [ ] **Step 3: Implementa** `touchSide` e la nuova `bindInputs` (sostituisce quella per Phaser, che usa `import type Phaser`).

- [ ] **Step 4: Esegui** `npx vitest run tests/controls.test.ts`. Atteso: PASS.

- [ ] **Step 5: Commit** `git commit -am "feat: controlli DOM con tastiera e tocco"`

---

### Task 4: HUD e ciclo di gioco

**Files:**
- Create: `src/ui/hud.ts`, `src/game/play.ts`

**Interfaces:**
- Consumes: `World`/`createWorld` (Task 2), `bindInputs`, `createChoiceGate` (Task 3), `GameState` e funzioni (gameState), `LEVELS`, `RUN_SPEED_MPS` (levels), `createForkRound`, `createJumper`, `nextBossIndex`, `MAX_TICK_MS` (runEngine), `Synth` (synth).
- Produces:
  - `type Hud = { setScore(n: number): void; setLevel(n: number): void; setLives(n: number): void; setTimer(ratio: number | null): void; showForkLabels(show: boolean): void; flash(text: string, ms?: number): void; dispose(): void }`, `createHud(container: HTMLElement): Hud`
  - `startPlay(opts: { container: HTMLElement; synth: Synth; state?: GameState; onEnd: (r: { score: number; won: boolean }) => void }): () => void` (restituisce la funzione di stop)

Comportamento: stessa logica del gioco 2D. Il gallo avanza da solo con `position += RUN_SPEED_MPS * dt`; un qualsiasi tasto o tocco in corsa fa saltare (`createJumper`); chicchi +10 punti (raggio 0,8 m); ostacoli (raggio 0,6 m, non se in aria) tolgono un uovo; a un bivio la corsa si ferma, `world.showFork()`, si apre il gate e si risolve con `createForkRound` (giusto +50, sbagliato o tempo scaduto un uovo); il boss sono tre bivi con `nextBossIndex`; a fine boss +500 e livello successivo; vite a zero o livelli finiti chiamano `onEnd`. Il frame viene limitato a `MAX_TICK_MS`; il ciclo usa `requestAnimationFrame`.

- [ ] **Step 1: Implementa** `hud.ts` (elementi DOM sovrapposti al canvas, testo accessibile, uova come icone) e `play.ts` con le firme sopra.

- [ ] **Step 2: Verifica** con la build e una pagina di prova: partita automatica in Chrome headless fino al primo bivio, poi scelta con tasto e controllo di punteggio e uova.

- [ ] **Step 3: Esegui** `npx vitest run` (la logica non deve cambiare). Atteso: PASS.

- [ ] **Step 4: Commit** `git add -A && git commit -m "feat: ciclo di gioco 3D e HUD"`

---

### Task 5: Menu, game over e avvio

**Files:**
- Create: `src/ui/screens.ts`
- Modify: `src/main.ts`, `index.html`, `src/audio/synth.ts` (solo se serve)

**Interfaces:**
- Consumes: `loadLeaderboard`, `addEntry`, `sanitizeName`, `DEFAULT_NAME`, `MAX_NAME_LENGTH` (leaderboard), `createSynth`, `startPlay`.
- Produces:
  - `showMenu(container: HTMLElement, onStart: () => void): () => void`
  - `showGameOver(container: HTMLElement, r: { score: number; won: boolean }, onReplay: () => void): () => void` (campo nome di massimo 8 caratteri con valore predefinito `GALLO`, bottone SALVA e Invio, poi classifica dei primi 5 con il proprio risultato evidenziato e bottone RIGIOCA)
  - `main.ts`: menu, poi gioco, poi game over, poi di nuovo il gioco; il primo tocco o tasto chiama `synth.unlock()`. Se `createWorld` lancia `WEBGL_UNAVAILABLE`, mostra un messaggio in italiano.

- [ ] **Step 1: Implementa** `screens.ts` e `main.ts`. Il titolo è "Gallo Trophy Show", sottotitolo "con Giangallo".

- [ ] **Step 2: Verifica** il giro completo in Chrome headless: menu, partita fino al game over, nome, classifica, rigioca; ripeti con `localStorage` bloccato.

- [ ] **Step 3: Commit** `git add -A && git commit -m "feat: menu, game over e avvio 3D"`

---

### Task 6: Pulizia e verifica finale

**Files:**
- Delete: `src/scenes/`, `src/art/textures.ts`
- Modify: `package.json` (nessun riferimento a Phaser)

- [ ] **Step 1: Elimina** i file 2D e assicurati che non resti alcun import di `phaser`.

- [ ] **Step 2: Esegui** `npx tsc --noEmit && npx vitest run && npm run build`. Atteso: tutto verde.

- [ ] **Step 3: Verifica finale** in Chrome headless: tasto tenuto premuto in corsa (non sceglie il bivio), due scelte ravvicinate (ne conta una), boss e passaggio di livello fino alla vittoria, tocco e rotazione in emulazione telefono, nessun errore in console.

- [ ] **Step 4: Commit** `git add -A && git commit -m "chore: rimuove la versione 2D"`
