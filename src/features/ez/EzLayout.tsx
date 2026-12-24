import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'
import { useEzAccess } from '@/features/ez/access'

const EVENTS: NavItem = { to: '/ez', label: 'Einsätze', isActive: (p) => p === '/ez' || /^\/ez\/(?!kletterhalle)/.test(p) }
const CLIMBING: NavItem = { to: '/ez/kletterhalle', label: 'Kontrolle Kletterhalle', isActive: (p) => p.startsWith('/ez/kletterhalle') }

// T020 (US-EZ-14): Rahmen der Anwesenheitserfassung mit Navigation „Einsätze · Kontrolle Kletterhalle“ (spec.md 6);
// Kontrolle Kletterhalle nur mit EZ ≥ bearbeiten oder Admin. Der Loader (access.ts) prüft EZ ≥ lesen.
export function EzLayout() {
  const { canEditAny, canReadAll } = useEzAccess()
  return <ModuleLayout label="Anwesenheitserfassung" items={canEditAny || canReadAll ? [EVENTS, CLIMBING] : [EVENTS]} />
}
