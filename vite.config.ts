import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Preserve upstream @license/@preserve and /*! comments in the distributed JS.
  esbuild: { legalComments: 'eof' },
  server: {
    proxy: {
      '/archive-api': { target: 'http://127.0.0.1:8000', rewrite: path => path.replace(/^\/archive-api/, '/api') },
    },
  },
});
