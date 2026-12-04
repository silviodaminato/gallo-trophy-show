export type Entry = { name: string; score: number; date: string };

const KEY = 'gallo-trophy-show-leaderboard';
const MAX_ENTRIES = 10;

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): WriteStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function isEntry(e: unknown): e is Entry {
  if (typeof e !== 'object' || e === null) return false;
  const o = e as Record<string, unknown>;
  return typeof o.name === 'string' && typeof o.score === 'number' && typeof o.date === 'string';
}

export function loadLeaderboard(storage: ReadStorage | undefined = defaultStorage()): Entry[] {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export function addEntry(entry: Entry, storage: WriteStorage | undefined = defaultStorage()): Entry[] {
  const list = [...loadLeaderboard(storage), entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_ENTRIES);
  try {
    storage?.setItem(KEY, JSON.stringify(list));
  } catch {
    // quota piena o storage bloccato: il gioco continua senza salvare
  }
  return list;
}

export const DEFAULT_NAME = 'GALLO';
export const MAX_NAME_LENGTH = 8;

/** Nome per la classifica: maiuscolo, solo lettere e numeri, massimo 8 caratteri, GALLO se vuoto. */
export function sanitizeName(raw: string): string {
  const clean = Array.from(raw.toUpperCase())
    .filter(ch => /[\p{L}\p{N}]/u.test(ch))
    .slice(0, MAX_NAME_LENGTH)
    .join('');
  return clean || DEFAULT_NAME;
}

/** Riga di classifica allineata per un carattere a larghezza fissa: "1.  GALLO         60". */
export function formatLeaderboardRow(index: number, e: Entry): string {
  return `${index + 1}.  ${e.name.padEnd(MAX_NAME_LENGTH, ' ')}  ${String(e.score).padStart(5, ' ')}`;
}
