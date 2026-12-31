// ma-public (spec.md MA Teil D, D4.3): einziger Zugang der öffentlichen Seite /ausleihe, ohne Anmeldung.
// GET ?aktion=material | ?aktion=frei&von=…&bis=…, POST { aktion: 'kosten' | 'reservieren' | 'status' | 'bestaetigen', … }.
// Geprüft wird in der Datenbank. Im Protokoll nie Name, E-Mail-Adresse, Mitgliedsnummer, Schlüssel oder IP-Adresse.
import { corsHeaders } from '../_shared/cors.ts'
import { FunctionError, json } from '../_shared/responses.ts'

/** Fehler einer Datenbankfunktion mit Code (message) und Einzelheiten (detail, JSON). */
export class DbError extends Error {
  constructor(
    code: string,
    public readonly detail: string | null = null,
  ) {
    super(code)
  }
}

export type PublicDeps = {
  rpc: <T>(name: string, args: Record<string, unknown>) => Promise<T>
  /** Signierte Adressen der Fotos, je Pfad; fehlt eine, erscheint das Material ohne Foto. */
  signPhotos: (paths: string[]) => Promise<Map<string, string>>
  /** HMAC der IP-Adresse, 64 Hex-Zeichen. */
  hashKey: (value: string) => Promise<string>
}

type Material = { photo_path: string | null } & Record<string, unknown>
type Catalog = { materials: Material[] } & Record<string, unknown>
type Body = Record<string, unknown>

const MAX_BYTES = 10 * 1024
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

/** Fehlercodes, die die Seite kennt; alles andere bleibt MA_UNEXPECTED. */
const STATUS: Record<string, number> = {
  MA_PUBLIC_OFF: 503,
  MA_PUBLIC_BUSY: 429,
  MA_PUBLIC_PENDING: 409,
  MA_PUBLIC_TAKEN: 409,
  MA_PUBLIC_DATE: 422,
  MA_PUBLIC_TOO_MANY: 422,
  MA_NAME_REQUIRED: 422,
  MA_EMAIL_INVALID: 422,
  MA_MEMBER_NUMBER: 422,
  MA_TERMS_REQUIRED: 422,
  MA_PIECES_REQUIRED: 422,
  MA_VALUE_INVALID: 400,
  MA_NOT_FOUND: 404,
}

function parseDetail(detail: string | null): unknown {
  try {
    return detail ? JSON.parse(detail) : null
  } catch {
    return null
  }
}

function errorAnswer(error: unknown, origin: string | null): Response {
  if (error instanceof FunctionError) return json(error.status, { code: error.code }, origin)
  if (error instanceof DbError && error.message in STATUS) {
    return json(STATUS[error.message], { code: error.message, detail: parseDetail(error.detail) }, origin)
  }
  // Nur der Name: Der Text könnte Angaben aus der Anfrage enthalten
  console.error('ma-public failed', error instanceof Error ? error.name : 'unknown')
  return json(500, { code: 'MA_UNEXPECTED' }, origin)
}

const badRequest = () => new FunctionError(400, 'MA_VALUE_INVALID')

/** Liest den Inhalt höchstens bis MAX_BYTES, damit große Anfragen nicht erst ganz geladen werden. */
async function readBody(req: Request): Promise<Body> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of req.body ?? []) {
    size += chunk.byteLength
    if (size > MAX_BYTES) throw new FunctionError(413, 'MA_VALUE_INVALID')
    chunks.push(chunk)
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes))
    if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Error()
    return body as Body
  } catch {
    throw badRequest()
  }
}

function date(value: unknown): string {
  if (typeof value !== 'string' || !DATE.test(value)) throw badRequest()
  // 30.02. und Ähnliches: JavaScript rechnet weiter, der Tag stimmt dann nicht mehr
  if (new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) throw badRequest()
  return value
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Bei IPv6 zählt das Netz (/64), weil ein Anschluss dort sehr viele Adressen hat. */
export function clientKey(headers: Headers): string {
  const ip = headers.get('cf-connecting-ip') ?? headers.get('x-forwarded-for')?.split(',')[0] ?? ''
  const value = ip.trim().toLowerCase()
  if (!value.includes(':') || value.startsWith('::ffff:')) return value.replace('::ffff:', '') || 'unbekannt'
  const [head, tail] = value.split('::')
  const start = head ? head.split(':') : []
  const end = tail ? tail.split(':') : []
  const groups = tail === undefined ? start : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end]
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')
}

async function catalog(deps: PublicDeps): Promise<unknown> {
  const data = await deps.rpc<Catalog>('ma_public_catalog', {})
  const paths = data.materials.flatMap((m) => (m.photo_path ? [m.photo_path] : []))
  const urls = paths.length ? await deps.signPhotos(paths) : new Map<string, string>()
  return {
    ...data,
    materials: data.materials.map(({ photo_path, ...m }) => ({ ...m, photo_url: (photo_path && urls.get(photo_path)) || null })),
  }
}

async function post(req: Request, deps: PublicDeps): Promise<unknown> {
  const body = await readBody(req)
  switch (body.aktion) {
    case 'kosten':
      return await deps.rpc('ma_public_quote', { p_starts: date(body.von), p_ends: date(body.bis), p_items: body.material ?? null })
    case 'reservieren':
      // Unsichtbares Feld: Menschen lassen es leer (D5.5)
      if (text(body.website)) throw new DbError('MA_PUBLIC_BUSY')
      return {
        confirm_by: await deps.rpc('ma_public_reserve', {
          p_name: text(body.name),
          p_email: text(body.email),
          p_member_number: text(body.mitgliedsnummer),
          p_starts: date(body.von),
          p_ends: date(body.bis),
          p_items: body.material ?? null,
          p_terms: body.ausleihordnung === true,
          p_key_hash: await deps.hashKey(clientKey(req.headers)),
        }),
      }
    case 'status':
    case 'bestaetigen':
      return await deps.rpc('ma_public_confirm', { p_token: text(body.schluessel), p_confirm: body.aktion === 'bestaetigen' })
    default:
      throw badRequest()
  }
}

export async function handlePublic(req: Request, deps: PublicDeps): Promise<Response> {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) })
  try {
    if (req.method === 'POST') return json(200, await post(req, deps), origin)
    if (req.method !== 'GET') throw new FunctionError(405, 'MA_VALUE_INVALID')
    const params = new URL(req.url).searchParams
    if (params.get('aktion') === 'material') {
      const response = json(200, await catalog(deps), origin)
      response.headers.set('Cache-Control', 'public, max-age=60')
      return response
    }
    if (params.get('aktion') === 'frei') {
      const args = { p_starts: date(params.get('von')), p_ends: date(params.get('bis')) }
      return json(200, await deps.rpc('ma_public_availability', args), origin)
    }
    throw badRequest()
  } catch (error) {
    return errorAnswer(error, origin)
  }
}
