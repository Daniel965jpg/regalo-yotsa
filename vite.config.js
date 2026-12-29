import { defineConfig } from 'vite';

export default defineConfig({
  base: '/regalo-yotsa/',
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
