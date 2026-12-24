import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'

const NAV: NavItem[] = [
  { to: '/tk', label: 'Planungen', isActive: (p) => p === '/tk' || /^\/tk\/(?!auswertung)/.test(p) },
  { to: '/tk/auswertung', label: 'Auswertung', isActive: (p) => p.startsWith('/tk/auswertung') },
]

// T018: Rahmen der Planungshilfe mit Navigation „Planungen · Auswertung“ (spec.md TK 6); der Loader prüft TK ≥ lesen.
export function TkLayout() {
  return <ModuleLayout label="Planungshilfe Touren und Kurse" items={NAV} />
}
