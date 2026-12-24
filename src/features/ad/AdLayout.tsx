import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'

const NAV: NavItem[] = [
  { to: '/ad', label: 'Personen', isActive: (p) => p === '/ad' || p.startsWith('/ad/personen') },
  { to: '/ad/rechtevorlagen', label: 'Rechtevorlagen' },
  { to: '/ad/eigenschaftsarten', label: 'Eigenschaftsarten' },
  { to: '/ad/qualifikationsarten', label: 'Qualifikationsarten' },
  { to: '/ad/saetze', label: 'Sätze' },
  { to: '/ad/abrechnungsarten', label: 'Abrechnungsarten' },
  { to: '/ad/auszahlung', label: 'Auszahlung' },
  { to: '/ad/protokoll', label: 'Protokoll' },
]

// T067: Rahmen der Administration mit Navigation (contracts/routes.md); der Loader (access.ts) prüft AD ≥ lesen.
export function AdLayout() {
  return <ModuleLayout label="Administration" items={NAV} />
}
