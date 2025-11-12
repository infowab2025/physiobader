// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0", // permet l’accès externe (depuis 54.160.237.169)
    port: 5173,
    open: false,
    strictPort: true,
  },
  optimizeDeps: {
    esbuildOptions: {
      target: "esnext", // plus rapide à compiler
    },
  },
  build: {
    target: "esnext",
    minify: "esbuild",
  },
});
