import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800 }, // il motore 3D da solo pesa ~600 kB: è normale
  // Host ammessi dal server di sviluppo e da `vite preview` (es. tunnel ngrok per provare il gioco da telefono).
  server: { allowedHosts: ['unvisiting-unvertically-almeda.ngrok-free.dev'] },
  preview: { allowedHosts: ['unvisiting-unvertically-almeda.ngrok-free.dev'] },
  test: { include: ['tests/**/*.test.ts'] },
});
