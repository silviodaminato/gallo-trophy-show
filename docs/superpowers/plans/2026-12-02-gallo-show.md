# Gallo Trophy Show Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un gioco da browser per un solo giocatore, omaggio nostalgico a un gioco televisivo a bivi anni 90, con un gallo come protagonista.

**Architecture:** Logica di gioco pura (stato, livelli, classifica) in `src/logic/`, senza dipendenze da Phaser e quindi testabile con Vitest. Le scene Phaser in `src/scenes/` la usano e si occupano solo di disegno e input. Grafica e suoni sono generati da codice (forme Phaser e WebAudio), quindi originali e senza file esterni.

**Tech Stack:** TypeScript, Vite, Phaser 3, Vitest.

**Spec:** `docs/design.md`

## Global Constraints

- Phaser come base tecnica, scelta dall'utente.
- Gira nei browser moderni, anche su telefoni non recentissimi; frecce da tastiera e tasti touch.
- Pubblicazione come pagina web statica; per ora non pubblicare nulla (richiesta dell'utente).
- Un solo giocatore alla volta, classifica salvata sul dispositivo (localStorage).
- Tre vite, rappresentate da tre uova.
- Grafica lo-fi, morbida e un po' ruvida, non pixel art spinta.
- Niente multigiocatore, server, dirette, account, conduttore, app nativa.
- Vietato riprendere elementi protetti dell'originale: leone, nome "Lion", sigla, musica, grafica, personaggi (Malvagius, Leila), logo dello snack.
- Titolo: "Gallo Trophy Show". Il gallo si chiama Giangallo.
- Partite brevi: circa 2-3 minuti per livello; tre livelli.

## Review Focus

- Due tocchi o tasti quasi simultanei a un bivio: conta solo la prima scelta.
- Timer del bivio che scade, o scheda del browser messa in secondo piano e poi ripresa: scade una sola volta e non rompe più di un uovo.
- localStorage non disponibile (navigazione privata) o con dati corrotti: il gioco parte comunque e la classifica risulta vuota.
- Tastiera e touch usati insieme: nessuna scelta doppia.
- Rotazione del telefono o ridimensionamento della finestra: il gioco resta visibile e giocabile.
- Audio bloccato dal browser fino al primo tocco: nessun errore e il suono parte dopo l'interazione.

---

## File Structure

- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`: configurazione.
- `src/logic/gameState.ts`: vite, punteggio, fine partita.
- `src/logic/levels.ts`: dati dei livelli (tratti, bivi, ostacoli, chicchi, boss).
- `src/logic/leaderboard.ts`: classifica in localStorage.
- `src/input/controls.ts`: tastiera e touch che producono una scelta (`left` | `right`).
- `src/art/textures.ts`: genera le texture lo-fi del gioco.
- `src/audio/synth.ts`: effetti e musichetta originali con WebAudio.
- `src/scenes/MenuScene.ts`, `PlayScene.ts`, `GameOverScene.ts`: scene.
- `src/main.ts`: configurazione Phaser e avvio.
- `tests/`: test Vitest per `src/logic/` e `src/input/`.

---

### Task 1: Scaffolding e stato di gioco

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/logic/gameState.ts`, `tests/gameState.test.ts`

**Interfaces:**
- Produces:
  - `createGameState(): GameState` con `{ lives: 3, score: 0, level: 0, over: false }`
  - `addScore(s: GameState, points: number): GameState`
  - `loseLife(s: GameState): GameState` (a zero vite imposta `over: true`; mai sotto zero)
  - `nextLevel(s: GameState): GameState`
  - Le funzioni non modificano lo stato ricevuto: restituiscono un nuovo oggetto.

- [ ] **Step 1: Inizializza il progetto**

Esegui `git init`, `npm init -y`, installa `phaser`, `vite`, `typescript`, `vitest`. Configura gli script `dev`, `build`, `test`. Aggiungi `.gitignore` con `node_modules` e `dist`.

- [ ] **Step 2: Scrivi i test che falliscono** in `tests/gameState.test.ts`:

```ts
test('stato iniziale: 3 vite, 0 punti, non finita', () => {
  expect(createGameState()).toEqual({ lives: 3, score: 0, level: 0, over: false });
});
test('loseLife porta a over a zero vite e non va sotto zero', () => {
  let s = createGameState();
  s = loseLife(loseLife(loseLife(loseLife(s))));
  expect(s.lives).toBe(0);
  expect(s.over).toBe(true);
});
test('addScore non modifica lo stato originale', () => {
  const s = createGameState();
  addScore(s, 10);
  expect(s.score).toBe(0);
});
```

- [ ] **Step 3: Esegui** `npx vitest run tests/gameState.test.ts`. Atteso: FAIL ("createGameState is not defined").

- [ ] **Step 4: Implementa** le funzioni di `src/logic/gameState.ts` con le firme sopra. `src/main.ts` crea un `Phaser.Game` con una scena vuota, giusto per verificare che `npm run dev` apra una pagina.

- [ ] **Step 5: Esegui** i test. Atteso: PASS. Esegui `npm run build`. Atteso: build senza errori.

- [ ] **Step 6: Commit** `git add -A && git commit -m "feat: scaffolding e stato di gioco"`

---

### Task 2: Livelli, bivi e boss

**Files:**
- Create: `src/logic/levels.ts`, `tests/levels.test.ts`

**Interfaces:**
- Consumes: niente.
- Produces:
  - `type Choice = 'left' | 'right'`
  - `type Fork = { atMeters: number; good: Choice; timeLimitMs: number }`
  - `type Level = { id: number; lengthMeters: number; forks: Fork[]; obstacles: number[]; corn: number[]; boss: Fork[] }` (`obstacles` e `corn` sono posizioni in metri; `boss` sono tre bivi finali)
  - `LEVELS: Level[]` (esattamente tre)
  - `resolveFork(fork: Fork, choice: Choice | null): 'good' | 'bad'` (`null` = timer scaduto = `'bad'`)

Regole decise dal progettista (da controllare): ogni bivio ha un ramo giusto e uno sbagliato; il ramo sbagliato costa un uovo. Il timer è 4000 ms nel livello 1, 3500 ms nel 2, 3000 ms nel 3. Il boss (la volpe) si batte indovinando tre bivi di fila senza errori; ogni errore costa un uovo e fa ripetere quel bivio.

- [ ] **Step 1: Scrivi i test che falliscono:**

```ts
test('ci sono tre livelli', () => expect(LEVELS).toHaveLength(3));
test('ogni livello ha bivi ordinati per posizione e dentro la lunghezza', () => {
  for (const l of LEVELS) {
    const pos = l.forks.map(f => f.atMeters);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
    expect(pos.every(p => p > 0 && p < l.lengthMeters)).toBe(true);
  }
});
test('il boss ha esattamente 3 bivi', () => {
  for (const l of LEVELS) expect(l.boss).toHaveLength(3);
});
test('resolveFork: scelta giusta, sbagliata e timer scaduto', () => {
  const f = { atMeters: 10, good: 'left' as const, timeLimitMs: 4000 };
  expect(resolveFork(f, 'left')).toBe('good');
  expect(resolveFork(f, 'right')).toBe('bad');
  expect(resolveFork(f, null)).toBe('bad');
});
```

- [ ] **Step 2: Esegui** `npx vitest run tests/levels.test.ts`. Atteso: FAIL.

- [ ] **Step 3: Implementa** `LEVELS` e `resolveFork` in `src/logic/levels.ts` con le firme sopra. Scegli tu le posizioni concrete in modo che ogni livello duri circa 2-3 minuti a velocità di corsa costante.

- [ ] **Step 4: Esegui** i test. Atteso: PASS.

- [ ] **Step 5: Commit** `git commit -am "feat: livelli, bivi e boss"`

---

### Task 3: Classifica

**Files:**
- Create: `src/logic/leaderboard.ts`, `tests/leaderboard.test.ts`

**Interfaces:**
- Produces:
  - `type Entry = { name: string; score: number; date: string }` (`date` in formato ISO)
  - `loadLeaderboard(storage?: Pick<Storage, 'getItem'>): Entry[]` (mai eccezioni; dati mancanti o corrotti danno `[]`)
  - `addEntry(entry: Entry, storage?: Pick<Storage, 'getItem' | 'setItem'>): Entry[]` (ordina dal punteggio più alto, tiene i primi 10, ignora silenziosamente gli errori di scrittura)

- [ ] **Step 1: Scrivi i test che falliscono:**

```ts
test('storage senza dati restituisce lista vuota', () => {
  expect(loadLeaderboard({ getItem: () => null })).toEqual([]);
});
test('storage con dati corrotti restituisce lista vuota', () => {
  expect(loadLeaderboard({ getItem: () => '{non json' })).toEqual([]);
});
test('addEntry ordina e tiene al massimo 10 voci', () => {
  const mem: Record<string, string> = {};
  const st = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
  for (let i = 0; i < 12; i++) addEntry({ name: 'A', score: i, date: '2026-12-02' }, st);
  const l = loadLeaderboard(st);
  expect(l).toHaveLength(10);
  expect(l[0].score).toBe(11);
});
test('storage che lancia errori in scrittura non rompe il gioco', () => {
  const st = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  expect(() => addEntry({ name: 'A', score: 5, date: '2026-12-02' }, st)).not.toThrow();
});
```

- [ ] **Step 2: Esegui** `npx vitest run tests/leaderboard.test.ts`. Atteso: FAIL.

- [ ] **Step 3: Implementa** le due funzioni; senza argomento `storage` usano `localStorage` dentro un `try/catch`. Chiave: `gallo-trophy-show-leaderboard`.

- [ ] **Step 4: Esegui** i test. Atteso: PASS.

- [ ] **Step 5: Commit** `git commit -am "feat: classifica in localStorage"`

---

### Task 4: Controlli (tastiera e touch)

**Files:**
- Create: `src/input/controls.ts`, `tests/controls.test.ts`

**Interfaces:**
- Consumes: `Choice` da `src/logic/levels.ts`.
- Produces:
  - `createChoiceGate(): { open(onChoice: (c: Choice) => void): void; push(c: Choice): void; close(): void }`: dopo `open`, solo la prima chiamata a `push` invoca `onChoice`; le successive sono ignorate fino al prossimo `open`. Dopo `close` ogni `push` è ignorata.
  - `bindInputs(scene: Phaser.Scene, gate: ReturnType<typeof createChoiceGate>): void`: frecce sinistra/destra e due tasti touch (sinistro e destro) chiamano `gate.push`.

- [ ] **Step 1: Scrivi i test che falliscono:**

```ts
test('solo la prima scelta conta', () => {
  const g = createChoiceGate(); const got: string[] = [];
  g.open(c => got.push(c)); g.push('left'); g.push('right');
  expect(got).toEqual(['left']);
});
test('dopo close non arriva nulla', () => {
  const g = createChoiceGate(); const got: string[] = [];
  g.open(c => got.push(c)); g.close(); g.push('left');
  expect(got).toEqual([]);
});
test('un nuovo open riabilita la scelta', () => {
  const g = createChoiceGate(); const got: string[] = [];
  g.open(c => got.push(c)); g.push('left');
  g.open(c => got.push(c)); g.push('right');
  expect(got).toEqual(['left', 'right']);
});
```

- [ ] **Step 2: Esegui** `npx vitest run tests/controls.test.ts`. Atteso: FAIL.

- [ ] **Step 3: Implementa** `createChoiceGate` (logica pura) e `bindInputs`. I tasti touch sono due grandi aree nella metà inferiore dello schermo, sempre visibili.

- [ ] **Step 4: Esegui** i test. Atteso: PASS.

- [ ] **Step 5: Commit** `git commit -am "feat: controlli con tastiera e touch"`

---

### Task 5: Grafica lo-fi e suoni originali

**Files:**
- Create: `src/art/textures.ts`, `src/audio/synth.ts`

**Interfaces:**
- Produces:
  - `createTextures(scene: Phaser.Scene): void` registra le texture `rooster`, `corn`, `egg`, `obstacle`, `fox`, `hen`, `ground`. Stile: forme semplici, palette limitata, bordi morbidi, leggera grana. Non usare pixel art con ingrandimento a blocchi.
  - `createSynth(): { unlock(): void; play(name: 'pick' | 'hit' | 'good' | 'bad' | 'win'): void }`. `unlock()` crea o riprende l'`AudioContext` e va chiamata al primo tocco. `play` prima di `unlock` non fa nulla e non lancia errori.

- [ ] **Step 1: Implementa** `createTextures` con `Graphics` e `generateTexture`. I personaggi devono essere originali: gallo, volpe e gallina disegnati da zero, senza richiamare personaggi esistenti.

- [ ] **Step 2: Implementa** `createSynth` con oscillatori WebAudio: suoni brevi e musichetta originali, nessun file audio esterno.

- [ ] **Step 3: Verifica a mano** aprendo `npm run dev` e controllando in console che `createTextures` e `createSynth().play('pick')` non producano errori, anche prima del primo tocco.

- [ ] **Step 4: Commit** `git add -A && git commit -m "feat: grafica lo-fi e suoni procedurali"`

---

### Task 6: Scena di gioco

**Files:**
- Create: `src/scenes/PlayScene.ts`
- Modify: `src/main.ts` (registra la scena)

**Interfaces:**
- Consumes: `GameState`, `addScore`, `loseLife`, `nextLevel` (Task 1); `LEVELS`, `resolveFork`, `Fork`, `Choice` (Task 2); `createChoiceGate`, `bindInputs` (Task 4); `createTextures`, `createSynth` (Task 5).
- Produces: scena Phaser con chiave `'play'` che, a partita finita, avvia `'gameover'` con dati `{ score: number }`.

Comportamento: il gallo avanza da solo lungo il livello. Chicchi (`corn`) danno punti, ostacoli (`obstacles`) tolgono un uovo. Quando arriva a un bivio, il gioco si ferma, mostra il timer, apre il gate e aspetta `Choice`; `resolveFork` decide. Il timer scaduto vale `null`. Scheda in secondo piano: il timer usa il tempo di gioco di Phaser e quindi si ferma con la scena, scade una sola volta. Dopo i bivi normali arrivano i tre bivi del boss: errore = un uovo in meno e si ripete il bivio; tre giusti = volpe sconfitta, gallina salva, `nextLevel`. Il ridimensionamento usa `Phaser.Scale.FIT` con centratura, così la rotazione del telefono mantiene il gioco visibile.

- [ ] **Step 1: Implementa** `PlayScene` come descritto. La HUD mostra punteggio, tre uova e livello, dentro una cornice "da gioco in tv" originale (bordo morbido, titolo "Gallo Trophy Show").

- [ ] **Step 2: Verifica a mano** su `npm run dev`:
  - il gallo avanza e raccoglie chicchi;
  - a un bivio il gioco aspetta e il timer scorre;
  - due tocchi rapidi contano come una sola scelta;
  - lasciando scadere il timer si rompe un solo uovo;
  - mettendo la scheda in secondo piano per 10 secondi e tornando, il timer non risulta scaduto più volte;
  - con tre uova rotte parte la scena `'gameover'`.

- [ ] **Step 3: Commit** `git commit -am "feat: scena di gioco con bivi e boss"`

---

### Task 7: Menu, fine partita e classifica

**Files:**
- Create: `src/scenes/MenuScene.ts`, `src/scenes/GameOverScene.ts`
- Modify: `src/main.ts` (ordine delle scene: menu, play, gameover)

**Interfaces:**
- Consumes: `loadLeaderboard`, `addEntry` (Task 3); `createSynth` (Task 5).
- Produces: scene con chiavi `'menu'` e `'gameover'`.

Comportamento: il menu mostra il titolo e "Tocca per giocare"; il primo tocco chiama `synth.unlock()` e avvia `'play'`. `GameOverScene` riceve `{ score }`, chiede un nome di massimo 8 caratteri (valore predefinito "GALLO"), salva con `addEntry`, mostra la classifica e permette di rigiocare. Se `localStorage` non è disponibile, la classifica risulta vuota senza errori.

- [ ] **Step 1: Implementa** le due scene.

- [ ] **Step 2: Verifica a mano** il giro completo menu, partita, fine partita, classifica, rigioca. Ripeti con `localStorage` bloccato (finestra privata o impedendo l'accesso dalle impostazioni del browser): il gioco deve funzionare.

- [ ] **Step 3: Esegui** `npx vitest run` e `npm run build`. Atteso: tutti i test PASS, build senza errori.

- [ ] **Step 4: Commit** `git commit -am "feat: menu, fine partita e classifica"`

---

### Task 8: Verifica finale su telefono e desktop

**Files:**
- Modify: nessuno, salvo correzioni emerse.

- [ ] **Step 1: Avvia** `npm run build && npx vite preview` e apri la pagina sia su desktop sia in modalità telefono del browser. Controlla: frecce, tasti touch, rotazione dello schermo, audio dopo il primo tocco, nessun errore in console.

- [ ] **Step 2: Gioca** i tre livelli fino in fondo almeno una volta, controllando che durino circa 2-3 minuti ciascuno. Se sono troppo lunghi o corti, regola le lunghezze in `src/logic/levels.ts` e riesegui `npx vitest run`.

- [ ] **Step 3: Commit** di eventuali correzioni. Nessuna pubblicazione: per ora il gioco resta sul computer.
