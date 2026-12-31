// Deno-Tests ma-public (spec.md MA Teil D, D4.3, D9): Datenbank und Speicher simuliert.
import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1'
import { clientKey, DbError, handlePublic, type PublicDeps } from './handler.ts'

const ORIGIN = 'https://vereins-os-leipzig.de'
const URL_ = 'https://x.functions.test/ma-public'
const valid = {
  aktion: 'reservieren', name: 'Paula Probe', email: 'paula.probe@example.test', mitgliedsnummer: '318/00/000001',
  von: '2027-01-13', bis: '2027-01-20', material: [{ material_id: 'm', count: 1 }], ausleihordnung: true, website: '',
}

function fake(answer: unknown = null, photos = new Map<string, string>()) {
  const calls: { name: string; args: Record<string, unknown> }[] = []
  const hashed: string[] = []
  const deps: PublicDeps = {
    rpc: <T>(name: string, args: Record<string, unknown>) => {
      calls.push({ name, args })
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer as T)
    },
    signPhotos: () => Promise.resolve(photos),
    hashKey: (v) => {
      hashed.push(v)
      return Promise.resolve('h')
    },
  }
  return { deps, calls, hashed }
}
const get = (query: string) => new Request(`${URL_}?${query}`, { headers: { origin: ORIGIN } })
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(URL_, { method: 'POST', headers: { origin: ORIGIN, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })

Deno.test('Material: signierte Adresse statt Pfad, 60 Sekunden zwischengespeichert', async () => {
  const f = fake({ enabled: true, materials: [{ id: '1', photo_path: 'a/b.jpg' }, { id: '2', photo_path: null }, { id: '3', photo_path: 'weg.jpg' }] },
    new Map([['a/b.jpg', 'https://signiert.test/1']]))
  const res = await handlePublic(get('aktion=material'), f.deps)
  assertEquals(res.headers.get('cache-control'), 'public, max-age=60')
  assertEquals(res.headers.get('access-control-allow-origin'), ORIGIN)
  assertEquals(await res.json(), {
    enabled: true,
    materials: [{ id: '1', photo_url: 'https://signiert.test/1' }, { id: '2', photo_url: null }, { id: '3', photo_url: null }],
  })
})

Deno.test('Freie Zeiträume: Tage geprüft, nicht zwischengespeichert', async () => {
  const f = fake([])
  const res = await handlePublic(get('aktion=frei&von=2027-01-13&bis=2027-01-20'), f.deps)
  assertEquals([res.status, res.headers.get('cache-control'), await res.json()], [200, null, []])
  assertEquals(f.calls, [{ name: 'ma_public_availability', args: { p_starts: '2027-01-13', p_ends: '2027-01-20' } }])
  for (const bad of ['', 'aktion=frei', 'aktion=frei&von=2027-02-30&bis=2027-03-03', 'aktion=frei&von=heute&bis=morgen', 'aktion=x']) {
    const r = await handlePublic(get(bad), f.deps)
    assertEquals([r.status, (await r.json()).code], [400, 'MA_VALUE_INVALID'], bad)
  }
  assertEquals(f.calls.length, 1)
})

Deno.test('Reservieren: Angaben weitergereicht, IP-Adresse nur als HMAC', async () => {
  const f = fake('2027-01-02T10:00:00Z')
  const res = await handlePublic(post(valid, { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }), f.deps)
  assertEquals(await res.json(), { confirm_by: '2027-01-02T10:00:00Z' })
  assertEquals(f.hashed, ['203.0.113.7'])
  assertEquals(f.calls[0], {
    name: 'ma_public_reserve',
    args: {
      p_name: 'Paula Probe', p_email: 'paula.probe@example.test', p_member_number: '318/00/000001', p_starts: '2027-01-13',
      p_ends: '2027-01-20', p_items: [{ material_id: 'm', count: 1 }], p_terms: true, p_key_hash: 'h',
    },
  })
})

Deno.test('Unsichtbares Feld ausgefüllt: abgelehnt, ohne die Datenbank zu fragen', async () => {
  const f = fake()
  const res = await handlePublic(post({ ...valid, website: 'https://example.org' }), f.deps)
  assertEquals([res.status, (await res.json()).code, f.calls.length], [429, 'MA_PUBLIC_BUSY', 0])
})

Deno.test('Status und Bestätigen: Schlüssel im Inhalt', async () => {
  for (const [aktion, confirm] of [['status', false], ['bestaetigen', true]] as const) {
    const f = fake({ state: 'open' })
    await handlePublic(post({ aktion, schluessel: 'abc' }), f.deps)
    assertEquals(f.calls, [{ name: 'ma_public_confirm', args: { p_token: 'abc', p_confirm: confirm } }])
  }
})

Deno.test('Fehler: bekannte Codes mit Einzelheiten, alles andere allgemein und ohne Text im Protokoll', async () => {
  const taken = await handlePublic(post(valid), fake(new DbError('MA_PUBLIC_TAKEN', '{"material":"LVS-Gerät","free":0}')).deps)
  assertEquals([taken.status, await taken.json()], [409, { code: 'MA_PUBLIC_TAKEN', detail: { material: 'LVS-Gerät', free: 0 } }])

  const logged: string[] = []
  const original = console.error
  console.error = (...args: unknown[]) => logged.push(args.map(String).join(' '))
  try {
    const res = await handlePublic(post(valid), fake(new DbError('duplicate key', 'paula.probe@example.test')).deps)
    assertEquals([res.status, await res.json()], [500, { code: 'MA_UNEXPECTED' }])
  } finally {
    console.error = original
  }
  assertEquals(logged.length, 1)
  assertStringIncludes(logged[0], 'ma-public failed')
  assertEquals(logged[0].includes('paula'), false)
})

Deno.test('Ungültige Anfragen: Form, Größe, Methode', async () => {
  const f = fake()
  for (const [req, status] of [
    [post('kein json'), 400], [post([]), 400], [post({ aktion: 'loeschen' }), 400], [post({ ...valid, von: 5 }), 400],
    [post({ ...valid, name: 'x'.repeat(11_000) }), 413], [new Request(URL_, { method: 'DELETE' }), 405],
  ] as const) {
    const res = await handlePublic(req, f.deps)
    await res.body?.cancel()
    assertEquals(res.status, status)
  }
  assertEquals(f.calls.length, 0)
})

Deno.test('CORS: nur Adressen des Vereins OS', async () => {
  const other = await handlePublic(new Request(URL_, { method: 'OPTIONS', headers: { origin: 'https://fremd.test' } }), fake().deps)
  assertEquals([other.status, other.headers.get('access-control-allow-origin')], [204, null])
  const own = await handlePublic(new Request(URL_, { method: 'OPTIONS', headers: { origin: ORIGIN } }), fake().deps)
  assertEquals(own.headers.get('access-control-allow-origin'), ORIGIN)
})

Deno.test('Anschluss: IPv4 ganz, IPv6 nach Netz', () => {
  const key = (h: Record<string, string>) => clientKey(new Headers(h))
  assertEquals(key({ 'cf-connecting-ip': '198.51.100.1', 'x-forwarded-for': '203.0.113.7' }), '198.51.100.1')
  assertEquals(key({ 'x-forwarded-for': '::ffff:203.0.113.7' }), '203.0.113.7')
  assertEquals(key({ 'x-forwarded-for': '2001:db8:1:2:3:4:5:6' }), '2001:db8:1:2')
  assertEquals(key({ 'x-forwarded-for': '2001:0db8:0001:0002::9' }), '2001:db8:1:2')
  assertEquals(key({ 'x-forwarded-for': '2001:db8::1' }), '2001:db8:0:0')
  assertEquals(key({}), 'unbekannt')
})
