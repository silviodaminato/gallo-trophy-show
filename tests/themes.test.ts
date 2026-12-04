import { describe, expect, test } from 'vitest';
import { LEVELS } from '../src/logic/levels';
import { THEMES, themeFor } from '../src/render/themes';

describe('themes', () => {
  test('c\'è un tema per ogni livello', () => expect(THEMES).toHaveLength(LEVELS.length));

  test('themeFor usa i livelli da 1 e limita gli id fuori intervallo', () => {
    expect(themeFor(1)).toBe(THEMES[0]);
    expect(themeFor(3)).toBe(THEMES[2]);
    expect(themeFor(0)).toBe(THEMES[0]);
    expect(themeFor(99)).toBe(THEMES[THEMES.length - 1]);
  });

  test('ogni livello ha un aspetto diverso dagli altri', () => {
    expect(new Set(THEMES.map(t => t.sky)).size).toBe(THEMES.length);
  });

  test('gli accessori sono quelli previsti per ogni livello', () => {
    expect(themeFor(1)).toMatchObject({ scenery: 'pine', obstacle: 'rock', falling: null, moon: false, lanterns: false });
    expect(themeFor(2)).toMatchObject({ obstacle: 'pumpkin', moon: false, lanterns: false });
    expect(themeFor(2).falling).not.toBeNull();
    expect(themeFor(3)).toMatchObject({ obstacle: 'rock', falling: null, moon: true, lanterns: true });
    expect(themeFor(4)).toMatchObject({ scenery: 'pine', obstacle: 'snowman', moon: false, lanterns: false });
    expect(themeFor(4).falling).not.toBeNull();
    expect(themeFor(5)).toMatchObject({ scenery: 'cactus', obstacle: 'rock', falling: null, moon: false, lanterns: false });
    expect(themeFor(6)).toMatchObject({ scenery: 'spike', obstacle: 'rock', rising: true, volcano: true, moon: false });
    expect(THEMES.filter(t => t.volcano)).toHaveLength(1);
  });
});
