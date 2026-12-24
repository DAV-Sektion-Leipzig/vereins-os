import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'

const NAV: NavItem[] = [
  { to: '/gr', label: 'Gruppen', isActive: (p) => p === '/gr' || p.startsWith('/gr/gruppen') || p.startsWith('/gr/personen') },
  { to: '/gr/aufnahmen', label: 'Aufnahmen offen' },
]

// T024 (US-GR-02): Rahmen des Moduls Gruppen mit Navigation „Gruppen · Aufnahmen offen“ (spec.md 6);
// der Loader (access.ts) prüft GR ≥ lesen.
export function GrLayout() {
  return <ModuleLayout label="Gruppen" items={NAV} />
}
