// Einstieg der Edge Function ma-public; die Logik liegt in handler.ts (testbar ohne Supabase).
import { serviceClient } from '../_shared/supabase.ts'
import { DbError, handlePublic, type PublicDeps } from './handler.ts'

const service = serviceClient()
const encoder = new TextEncoder()
// Schlüssel für den HMAC der IP-Adresse: aus dem Service-Schlüssel der Edge-Laufzeit, kein eigenes Secret (D4.3)
const hmacKey = crypto.subtle.importKey(
  'raw',
  encoder.encode(`ma-public:${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''}`),
  { name: 'HMAC', hash: 'SHA-256' },
  false,
  ['sign'],
)

const deps: PublicDeps = {
  async rpc<T>(name: string, args: Record<string, unknown>) {
    const { data, error } = await service.rpc(name, args)
    if (error) throw new DbError(error.message, error.details ?? null)
    return data as T
  },
  async signPhotos(paths) {
    const { data, error } = await service.storage.from('ma-photos').createSignedUrls(paths, 3600)
    if (error) {
      console.error('ma-public photos failed', error.name)
      return new Map()
    }
    return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])))
  },
  async hashKey(value) {
    const signature = await crypto.subtle.sign('HMAC', await hmacKey, encoder.encode(value))
    return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('')
  },
}

Deno.serve((req) => handlePublic(req, deps))
