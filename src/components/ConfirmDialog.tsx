import type { ReactNode } from 'react'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Props = {
  /** Nur nötig, wenn der Dialog dauerhaft eingebunden ist; sonst bedingt rendern. */
  open?: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  pendingLabel: string
  /** Standard „Abbrechen“; anders, wenn die Aktion selbst ein Abbrechen ist. */
  cancelLabel?: string
  pending: boolean
  error: string | null
  destructive?: boolean
  onConfirm: () => void
  onClose: () => void
  /** Nur nötig, wenn der linke Knopf etwas anderes tut als das Schließen mit Escape oder Tipp daneben. */
  onCancel?: () => void
}

/** Rückfrage ohne Eingaben, z. B. vor dem Löschen. Während des Speicherns nicht schließbar. */
export function ConfirmDialog({ open = true, title, children, confirmLabel, pendingLabel, cancelLabel = 'Abbrechen', pending, error, destructive, onConfirm, onClose, onCancel = onClose }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {children && <DialogDescription>{children}</DialogDescription>}
        </DialogHeader>
        <FormError text={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? 'destructive' : 'default'} onClick={onConfirm} disabled={pending}>
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
