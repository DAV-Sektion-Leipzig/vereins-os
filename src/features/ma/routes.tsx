// Seiten des Moduls Materialausleihe: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadMaAccess } from '@/features/ma/access'
import { listShouldRevalidate, loadLoan, loadLoans, loadNewLoan, loadPlan, loadReport, planShouldRevalidate } from '@/features/ma/ausleihen'
import { AusleihePage } from '@/features/ma/AusleihePage'
import { AusleihenPage } from '@/features/ma/AusleihenPage'
import { AuswertungPage } from '@/features/ma/AuswertungPage'
import { BelegungsplanPage } from '@/features/ma/BelegungsplanPage'
import { loadDetail, loadEditMaterial, loadNewMaterial, loadOverview } from '@/features/ma/data'
import { DetailPage } from '@/features/ma/DetailPage'
import { MaLayout } from '@/features/ma/MaLayout'
import { MaterialForm } from '@/features/ma/MaterialForm'
import { UebersichtPage } from '@/features/ma/UebersichtPage'

export const layout = { loader: loadMaAccess, element: <MaLayout /> }
export const uebersicht = { loader: loadOverview, element: <UebersichtPage /> }
export const materialNeu = { loader: loadNewMaterial, element: <MaterialForm /> }
export const belegung = { loader: loadPlan, shouldRevalidate: planShouldRevalidate, element: <BelegungsplanPage /> }
export const ausleihen = { loader: loadLoans, shouldRevalidate: listShouldRevalidate, element: <AusleihenPage /> }
export const ausleiheNeu = { loader: loadNewLoan, element: <AusleihePage /> }
export const ausleihe = { loader: loadLoan, element: <AusleihePage key="ansehen" /> }
export const auswertung = { loader: loadReport, element: <AuswertungPage /> }
export const material = { loader: loadDetail, element: <DetailPage /> }
export const materialBearbeiten = { loader: loadEditMaterial, element: <MaterialForm key="edit" /> }
