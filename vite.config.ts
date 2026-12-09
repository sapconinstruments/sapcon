import https from 'node:https';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseTarget = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const ipv4Agent = new https.Agent({ family: 4, keepAlive: true });
  const proxyConfig = supabaseTarget
    ? {
        '/media': {
          target: `${supabaseTarget}/storage/v1/object/public/sapcon-media`,
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/media/, ''),
          agent: ipv4Agent,
          timeout: 12000,
          proxyTimeout: 12000,
        },
        '/_api': {
          target: supabaseTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path: string) => path.replace(/^\/_api/, ''),
          agent: ipv4Agent,
          timeout: 12000,
          proxyTimeout: 12000,
        },
      }
    : undefined;

  return {
    plugins: [react()],
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-supabase': ['@supabase/supabase-js'],
            'vendor-motion': ['framer-motion', 'gsap'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      ...(proxyConfig ? { proxy: proxyConfig } : {}),
    },
    preview: {
      host: true,
      port: 5173,
      strictPort: true,
      ...(proxyConfig ? { proxy: proxyConfig } : {}),
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
  };
});
