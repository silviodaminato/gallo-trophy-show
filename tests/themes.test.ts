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

  test('gli accessori sono quelli previsti: zucche e foglie al livello 2, luna e lanterne al 3', () => {
    expect(themeFor(1)).toMatchObject({ obstacle: 'rock', leaves: false, moon: false, lanterns: false });
    expect(themeFor(2)).toMatchObject({ obstacle: 'pumpkin', leaves: true, moon: false, lanterns: false });
    expect(themeFor(3)).toMatchObject({ obstacle: 'rock', leaves: false, moon: true, lanterns: true });
  });
});
