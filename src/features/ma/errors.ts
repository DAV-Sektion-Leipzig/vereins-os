// Fehlercodes der Materialausleihe → Meldungen nach docs/specs/ad-administration/contracts/error-codes.md
// (Abschnitt MA; spec.md MA 2.3 und B2.3). Codes anderer Module übernimmt toMessage.
import { MESSAGES, toMessage } from '@/lib/errors'
import { formatDate, formatEuro } from '@/lib/format'

/** Wofür der Aufruf war: bestimmt die Meldung bei MA_NAME_TAKEN, MA_DATE_FUTURE und MA_VALUE_INVALID. */
export type MaContext = 'material' | 'category' | 'field' | 'size' | 'inspection' | 'purchase' | 'date' | 'number' | 'amount' | 'piece-number' | 'loan' | 'return'

export const MA_MESSAGES = {
  forbidden: 'Dafür fehlt dir das Recht.',
  nameTakenMaterial: 'Dieses Material gibt es in der Kategorie schon.',
  nameTakenCategory: 'Diese Kategorie gibt es schon.',
  nameTakenField: 'Dieses Zusatzfeld gibt es schon.',
  nameTakenSize: 'Diese Größe gibt es schon.',
  categoryInUse: 'Der Kategorie ist noch Material zugeordnet.',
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
  // Ausleihen (spec.md B2.3)
  borrowerRequired: 'Bitte gib an, für wen die Ausleihe ist.',
  emailInvalid: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  personNotActive: 'Diese Person ist nicht als aktiv geführt.',
  piecesRequired: 'Bitte wähle mindestens ein Stück.',
  dateOrder: 'Die Rückgabe kann nicht vor der Ausgabe liegen.',
  datePast: 'Die Ausgabe kann nicht in der Vergangenheit liegen.',
  loanLocked: 'Diese Ausleihe kannst du nicht mehr ändern.',
  rangeTooLong: 'Bitte wähle höchstens drei Monate.',
  hasLoans: 'Dieses Material war schon ausgeliehen. Sondere die Stücke aus, statt es zu löschen.',
  invalidPrice: 'Bitte gib einen Betrag ab 0 ein.',
  // Ausgabe und Rücknahme (spec.md C2.4)
  reasonRequired: 'Bitte gib einen Grund an.',
  piecesUnchecked: 'Bitte hake alle Stücke ab.',
  piecesUncheckedReturn: 'Bitte prüfe alle Stücke.',
  paymentMissing: 'Bitte bestätige zuerst, dass Gebühr und Kaution eingegangen sind.',
  loanDateFuture: 'Das Datum kann nicht in der Zukunft liegen.',
  returnBeforeIssue: 'Die Rücknahme kann nicht vor der Ausgabe liegen.',
  loanExpired: 'Der Zeitraum ist vorbei. Bitte wähle einen neuen.',
  loanOverdue: 'Diese Ausleihe ist überfällig und lässt sich nicht mehr verlängern.',
  nothingToRefund: 'Hier ist nichts zurückzuzahlen.',
  handoverRequired: 'Bitte gib die Übergabezeit an.',
  resetLocked: 'Das lässt sich nicht mehr zurücksetzen.',
  // Homepage (spec.md D4.4)
  publicSettings: 'Bitte trage zuerst Bankverbindung, Ausleihordnung und Datenschutzhinweis ein.',
  urlInvalid: 'Bitte gib einen Link ein, der mit https:// beginnt.',
  leadDays: 'Bitte gib beim Vorlauf eine Zahl von 0 bis 30 ein.',
  maxWeeks: 'Bitte gib bei der längsten Dauer eine Zahl von 1 bis 12 ein.',
  notWednesday: 'Bitte wähle einen Mittwoch.',
  // Nummer eines Stücks (Product Owner 23.12.2026)
  numberRequired: 'Bitte gib jedem neuen Stück eine Nummer.',
  numberTooLong: 'Eine Nummer hat höchstens 20 Zeichen.',
  numberInvalid: 'Bitte gib eine Nummer mit 1 bis 20 Zeichen ein.',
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
  MA_COUNT_REQUIRED: MA_MESSAGES.numberRequired,
  MA_SIZE_IN_USE: MA_MESSAGES.sizeInUse,
  MA_SIZES_LOCKED: MA_MESSAGES.sizesLocked,
  MA_SIZE_REQUIRED: MA_MESSAGES.sizeRequired,
  MA_NOTE_REQUIRED: MA_MESSAGES.noteRequired,
  MA_RETIRED_LOCKED: MA_MESSAGES.retiredLocked,
  MA_FIELD_TYPE_LOCKED: MA_MESSAGES.fieldTypeLocked,
  MA_NOT_FOUND: MESSAGES.unexpected,
  MA_BORROWER_REQUIRED: MA_MESSAGES.borrowerRequired,
  MA_EMAIL_INVALID: MA_MESSAGES.emailInvalid,
  MA_PERSON_NOT_ACTIVE: MA_MESSAGES.personNotActive,
  MA_PIECES_REQUIRED: MA_MESSAGES.piecesRequired,
  MA_DATE_ORDER: MA_MESSAGES.dateOrder,
  MA_DATE_PAST: MA_MESSAGES.datePast,
  MA_LOAN_LOCKED: MA_MESSAGES.loanLocked,
  MA_RANGE_TOO_LONG: MA_MESSAGES.rangeTooLong,
  MA_HAS_LOANS: MA_MESSAGES.hasLoans,
  MA_REASON_REQUIRED: MA_MESSAGES.reasonRequired,
  MA_PAYMENT_MISSING: MA_MESSAGES.paymentMissing,
  MA_LOAN_EXPIRED: MA_MESSAGES.loanExpired,
  MA_LOAN_OVERDUE: MA_MESSAGES.loanOverdue,
  MA_NOTHING_TO_REFUND: MA_MESSAGES.nothingToRefund,
  MA_RESET_LOCKED: MA_MESSAGES.resetLocked,
  MA_PUBLIC_SETTINGS: MA_MESSAGES.publicSettings,
  MA_IBAN_INVALID: MESSAGES.ibanInvalid,
  MA_URL_INVALID: MA_MESSAGES.urlInvalid,
}

