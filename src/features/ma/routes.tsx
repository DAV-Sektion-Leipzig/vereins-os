// Seiten des Moduls Materialausleihe: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadMaAccess } from '@/features/ma/access'
import { loadIssue, loadLoan, loadNewLoan, loadPlan, loadReport, loadReturn, planShouldRevalidate } from '@/features/ma/ausleihen'
import { AusgebenPage } from '@/features/ma/ausleihe/AusgebenPage'
import { AusleihePage } from '@/features/ma/ausleihe/AusleihePage'
import { AusleihenPage } from '@/features/ma/ausleihe/AusleihenPage'
import { AuswertungPage } from '@/features/ma/ausleihe/AuswertungPage'
import { BelegungsplanPage } from '@/features/ma/ausleihe/BelegungsplanPage'
import { ZuruecknehmenPage } from '@/features/ma/ausleihe/ZuruecknehmenPage'
import { RueckzahlungenPage } from '@/features/ma/ausleihe/RueckzahlungenPage'
import { loadDetail, loadEditMaterial, loadNewMaterial, loadOverview } from '@/features/ma/data'
import { DetailPage } from '@/features/ma/detail/DetailPage'
import { listShouldRevalidate, loadLoans, loadRefunds } from '@/features/ma/listen'
import { MaLayout } from '@/features/ma/MaLayout'
import { MaterialForm } from '@/features/ma/bearbeiten/MaterialForm'
import { UebersichtPage } from '@/features/ma/liste/UebersichtPage'

export const layout = { loader: loadMaAccess, element: <MaLayout /> }
export const uebersicht = { loader: loadOverview, element: <UebersichtPage /> }
export const materialNeu = { loader: loadNewMaterial, element: <MaterialForm /> }
export const belegung = { loader: loadPlan, shouldRevalidate: planShouldRevalidate, element: <BelegungsplanPage /> }
export const ausleihen = { loader: loadLoans, shouldRevalidate: listShouldRevalidate, element: <AusleihenPage /> }
export const ausleiheNeu = { loader: loadNewLoan, element: <AusleihePage /> }
export const ausleihe = { loader: loadLoan, element: <AusleihePage key="ansehen" /> }
export const ausgeben = { loader: loadIssue, element: <AusgebenPage /> }
export const zuruecknehmen = { loader: loadReturn, element: <ZuruecknehmenPage /> }
export const rueckzahlungen = { loader: loadRefunds, element: <RueckzahlungenPage /> }
export const auswertung = { loader: loadReport, element: <AuswertungPage /> }
export const material = { loader: loadDetail, element: <DetailPage /> }
export const materialBearbeiten = { loader: loadEditMaterial, element: <MaterialForm key="edit" /> }
