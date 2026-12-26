import { defineConfig } from 'vite';
// Elke bouwversie krijgt een nummer. De app vergelijkt dat met version.json op de server (zie src/update.js).
const BUILD = new Date().toISOString();
const version = { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } };
// host: true maakt de testversie ook bereikbaar voor iPhone en iPad op het eigen wifi-netwerk (npm run dev -- --host).
export default defineConfig({ base: './', plugins: [version], define: { __BUILD__: JSON.stringify(BUILD) }, build: { chunkSizeWarningLimit: 1200 }, server: { port: 5180, strictPort: true } });
