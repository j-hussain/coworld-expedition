import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  // Keep episode logs, local credentials and the art archive out of the
  // development server. Thousands of per-tick writes need no hot reload.
  server: {
    watch: {
      ignored: ['.work', '.venv', 'dist', 'runs', 'references', 'evidence', 'target', 'tmp', 'build'].map(
        (name) => '**/' + name + '/**'
      ),
    },
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.work/**',
        '**/runs/**',
        '**/references/**',
        '**/tmp/**',
      ],
    },
  },
  build: {
    outDir: 'build/client',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
          if (id.includes('/web/machines/')) return 'machinery'
        },
      },
    },
  },
})
