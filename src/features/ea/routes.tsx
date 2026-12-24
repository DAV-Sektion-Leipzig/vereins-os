// Seiten des Moduls Ehrenamtsmanagement: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadEaAccess } from '@/features/ea/access'
import { AblaufPage } from '@/features/ea/ablauf/AblaufPage'
import { loadExpiryList } from '@/features/ea/ablauf/data'
import { AktivePage } from '@/features/ea/aktive/AktivePage'
import { loadNewVolunteer, loadVolunteerDetail, loadVolunteers } from '@/features/ea/aktive/data'
import { PersonDetailPage } from '@/features/ea/aktive/PersonDetailPage'
import { PersonNeuPage } from '@/features/ea/aktive/PersonNeuPage'
import { EaLayout } from '@/features/ea/EaLayout'
import { loadGremien } from '@/features/ea/gremien/data'
import { GremienPage } from '@/features/ea/gremien/GremienPage'
import { loadStammdaten } from '@/features/ea/stammdaten/data'
import { StammdatenPage } from '@/features/ea/stammdaten/StammdatenPage'

export const layout = { loader: loadEaAccess, element: <EaLayout /> }
export const aktive = { loader: loadVolunteers, element: <AktivePage /> }
export const personNeu = { loader: loadNewVolunteer, element: <PersonNeuPage /> }
export const person = { loader: loadVolunteerDetail, element: <PersonDetailPage /> }
export const ablauf = { loader: loadExpiryList, element: <AblaufPage /> }
export const gremien = { loader: loadGremien, element: <GremienPage /> }
export const stammdaten = { loader: loadStammdaten, element: <StammdatenPage /> }
