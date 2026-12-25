import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'
import { useFiAccess } from '@/features/fi/access'

const SETTLEMENTS: NavItem = { to: '/fi', label: 'Abrechnungen', isActive: (p) => p === '/fi' || p.startsWith('/fi/abrechnung') }
const RUNS: NavItem = { to: '/fi/auszahlungen', label: 'Auszahlungsrunden' }
const COLLECTIONS: NavItem = { to: '/fi/einzug', label: 'Buchungsläufe' }
const CLIMBING: NavItem = { to: '/fi/kletterhalle', label: 'Punktekonto Kletterhalle' }

// FT11, FT23 (spec.md FI 6, 12.4): Rahmen der Finanzen; Auszahlungsrunden, Buchungsläufe und Kletterhalle nur mit
// „FI verwalten“.
export function FiLayout() {
  const { canManage } = useFiAccess()
  return <ModuleLayout label="Finanzen" items={canManage ? [SETTLEMENTS, RUNS, COLLECTIONS, CLIMBING] : [SETTLEMENTS]} />
}
