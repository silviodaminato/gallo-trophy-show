export type Obstacle = 'rock' | 'pumpkin';

/** Look of one level: colors plus the optional accessories that are switched on for it. */
export type Theme = {
  sky: number;
  fogNear: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  ground: { base: string; spots: string[] };
  /** Three shades used for tree crowns, bushes and grass blades. */
  foliage: [number, number, number];
  obstacle: Obstacle;
  /** Autumn leaves drifting down in front of the camera. */
  leaves: boolean;
  /** Moon and stars in the sky. */
  moon: boolean;
  /** Glowing lanterns along both sides of the road. */
  lanterns: boolean;
};

const MEADOW: Theme = {
  sky: 0x5f96c1,
  fogNear: 35,
  fogFar: 115,
  hemiSky: 0xfff3d6,
  hemiGround: 0x6b8a3e,
  hemiIntensity: 1.15,
  sunColor: 0xffffff,
  sunIntensity: 1.1,
  ground: { base: '#7a9a4a', spots: ['#6b8c3e', '#8aab55', '#5f8035'] },
  foliage: [0x4f7a32, 0x5e8a3a, 0x6c9a44],
  obstacle: 'rock',
  leaves: false,
  moon: false,
  lanterns: false,
};

const AUTUMN_SUNSET: Theme = {
  sky: 0xf0a05a,
  fogNear: 30,
  fogFar: 105,
  hemiSky: 0xffd9a0,
  hemiGround: 0x8a6a30,
  hemiIntensity: 1.05,
  sunColor: 0xffb070,
  sunIntensity: 1.2,
  ground: { base: '#b08a3c', spots: ['#9c7a30', '#c9a24f', '#8a6a28'] },
  foliage: [0xd9541e, 0xe8892b, 0xf2b43a],
  obstacle: 'pumpkin',
  leaves: true,
  moon: false,
  lanterns: false,
};

const MOONLIT_NIGHT: Theme = {
  sky: 0x241c4a,
  fogNear: 25,
  fogFar: 95,
  hemiSky: 0x6f7fc8,
  hemiGround: 0x1c2a3a,
  hemiIntensity: 0.85,
  sunColor: 0x9fb4ff,
  sunIntensity: 0.75,
  ground: { base: '#2c4630', spots: ['#25402a', '#35563a', '#1f3524'] },
  foliage: [0x1d3a2a, 0x24462f, 0x2c5236],
  obstacle: 'rock',
  leaves: false,
  moon: true,
  lanterns: true,
};

/** One theme per level, in level order. */
export const THEMES: Theme[] = [MEADOW, AUTUMN_SUNSET, MOONLIT_NIGHT];

/** Theme for a level id (1-based); ids outside the list use the nearest theme. */
export function themeFor(levelId: number): Theme {
  return THEMES[Math.min(Math.max(levelId, 1), THEMES.length) - 1];
}
