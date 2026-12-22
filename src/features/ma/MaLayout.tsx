import { Outlet } from 'react-router-dom'

// Rahmen der Materialausleihe (spec.md MA 6); der Loader der Route prüft MA ≥ lesen.
export function MaLayout() {
  return <Outlet />
}
