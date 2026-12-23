// CORS: erlaubt sind die Redirect-Adressen aus supabase/config.toml
// (Produktiv, Test/Abnahme, Vorschau je Branch, lokal).

export const PRODUKTIV_URL = 'https://vereins-os-leipzig.de'
export const TEST_URL = 'https://vereins-os.sektion-leipzig.workers.dev'

const EXACT = new Set([PRODUKTIV_URL, TEST_URL, 'http://localhost:5173'])
const PREVIEW = /^https:\/\/[a-z0-9-]+-vereins-os\.sektion-leipzig\.workers\.dev$/

export function isAllowedOrigin(origin: string | null): origin is string {
  return origin !== null && (EXACT.has(origin) || PREVIEW.test(origin))
}

export function corsHeaders(origin: string | null): Record<string, string> {
  if (!isAllowedOrigin(origin)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}
