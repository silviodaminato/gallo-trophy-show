export type Obstacle = 'rock' | 'pumpkin' | 'snowman';
export type Scenery = 'pine' | 'cactus' | 'spike';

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
  /** Three shades used for tree crowns, bushes and grass blades (or cactus bodies). */
  foliage: [number, number, number];
  /** What stands along the road. */
  scenery: Scenery;
  obstacle: Obstacle;
  /** Colors of the leaves or snowflakes drifting down in front of the camera, `null` for none. */
  falling: number[] | null;
  /** Moon and stars in the sky. */
  moon: boolean;
  /** Glowing lanterns along both sides of the road. */
  lanterns: boolean;
  /** The falling particles rise instead (embers). */
  rising: boolean;
  /** Lava rivers beside the road, a smoking volcano on the horizon and a pulsing light. */
  volcano: boolean;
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
  scenery: 'pine',
  obstacle: 'rock',
  falling: null,
  moon: false,
  lanterns: false,
  rising: false,
  volcano: false,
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
  scenery: 'pine',
  obstacle: 'pumpkin',
  falling: [0xd9541e, 0xe8892b, 0xf2b43a],
  moon: false,
  lanterns: false,
  rising: false,
  volcano: false,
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
  scenery: 'pine',
  obstacle: 'rock',
  falling: null,
  moon: true,
  lanterns: true,
  rising: false,
  volcano: false,
};

const WINTER: Theme = {
  sky: 0xb7c9d9,
  fogNear: 25,
  fogFar: 100,
  hemiSky: 0xe8f1ff,
  hemiGround: 0x9fb0c0,
  hemiIntensity: 1.2,
  sunColor: 0xf2f6ff,
  sunIntensity: 0.9,
  ground: { base: '#e6edf2', spots: ['#d6e0e8', '#f4f8fb', '#c8d4de'] },
  foliage: [0x35604a, 0xdce8ee, 0xeef4f7],
  scenery: 'pine',
  obstacle: 'snowman',
  falling: [0xffffff, 0xf0f6ff, 0xdbe8f5],
  moon: false,
  lanterns: false,
  rising: false,
  volcano: false,
};

const DESERT: Theme = {
  sky: 0xf3dfa8,
  fogNear: 40,
  fogFar: 135,
  hemiSky: 0xfff0c8,
  hemiGround: 0xb98c4c,
  hemiIntensity: 1.1,
  sunColor: 0xfff2cf,
  sunIntensity: 1.3,
  ground: { base: '#d8b070', spots: ['#c99f5c', '#e4c488', '#b98c4c'] },
  foliage: [0x4b7a3a, 0x5a8a44, 0x6a9a4e],
  scenery: 'cactus',
  obstacle: 'rock',
  falling: null,
  moon: false,
  lanterns: false,
  rising: false,
  volcano: false,
};

const VOLCANO: Theme = {
  sky: 0x4a1a12,
  fogNear: 25,
  fogFar: 110,
  hemiSky: 0xff8a50,
  hemiGround: 0x2a1008,
  hemiIntensity: 0.95,
  sunColor: 0xff6a30,
  sunIntensity: 0.9,
  ground: { base: '#241816', spots: ['#1c1210', '#33211a', '#4a2a1c'] },
  foliage: [0x1a1414, 0x2a1c1a, 0x3a2622],
  scenery: 'spike',
  obstacle: 'rock',
  falling: [0xff7a1a, 0xffb040, 0xff4a10],
  moon: false,
  lanterns: false,
  rising: true,
  volcano: true,
};

/** One theme per level, in level order. */
export const THEMES: Theme[] = [MEADOW, AUTUMN_SUNSET, MOONLIT_NIGHT, WINTER, DESERT, VOLCANO];

/** Theme for a level id (1-based); ids outside the list use the nearest theme. */
export function themeFor(levelId: number): Theme {
  return THEMES[Math.min(Math.max(levelId, 1), THEMES.length) - 1];
}
