import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

/**
 * Attaches strict Content-Security-Policy headers to vision worker scripts
 * so @mediapipe/tasks-vision cannot transmit background telemetry pings
 * while keeping local WASM and model assets fully functional.
 */
function visionWorkerCspPlugin(): Plugin {
  const applyHeaders = (reqUrl: string | undefined, setHeader: (k: string, v: string) => void) => {
    if (!reqUrl) return;
    if (reqUrl.includes('hand-tracker.worker') || reqUrl.startsWith('/mediapipe/')) {
      setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; connect-src 'self' blob: data:; worker-src 'self' blob:"
      );
    }
  };

  return {
    name: 'astra-vision-worker-csp',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        applyHeaders(req.url, (k, v) => res.setHeader(k, v));
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        applyHeaders(req.url, (k, v) => res.setHeader(k, v));
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), visionWorkerCspPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@astra/vision-engine': path.resolve(import.meta.dirname, '../vision-engine/src/index.ts'),
      '@astra/simulation-engine': path.resolve(import.meta.dirname, '../simulation-engine/src/index.ts'),
    },
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('@react-three/fiber') || id.includes('@react-three/drei')) {
            return 'three-vendor';
          }
          if (id.includes('@react-three/rapier') || id.includes('@dimforge/rapier')) {
            return 'physics-vendor';
          }
          if (id.includes('recharts') || id.includes('d3-')) {
            return 'charts-vendor';
          }
          if (id.includes('framer-motion') || id.includes('lenis')) {
            return 'motion-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
