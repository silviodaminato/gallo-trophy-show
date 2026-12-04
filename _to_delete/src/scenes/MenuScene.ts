import Phaser from 'phaser';
import { createTextures, PALETTE } from '../art/textures';
import { createSynth, type Synth } from '../audio/synth';
import { loadLeaderboard } from '../logic/leaderboard';
import { GAME_HEIGHT, GAME_WIDTH } from './PlayScene';

const FONT = 'Georgia, "Times New Roman", serif';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    createTextures(this);
    const synth = (this.registry.get('synth') as Synth | undefined) ?? createSynth();
    this.registry.set('synth', synth);

    this.cameras.main.setBackgroundColor('#ecd9aa');
    this.add.ellipse(200, 380, 520, 220, 0xd9c28c).setAlpha(0.7);
    this.add.ellipse(780, 400, 620, 240, 0xcfb87f).setAlpha(0.7);
    this.add.tileSprite(0, 440, GAME_WIDTH, GAME_HEIGHT - 440, 'ground').setOrigin(0, 0);
    const g = this.add.graphics();
    g.lineStyle(14, PALETTE.dark, 1).strokeRoundedRect(7, 7, GAME_WIDTH - 14, GAME_HEIGHT - 14, 28);
    g.lineStyle(3, PALETTE.cream, 0.8).strokeRoundedRect(18, 18, GAME_WIDTH - 36, GAME_HEIGHT - 36, 20);

    this.add
      .text(GAME_WIDTH / 2, 110, 'GALLO TROPHY SHOW', { fontFamily: FONT, fontSize: '66px', color: '#2a1c14', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 175, 'con Giangallo', { fontFamily: FONT, fontSize: '30px', color: '#7a4a2b', fontStyle: 'italic' })
      .setOrigin(0.5);

    const rooster = this.add.image(GAME_WIDTH / 2, 440, 'rooster').setOrigin(0.5, 1).setScale(1.4);
    this.tweens.add({ targets: rooster, y: 428, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const best = loadLeaderboard()[0];
    if (best) {
      this.add
        .text(GAME_WIDTH / 2, 218, `RECORD  ${best.name}  ${best.score}`, { fontFamily: FONT, fontSize: '24px', color: '#2a1c14' })
        .setOrigin(0.5);
    }

    const prompt = this.add
      .text(GAME_WIDTH / 2, 262, 'Tocca lo schermo o premi un tasto per giocare', {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#c8452f',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    const start = () => {
      synth.unlock();
      this.scene.start('play');
    };
    this.input.once('pointerdown', start);
    this.input.keyboard?.once('keydown', start);
  }
}
