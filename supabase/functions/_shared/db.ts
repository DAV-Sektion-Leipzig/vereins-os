// Supabase-Anbindung für ad-invite und ad-access: Aufrufer (JWT, RLS), Service-Client und Auth-Admin-API.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { callerClient, hasEdit, rpcOf, serviceClient, userIdOf } from './supabase.ts'
import type { AccessRow, AuthAdmin, Caller, Deps, ServiceDb } from './types.ts'

function makeCaller(jwt: string): Caller {
  const client = callerClient(jwt)
  return { userId: () => userIdOf(client, jwt), hasAdEdit: () => hasEdit(client, 'AD') }
}

function makeServiceDb(service: SupabaseClient): ServiceDb {
  return {
    async personExists(personId) {
      const { data, error } = await service.from('ea_persons').select('id').eq('id', personId).maybeSingle()
      if (error) throw new Error(error.message)
      return data !== null
    },
    async getAccess(personId) {
      const { data, error } = await service
        .from('ad_accesses')
        .select('person_id, login_email, status, auth_user_id, last_invited_at')
        .eq('person_id', personId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return (data as AccessRow | null) ?? null
    },
    async emailAllowed(email) {
      const { data, error } = await service.rpc('ad_login_email_allowed', { p_email: email })
      if (error) throw new Error(error.message)
      return data === true
    },
    async emailUsedByOtherAccess(email, personId) {
      const { data, error } = await service.from('ad_accesses').select('person_id').eq('login_email', email).neq('person_id', personId)
      if (error) throw new Error(error.message)
      return (data ?? []).length > 0
    },
    async hasActiveTemplate(personId) {
      // Heute in Europe/Berlin wie ad_today() in der Datenbank; toISOString wäre nachts noch der Vortag
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date())
      const { data, error } = await service
        .from('ad_template_assignments')
        .select('id')
        .eq('person_id', personId)
        .is('revoked_at', null)
        .or(`valid_from.is.null,valid_from.lte.${today}`)
        .or(`valid_to.is.null,valid_to.gte.${today}`)
        .limit(1)
      if (error) throw new Error(error.message)
      return (data ?? []).length > 0
    },
    rpc: rpcOf(service),
  }
}

function makeAuthAdmin(service: SupabaseClient): AuthAdmin {
  return {
    async inviteUserByEmail(email, redirectTo) {
      const { data, error } = await service.auth.admin.inviteUserByEmail(email, { redirectTo })
      return { userId: data?.user?.id ?? null, error: error?.message ?? null }
    },
    async findUserIdByEmail(email) {
      const needle = email.toLowerCase()
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await service.auth.admin.listUsers({ page, perPage: 500 })
        if (error) throw new Error(error.message)
        const hit = data.users.find((u) => (u.email ?? '').toLowerCase() === needle)
        if (hit) return hit.id
        if (data.users.length < 500) return null
      }
      return null
    },
    async deleteUser(userId) {
      const { error } = await service.auth.admin.deleteUser(userId)
      return error?.message ?? null
    },
    async setBanned(userId, banned) {
      const { error } = await service.auth.admin.updateUserById(userId, { ban_duration: banned ? '876000h' : 'none' })
      return error?.message ?? null
    },
  }
}

export function makeDeps(): Deps {
  const service = serviceClient()
  return {
    caller: makeCaller,
    db: makeServiceDb(service),
    auth: makeAuthAdmin(service),
    // SITE_URL setzen die Workflows „Produktiv ausrollen“ (PROD) und „TEST aktualisieren“ (TEST). Fehlt der Wert,
    // verschickt ad-invite keine Einladung, statt aus TEST auf Produktiv zu verweisen.
    siteUrl: Deno.env.get('SITE_URL')?.replace(/\/$/, '') || null,
  }
}
