// Auswertung der Gruppen (spec.md DS v0.3 Abschnitt 12): Texte, Vergleich zum Vorjahr und Steuerungshinweise. Kennzahlen,
// Ampeln und Status rechnet die Datenbank. Ohne Abhängigkeit zur Oberfläche, Tests unter scripts/ds-gruppen.
import { formatDate, personName, weekdayShort } from '@/lib/format'

export type Rating = 'ok' | 'warn' | 'bad' | null
export type GroupStatus = 'bad' | 'warn' | 'high' | 'ok' | 'none'

export type Figures = {
  /** Übernahmezeit bis Ende 2026 (R30): Werte aus Microsoft Forms, geschätzt. */
  estimated: boolean
  trainings: number
  cancelled: number | null
  participants: number
  present: number
  expected: number
  attendance: number | null
  under_ratio: number | null
  unchecked: number | null
  kids_per_supervisor: number | null
  trials: number | null
}

export type RatedFigures = Figures & {
  licensed: number | null
  helpers: number | null
  rating_attendance: Rating
  rating_cancelled: Rating
  rating_ratio: Rating
  rating_licensed: Rating
  status: GroupStatus
}

export type TrainingTime = { weekday: number; starts_at: string; ends_at: string }

export type Supervisor = {
  first_name: string
  preferred_name: string | null
  last_name: string
  role: 'group_lead' | 'trainer' | 'helper'
  since: string
  license_name: string | null
  license_until: string | null
  expires_soon: boolean
}

export type Training = {
  id: string
  date: string
  cancelled: boolean
  cancel_reason: string | null
  participants: number
  trials: number
  supervisors: number
  need: number | null
  ratio: 'ok' | 'under' | 'unchecked' | null
}

const whole = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })
const one = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

