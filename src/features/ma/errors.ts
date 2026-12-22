// Fehlercodes der Materialausleihe → Meldungen nach docs/specs/ad-administration/contracts/error-codes.md
// (Abschnitt MA; spec.md MA v0.2 Abschnitt 2.3). Codes anderer Module übernimmt toMessage.
import { MESSAGES, toMessage } from '@/lib/errors'

/** Wofür der Aufruf war: bestimmt die Meldung bei MA_NAME_TAKEN, MA_DATE_FUTURE und MA_VALUE_INVALID. */
export type MaContext = 'material' | 'category' | 'field' | 'size' | 'inspection' | 'purchase' | 'date' | 'number' | 'amount'

export const MA_MESSAGES = {
  forbidden: 'Dafür fehlt dir das Recht.',
  nameTakenMaterial: 'Dieses Material gibt es in der Kategorie schon.',
  nameTakenCategory: 'Diese Kategorie gibt es schon.',
  nameTakenField: 'Dieses Zusatzfeld gibt es schon.',
  nameTakenSize: 'Diese Größe gibt es schon.',
  categoryInUse: 'Der Kategorie ist noch Material zugeordnet.',
  countRequired: 'Bitte gib eine Anzahl von mindestens 1 an.',
  sizeInUse: 'Zu dieser Größe gibt es noch Stücke.',
  sizesLocked: 'Größen kannst du nur ergänzen, wenn das Material schon Größen hat.',
  sizeRequired: 'Bitte wähle eine Größe.',
  noteRequired: 'Bitte beschreibe kurz, was los ist.',
  retiredLocked: 'Ausgesonderte Stücke kann nur die Geschäftsstelle zurückholen.',
  inspectionFuture: 'Die letzte Prüfung kann nicht in der Zukunft liegen.',
  purchaseFuture: 'Das Anschaffungsdatum kann nicht in der Zukunft liegen.',
  fieldTypeLocked: 'Die Art kannst du nicht mehr ändern, weil schon Werte eingetragen sind.',
  invalidDate: 'Bitte gib ein Datum ein.',
  invalidNumber: 'Bitte gib eine Zahl ein.',
  invalidAmount: 'Bitte gib einen gültigen Betrag ein.',
  // Nur Frontend (spec.md 5, 6)
  photoInvalid: 'Bitte lade ein Foto (JPG, PNG oder WebP) bis 10 MB hoch.',
  photoFailed: 'Das Foto konnte nicht hochgeladen werden. Bitte versuche es erneut.',
  empty: 'Es ist noch kein Material angelegt.',
  noMatch: 'Kein Material passt zu deiner Suche.',
  fewerPieces: 'Weniger Stücke? Sondere das Stück aus.',
} as const

function field(value: unknown, key: string): string {
  if (typeof value !== 'object' || value === null) return ''
  const v = (value as Record<string, unknown>)[key]
  return typeof v === 'string' ? v : ''
}

const SIMPLE: Record<string, string> = {
  MA_FORBIDDEN: MA_MESSAGES.forbidden,
  MA_CATEGORY_IN_USE: MA_MESSAGES.categoryInUse,
  MA_COUNT_REQUIRED: MA_MESSAGES.countRequired,
  MA_SIZE_IN_USE: MA_MESSAGES.sizeInUse,
  MA_SIZES_LOCKED: MA_MESSAGES.sizesLocked,
  MA_SIZE_REQUIRED: MA_MESSAGES.sizeRequired,
  MA_NOTE_REQUIRED: MA_MESSAGES.noteRequired,
  MA_RETIRED_LOCKED: MA_MESSAGES.retiredLocked,
  MA_FIELD_TYPE_LOCKED: MA_MESSAGES.fieldTypeLocked,
  MA_NOT_FOUND: MESSAGES.unexpected,
}

export function maMessage(error: unknown, context?: MaContext): string {
  const code = field(error, 'message')
  if (code === 'MA_NAME_TAKEN') {
    if (context === 'category') return MA_MESSAGES.nameTakenCategory
    if (context === 'field') return MA_MESSAGES.nameTakenField
    if (context === 'size') return MA_MESSAGES.nameTakenSize
    return MA_MESSAGES.nameTakenMaterial
  }
  if (code === 'MA_DATE_FUTURE') return context === 'purchase' ? MA_MESSAGES.purchaseFuture : MA_MESSAGES.inspectionFuture
  if (code === 'MA_VALUE_INVALID') {
    if (context === 'date') return MA_MESSAGES.invalidDate
    if (context === 'number') return MA_MESSAGES.invalidNumber
    if (context === 'amount' || context === 'material') return MA_MESSAGES.invalidAmount
    return MESSAGES.unexpected
  }
  if (code in SIMPLE) return SIMPLE[code]
  return toMessage(error).text
}
