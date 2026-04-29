import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Optional dev-only thumbnail proxy — set VITE_THUMBNAIL_PROXY_TARGET to the
  // public base URL of your thumbnails bucket (e.g. an S3 / B2 / Cloudflare R2
  // origin). Leave unset to skip the proxy and use direct URLs.
  const thumbProxyTarget = env.VITE_THUMBNAIL_PROXY_TARGET

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: thumbProxyTarget
      ? {
          proxy: {
            '/api/thumb': {
              target: thumbProxyTarget,
              changeOrigin: true,
              rewrite: (p) => p.replace(/^\/api\/thumb/, ''),
            },
          },
        }
      : undefined,
  }
})