export function count(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`
}

/** „≈“ vor geschätzten Werten (R30). */
export function approx(text: string, estimated: boolean): string {
  return estimated && text !== '–' ? `≈ ${text}` : text
}

export function percent(value: number | null): string {
  return value === null ? '–' : `${whole.format(value)} %`
}

export function oneDecimal(value: number | null): string {
  return value === null ? '–' : one.format(value)
}

/** „2026-07-01“ → „2. Halbjahr 2026“ */
export function halfLabel(start: string): string {
  return `${start.slice(5, 7) === '01' ? 1 : 2}. Halbjahr ${start.slice(0, 4)}`
}

/** Erster Tag des Halbjahrs aus der Adresse („2026-2“); sonst null. */
export function parseHalf(value: string | null): string | null {
  const m = /^(\d{4})-([12])$/.exec(value ?? '')
  return m ? `${m[1]}-${m[2] === '1' ? '01' : '07'}-01` : null
}

export function halfParam(start: string): string {
  return `${start.slice(0, 4)}-${start.slice(5, 7) === '01' ? 1 : 2}`
}

/** Laufendes und die drei vorherigen Halbjahre, neuestes zuerst (R27). */
export function selectableHalves(current: string): string[] {
  let year = Number(current.slice(0, 4))
  let second = current.slice(5, 7) === '07'
  return Array.from({ length: 4 }, () => {
    const start = `${year}-${second ? '07' : '01'}-01`
    if (!second) year -= 1
    second = !second
    return start
  })
}

/** „Mo 16:30–18:00, Do 16:30–18:00“ */
export function timesText(times: TrainingTime[]): string {
  return times.length === 0 ? 'keine Trainingszeit' : times.map((t) => `${weekdayShort(t.weekday)} ${t.starts_at}–${t.ends_at}`).join(', ')
}

export type Delta = { text: string; tone: 'up' | 'down' | 'flat' }

/** Veränderung zum Vorjahr; grau, sobald ein neuer mit einem geschätzten Wert verglichen wird (R37). */
export function delta(current: number | null, previous: number | null, mixed: boolean, unit = ''): Delta | null {
  if (current === null || previous === null) return null
  const diff = Math.round(current) - Math.round(previous)
  const text = `${mixed ? '≈ ' : ''}${diff > 0 ? '▲' : diff < 0 ? '▼' : '±'} ${Math.abs(diff)}${unit}`
  return { text, tone: mixed || diff === 0 ? 'flat' : diff > 0 ? 'up' : 'down' }
}

/** Vorjahr nur, wenn es dort Trainings gab, sonst „neu“ (R29). */
export function attendanceDelta(current: Figures, previous: Figures): Delta | null {
  if (current.attendance === null) return null
  if (previous.trainings === 0) return { text: 'neu', tone: 'flat' }
  return delta(current.attendance, previous.attendance, previous.estimated && !current.estimated, ' Pkt.')
}

export function participantsDelta(current: Figures, previous: Figures): Delta | null {
  if (noParticipants(current) || current.trainings === 0) return null
  if (previous.trainings === 0) return { text: 'neu', tone: 'flat' }
  return delta(current.participants, previous.participants, previous.estimated && !current.estimated)
}

/** Trainings, aber keine Teilnehmer:innen erfasst (R38). */
export function noParticipants(f: Figures): boolean {
  return f.trainings > 0 && f.expected === 0 && f.participants === 0
}

export function ratioText(f: Figures): string {
  if (f.trainings === 0) return '–'
  if (f.estimated) return f.kids_per_supervisor === null ? '–' : `≈ ${oneDecimal(f.kids_per_supervisor)} Kinder je Betreuer:in`
  if ((f.under_ratio ?? 0) > 0) return `${f.under_ratio}× darunter`
  return f.unchecked === f.trainings ? 'nicht prüfbar' : 'eingehalten'
}

/** Grund für den Status in Kurzform, für den Überblick. */
export function reasonText(f: RatedFigures): string {
  const reasons = [
    f.rating_ratio === 'bad' || f.rating_ratio === 'warn' ? `Betreuungsschlüssel ${ratioText(f)}` : '',
    f.rating_licensed === 'bad' ? 'keine Trainer:in mit Lizenz' : '',
    f.rating_attendance === 'bad' || f.rating_attendance === 'warn' ? `Anwesenheit ${approx(percent(f.attendance), f.estimated)}` : '',
    f.rating_cancelled === 'warn' ? `${count(f.cancelled ?? 0, 'Training', 'Trainings')} abgesagt` : '',
    f.status === 'high' ? count(f.trials ?? 0, 'Probetraining', 'Probetrainings') : '',
  ]
  return reasons.filter(Boolean).join(', ')
}

/** Gruppen mit Hinweis; ohne Daten zählt nicht dazu. */
export function flaggedGroups<T extends { status: GroupStatus }>(groups: T[]): T[] {
  return groups.filter((g) => g.status !== 'ok' && g.status !== 'none')
}

const STATUS_RANK: Record<GroupStatus, number> = { bad: 0, warn: 1, high: 2, ok: 3, none: 4 }

export function byStatus<T extends { status: GroupStatus; name: string }>(groups: T[]): T[] {
  return [...groups].sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.name.localeCompare(b.name, 'de'))
}

/** Anwesenheit über mehrere Gruppen: Summe ÷ Summe (R40). */
export function totalAttendance(figures: Figures[]): number | null {
  const expected = figures.reduce((s, f) => s + f.expected, 0)
  return expected > 0 ? (figures.reduce((s, f) => s + f.present, 0) / expected) * 100 : null
}

export type Hint = { rating: 'bad' | 'warn' | 'high'; tag: string; advice: string; reason: string }

/** Steuerungshinweise mit Begründung (R45, Tabelle in sichten.md 4.1). */
export function hints(f: RatedFigures, supervisors: Supervisor[] | null, trainings: Training[]): Hint[] {
  const result: Hint[] = []
  if (f.rating_ratio === 'bad' || f.rating_ratio === 'warn') {
    const worst = trainings.filter((t) => t.ratio === 'under').sort((a, b) => (b.need ?? 0) - b.supervisors - ((a.need ?? 0) - a.supervisors))[0]
    result.push({
      rating: f.rating_ratio,
      tag: `Schlüssel ${f.under_ratio}×`,
      advice: 'Helfer:in für diese Gruppe suchen oder Gruppe teilen.',
      reason: worst
        ? `Am ${formatDate(worst.date)} waren ${count(worst.participants + worst.trials, 'Teilnehmer:in', 'Teilnehmer:innen')} mit ${count(worst.supervisors, 'Betreuer:in', 'Betreuer:innen')} da (nötig: ${worst.need}).`
        : `${count(f.under_ratio ?? 0, 'Training', 'Trainings')} mit zu wenig Betreuung.`,
    })
  }
  if (f.rating_licensed === 'bad' && f.status !== 'none') {
    result.push({
      rating: 'bad',
      tag: 'Betreuung',
      advice: 'Trainer:in mit Lizenz zuordnen – sonst gilt der Helfersatz und die Betreuung ist nicht abgesichert.',
      reason: 'Für diese Gruppe ist keine Trainer:in mit gültiger förderfähiger Lizenz eingetragen.',
    })
  }
  if (f.rating_attendance === 'bad' || f.rating_attendance === 'warn') {
    const noTrials = f.trials === 0
    result.push({
      rating: f.rating_attendance,
      tag: `Anwesenheit ${approx(percent(f.attendance), f.estimated)}`,
      advice: `Mit der Gruppenleitung sprechen: Trainingszeit, Ort oder Angebot passen?${noTrials ? ' Zusammenlegen prüfen.' : ''}`,
      reason: `Im Schnitt ${oneDecimal(f.present / f.trainings)} von ${oneDecimal(f.expected / f.trainings)} Teilnehmer:innen da${noTrials ? ', keine Probetrainings in den letzten 3 Monaten' : ''}.`,
    })
  }
  if (f.rating_cancelled === 'warn') {
    result.push({
      rating: 'warn',
      tag: `${f.cancelled} abgesagt`,
      advice: 'Gründe der Absagen ansehen, Vertretung organisieren.',
      reason: `${f.cancelled} von ${(f.cancelled ?? 0) + f.trainings} Trainings sind ausgefallen.`,
    })
  }
  // „Nachfrage hoch“ gilt auch neben einer Ampel, der Status zeigt dann die Ampel
  if ((f.trials ?? 0) >= 3 && f.expected > 0 && f.present * 100 >= f.expected * 80) {
    result.push({
      rating: 'high',
      tag: 'Nachfrage hoch',
      advice: 'Zweite Trainingszeit oder neue Gruppe prüfen.',
      reason: `${f.trials} Probetrainings in den letzten 3 Monaten bei ${percent(f.attendance)} Anwesenheit.`,
    })
  }
  for (const s of supervisors ?? []) {
    if (!s.expires_soon || !s.license_until) continue
    result.push({
      rating: 'warn',
      tag: 'Lizenz',
      advice: 'Fortbildung der Trainer:in ansprechen.',
      reason: `Die Lizenz von ${personName(s)} läuft am ${formatDate(s.license_until)} ab.`,
    })
  }
  return result
}
