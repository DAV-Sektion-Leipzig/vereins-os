import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'

const NAV: NavItem[] = [
  { to: '/schnittstellen', label: 'Anbindungen', isActive: (pathname) => pathname === '/schnittstellen' },
  { to: '/schnittstellen/vorlagen', label: 'Vorlagen' },
  { to: '/schnittstellen/postausgang', label: 'Postausgang' },
  { to: '/schnittstellen/zahlungen', label: 'Zahlungen' },
  { to: '/schnittstellen/protokoll', label: 'Protokoll' },
]

// Rahmen der Seite „Schnittstellen“ mit fünf Reitern (spec.md SC v0.2 Abschnitt 6).
export function ScLayout() {
  return <ModuleLayout label="Schnittstellen" items={NAV} />
}
