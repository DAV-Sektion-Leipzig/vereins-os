import { useEffect, useRef, useState } from 'react'
import { CameraIcon, Trash2Icon } from 'lucide-react'
import { useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormError } from '@/features/gr/shared/ui'
import { MA_MESSAGES } from '@/features/ma/errors'
import { photoFileOk } from '@/features/ma/filter'
import { clearPhoto, uploadPhoto } from '@/features/ma/photo'
import { Photo } from '@/features/ma/ui'

type Props =
  | { mode: 'saved'; materialId: string; name: string; url: string | null }
  | { mode: 'pending'; name: string; file: File | null; onFileChange: (file: File | null) => void }

// US-MA-05 (spec.md MA 6.3, R15): Foto hochladen (Datei oder Kamera), ersetzen, entfernen. Beim Anlegen wird die Datei
// gemerkt und nach dem Speichern hochgeladen.
export function FotoUpload(props: Props) {
  const revalidator = useRevalidator()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)

  // Vorschau-URL beim Verlassen freigeben
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  function showPreview(file: File | null) {
    setPreview(file ? URL.createObjectURL(file) : null)
  }

  async function pick(file: File | undefined) {
    if (input.current) input.current.value = ''
    if (!file) return
    setError(null)
    if (!photoFileOk(file.type, file.size)) return setError(MA_MESSAGES.photoInvalid)
    if (props.mode === 'pending') {
      showPreview(file)
      return props.onFileChange(file)
    }
    setBusy(true)
    const res = await uploadPhoto(props.materialId, file)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    toast.success('Foto gespeichert.')
    revalidator.revalidate()
  }

  async function remove() {
    setError(null)
    if (props.mode === 'pending') {
      showPreview(null)
      return props.onFileChange(null)
    }
    setBusy(true)
    const res = await clearPhoto(props.materialId)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    toast.success('Foto entfernt.')
    revalidator.revalidate()
  }

  const url = props.mode === 'saved' ? props.url : preview
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <Photo url={url} name={props.name || 'Material'} className="size-24" />
        <div className="flex flex-col gap-2">
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            id="ma-photo"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()} className="h-11 sm:h-8">
              <CameraIcon data-icon="inline-start" aria-hidden="true" />
              {busy ? 'Wird hochgeladen …' : url ? 'Foto ersetzen' : 'Foto hochladen'}
            </Button>
            {url && (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => void remove()} className="h-11 sm:h-8">
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                Foto entfernen
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">JPG, PNG oder WebP bis 10 MB; wird automatisch verkleinert.</p>
        </div>
      </div>
      <FormError text={error} />
    </div>
  )
}
