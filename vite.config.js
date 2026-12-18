import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        plant: resolve(__dirname, 'plant/index.html'),
        prompt: resolve(__dirname, 'prompt/index.html'),
        admin: resolve(__dirname, 'admin/index.html'),
        camera: resolve(__dirname, 'camera/index.html'),
        survey: resolve(__dirname, 'survey/index.html'),
        demo: resolve(__dirname, 'demo/index.html')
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
