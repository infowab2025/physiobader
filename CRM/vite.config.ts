import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/', // Base racine pour le dev
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    host: '0.0.0.0', // ← IMPORTANT: Permet l'accès depuis l'extérieur
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://35.180.66.192:9000',
        changeOrigin: true,
        secure: false
      }
    }
  }
});