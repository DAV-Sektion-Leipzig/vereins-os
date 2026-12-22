import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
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

/** Git-Angaben des Builds; Workers Builds setzt WORKERS_CI_*, lokal fragt der Build git selbst. */
function git(...args: string[]): string {
  try {
    return execFileSync('git', args, { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

/** Stand des Builds für Umgebungsband und „Über Vereins OS“ (src/lib/version.ts). */
function buildInfo() {
  // release.json legt nur der Workflow „Übergabe nach Produktiv“ auf dem Branch „produktiv“ an.
  const release = existsSync('release.json')
    ? (JSON.parse(readFileSync('release.json', 'utf8')) as { version: string; datum: string })
    : null
  return {
    commit: (process.env.WORKERS_CI_COMMIT_SHA ?? git('rev-parse', 'HEAD')).slice(0, 7),
    branch: process.env.WORKERS_CI_BRANCH ?? git('rev-parse', '--abbrev-ref', 'HEAD'),
    gebaut: new Date().toISOString(),
    release,
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), cloudflare(), securityHeaders(env.VITE_SUPABASE_URL)],
    define: {
      __BUILD_INFO__: JSON.stringify(buildInfo()),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
