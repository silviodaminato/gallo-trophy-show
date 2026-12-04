export type GameState = {
  lives: number;
  score: number;
  level: number;
  over: boolean;
};

export function createGameState(): GameState {
  return { lives: 3, score: 0, level: 0, over: false };
}

export function addScore(s: GameState, points: number): GameState {
  return { ...s, score: s.score + points };
}

export function loseLife(s: GameState): GameState {
  const lives = Math.max(0, s.lives - 1);
  return { ...s, lives, over: lives === 0 };
}

export function nextLevel(s: GameState): GameState {
  return { ...s, level: s.level + 1 };
}
