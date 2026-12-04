import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
  name: string; short_name: string; start_url: string; scope: string; display: string;
  background_color: string; theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
};

/** Larghezza e altezza di un PNG, lette dall'intestazione. */
function pngSize(path: string): [number, number] {
  const b = readFileSync(path);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

describe('PWA: manifest', () => {
  test('si apre a schermo intero, come un\'app, con nome e colori', () => {
    expect(manifest.name).toBe('Gallo Trophy Show');
    expect(manifest.short_name.length).toBeGreaterThan(0);
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(['standalone', 'fullscreen']).toContain(manifest.display);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  });
  test('parte dalla pagina del gioco con percorsi relativi (funziona in qualunque cartella)', () => {
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
  });
  test('le icone esistono e hanno le dimensioni dichiarate, con 192, 512 e una "maskable"', () => {
    for (const icon of manifest.icons) {
      const file = `public/${icon.src.replace(/^\.\//, '')}`;
      expect(existsSync(file), file).toBe(true);
      const [w, h] = icon.sizes.split('x').map(Number);
      expect(pngSize(file)).toEqual([w, h]);
    }
    const sizes = manifest.icons.map(i => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some(i => i.purpose?.includes('maskable'))).toBe(true);
  });
  test('l\'icona per la schermata Home di iPhone esiste (180x180)', () => {
    expect(pngSize('public/icons/apple-touch-icon.png')).toEqual([180, 180]);
  });
});

describe('PWA: pagina e service worker', () => {
  const html = readFileSync('index.html', 'utf8');
  test('index.html collega manifest, icona iPhone, colore tema e modalità app', () => {
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('name="theme-color"');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('viewport-fit=cover');
  });
  test('il service worker c\'è, mette in cache i file e risponde offline', () => {
    const sw = readFileSync('public/sw.js', 'utf8');
    expect(sw).toContain("addEventListener('install'");
    expect(sw).toContain("addEventListener('fetch'");
    expect(sw).toContain("addEventListener('activate'");
    expect(sw).toContain('caches.open');
  });
});
