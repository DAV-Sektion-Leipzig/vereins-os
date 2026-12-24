// Fotos der Materialausleihe (spec.md MA 2.4, R15, A10; plan.md P8, P9): im Browser auf höchstens 1600 px als WebP
// verkleinern, nach <material_id>/<uuid>.webp hochladen, Pfad über ma_set_photo setzen, alte Datei löschen.
import { photoFileOk, targetSize } from '@/features/ma/filter'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { supabase } from '@/lib/supabase'

const BUCKET = 'ma-photos'

/** Signierte URLs (1 Stunde) für alle Fotos einer Seite in einem Aufruf. */
export async function signedPhotoUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))]
  if (list.length === 0) return {}
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(list, 3600)
  if (error || !data) return {}
  const result: Record<string, string> = {}
  for (const entry of data) if (entry.path && entry.signedUrl) result[entry.path] = entry.signedUrl
  return result
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image'))
    }
    img.src = url
  })
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
}

/** Verkleinert auf ≤ 1600 px als WebP (Qualität 0,8; über 1 MB erneut mit 0,6). */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const img = await loadImage(file)
  const size = targetSize(img.naturalWidth, img.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  canvas.getContext('2d')!.drawImage(img, 0, 0, size.width, size.height)
  let blob = await toBlob(canvas, 0.8)
  if (blob && blob.size > 1024 * 1024) blob = await toBlob(canvas, 0.6)
  if (!blob) throw new Error('blob')
  return blob
}

export type PhotoResult = { data: null; error: string | null }

/** Lädt ein neues Foto hoch und setzt es am Material; das alte Foto wird danach entfernt. */
export async function uploadPhoto(materialId: string, file: File): Promise<PhotoResult> {
  if (!photoFileOk(file.type, file.size)) return { data: null, error: MA_MESSAGES.photoInvalid }
  let blob: Blob
  try {
    blob = await shrinkPhoto(file)
  } catch {
    return { data: null, error: MA_MESSAGES.photoInvalid }
  }
  const path = `${materialId}/${crypto.randomUUID()}.webp`
  const upload = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', upsert: false })
  if (upload.error) return { data: null, error: MA_MESSAGES.photoFailed }
  const res = await maRpc<string | null>('ma_set_photo', { p_material: materialId, p_path: path })
  if (res.error !== null) {
    await supabase.storage.from(BUCKET).remove([path])
    return { data: null, error: res.error }
  }
  await removePhotoFile(res.data)
  return { data: null, error: null }
}

/** Entfernt das Foto eines Materials. */
export async function clearPhoto(materialId: string): Promise<PhotoResult> {
  const res = await maRpc<string | null>('ma_set_photo', { p_material: materialId, p_path: null })
  if (res.error !== null) return { data: null, error: res.error }
  await removePhotoFile(res.data)
  return { data: null, error: null }
}

/** Alte Datei löschen; ein Fehler ist harmlos (verwaiste Dateien, A10). */
export async function removePhotoFile(path: string | null): Promise<void> {
  if (path) await supabase.storage.from(BUCKET).remove([path])
}
