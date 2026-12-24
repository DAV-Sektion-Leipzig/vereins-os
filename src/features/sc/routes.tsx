// Seiten des Moduls Schnittstellen: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadScAccess } from '@/features/sc/access'
import { AnbindungenPage } from '@/features/sc/AnbindungenPage'
import { loadConnections, loadLog, loadOccasions, loadOutbox, loadPayments } from '@/features/sc/data'
import { PostausgangPage } from '@/features/sc/PostausgangPage'
import { ProtokollPage } from '@/features/sc/ProtokollPage'
import { ScLayout } from '@/features/sc/ScLayout'
import { VorlagenPage } from '@/features/sc/VorlagenPage'
import { ZahlungenPage } from '@/features/sc/ZahlungenPage'

export const layout = { loader: loadScAccess, element: <ScLayout /> }
export const anbindungen = { loader: loadConnections, element: <AnbindungenPage /> }
export const vorlagen = { loader: loadOccasions, element: <VorlagenPage /> }
export const postausgang = { loader: loadOutbox, element: <PostausgangPage /> }
export const zahlungen = { loader: loadPayments, element: <ZahlungenPage /> }
export const protokoll = { loader: loadLog, element: <ProtokollPage /> }
