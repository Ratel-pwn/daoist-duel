import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type ViteDevServer } from 'vite';
import { attachBattle } from './src/server/battle.js';
import { SKILLS } from './src/types';

function enableBattle({ httpServer }: Pick<ViteDevServer, 'httpServer'>) {
  if (httpServer) attachBattle(httpServer, SKILLS);
}

function getHttpsOptions() {
  if (process.env.LAN_TLS) {
    return { pfx: readFileSync('.lan/server.pfx'), passphrase: '' };
  }
  const { TLS_CERT, TLS_KEY } = process.env;
  if (TLS_CERT || TLS_KEY) {
    if (!TLS_CERT || !TLS_KEY) throw new Error('Set both TLS_CERT and TLS_KEY.');
    return { cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY) };
  }
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'daoist-duel-battle',
      configureServer: enableBattle,
      configurePreviewServer: enableBattle,
    },
  ],
  server: {
    host: '0.0.0.0',
    port: 3000,
    https: getHttpsOptions(),
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,pfx,key}', '**/.git/**', '**/.lan/**'] },
  },
  preview: {
    host: '127.0.0.1',
    port: Number(process.env.PORT || 5000),
    strictPort: true,
  },
});
