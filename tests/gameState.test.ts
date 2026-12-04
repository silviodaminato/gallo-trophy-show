import { describe, expect, test } from 'vitest';
import { addScore, createGameState, loseLife, nextLevel } from '../src/logic/gameState';

describe('gameState', () => {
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
  test('addScore somma i punti e nextLevel avanza di uno', () => {
    const s = nextLevel(addScore(createGameState(), 25));
    expect(s.score).toBe(25);
    expect(s.level).toBe(1);
  });
});
