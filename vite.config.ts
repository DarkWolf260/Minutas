import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { VitePWA } from 'vite-plugin-pwa';

function readDevBotAuthToken(): string {
  const envToken = (process.env.BOT_AUTH_TOKEN || '').trim();
  if (envToken) return envToken;
  try {
    const tokenFile = path.resolve(__dirname, 'whatsapp-bot', '.bot-token');
    if (fs.existsSync(tokenFile)) {
      return fs.readFileSync(tokenFile, 'utf8').trim();
    }
  } catch {
    // ignore if bot hasn't generated a token yet
  }
  return '';
}

// Custom plugin to force correct Content-Type for manifest.json to satisfy PWA installation checks
const forceManifestContentType = () => ({
  name: 'force-manifest-content-type',
  configureServer(server: any) {
    server.middlewares.use((req: any, res: any, next: any) => {
      if (req.url && req.url.includes('manifest.json')) {
        const originalWriteHead = res.writeHead;
        res.writeHead = function (statusCode: any, ...args: any[]) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          return originalWriteHead.apply(this, [statusCode, ...args] as any);
        };
      }
      next();
    });
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Explicitly allowlist ONLY public Supabase client keys (never expose SUPABASE_SERVICE_ROLE_KEY or other SUPABASE_* secrets)
  const env = loadEnv(mode, process.cwd(), '');
  const fallbackSupabaseUrl = env.VITE_SUPABASE_URL || env.SUPABASE_URL || '';
  const fallbackSupabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '';

  return {
  envPrefix: ['VITE_'],
  define: {
    __SUPABASE_URL_FALLBACK__: JSON.stringify(fallbackSupabaseUrl),
    __SUPABASE_ANON_KEY_FALLBACK__: JSON.stringify(fallbackSupabaseAnonKey),
  },
  plugins: [
    forceManifestContentType(),
    react({
      babel: {
        plugins: [
          ['babel-plugin-react-compiler', { target: '19' }],
        ],
      },
    }),
    VitePWA({
      registerType: 'autoUpdate',
      useCredentials: true,
      includeAssets: ['icons/icon-192x192.png', 'icons/icon-512x512.png', 'screenshots/desktop.png', 'screenshots/mobile.png'],
      manifestFilename: 'manifest.json',
      manifest: {
        name: 'Minutas',
        short_name: 'Minutas',
        description: 'Sistema de gestión de reportes y novedades operativas',
        theme_color: '#0f172a',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          {
            src: 'screenshots/desktop.png',
            sizes: '1264x625',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Escritorio',
          },
          {
            src: 'screenshots/mobile.png',
            sizes: '500x749',
            type: 'image/png',
            label: 'Móvil',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,png}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/(?:public|sign)\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-storage-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24, // 24 hours
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // <== 365 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // <== 365 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    open: false,
    host: true,
    watch: {
      ignored: [
        '**/whatsapp-bot/**',
        '**/.git/**',
        '**/graphify-out/**',
      ],
    },
    proxy: {
      '/api/whatsapp': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            if (!proxyReq.getHeader('x-bot-token')) {
              const token = readDevBotAuthToken();
              if (token) {
                proxyReq.setHeader('x-bot-token', token);
              }
            }
          });
          proxy.on('error', (_err, req, res) => {
            if (!res || (res as any).headersSent) return;
            try {
              (res as any).writeHead(200, { 'Content-Type': 'application/json' });
              if (req.url && req.url.includes('/status')) {
                res.end(JSON.stringify({
                  isReady: false,
                  needsAuth: false,
                  qr: null,
                  statusMessage: 'Bot desconectado',
                  activeWorkspace: null,
                  isWorkspaceMatch: true,
                  isAvailable: false
                }));
              } else if (req.url && (req.url.includes('/chats') || req.url.includes('/scheduled') || req.url.includes('/messages'))) {
                res.end(JSON.stringify([]));
              } else {
                res.end(JSON.stringify({ offline: true, error: 'Bot desconectado' }));
              }
            } catch (_) {}
          });
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          if (id.includes('leaflet')) {
            return '@vendor-maps';
          }
          if (id.includes('lucide-react')) {
            return '@icons';
          }
          if (id.includes('@radix-ui')) {
            return '@ui';
          }
          if (id.includes('qrcode.react')) {
            return '@vendor-qr';
          }
          if (id.includes('rxdb') || id.includes('rxjs')) {
            return '@vendor-db';
          }
          if (id.includes('@supabase')) {
            return '@vendor-supabase';
          }
          if (id.includes('docx')) {
            return '@vendor-docx';
          }
          if (id.includes('@dnd-kit')) {
            return '@vendor-dnd';
          }
          if (
            id.includes('react-hook-form') ||
            id.includes('@hookform') ||
            id.includes('zod')
          ) {
            return '@vendor-forms';
          }
          if (id.includes('date-fns') || id.includes('react-day-picker')) {
            return '@vendor-date';
          }
          if (
            /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(
              id
            )
          ) {
            return '@vendor-react';
          }
        },
      },
    },
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'lucide-react',
      'date-fns',
      'clsx',
      'tailwind-merge',
      'class-variance-authority',
      '@supabase/supabase-js',
      'sonner',
      'zod',
    ],
  },
  };
});

