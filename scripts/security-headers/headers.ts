/**
 * Security-Header für die Auslieferung über Cloudflare Workers Static Assets (Datei `_headers`).
 *
 * Die Content Security Policy erlaubt Verbindungen nur zur eigenen Supabase-Instanz. Deren Adresse
 * kommt beim Build aus `VITE_SUPABASE_URL` (Produktion: PROD, Vorschau: TEST), deshalb wird die Datei
 * beim Build erzeugt und nicht in `public/` abgelegt.
 */

/** Ursprung (Schema, Host, Port) der Supabase-Adresse; nur https, lokal auch http://localhost bzw. 127.0.0.1. */
export function supabaseOrigin(url: string | undefined): string | null {
  if (!url) return null
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return null
  return parsed.origin
}

/** Nur hier darf die Seite /ausleihe eingebettet werden (spec.md MA D2.1). */
export const HOMEPAGE = ['https://www.dav-leipzig.de', 'https://dav-leipzig.de']

export function contentSecurityPolicy(origin: string | null, frameAncestors = "'none'"): string {
  const connect = ["'self'"]
  // data:/blob: für Logo im PDF und Downloads (CSV, PDF, XML); Supabase für Fotos über signierte URLs (Storage).
  const img = ["'self'", 'data:', 'blob:']
  if (origin) {
    connect.push(origin)
    img.push(origin)
    // Realtime nutzt die App derzeit nicht; der Websocket bleibt trotzdem auf dieselbe Instanz begrenzt.
    connect.push(origin.replace(/^http/, 'ws'))
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    // Radix UI, sonner und Tailwind setzen Inline-Styles.
    "style-src 'self' 'unsafe-inline'",
    `img-src ${img.join(' ')}`,
    "font-src 'self' data:",
    `connect-src ${connect.join(' ')}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    'upgrade-insecure-requests',
  ].join('; ')
}

/** Inhalt der Datei `_headers` (Format von Cloudflare: Pfadmuster, darunter eingerückte Header). */
export function headersFile(supabaseUrl: string | undefined): string {
  const headers: [string, string][] = [
    ['Content-Security-Policy', contentSecurityPolicy(supabaseOrigin(supabaseUrl))],
    ['X-Frame-Options', 'DENY'],
    ['X-Content-Type-Options', 'nosniff'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'],
    ['Cross-Origin-Opener-Policy', 'same-origin'],
    ['Strict-Transport-Security', 'max-age=31536000'],
  ]
  // Öffentliche Seite der Materialausleihe. Beide Vorgaben zuerst entfernen („! Name“): Cloudflare fügt gleiche Header
  // mehrerer Regeln zusammen, die strengere würde sonst weiter gelten.
  const embedded = contentSecurityPolicy(supabaseOrigin(supabaseUrl), `'self' ${HOMEPAGE.join(' ')}`)
  const page = ['  ! X-Frame-Options', '  ! Content-Security-Policy', `  Content-Security-Policy: ${embedded}`]
  return ['/*', ...headers.map(([name, value]) => `  ${name}: ${value}`), ...['/ausleihe', '/ausleihe.html'].flatMap((path) => [path, ...page]), ''].join('\n')
}
