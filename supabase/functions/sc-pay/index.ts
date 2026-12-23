// Einstieg der Edge Function sc-pay; die Logik liegt in handler.ts (testbar ohne Supabase).
import { makePayDeps } from './deps.ts'
import { handlePay } from './handler.ts'

const deps = makePayDeps()

Deno.serve((req) => handlePay(req, deps))