/** Tag und Monat, z. B. „13.01.“. */
export const formatDayMonth = (iso: string): string => formatDate(iso).slice(0, 6)

/** Einzelheiten zu einem Stück aus `details` (MA_PIECE_TAKEN, MA_PIECE_UNAVAILABLE), ohne Namen. */
export type PieceDetail = { material: string; number: string; starts_on?: string; ends_on?: string }

export function pieceDetail(error: unknown): PieceDetail | null {
  try {
    const d = JSON.parse(field(error, 'details')) as { material?: unknown; number?: unknown }
    if (typeof d.material !== 'string' || (typeof d.number !== 'string' && typeof d.number !== 'number')) return null
    return { ...(d as PieceDetail), number: String(d.number) }
  } catch {
    return null
  }
}

/** „Die Nummer KG-01 gibt es schon bei Kindergurt.“ bzw. doppelt eingegeben (MA_NUMBER_TAKEN). */
export function numberTakenMessage(error: unknown): string {
  try {
    const d = JSON.parse(field(error, 'details')) as { number?: unknown; material?: unknown }
    if (typeof d.number !== 'string') return 'Diese Nummer gibt es schon.'
    if (typeof d.material === 'string') return `Die Nummer ${d.number} gibt es schon bei ${d.material}.`
    return `Die Nummer ${d.number} steht doppelt in deiner Eingabe.`
  } catch {
    return 'Diese Nummer gibt es schon.'
  }
}

export function takenMessage(number: string, startsOn: string, endsOn: string): string {
  return `Stück Nr. ${number} ist vom ${formatDayMonth(startsOn)} bis ${formatDayMonth(endsOn)} schon ausgeliehen.`
}

/** Betrag oder Material aus `details` (MA_DEPOSIT_TOO_HIGH, MA_RETAINED_TOO_HIGH, MA_FEE_MISSING). */
function detailValue(error: unknown, key: 'amount' | 'material'): unknown {
  try {
    return (JSON.parse(field(error, 'details')) as Record<string, unknown>)[key]
  } catch {
    return undefined
  }
}

export function maMessage(error: unknown, context?: MaContext): string {
  const code = field(error, 'message')
  if (code === 'MA_NAME_TAKEN') {
    if (context === 'category') return MA_MESSAGES.nameTakenCategory
    if (context === 'field') return MA_MESSAGES.nameTakenField
    if (context === 'size') return MA_MESSAGES.nameTakenSize
    return MA_MESSAGES.nameTakenMaterial
  }
  if (code === 'MA_DATE_FUTURE' && (context === 'loan' || context === 'return')) return MA_MESSAGES.loanDateFuture
  if (code === 'MA_DATE_ORDER' && context === 'return') return MA_MESSAGES.returnBeforeIssue
  if (code === 'MA_PIECES_UNCHECKED') return context === 'return' ? MA_MESSAGES.piecesUncheckedReturn : MA_MESSAGES.piecesUnchecked
  if (code === 'MA_DEPOSIT_TOO_HIGH' || code === 'MA_RETAINED_TOO_HIGH') {
    const amount = Number(detailValue(error, 'amount'))
    if (!Number.isFinite(amount)) return MESSAGES.unexpected
    return code === 'MA_DEPOSIT_TOO_HIGH' ? `Die Kaution kann nicht höher sein als ${formatEuro(amount)}.` : `Du kannst höchstens ${formatEuro(amount)} einbehalten.`
  }
  if (code === 'MA_FEE_MISSING') {
    const name = detailValue(error, 'material')
    return typeof name === 'string' ? `Beim Material ${name} fehlt die Ausleihgebühr.` : 'Beim Material fehlt die Ausleihgebühr.'
  }
  if (code === 'MA_DATE_FUTURE') return context === 'purchase' ? MA_MESSAGES.purchaseFuture : MA_MESSAGES.inspectionFuture
  if (code === 'MA_VALUE_INVALID') {
    if (context === 'date') return MA_MESSAGES.invalidDate
    if (context === 'number') return MA_MESSAGES.invalidNumber
    if (context === 'piece-number') return MA_MESSAGES.numberInvalid
    if (context === 'amount' || context === 'material') return MA_MESSAGES.invalidAmount
    return MESSAGES.unexpected
  }
  if (code === 'MA_NUMBER_TAKEN') return numberTakenMessage(error)
  if (code === 'MA_PIECE_TAKEN' || code === 'MA_PIECE_UNAVAILABLE' || code === 'MA_PIECE_NOT_BACK') {
    const d = pieceDetail(error)
    if (!d) return MESSAGES.unexpected
    if (code === 'MA_PIECE_NOT_BACK') return `Stück ${d.number} ist noch nicht zurück.`
    if (code === 'MA_PIECE_UNAVAILABLE') return `Stück Nr. ${d.number} ist defekt oder ausgesondert.`
    return d.starts_on && d.ends_on ? takenMessage(d.number, d.starts_on, d.ends_on) : MESSAGES.unexpected
  }
  if (code in SIMPLE) return SIMPLE[code]
  return toMessage(error).text
}
