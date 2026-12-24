// Seiten des Moduls Anwesenheitserfassung: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadEzAccess } from '@/features/ez/access'
import { loadEventDetail } from '@/features/ez/detail/data'
import { EinsatzDetailPage } from '@/features/ez/detail/EinsatzDetailPage'
import { EinsatzBearbeitenPage } from '@/features/ez/erfassen/EinsatzBearbeitenPage'
import { EinsatzNeuPage } from '@/features/ez/erfassen/EinsatzNeuPage'
import { loadEditEvent, loadNewEvent } from '@/features/ez/erfassen/data'
import { loadReport } from '@/features/ez/kletterhalle/data'
import { KletterhallePage } from '@/features/ez/kletterhalle/KletterhallePage'
import { EzLayout } from '@/features/ez/EzLayout'
import { EinsaetzePage } from '@/features/ez/liste/EinsaetzePage'
import { loadEventList } from '@/features/ez/liste/data'

export const layout = { loader: loadEzAccess, element: <EzLayout /> }
export const einsaetze = { loader: loadEventList, element: <EinsaetzePage /> }
export const einsatzNeu = { loader: loadNewEvent, element: <EinsatzNeuPage /> }
export const kletterhalle = { loader: loadReport, element: <KletterhallePage /> }
export const einsatz = { loader: loadEventDetail, element: <EinsatzDetailPage /> }
export const einsatzBearbeiten = { loader: loadEditEvent, element: <EinsatzBearbeitenPage /> }
