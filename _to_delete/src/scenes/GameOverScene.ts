import Phaser from 'phaser';
import { createTextures, PALETTE } from '../art/textures';
import {
  DEFAULT_NAME,
  MAX_NAME_LENGTH,
  addEntry,
  sanitizeName,
  type Entry,
} from '../logic/leaderboard';
import { GAME_HEIGHT, GAME_WIDTH } from './PlayScene';

const FONT = 'Georgia, "Times New Roman", serif';

export class GameOverScene extends Phaser.Scene {
  private score = 0;
  private won = false;
  private saved = false;
  private nameInput: Phaser.GameObjects.DOMElement | null = null;
  private extras: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('gameover');
  }

  init(data: { score?: number; won?: boolean }): void {
    this.score = data.score ?? 0;
    this.won = data.won ?? false;
    this.saved = false;
    this.nameInput = null;
    this.extras = [];
  }

  create(): void {
    createTextures(this);
    this.cameras.main.setBackgroundColor('#ecd9aa');
    const g = this.add.graphics();
    g.lineStyle(14, PALETTE.dark, 1).strokeRoundedRect(7, 7, GAME_WIDTH - 14, GAME_HEIGHT - 14, 28);
    g.lineStyle(3, PALETTE.cream, 0.8).strokeRoundedRect(18, 18, GAME_WIDTH - 36, GAME_HEIGHT - 36, 20);

    this.add
      .text(GAME_WIDTH / 2, 80, this.won ? 'GIANGALLO HA VINTO!' : 'GAME OVER', {
        fontFamily: FONT,
        fontSize: '56px',
        color: '#2a1c14',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 145, `PUNTI ${this.score}`, { fontFamily: FONT, fontSize: '36px', color: '#c8452f', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 215, 'Il tuo nome per la classifica:', { fontFamily: FONT, fontSize: '24px', color: '#2a1c14' })
      .setOrigin(0.5);

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = MAX_NAME_LENGTH;
    input.value = DEFAULT_NAME;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Il tuo nome');
    Object.assign(input.style, {
      width: '240px',
      font: 'bold 30px Georgia, serif',
      textAlign: 'center',
      textTransform: 'uppercase',
      padding: '6px',
      border: '3px solid #2a1c14',
      borderRadius: '10px',
      background: '#f3e3c3',
      color: '#2a1c14',
    });
    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') this.save();
    });
    this.nameInput = this.add.dom(GAME_WIDTH / 2, 275, input);
    input.focus();
    input.select();

    const button = this.add
      .text(GAME_WIDTH / 2, 345, ' SALVA ', {
        fontFamily: FONT,
        fontSize: '30px',
        color: '#f3e3c3',
        backgroundColor: '#7a4a2b',
        fontStyle: 'bold',
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    button.on('pointerdown', () => this.save());
    this.extras.push(button);
  }

  private save(): void {
    if (this.saved || !this.nameInput) return;
    this.saved = true;
    const input = this.nameInput.node as HTMLInputElement;
    const name = sanitizeName(input.value);
    const entry: Entry = { name, score: this.score, date: new Date().toISOString() };
    const list = addEntry(entry);

    this.nameInput.destroy();
    this.nameInput = null;
    this.children.list
      .filter(o => o instanceof Phaser.GameObjects.Text && (o as Phaser.GameObjects.Text).text.startsWith('Il tuo nome'))
      .forEach(o => o.destroy());
    this.extras.forEach(o => o.destroy());
    this.extras = [];

    const mine = list.findIndex(e => e.date === entry.date && e.name === entry.name && e.score === entry.score);
    this.add
      .text(GAME_WIDTH / 2, 205, 'CLASSIFICA', { fontFamily: FONT, fontSize: '28px', color: '#2a1c14', fontStyle: 'bold' })
      .setOrigin(0.5);
    list.slice(0, 5).forEach((e, i) => {
      this.add
        .text(GAME_WIDTH / 2, 245 + i * 30, `${i + 1}.  ${e.name.padEnd(MAX_NAME_LENGTH, ' ')}  ${String(e.score).padStart(5, ' ')}`, {
          fontFamily: 'monospace',
          fontSize: '24px',
          color: i === mine ? '#c8452f' : '#2a1c14',
          fontStyle: i === mine ? 'bold' : 'normal',
        })
        .setOrigin(0.5);
    });

    const again = this.add
      .text(GAME_WIDTH / 2, 440, ' RIGIOCA ', {
        fontFamily: FONT,
        fontSize: '32px',
        color: '#f3e3c3',
        backgroundColor: '#c8452f',
        fontStyle: 'bold',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const replay = () => this.scene.start('play');
    this.time.delayedCall(400, () => {
      again.on('pointerdown', replay);
      this.input.keyboard?.once('keydown-ENTER', replay);
      this.input.keyboard?.once('keydown-SPACE', replay);
    });
  }
}
