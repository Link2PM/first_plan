import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// base is '/first_plan/' when publishing to GitHub Pages (project page),
// '/' otherwise. Set via the DEPLOY_TARGET env var in the workflow.
const base = process.env.DEPLOY_TARGET === 'gh-pages' ? '/first_plan/' : '/';

// Dev-time proxy: bypass CORS for Binance.
// In production, users configure their own Worker URL in the app settings.
export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 5173,
    proxy: {
      '/proxy/binance': {
        target: 'https://api.binance.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/proxy\/binance/, ''),
      },
    },
  },
});
