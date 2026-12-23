// Deno-Tests CORS: Produktiv, Test/Abnahme, Vorschau je Branch und lokal sind erlaubt, sonst nichts.
import { assertEquals } from 'jsr:@std/assert@1'
import { corsHeaders, isAllowedOrigin } from './cors.ts'

Deno.test('CORS: erlaubte Adressen', () => {
  for (const origin of [
    'https://vereins-os-leipzig.de',
    'https://vereins-os.sektion-leipzig.workers.dev',
    'https://claude-abc-vereins-os.sektion-leipzig.workers.dev',
    'http://localhost:5173',
  ]) {
    assertEquals(isAllowedOrigin(origin), true, origin)
    assertEquals(corsHeaders(origin)['Access-Control-Allow-Origin'], origin)
  }
})

Deno.test('CORS: fremde Adressen bekommen keine Header', () => {
  for (const origin of [
    null,
    'https://www.vereins-os-leipzig.de',
    'http://vereins-os-leipzig.de',
    'https://vereins-os-leipzig.de.example.org',
    'https://vereins-os-produktiv.sektion-leipzig.workers.dev',
    'https://example.org',
  ]) {
    assertEquals(isAllowedOrigin(origin), false, String(origin))
    assertEquals(corsHeaders(origin), {})
  }
})
