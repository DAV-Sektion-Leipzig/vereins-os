// Zugang zu Supabase für alle Edge Functions: Service-Client, Aufrufer-Client und Aufruf von Datenbankfunktionen.
// SUPABASE_URL, SUPABASE_ANON_KEY und SUPABASE_SERVICE_ROLE_KEY stellt die Edge-Laufzeit bereit (kein Secret im Repo).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const url = Deno.env.get('SUPABASE_URL') ?? ''
const auth = { persistSession: false, autoRefreshToken: false }

/** Service-Schlüssel, umgeht RLS: nur für Funktionen mit grant an service_role und interne Prüfungen. */
export const serviceClient = () => createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth })

/** Rechte des Aufrufers: JWT und RLS. */
export const callerClient = (jwt: string) =>
  createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth })

/** Nutzer-ID aus dem JWT; null, wenn das JWT ungültig ist. */
export async function userIdOf(client: SupabaseClient, jwt: string): Promise<string | null> {
  const { data, error } = await client.auth.getUser(jwt)
  return error || !data.user ? null : data.user.id
}

export type Rpc = <T>(name: string, args: Record<string, unknown>) => Promise<T>

/** Ruft Datenbankfunktionen auf; wirft bei Fehlern einen Error, dessen message der Fehlercode ist. */
export const rpcOf = (client: SupabaseClient): Rpc =>
  async function rpc<T>(name: string, args: Record<string, unknown>) {
    const { data, error } = await client.rpc(name, args)
    if (error) throw new Error(error.message)
    return data as T
  }

/** ad_has_level(<Modul>, 'edit') im Kontext des Aufrufers. Datenbankfehler werfen, sind also nicht „kein Recht“. */
export const hasEdit = async (client: SupabaseClient, module: string) =>
  (await rpcOf(client)<boolean>('ad_has_level', { p_module: module, p_min: 'edit' })) === true
