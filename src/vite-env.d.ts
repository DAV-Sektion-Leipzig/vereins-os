/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** Nur im Cloudflare-Worker für Produktiv: `produktiv`. Fehlt der Wert, gilt das Testsystem. */
  readonly VITE_UMGEBUNG?: string
}

/** Stand des Builds (vite.config.ts). `release` gibt es nur auf dem Branch „produktiv“. */
declare const __BUILD_INFO__: {
  commit: string
  branch: string
  gebaut: string
  release: { version: string; datum: string } | null
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
