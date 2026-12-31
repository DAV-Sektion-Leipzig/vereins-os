import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contentSecurityPolicy, headersFile, supabaseOrigin } from './headers.ts'

test('supabaseOrigin: nur der Ursprung, nur https (lokal auch http)', () => {
  assert.equal(supabaseOrigin('https://abc.supabase.co'), 'https://abc.supabase.co')
  assert.equal(supabaseOrigin(' https://abc.supabase.co/rest/v1/ '), 'https://abc.supabase.co')
  assert.equal(supabaseOrigin('http://127.0.0.1:54321'), 'http://127.0.0.1:54321')
  assert.equal(supabaseOrigin('http://abc.supabase.co'), null)
  assert.equal(supabaseOrigin('javascript:alert(1)'), null)
  assert.equal(supabaseOrigin('kein url'), null)
  assert.equal(supabaseOrigin(undefined), null)
})

test('CSP: Verbindungen nur zur eigenen Supabase-Instanz', () => {
  const csp = contentSecurityPolicy('https://abc.supabase.co')
  assert.match(csp, /connect-src 'self' https:\/\/abc\.supabase\.co wss:\/\/abc\.supabase\.co;/)
  assert.match(csp, /img-src 'self' data: blob: https:\/\/abc\.supabase\.co;/)
  assert.match(csp, /script-src 'self';/)
  assert.match(csp, /frame-ancestors 'none'/)
  assert.doesNotMatch(csp, /\*/)
  assert.doesNotMatch(csp, /unsafe-eval/)
})

test('CSP ohne Supabase-Adresse: nur eigener Ursprung', () => {
  assert.match(contentSecurityPolicy(null), /connect-src 'self';/)
  assert.match(contentSecurityPolicy(null), /img-src 'self' data: blob:;/)
})

test('_headers: Format von Cloudflare, ein Wert je Zeile', () => {
  const file = headersFile('https://abc.supabase.co')
  const lines = file.slice(0, file.indexOf('/ausleihe')).trimEnd().split('\n')
  assert.equal(lines[0], '/*')
  for (const line of lines.slice(1)) assert.match(line, /^ {2}[A-Za-z-]+: \S/)
  assert.ok(lines.includes('  X-Frame-Options: DENY'))
  assert.ok(lines.includes('  X-Content-Type-Options: nosniff'))
})

test('_headers: nur /ausleihe lässt sich einbetten, und nur auf dav-leipzig.de', () => {
  const file = headersFile('https://abc.supabase.co')
  assert.equal(file.match(/^\/.*$/gm)?.join(' '), '/* /ausleihe /ausleihe.html')
  for (const path of ['/ausleihe', '/ausleihe.html']) {
    const rule = file.split(`${path}\n`)[1].split('\n').slice(0, 3)
    // Erst entfernen, dann neu setzen; sonst fügt Cloudflare beide Fassungen zusammen
    assert.deepEqual(rule.slice(0, 2), ['  ! X-Frame-Options', '  ! Content-Security-Policy'])
    assert.match(rule[2], /^ {2}Content-Security-Policy: .*frame-ancestors 'self' https:\/\/www\.dav-leipzig\.de https:\/\/dav-leipzig\.de;/)
  }
  assert.match(file.split('/ausleihe\n')[0], /frame-ancestors 'none'/)
})
