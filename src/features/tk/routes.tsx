// Seiten des Moduls Planungshilfe Touren und Kurse: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadTkAccess, requireTkEdit } from '@/features/tk/access'
import { AuswertungPage } from '@/features/tk/auswertung/AuswertungPage'
import { loadReport } from '@/features/tk/auswertung/data'
import { loadPlan } from '@/features/tk/detail/data'
import { PlanungPage } from '@/features/tk/detail/PlanungPage'
import { loadPlanList } from '@/features/tk/liste/data'
import { PlanungenPage } from '@/features/tk/liste/PlanungenPage'
import { PlanungNeuPage } from '@/features/tk/neu/PlanungNeuPage'
import { TkLayout } from '@/features/tk/TkLayout'

export const layout = { loader: loadTkAccess, element: <TkLayout /> }
export const planungen = { loader: loadPlanList, element: <PlanungenPage /> }
export const planungNeu = { loader: requireTkEdit, element: <PlanungNeuPage /> }
export const auswertung = { loader: loadReport, element: <AuswertungPage /> }
export const planung = { loader: loadPlan, element: <PlanungPage /> }
