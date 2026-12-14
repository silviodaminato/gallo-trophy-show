import { bindCameraKeys, bindInputs, createChoiceGate } from '../input/controls';
import { addScore, createGameState, loseLife, nextLevel, type GameState } from '../logic/gameState';
import { LEVELS, buildLevels, type Choice, type Fork, type Level } from '../logic/levels';
import {
  MAX_TICK_MS,
  createForkRound,
  createJumper,
  nextBossIndex,
  type ForkOutcome,
  type ForkRound,
} from '../logic/runEngine';
import type { Synth } from '../audio/synth';
import { PIROUETTE_MS } from '../render/pirouette';
import { DEFAULT_RIG, introDurationMs, stepRig, type CameraRig } from '../render/layout';
import { createWorld } from '../render/world';
import { createHud } from '../ui/hud';

export type PlayResult = { score: number; won: boolean };

export type PlayOptions = {
  container: HTMLElement;
  synth: Synth;
  state?: GameState;
  /** Punto del livello da cui partire (per riprendere o provare un livello da lì). */
  startAtMeters?: number;
  /** Punto del giro di presentazione (0..1) da cui continuare, p.es. dove l'ha lasciato il menu. */
  introFrom?: number;
  onEnd: (r: PlayResult) => void;
  onContextLost?: () => void;
};

type Phase = 'intro' | 'run' | 'fork' | 'end';

/** Durata del giro di presentazione attorno al gallo. */
const INTRO_MS = 5000;
const INTRO_MIN_MS = 1500;

const CORN_RADIUS = 0.8;
const OBSTACLE_RADIUS = 0.6;

