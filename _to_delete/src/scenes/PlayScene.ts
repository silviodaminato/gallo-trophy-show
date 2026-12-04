import Phaser from 'phaser';
import { createTextures, PALETTE } from '../art/textures';
import { createSynth, type Synth } from '../audio/synth';
import { bindInputs, createChoiceGate, type ChoiceGate } from '../input/controls';
import { addScore, createGameState, loseLife, nextLevel, type GameState } from '../logic/gameState';
import { LEVELS, RUN_SPEED_MPS, type Fork } from '../logic/levels';
import {
  MAX_TICK_MS,
  createForkRound,
  createJumper,
  nextBossIndex,
  type ForkOutcome,
  type ForkRound,
  type Jumper,
} from '../logic/runEngine';

export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

const ROOSTER_X = 240;
const GROUND_Y = 440;
const PX_PER_METER = 24;
const JUMP_PX = 110;
const FONT = 'Georgia, "Times New Roman", serif';

type Phase = 'run' | 'fork' | 'end';
type Item = { sprite: Phaser.GameObjects.Image; meters: number; done: boolean };

export class PlayScene extends Phaser.Scene {
  private state!: GameState;
  private synth!: Synth;
  private gate!: ChoiceGate;
  private jumper!: Jumper;
  private phase: Phase = 'run';
  private position = 0;
  private forkIndex = 0;
  private bossIndex = 0;
  private inBoss = false;
  private round: ForkRound | null = null;

  private ground!: Phaser.GameObjects.TileSprite;
  private rooster!: Phaser.GameObjects.Image;
  private fox: Phaser.GameObjects.Image | null = null;
  private hen: Phaser.GameObjects.Image | null = null;
  private obstacles: Item[] = [];
  private corn: Item[] = [];
  private eggs: Phaser.GameObjects.Image[] = [];
  private scoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private forkUi: Phaser.GameObjects.GameObject[] = [];
  private timerBar!: Phaser.GameObjects.Graphics;

  constructor() {
    super('play');
  }

  init(data: { state?: GameState }): void {
    this.state = data.state ?? createGameState();
    this.phase = 'run';
    this.position = 0;
    this.forkIndex = 0;
    this.bossIndex = 0;
    this.inBoss = false;
    this.round = null;
    this.obstacles = [];
    this.corn = [];
    this.eggs = [];
    this.forkUi = [];
    this.fox = null;
    this.hen = null;
  }

