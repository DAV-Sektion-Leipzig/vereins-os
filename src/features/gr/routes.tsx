// Seiten des Moduls Gruppen: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import type { LoaderFunctionArgs } from 'react-router-dom'
import { loadGrAccess, requireGrEdit } from '@/features/gr/access'
import { AufnahmenPage } from '@/features/gr/aufnahme/AufnahmenPage'
import { AufnahmePage } from '@/features/gr/aufnahme/AufnahmePage'
import { loadAdmission, loadPendingAdmissions } from '@/features/gr/aufnahme/data'
import { GrLayout } from '@/features/gr/GrLayout'
import { loadGroupOverview } from '@/features/gr/gruppen/data'
import { loadGroupDetail } from '@/features/gr/gruppen/detail'
import { loadPersonPage } from '@/features/gr/personen/data'
import { PersonPage } from '@/features/gr/personen/PersonPage'
import { GruppeDetailPage } from '@/features/gr/gruppen/GruppeDetailPage'
import { GruppeNeuPage } from '@/features/gr/gruppen/GruppeFormular'
import { GruppenPage } from '@/features/gr/gruppen/GruppenPage'

export const layout = { loader: loadGrAccess, element: <GrLayout /> }
export const gruppen = { loader: loadGroupOverview, element: <GruppenPage /> }
export const aufnahmen = { loader: loadPendingAdmissions, element: <AufnahmenPage /> }
export const gruppeNeu = { loader: requireGrEdit, element: <GruppeNeuPage /> }
export const gruppe = { loader: loadGroupDetail, element: <GruppeDetailPage /> }
export const person = { loader: loadPersonPage, element: <PersonPage /> }
export const aufnahme = {
  loader: async (args: LoaderFunctionArgs) => (await requireGrEdit(), loadAdmission(args)),
  element: <AufnahmePage />,
}
