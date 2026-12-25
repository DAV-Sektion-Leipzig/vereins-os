import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'
import { useMaAccess } from '@/features/ma/access'

const PLAN: NavItem = { to: '/materialausleihe/belegung', label: 'Belegungsplan' }
const LOANS: NavItem = { to: '/materialausleihe/ausleihen', label: 'Ausleihen' }
const REFUNDS: NavItem = { to: '/materialausleihe/rueckzahlungen', label: 'Rückzahlungen' }
const REPORT: NavItem = { to: '/materialausleihe/auswertung', label: 'Auswertung' }
/** Auch aktiv beim Material selbst, das direkt unter der Startseite des Moduls liegt. */
const STOCK: NavItem = {
  to: '/materialausleihe',
  label: 'Bestand',
  isActive: (pathname) => ![PLAN, LOANS, REFUNDS, REPORT].some((a) => pathname.startsWith(a.to)),
}

// Rahmen der Materialausleihe (spec.md MA B6, C6.7): Reiter; „Ausleihen“ und „Rückzahlungen“ nur mit MA bearbeiten. Der Loader prüft MA ≥ lesen.
export function MaLayout() {
  const { canEdit } = useMaAccess()
  return <ModuleLayout label="Materialausleihe" items={canEdit ? [STOCK, PLAN, LOANS, REFUNDS, REPORT] : [STOCK, PLAN, REPORT]} />
}