  create(): void {
    if (this.state.level >= LEVELS.length) {
      this.scene.start('gameover', { score: this.state.score, won: true });
      return;
    }
    const level = LEVELS[this.state.level];
    createTextures(this);
    this.synth = (this.registry.get('synth') as Synth | undefined) ?? createSynth();
    this.registry.set('synth', this.synth);
    this.gate = createChoiceGate();
    this.jumper = createJumper();

    this.cameras.main.setBackgroundColor('#ecd9aa');
    this.add.rectangle(0, 0, GAME_WIDTH, GROUND_Y - 40, 0xf1e0b4).setOrigin(0, 0);
    this.add.ellipse(160, 300, 460, 200, 0xd9c28c).setAlpha(0.7);
    this.add.ellipse(700, 330, 560, 220, 0xcfb87f).setAlpha(0.7);
    this.ground = this.add.tileSprite(0, GROUND_Y - 40, GAME_WIDTH, GAME_HEIGHT - GROUND_Y + 40, 'ground').setOrigin(0, 0);

    for (const m of level.corn) {
      this.corn.push({ sprite: this.add.image(0, GROUND_Y - 70, 'corn'), meters: m, done: false });
    }
    for (const m of level.obstacles) {
      this.obstacles.push({ sprite: this.add.image(0, GROUND_Y + 4, 'obstacle').setOrigin(0.5, 1), meters: m, done: false });
    }
    this.rooster = this.add.image(ROOSTER_X, GROUND_Y, 'rooster').setOrigin(0.5, 1).setScale(1.3);

    this.drawFrame();
    this.timerBar = this.add.graphics().setDepth(900);
    this.banner = this.add
      .text(GAME_WIDTH / 2, 150, '', { fontFamily: FONT, fontSize: '44px', color: '#2a1c14', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(900);

    bindInputs(this, this.gate);
    this.input.once('pointerdown', () => this.synth.unlock());
    this.input.keyboard?.once('keydown', () => this.synth.unlock());
    this.events.once('shutdown', () => this.gate.close());

    this.refreshHud();
    this.enterRun();
  }

  update(_time: number, delta: number): void {
    if (this.phase === 'end') return;
    const dt = Math.min(delta, MAX_TICK_MS);
    this.jumper.tick(dt);
    this.rooster.y = GROUND_Y - this.jumper.height * JUMP_PX;

    if (this.phase === 'fork') {
      this.round?.tick(dt);
      this.drawTimer();
      this.layoutItems();
      return;
    }

    this.position += RUN_SPEED_MPS * (dt / 1000);
    this.ground.tilePositionX = this.position * PX_PER_METER;
    this.collect();
    this.layoutItems();

    const level = LEVELS[this.state.level];
    const next = level.forks[this.forkIndex];
    if (next && this.position >= next.atMeters) {
      this.position = next.atMeters;
      this.startFork(next);
    } else if (!next && this.position >= level.lengthMeters && !this.inBoss) {
      this.startBoss();
    }
  }

  // --- corsa -------------------------------------------------------------------------------

  private enterRun(): void {
    this.phase = 'run';
    const onPress = () => {
      this.jumper.press();
      if (this.phase === 'run') this.gate.open(onPress);
    };
    this.gate.open(onPress);
  }

  private layoutItems(): void {
    for (const it of [...this.obstacles, ...this.corn]) {
      it.sprite.x = ROOSTER_X + (it.meters - this.position) * PX_PER_METER;
      it.sprite.setVisible(!it.done && it.sprite.x > -60 && it.sprite.x < GAME_WIDTH + 60);
    }
  }

  private collect(): void {
    for (const c of this.corn) {
      if (!c.done && Math.abs(this.position - c.meters) < 0.8) {
        c.done = true;
        this.state = addScore(this.state, 10);
        this.synth.play('pick');
        this.refreshHud();
      }
    }
    for (const o of this.obstacles) {
      if (!o.done && Math.abs(this.position - o.meters) < 0.6 && !this.jumper.airborne) {
        o.done = true;
        this.cameras.main.shake(150, 0.01);
        this.synth.play('hit');
        this.damage();
      }
    }
  }

  // --- bivi --------------------------------------------------------------------------------

  private startFork(fork: Fork): void {
    this.phase = 'fork';
    this.gate.close();
    this.round = createForkRound(fork, o => this.onForkResolved(o));
    const left = this.add
      .text(180, 250, '◄ SINISTRA', { fontFamily: FONT, fontSize: '36px', color: '#7a4a2b', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(900);
    const right = this.add
      .text(GAME_WIDTH - 180, 250, 'DESTRA ►', { fontFamily: FONT, fontSize: '36px', color: '#7a4a2b', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(900);
    this.forkUi = [left, right];
    this.gate.open(c => this.round?.choose(c));
  }

  private onForkResolved(o: ForkOutcome): void {
    this.gate.close();
    this.round = null;
    this.timerBar.clear();
    this.forkUi.forEach(g => g.destroy());
    this.forkUi = [];

    if (o.result === 'good') {
      this.state = addScore(this.state, 50);
      this.synth.play('good');
      this.flash('GIUSTA!');
    } else {
      this.synth.play('bad');
      this.flash(o.timedOut ? 'TEMPO!' : 'SBAGLIATA!');
      this.damage();
    }
    this.refreshHud();
    if (this.phase === 'end') return;

    if (this.inBoss) {
      this.bossIndex = nextBossIndex(this.bossIndex, o.result);
      this.continueBoss();
    } else {
      this.forkIndex += 1;
      this.enterRun();
    }
  }

  private drawTimer(): void {
    const fork = this.round;
    if (!fork) return;
    const total = this.currentForkTime();
    const ratio = Phaser.Math.Clamp(fork.remainingMs / total, 0, 1);
    this.timerBar.clear();
    this.timerBar.fillStyle(PALETTE.dark, 0.35).fillRect(280, 70, 400, 14);
    this.timerBar.fillStyle(ratio > 0.3 ? PALETTE.green : PALETTE.red, 1).fillRect(280, 70, 400 * ratio, 14);
  }

  private currentForkTime(): number {
    const level = LEVELS[this.state.level];
    return (this.inBoss ? level.boss[Math.min(this.bossIndex, 2)] : level.forks[Math.min(this.forkIndex, level.forks.length - 1)])
      .timeLimitMs;
  }

  // --- boss --------------------------------------------------------------------------------

  private startBoss(): void {
    this.inBoss = true;
    this.phase = 'fork';
    this.gate.close();
    this.hen = this.add.image(GAME_WIDTH - 90, GROUND_Y, 'hen').setOrigin(0.5, 1).setScale(1.1);
    this.fox = this.add.image(GAME_WIDTH + 140, GROUND_Y, 'fox').setOrigin(0.5, 1).setScale(1.2);
    this.flash('LA VOLPE!');
    this.tweens.add({
      targets: this.fox,
      x: GAME_WIDTH - 260,
      duration: 800,
      onComplete: () => this.continueBoss(),
    });
  }

  private continueBoss(): void {
    if (this.bossIndex >= 3) {
      this.winLevel();
      return;
    }
    this.startFork(LEVELS[this.state.level].boss[this.bossIndex]);
  }

  private winLevel(): void {
    this.phase = 'end';
    this.gate.close();
    this.synth.play('win');
    this.state = nextLevel(addScore(this.state, 500));
    this.refreshHud();
    this.flash('GALLINA SALVA!', 1600);
    if (this.fox) this.tweens.add({ targets: this.fox, x: -200, duration: 900 });
    this.time.delayedCall(1800, () => this.scene.restart({ state: this.state }));
  }

  // --- vite, HUD e fine partita ------------------------------------------------------------

  private damage(): void {
    if (this.phase === 'end') return;
    this.state = loseLife(this.state);
    this.refreshHud();
    if (this.state.over) {
      this.phase = 'end';
      this.gate.close();
      this.timerBar.clear();
      this.forkUi.forEach(g => g.destroy());
      this.flash('GAME OVER', 1200);
      this.time.delayedCall(1300, () => this.scene.start('gameover', { score: this.state.score, won: false }));
    }
  }

  private refreshHud(): void {
    this.scoreText.setText(`PUNTI ${this.state.score}`);
    this.levelText.setText(`LIVELLO ${Math.min(this.state.level + 1, LEVELS.length)}`);
    this.eggs.forEach((e, i) => e.setTexture(i < this.state.lives ? 'egg' : 'egg-broken'));
  }

  private flash(text: string, ms = 700): void {
    this.banner.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.banner, alpha: 0, delay: ms, duration: 300 });
  }

  private drawFrame(): void {
    const g = this.add.graphics().setDepth(800);
    g.lineStyle(14, PALETTE.dark, 1).strokeRoundedRect(7, 7, GAME_WIDTH - 14, GAME_HEIGHT - 14, 28);
    g.lineStyle(3, PALETTE.cream, 0.8).strokeRoundedRect(18, 18, GAME_WIDTH - 36, GAME_HEIGHT - 36, 20);
    const small = { fontFamily: FONT, fontSize: '22px', color: '#2a1c14', fontStyle: 'bold' };
    this.add.text(36, 28, 'GALLO TROPHY SHOW', small).setDepth(850);
    this.levelText = this.add.text(36, 56, '', { ...small, fontSize: '18px' }).setDepth(850);
    this.scoreText = this.add.text(GAME_WIDTH - 36, 28, '', small).setOrigin(1, 0).setDepth(850);
    for (let i = 0; i < 3; i++) {
      this.eggs.push(this.add.image(GAME_WIDTH - 60 - i * 44, 78, 'egg').setScale(0.7).setDepth(850));
    }
  }
}
