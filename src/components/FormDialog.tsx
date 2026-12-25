import type { FormEvent, ReactNode } from 'react'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const SIZES = { md: 'sm:max-w-md', lg: 'sm:max-w-lg', xl: 'sm:max-w-2xl' }

type Props = {
  /** Nur nötig, wenn der Dialog dauerhaft eingebunden ist; sonst bedingt rendern. */
  open?: boolean
  title: string
  description?: ReactNode
  children: ReactNode
  submitLabel: string
  pendingLabel?: string
  /** Standard „Abbrechen“; anders, wenn die Aktion selbst ein Abbrechen oder Absagen ist. */
  cancelLabel?: string
  pending: boolean
  error: string | null
  destructive?: boolean
  size?: keyof typeof SIZES
  submitDisabled?: boolean
  /** Schaltflächen am Handy 44 px hoch, z. B. bei der Übergabe von Material. */
  touch?: boolean
  /** Weitere Schaltfläche links neben „Abbrechen“, z. B. „Korrektur entfernen“. */
  extra?: ReactNode
  onSubmit: () => void
  onClose: () => void
}

/** Dialog mit Eingaben. Enter speichert; während des Speicherns nicht schließbar und nicht doppelt absendbar. */
export function FormDialog({
  open = true,
  title,
  description,
  children,
  submitLabel,
  pendingLabel = 'Wird gespeichert …',
  cancelLabel = 'Abbrechen',
  pending,
  error,
  destructive,
  size = 'md',
  submitDisabled = false,
  touch = false,
  extra,
  onSubmit,
  onClose,
}: Props) {
  function submit(e: FormEvent) {
    e.preventDefault()
    // Dialoge liegen im Portal, React reicht das Absenden trotzdem an ein umgebendes Formular weiter
    e.stopPropagation()
    if (!pending && !submitDisabled) onSubmit()
  }
  const buttonSize = touch ? 'h-11 sm:h-8' : undefined
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent className={cn('max-h-[90dvh] overflow-y-auto', SIZES[size])}>
        <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="pr-8">{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children}
          <FormError text={error} />
          <DialogFooter className="flex-wrap">
            {extra}
            <Button type="button" variant="outline" className={buttonSize} onClick={onClose} disabled={pending}>
              {cancelLabel}
            </Button>
            <Button type="submit" variant={destructive ? 'destructive' : 'default'} className={buttonSize} disabled={pending || submitDisabled}>
              {pending ? pendingLabel : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