/** Avvia una partita. Restituisce la funzione che la ferma e libera risorse. */
export function startPlay(opts: PlayOptions): () => void {
  const { container, synth } = opts;
  let state = opts.state ?? createGameState();
  if (state.level >= LEVELS.length) {
    const t = window.setTimeout(() => opts.onEnd({ score: state.score, won: true }), 0);
    return () => window.clearTimeout(t);
  }

  const world = createWorld(container, { onContextLost: opts.onContextLost });
  const hud = createHud(container);
  const gate = createChoiceGate();
  const jumper = createJumper(PIROUETTE_MS);
  const unbind = bindInputs(container, gate);
  const cameraKeys = bindCameraKeys();
  let rig: CameraRig = DEFAULT_RIG;
  const unlock = () => synth.unlock();
  container.addEventListener('pointerdown', unlock, { once: true });

  // percorso nuovo a ogni partita: bivi in posti e con lati giusti diversi
  const levels = buildLevels();
  let level: Level = levels[state.level];
  let phase: Phase = 'run';
  let lane: Choice = 'left';
  let position = 0;
  let forkIndex = 0;
  let bossIndex = 0;
  let inBoss = false;
  let round: ForkRound | null = null;
  let currentForkMs = 1;
  let cornDone: boolean[] = [];
  let obstacleDone: boolean[] = [];
  let levelStartScore = state.score;
  let stopped = false;
  let rafId = 0;
  const timeouts = new Set<number>();

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timeouts.delete(id);
      if (!stopped) fn();
    }, ms);
    timeouts.add(id);
  };

  const refreshHud = () => {
    hud.setScore(state.score);
    hud.setLevel(Math.min(state.level + 1, LEVELS.length));
    hud.setLives(state.lives);
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(rafId);
    timeouts.forEach(id => window.clearTimeout(id));
    timeouts.clear();
    gate.close();
    unbind();
    cameraKeys.dispose();
    container.removeEventListener('pointerdown', unlock);
    hud.dispose();
    world.dispose();
  };

  const end = (r: PlayResult) => {
    stop();
    opts.onEnd(r);
  };

  const setupLevel = (startAt: number) => {
    level = levels[state.level];
    levelStartScore = state.score;
    position = startAt;
    forkIndex = level.forks.findIndex(f => f.atMeters >= startAt);
    if (forkIndex < 0) forkIndex = level.forks.length;
    bossIndex = 0;
    inBoss = false;
    round = null;
    cornDone = level.corn.map(c => c.meters < startAt);
    obstacleDone = level.obstacles.map(o => o.meters < startAt);
    world.hideBoss();
    world.hideFork();
    world.loadLevel(level);
    world.announceFork(level.forks[forkIndex]?.atMeters ?? null);
    world.setPosition(position);
    cornDone.forEach((d, i) => d && world.markDone('corn', i));
    obstacleDone.forEach((d, i) => d && world.markDone('obstacle', i));
    refreshHud();
  };

  // --- giro di presentazione ---------------------------------------------------------------

  const introFrom = Math.min(1, Math.max(0, opts.introFrom ?? 0));
  const introTotalMs = introDurationMs(introFrom, INTRO_MS, INTRO_MIN_MS);
  let introMs = 0;
  const finishIntro = () => {
    if (phase !== 'intro') return;
    gate.close();
    world.setCameraRig(rig);
    hud.flash('VIA!', 700);
    enterRun();
  };
  const startIntro = () => {
    phase = 'intro';
    introMs = 0;
    world.setRunning(false);
    world.setCameraOrbit(introFrom);
    hud.flash('GIANGALLO!', 1800);
    gate.open(finishIntro); // un tocco o un tasto salta il giro
  };

  // --- corsa -----------------------------------------------------------------------------

  const enterRun = () => {
    phase = 'run';
    world.setRunning(true);
    world.setLane(lane);
    const onPress = (c: Choice) => {
      if (c !== lane) {
        lane = c;
        world.setLane(lane);
        jumper.press();
        world.roll(c);
      }
      if (phase === 'run') gate.open(onPress);
    };
    gate.open(onPress);
  };

  /**
   * Loses a life. With `restartLevel` (caught by a fox) the rooster also explodes and the level starts again
   * from the beginning, with the score it had when the level began, so replaying cannot farm points.
   */
  const damage = (restartLevel = false) => {
    if (phase === 'end') return;
    state = loseLife(state);
    hud.setLives(state.lives);
    if (!state.over && !restartLevel) return;
    phase = 'end';
    gate.close();
    world.setRunning(false);
    hud.showForkLabels(false);
    synth.play('boom');
    world.explode(); // Giangallo esplode
    if (state.over) {
      later(() => hud.flash('GAME OVER', 1200), 700);
      later(() => end({ score: state.score, won: false }), 2400);
    } else {
      later(() => {
        state = { ...state, score: levelStartScore };
        world.revive();
        setupLevel(0);
        enterRun();
        hud.flash('RIPROVA!', 700);
      }, 1800);
    }
  };

  const collect = () => {
    level.corn.forEach((c, i) => {
      if (!cornDone[i] && c.lane === lane && Math.abs(position - c.meters) < CORN_RADIUS) {
        cornDone[i] = true;
        world.markDone('corn', i);
        state = addScore(state, 10);
        synth.play('pick');
        hud.setScore(state.score);
      }
    });
    level.obstacles.forEach((o, i) => {
      if (!obstacleDone[i] && o.lane === lane && Math.abs(position - o.meters) < OBSTACLE_RADIUS) {
        obstacleDone[i] = true;
        world.markDone('obstacle', i);
        synth.play('hit');
        hud.flash('AHI!', 400);
        damage();
      }
    });
  };

  // --- bivi e boss -----------------------------------------------------------------------

  const startFork = (fork: Fork) => {
    phase = 'fork';
    world.setRunning(false);
    gate.close();
    world.setLane(null);
    currentForkMs = fork.timeLimitMs;
    round = createForkRound(fork, onForkResolved);
    world.announceFork(position);
    world.showFork(fork.good);
    hud.showForkLabels(true);
    gate.open(c => round?.choose(c));
  };

  const continueBoss = () => {
    if (bossIndex >= level.boss.length) {
      winLevel();
      return;
    }
    startFork(level.boss[bossIndex]);
  };

  function onForkResolved(o: ForkOutcome): void {
    gate.close();
    round = null;
    hud.showForkLabels(false);
    world.hideFork();
    if (o.choice) world.pirouette(o.choice);
    if (o.result === 'good') {
      state = addScore(state, 50);
      synth.play('good');
    } else {
      synth.play('bad');
      damage(true);
    }
    hud.setScore(state.score);
    if (phase === 'end') return;
    if (inBoss) {
      bossIndex = nextBossIndex(bossIndex, o.result);
      continueBoss();
    } else {
      forkIndex += 1;
      world.announceFork(level.forks[forkIndex]?.atMeters ?? null);
      enterRun();
    }
  }

  const startBoss = () => {
    inBoss = true;
    phase = 'fork';
    world.setRunning(false);
    gate.close();
    world.showBoss();
    hud.flash('LA VOLPE!', 900);
    later(continueBoss, 1000);
  };

  const winLevel = () => {
    phase = 'end';
    gate.close();
    world.setRunning(false);
    synth.play('win');
    world.moveBossAway();
    state = nextLevel(addScore(state, 500));
    refreshHud();
    hud.flash('GALLINA SALVA!', 1500);
    later(() => {
      if (state.level >= LEVELS.length) {
        end({ score: state.score, won: true });
      } else {
        setupLevel(0);
        enterRun();
      }
    }, 1800);
  };

  // --- ciclo ------------------------------------------------------------------------------

  const update = (dt: number) => {
    if (phase === 'end') return;
    if (phase === 'intro') {
      introMs += dt;
      if (introMs >= introTotalMs) finishIntro();
      else world.setCameraOrbit(introFrom + (1 - introFrom) * (introMs / introTotalMs));
      return;
    }
    const nextRig = stepRig(rig, cameraKeys.keys(), dt);
    if (nextRig !== rig) {
      rig = nextRig;
      world.setCameraRig(rig);
    }
    jumper.tick(dt);
    world.setJumpHeight(jumper.height);
    if (phase === 'fork') {
      round?.tick(dt);
      if (round) world.setForkProgress(round.remainingMs / currentForkMs);
      return;
    }
    position += level.speedMps * (dt / 1000);
    world.setPosition(position);
    collect();
    if (phase !== 'run') return;
    const next = level.forks[forkIndex];
    if (next && position >= next.atMeters) {
      position = next.atMeters;
      world.setPosition(position);
      startFork(next);
    } else if (!next && position >= level.lengthMeters && !inBoss) {
      startBoss();
    }
  };

  let last = performance.now();
  const frame = (now: number) => {
    if (stopped) return;
    const dt = Math.min(Math.max(now - last, 0), MAX_TICK_MS);
    last = now;
    update(dt);
    world.render(now);
    rafId = requestAnimationFrame(frame);
  };

  setupLevel(opts.startAtMeters ?? 0);
  // il giro a 360° si fa solo all'inizio di una partita nuova
  if ((opts.startAtMeters ?? 0) === 0 && state.level === 0 && !opts.state) startIntro();
  else enterRun();
  rafId = requestAnimationFrame(frame);
  return stop;
}
