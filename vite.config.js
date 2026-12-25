import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three-vendor';
          if (id.includes('/src/world/') || id.includes('/src/dungeons/')) return 'world-chunk';
          if (
            id.includes('/src/ui/portraits.js') ||
            id.includes('/src/ui/icons.js')
          ) {
            return 'ui-art-chunk';
          }
          return undefined;
        }
      }
    }
  }
});
