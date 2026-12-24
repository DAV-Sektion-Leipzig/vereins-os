import { ModuleLayout, type NavItem } from '@/components/ModuleLayout'
import { useEaAccess } from './access'

const NAV: (NavItem & { manageOnly: boolean })[] = [
  { to: '/ea/aktive', label: 'Aktive', manageOnly: false },
  { to: '/ea/ablauf', label: 'Ablauf', manageOnly: false },
  { to: '/ea/gremien', label: 'Gremien', manageOnly: true },
  { to: '/ea/eigenschaftsarten', label: 'Eigenschaftsarten', manageOnly: true },
  { to: '/ea/qualifikationsarten', label: 'Qualifikationsarten', manageOnly: true },
  { to: '/ea/stammdaten', label: 'Referate und Gremien', manageOnly: true },
]

// T032: Rahmen des Ehrenamtsmanagements mit Navigation nach A6; der Loader (access.ts) prüft EA ≥ lesen.
export function EaLayout() {
  const { canManage } = useEaAccess()
  return <ModuleLayout label="Ehrenamtsmanagement" items={NAV.filter((item) => canManage || !item.manageOnly)} />
}
