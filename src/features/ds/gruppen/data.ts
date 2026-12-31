// Daten zur Auswertung der Gruppen aus ds_group_overview und ds_group_detail (spec.md DS v0.3 Abschnitt 12.7).
import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { loadDsAccess, referatFor } from '@/features/ds/access'
import { dsRpc, type DsError } from '@/features/ds/errors'
import { halfParam, parseHalf, type Figures, type RatedFigures, type Supervisor, type Training, type TrainingTime } from '@/features/ds/gruppen/regeln'
import { hrefWith } from '@/lib/url'

export type GroupRow = RatedFigures & { id: string; name: string; training_times: TrainingTime[]; previous: Figures }

type TripKind = 'day_trip' | 'multi_day_trip' | 'training_trip' | 'training_camp' | 'competition'
export type Extras = { participants: number; trips: Partial<Record<TripKind, { count: number; participants: number }>> }

export type GroupOverview = {
  half: string
  until: string
  current_half: string
  estimated: boolean
  previous_estimated: boolean
  groups: GroupRow[]
  total: Extras
  previous_total: Extras
}

/** Auswertung im Überblick: null = Sicht „Verein“ ohne Gruppen. */
export type GroupsData = { overview: GroupOverview; error: null } | { overview: null; error: DsError } | null

export async function loadGroups(referatId: string, half: string | null): Promise<GroupsData> {
  const res = await dsRpc<GroupOverview>('ds_group_overview', { p_referat: referatId, p_half: parseHalf(half) })
  return res.error ? { overview: null, error: res.error } : { overview: res.data, error: null }
}

export type GruppenData = { referatId: string; groups: GroupsData }

export async function loadGruppen({ request }: LoaderFunctionArgs): Promise<GruppenData> {
  const access = await loadDsAccess()
  const params = new URL(request.url).searchParams
  const referatId = referatFor(params.get('sicht'), access)
  if (!referatId) throw redirect('/dashboard/verein')
  return { referatId, groups: await loadGroups(referatId, params.get('halbjahr')) }
}

export function gruppenHref(referatId: string, half: string | null = null): string {
  return hrefWith('/dashboard/gruppen', { sicht: referatId, halbjahr: half && halfParam(half) })
}

export type Participant = {
  id: string
  first_name: string
  preferred_name: string | null
  last_name: string
  joined_on: string | null
  present: number
  total: number
  clarify: boolean
  no_emergency: boolean
  no_guardian: boolean
}

export type GroupDetail = {
  id: string
  name: string
  referat_id: string
  referat_name: string
  training_times: TrainingTime[]
  half: string
  until: string
  current_half: string
  figures: RatedFigures
  previous: Figures
  history: (Figures & { half: string })[]
  /** null = vor dem 2. Halbjahr 2026 nicht eingetragen */
  supervisors: Supervisor[] | null
  /** null = keine Rechte auf Namen (Q-DS20) */
  persons: Participant[] | null
  can_open_events: boolean
  trainings: Training[]
}

export type GroupDetailData = { detail: GroupDetail; error: null } | { detail: null; error: DsError }

export async function loadGroupDetail({ params, request }: LoaderFunctionArgs): Promise<GroupDetailData> {
  await loadDsAccess()
  const half = parseHalf(new URL(request.url).searchParams.get('halbjahr'))
  const res = await dsRpc<GroupDetail>('ds_group_detail', { p_group: params.id, p_half: half })
  return res.error ? { detail: null, error: res.error } : { detail: res.data, error: null }
}

export function groupHref(id: string, half: string): string {
  return hrefWith(`/dashboard/gruppen/${id}`, { halbjahr: halfParam(half) })
}
