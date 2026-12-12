import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

// Flat layout: every source file lives in the repo root. base './' lets GitHub Pages serve it from /<repo>/.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  build: { chunkSizeWarningLimit: 1500 },
});
