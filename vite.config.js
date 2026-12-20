import { defineConfig } from 'vite';

export default defineConfig({
  base: '/nepaltv/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0
  }
});
