import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/',
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    // SUPPRIMER la section proxy en production
    // Le proxy ne fonctionne qu'en développement
  },
  // AJOUTER pour build
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});