// Seiten des Moduls Finanzen: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadFiAccess } from '@/features/fi/access'
import { AuszahlungenPage } from '@/features/fi/auszahlungen/AuszahlungenPage'
import { AuszahlungsrundePage } from '@/features/fi/auszahlungen/AuszahlungsrundePage'
import { loadRun, loadRuns } from '@/features/fi/auszahlungen/data'
import { AbrechnungDetailPage } from '@/features/fi/detail/AbrechnungDetailPage'
import { loadSettlement } from '@/features/fi/detail/data'
import { loadCollectionRun, loadCollectionRuns } from '@/features/fi/einzug/data'
import { EinzugLaufPage } from '@/features/fi/einzug/EinzugLaufPage'
import { EinzugPage } from '@/features/fi/einzug/EinzugPage'
import { FiLayout } from '@/features/fi/FiLayout'
import { loadClimbing } from '@/features/fi/kletterhalle/data'
import { KletterhallePage } from '@/features/fi/kletterhalle/KletterhallePage'
import { AbrechnungenPage } from '@/features/fi/liste/AbrechnungenPage'
import { loadSettlementList } from '@/features/fi/liste/data'

export const layout = { loader: loadFiAccess, element: <FiLayout /> }
export const abrechnungen = { loader: loadSettlementList, element: <AbrechnungenPage /> }
export const abrechnung = { loader: loadSettlement, element: <AbrechnungDetailPage /> }
export const auszahlungen = { loader: loadRuns, element: <AuszahlungenPage /> }
export const auszahlungsrunde = { loader: loadRun, element: <AuszahlungsrundePage /> }
export const einzug = { loader: loadCollectionRuns, element: <EinzugPage /> }
export const einzugLauf = { loader: loadCollectionRun, element: <EinzugLaufPage /> }
export const kletterhalle = { loader: loadClimbing, element: <KletterhallePage /> }
