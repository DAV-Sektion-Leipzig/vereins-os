import path from 'node:path'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { headersFile, supabaseOrigin } from './scripts/security-headers/headers.ts'

/** Erzeugt beim Build `_headers` (Security-Header, CSP mit der Supabase-Adresse des Builds). */
function securityHeaders(supabaseUrl: string | undefined): Plugin {
  return {
    name: 'vereins-os-security-headers',
    apply: 'build',
    generateBundle() {
      if (!supabaseOrigin(supabaseUrl)) {
        this.warn('VITE_SUPABASE_URL fehlt oder ist ungültig: CSP erlaubt nur Verbindungen zum eigenen Ursprung.')
      }
      this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile(supabaseUrl) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), cloudflare(), securityHeaders(env.VITE_SUPABASE_URL)],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
