import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Your live address, e.g. https://vanapowermart.com (no trailing slash).
  // Used for the share preview image and canonical links in index.html.
  const siteUrl = (env.VITE_SITE_URL ?? '').replace(/\/$/, '')
  // Keep in step with src/config/brand.ts.
  const storeName = (env.VITE_STORE_NAME || 'DigiMart').trim()

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'vana-site-url',
        transformIndexHtml: (html) =>
          html.replaceAll('__SITE_URL__', siteUrl).replaceAll('__STORE_NAME__', storeName),
      },
    ],
  }
})
