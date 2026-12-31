import { useSearchParams } from 'react-router-dom'
import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'
import { useDsAccess, viewReferate } from '@/features/ds/access'
import { hrefWith } from '@/lib/url'

// Rahmen des Dashboards (spec.md DS v0.2 Abschnitt 6); Budgetpflege nur mit dem Kennzeichen „darf Budget pflegen“,
// Budget und Gruppen nur mit wählbarem Referat. Die gewählte Sicht wandert beim Wechsel der Seite mit.
export function DsLayout() {
  const access = useDsAccess()
  const [params] = useSearchParams()
  const sicht = params.get('sicht')
  const item = (path: string, label: string, isActive: NavItem['isActive']): NavItem => ({ to: hrefWith(path, { sicht }), label, isActive })
  const items = [item('/dashboard', 'Überblick', (p) => p === '/dashboard' || p === '/dashboard/')]
  if (viewReferate(access).length > 0) {
    items.push(
      item('/dashboard/budget', 'Budget', (p) => p.startsWith('/dashboard/budget') && !p.startsWith('/dashboard/budget/pflege')),
      item('/dashboard/gruppen', 'Gruppen', (p) => p.startsWith('/dashboard/gruppen')),
    )
  }
  items.push(item('/dashboard/verein', 'Verein', (p) => p.startsWith('/dashboard/verein')))
  if (access.maintain) items.push({ to: '/dashboard/budget/pflege', label: 'Budgetpflege' })
  return <ModuleLayout label="Dashboard" items={items} className="print:hidden" band />
}
