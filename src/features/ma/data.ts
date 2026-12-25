// Datenzugriff der Materialausleihe (contracts/routes.md): Loader je Seite. Lesen über RLS (MA ≥ lesen).
import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { loadMaAccess, requireMaEdit, type MaAccess } from '@/features/ma/access'
import { loadStats, yearPeriod } from '@/features/ma/ausleihen'
import type { PieceStat } from '@/features/ma/auswertung'
import type { FilterableMaterial, SizeSummary } from '@/features/ma/filter'
import type { Condition, FieldType, InspectionHint } from '@/features/ma/labels'
import { compareNumbers } from '@/features/ma/nummern'
import { signedPhotoUrls } from '@/features/ma/photo'
import { currentYear } from '@/lib/format'
import { supabase } from '@/lib/supabase'

export type Category = { id: string; name: string }

export type MaterialRow = FilterableMaterial & {
  /** Ausleihgebühr für 3 Wochen; null = noch nicht eingetragen (Umstellung 25.12.2026) */
  loan_fee: number | null
  deposit: number | null
  inspection_interval_months: number | null
  photo_path: string | null
  pieces_total: number
  pieces_in_stock: number
  sizes: SizeSummary[]
}

export type Piece = {
  id: string
  material_id: string
  size_id: string | null
  size_name: string | null
  size_sort: number | null
  number: string
  condition: Condition
  retired_at: string | null
  purchased_on: string | null
  last_inspection_on: string | null
  next_inspection_on: string | null
  inspection_hint: InspectionHint
  is_available: boolean
  purchase_price: number | null
}

export type Field = { id: string; material_id: string; name: string; field_type: FieldType; sort_order: number }
export type FieldValue = { piece_id: string; field_id: string; value_text: string | null; value_date: string | null; value_number: number | null }
export type Size = { id: string; name: string; sort_order: number }

const MATERIAL_COLUMNS =
  'id, category_id, category_name, name, description, loan_fee, deposit, inspection_interval_months, photo_path, ' +
  'pieces_total, pieces_in_stock, pieces_available, pieces_due_soon, pieces_overdue, pieces_not_inspected, all_retired, sizes'

const PIECE_COLUMNS =
  'id, material_id, size_id, size_name, size_sort, number, condition, retired_at, purchased_on, last_inspection_on, ' +
  'next_inspection_on, inspection_hint, is_available, purchase_price'

export type OverviewData = { materials: MaterialRow[]; categories: Category[]; photos: Record<string, string>; failed: boolean }

export async function loadCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('ma_categories').select('id, name').order('name')
  if (error) throw new Response('Fehler', { status: 500 })
  return (data as Category[] | null) ?? []
}

/** Übersicht: alle Materialien (Suche im Browser, P11), Kategorien, signierte URLs der Fotos (P9). */
export async function loadOverview(): Promise<OverviewData> {
  const [materials, categories] = await Promise.all([
    supabase.from('ma_materials_v').select(MATERIAL_COLUMNS),
    supabase.from('ma_categories').select('id, name').order('name'),
  ])
  if (materials.error || categories.error) return { materials: [], categories: [], photos: {}, failed: true }
  const rows = (materials.data ?? []) as unknown as MaterialRow[]
  const photos = await signedPhotoUrls(rows.map((m) => m.photo_path))
  return { materials: rows, categories: (categories.data ?? []) as Category[], photos, failed: false }
}

export type DetailData = {
  material: MaterialRow
  pieces: Piece[]
  fields: Field[]
  values: FieldValue[]
  photoUrl: string | null
  /** Ausleihen je Stück im laufenden Jahr (A30). */
  stats: PieceStat[]
}

async function fetchDetail(id: string): Promise<DetailData> {
  const { data, error } = await supabase.from('ma_materials_v').select(MATERIAL_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new Response('Fehler', { status: 500 })
  if (!data) throw redirect('/materialausleihe')
  const material = data as unknown as MaterialRow
  const [pieces, fields, values, photos, stats] = await Promise.all([
    supabase.from('ma_pieces_v').select(PIECE_COLUMNS).eq('material_id', id).order('number'),
    supabase.from('ma_fields').select('id, material_id, name, field_type, sort_order').eq('material_id', id).order('sort_order'),
    supabase
      .from('ma_field_values')
      .select('piece_id, field_id, value_text, value_date, value_number, ma_fields!inner(material_id)')
      .eq('ma_fields.material_id', id),
    signedPhotoUrls([material.photo_path]),
    loadStats(yearPeriod(currentYear())),
  ])
  if (pieces.error || fields.error || values.error) throw new Response('Fehler', { status: 500 })
  return {
    material,
    pieces: ((pieces.data ?? []) as unknown as Piece[]).sort((a, b) => compareNumbers(a.number, b.number)),
    fields: (fields.data ?? []) as Field[],
    values: ((values.data ?? []) as unknown as FieldValue[]).map(({ piece_id, field_id, value_text, value_date, value_number }) => ({
      piece_id,
      field_id,
      value_text,
      value_date,
      value_number,
    })),
    photoUrl: material.photo_path ? (photos[material.photo_path] ?? null) : null,
    stats: stats ?? [],
  }
}

export async function loadDetail({ params }: LoaderFunctionArgs): Promise<DetailData & { access: MaAccess }> {
  const access = await loadMaAccess()
  return { ...(await fetchDetail(params.id!)), access }
}

export type EditData = { categories: Category[]; detail: (DetailData & { sizes: Size[] }) | null }

export async function loadNewMaterial(): Promise<EditData> {
  await requireMaEdit()
  return { categories: await loadCategories(), detail: null }
}

export async function loadEditMaterial({ params }: LoaderFunctionArgs): Promise<EditData> {
  await requireMaEdit()
  const [detail, categories, sizes] = await Promise.all([
    fetchDetail(params.id!),
    loadCategories(),
    supabase.from('ma_sizes').select('id, name, sort_order').eq('material_id', params.id!).gte('sort_order', 0).order('sort_order'),
  ])
  // Ohne Größen sähe das Formular aus wie ein Material „ohne Größen“
  if (sizes.error) throw new Response('Fehler', { status: 500 })
  return { categories, detail: { ...detail, sizes: (sizes.data ?? []) as Size[] } }
}

/** Startseite (A13, P13): Zahl der Stücke mit überfälliger Prüfung. */
export async function loadOverdueCount(): Promise<number> {
  const { data, error } = await supabase.from('ma_materials_v').select('pieces_overdue')
  if (error || !data) return 0
  return (data as { pieces_overdue: number }[]).reduce((sum, r) => sum + Number(r.pieces_overdue), 0)
}
