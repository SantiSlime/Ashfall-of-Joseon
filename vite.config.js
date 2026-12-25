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
          if (
            id.includes('/src/quests/storyData.js') ||
            id.includes('/src/quests/prologue.js') ||
            id.includes('/src/quests/triage.js') ||
            id.includes('/src/quests/deduction.js') ||
            id.includes('/src/quests/bounties.js') ||
            id.includes('/src/ui/dialogue.js')
          ) {
            return 'narrative-chunk';
          }
          return undefined;
        }
      }
    }
  }
});
