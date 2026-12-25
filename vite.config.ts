import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['eecircuit-engine']
  },
  worker: {
    format: 'es'
  },
  test: {
    environment: 'node',
    testTimeout: 30000
  }
});
