import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'
import { useDsAccess } from '@/features/ds/access'

const DASHBOARD: NavItem = {
  to: '/dashboard',
  label: 'Dashboard',
  isActive: (p) => p === '/dashboard' || p.startsWith('/dashboard/budget/posten') || p.startsWith('/dashboard/gruppen/'),
}
const VEREIN: NavItem = { to: '/dashboard/verein', label: 'Verein' }
const PFLEGE: NavItem = { to: '/dashboard/budget/pflege', label: 'Budgetpflege' }

// Rahmen des Dashboards (spec.md DS v0.2 Abschnitt 6); Budgetpflege nur mit dem Kennzeichen „darf Budget pflegen“.
export function DsLayout() {
  const { maintain } = useDsAccess()
  return <ModuleLayout label="Dashboard" items={maintain ? [DASHBOARD, VEREIN, PFLEGE] : [DASHBOARD, VEREIN]} className="print:hidden" />
}
