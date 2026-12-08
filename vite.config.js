import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        plant: resolve(__dirname, 'plant.html'),
        prompt: resolve(__dirname, 'prompt.html'),
        admin: resolve(__dirname, 'admin.html'),
        demo: resolve(__dirname, 'demo.html')
      }
    }
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/events': 'http://localhost:3000'
    }
  }
});
