import Phaser from 'phaser';

/** Palette lo-fi calda e un po' sbiadita. */
export const PALETTE = {
  cream: 0xf3e3c3,
  red: 0xc8452f,
  orange: 0xe08a2d,
  yellow: 0xf2c94c,
  brown: 0x7a4a2b,
  dark: 0x2a1c14,
  green: 0x7a9a4a,
  grey: 0x8a8379,
};

type G = Phaser.GameObjects.Graphics;

function grain(g: G, w: number, h: number, count: number, rng: Phaser.Math.RandomDataGenerator): void {
  for (let i = 0; i < count; i++) {
    g.fillStyle(rng.pick([0x000000, 0xffffff]), 0.05);
    g.fillRect(rng.between(0, w - 1), rng.between(0, h - 1), 2, 2);
  }
}

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  grain(g, w, h, Math.floor((w * h) / 90), new Phaser.Math.RandomDataGenerator([key]));
  g.generateTexture(key, w, h);
  g.destroy();
}

/** Crea le texture del gioco: Giangallo, volpe, gallina, chicchi, uova, ostacolo, terreno. */
export function createTextures(scene: Phaser.Scene): void {
  make(scene, 'rooster', 96, 96, g => {
    g.fillStyle(PALETTE.red, 1).fillEllipse(30, 40, 30, 46); // coda
    g.fillStyle(PALETTE.orange, 1).fillEllipse(34, 38, 26, 40);
    g.fillStyle(PALETTE.brown, 1).fillEllipse(52, 58, 52, 40); // corpo
    g.fillStyle(PALETTE.cream, 1).fillEllipse(52, 62, 38, 26);
    g.fillStyle(PALETTE.brown, 1).fillCircle(70, 32, 15); // testa
    g.fillStyle(PALETTE.red, 1).fillCircle(66, 17, 6).fillCircle(73, 16, 7).fillCircle(80, 19, 5); // cresta
    g.fillStyle(PALETTE.yellow, 1).fillTriangle(82, 30, 96, 36, 82, 42); // becco
    g.fillStyle(PALETTE.red, 1).fillEllipse(80, 46, 8, 12); // bargigli
    g.fillStyle(PALETTE.dark, 1).fillCircle(74, 29, 2.5);
    g.fillStyle(PALETTE.orange, 1).fillRect(46, 74, 4, 18).fillRect(60, 74, 4, 18);
    g.fillRect(42, 88, 12, 4).fillRect(56, 88, 12, 4);
  });
  make(scene, 'hen', 80, 80, g => {
    g.fillStyle(PALETTE.brown, 1).fillEllipse(40, 48, 52, 38);
    g.fillStyle(PALETTE.cream, 1).fillEllipse(40, 52, 36, 22);
    g.fillStyle(PALETTE.brown, 1).fillCircle(58, 28, 13);
    g.fillStyle(PALETTE.red, 1).fillCircle(56, 16, 5).fillCircle(62, 15, 5);
    g.fillStyle(PALETTE.yellow, 1).fillTriangle(68, 26, 80, 31, 68, 36);
    g.fillStyle(PALETTE.dark, 1).fillCircle(61, 25, 2.2);
    g.fillStyle(PALETTE.orange, 1).fillRect(32, 64, 4, 14).fillRect(46, 64, 4, 14);
  });
  make(scene, 'fox', 128, 96, g => {
    g.fillStyle(PALETTE.orange, 1).fillEllipse(58, 60, 76, 40); // corpo
    g.fillStyle(PALETTE.orange, 1).fillEllipse(20, 50, 50, 22); // coda
    g.fillStyle(PALETTE.cream, 1).fillEllipse(8, 52, 18, 14);
    g.fillStyle(PALETTE.orange, 1).fillCircle(98, 40, 17); // testa
    g.fillStyle(PALETTE.orange, 1).fillTriangle(86, 28, 90, 6, 100, 26).fillTriangle(100, 26, 108, 6, 112, 28);
    g.fillStyle(PALETTE.cream, 1).fillTriangle(88, 46, 118, 52, 100, 58);
    g.fillStyle(PALETTE.dark, 1).fillCircle(106, 36, 2.5).fillCircle(118, 50, 3);
    g.fillStyle(PALETTE.dark, 1).fillRect(40, 74, 6, 18).fillRect(70, 74, 6, 18);
  });
  make(scene, 'corn', 32, 32, g => {
    g.fillStyle(PALETTE.yellow, 1).fillEllipse(16, 16, 18, 26);
    g.fillStyle(0xffe58a, 1).fillEllipse(13, 12, 7, 12);
    g.fillStyle(PALETTE.orange, 0.6).fillEllipse(18, 22, 8, 8);
  });
  make(scene, 'egg', 40, 48, g => {
    g.fillStyle(PALETTE.cream, 1).fillEllipse(20, 26, 28, 36);
    g.lineStyle(3, PALETTE.brown, 1).strokeEllipse(20, 26, 28, 36);
    g.fillStyle(0xffffff, 0.6).fillEllipse(14, 18, 8, 12);
  });
  make(scene, 'egg-broken', 40, 48, g => {
    g.fillStyle(PALETTE.cream, 0.5).fillEllipse(20, 34, 30, 16);
    g.lineStyle(2, PALETTE.brown, 0.5).strokeEllipse(20, 34, 30, 16);
    g.fillStyle(PALETTE.yellow, 0.7).fillCircle(20, 32, 6);
  });
  make(scene, 'obstacle', 64, 64, g => {
    g.fillStyle(PALETTE.grey, 1).fillEllipse(32, 42, 56, 40);
    g.fillStyle(0xb5aea0, 1).fillEllipse(24, 34, 22, 14);
    g.fillStyle(PALETTE.dark, 0.35).fillEllipse(34, 58, 52, 8);
  });
  make(scene, 'ground', 128, 128, g => {
    g.fillStyle(PALETTE.green, 1).fillRect(0, 0, 128, 128);
    g.fillStyle(0x86a653, 1).fillEllipse(30, 30, 50, 24).fillEllipse(96, 90, 60, 28);
    g.fillStyle(0x6b8a3e, 1).fillEllipse(90, 28, 36, 14).fillEllipse(30, 100, 40, 16);
  });
}
