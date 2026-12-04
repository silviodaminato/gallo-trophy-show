import { describe, expect, test } from 'vitest';
import { addEntry, formatLeaderboardRow, loadLeaderboard, sanitizeName } from '../src/logic/leaderboard';

function memoryStorage() {
  const mem: Record<string, string> = {};
  return {
    getItem: (k: string) => mem[k] ?? null,
    setItem: (k: string, v: string) => { mem[k] = v; },
  };
}

describe('leaderboard', () => {
  test('storage senza dati restituisce lista vuota', () => {
    expect(loadLeaderboard({ getItem: () => null })).toEqual([]);
  });
  test('storage con dati corrotti restituisce lista vuota', () => {
    expect(loadLeaderboard({ getItem: () => '{non json' })).toEqual([]);
  });
  test('JSON valido ma con forma sbagliata restituisce lista vuota', () => {
    expect(loadLeaderboard({ getItem: () => '{"a":1}' })).toEqual([]);
  });
  test('addEntry ordina e tiene al massimo 10 voci', () => {
    const st = memoryStorage();
    for (let i = 0; i < 12; i++) addEntry({ name: 'A', score: i, date: '2026-12-02' }, st);
    const l = loadLeaderboard(st);
    expect(l).toHaveLength(10);
    expect(l[0].score).toBe(11);
  });
  test('storage che lancia errori in scrittura non rompe il gioco', () => {
    const st = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(() => addEntry({ name: 'A', score: 5, date: '2026-12-02' }, st)).not.toThrow();
  });
  test('storage che lancia errori in lettura non rompe il gioco', () => {
    const st = { getItem: () => { throw new Error('blocked'); } };
    expect(loadLeaderboard(st)).toEqual([]);
  });
});

describe('sanitizeName', () => {
  test('mette in maiuscolo e non taglia i nomi lunghi', () => {
    expect(sanitizeName('giangallo il grande')).toBe('GIANGALLOILGRANDE');
  });
  test('nome vuoto o solo spazi diventa GALLO', () => {
    expect(sanitizeName('   ')).toBe('GALLO');
    expect(sanitizeName('')).toBe('GALLO');
  });
  test('toglie i caratteri strani ma tiene lettere accentate e numeri', () => {
    expect(sanitizeName('<b>Gio</b>9')).toBe('BGIOB9');
    expect(sanitizeName('Pietà')).toBe('PIETÀ');
  });
});

describe('formatLeaderboardRow', () => {
  test('allinea posizione, nome alla larghezza data e punteggio a 5 cifre', () => {
    expect(formatLeaderboardRow(0, { name: 'GALLO', score: 60, date: 'x' }, 8)).toBe('1.  GALLO' + ' '.repeat(8) + '60');
  });
  test('un nome più lungo della larghezza data non viene tagliato', () => {
    expect(formatLeaderboardRow(1, { name: 'GIANGALLOILGRANDE', score: 1950, date: 'x' }, 8)).toBe('2.  GIANGALLOILGRANDE' + ' '.repeat(3) + '1950');
  });
});
