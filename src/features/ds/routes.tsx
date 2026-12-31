// Seiten des Moduls Dashboard: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadDsAccess } from '@/features/ds/access'
import { BudgetPage } from '@/features/ds/budget/BudgetPage'
import { loadBudget, loadItem, loadUeberblick, loadVerein } from '@/features/ds/budget/data'
import { PostenPage } from '@/features/ds/budget/PostenPage'
import { VereinPage } from '@/features/ds/budget/VereinPage'
import { loadPflege, pflegeShouldRevalidate } from '@/features/ds/pflege/data'
import { PflegePage } from '@/features/ds/pflege/PflegePage'
import { loadGroupDetail, loadGruppen } from '@/features/ds/gruppen/data'
import { GruppePage } from '@/features/ds/gruppen/GruppePage'
import { GruppenPage } from '@/features/ds/gruppen/GruppenPage'
import { DsLayout } from '@/features/ds/DsLayout'
import { UeberblickPage } from '@/features/ds/UeberblickPage'

export const layout = { loader: loadDsAccess, element: <DsLayout /> }
export const ueberblick = { loader: loadUeberblick, element: <UeberblickPage /> }
export const budget = { loader: loadBudget, element: <BudgetPage /> }
export const gruppen = { loader: loadGruppen, element: <GruppenPage /> }
export const verein = { loader: loadVerein, element: <VereinPage /> }
export const posten = { loader: loadItem, element: <PostenPage /> }
export const gruppe = { loader: loadGroupDetail, element: <GruppePage /> }
export const pflege = { loader: loadPflege, shouldRevalidate: pflegeShouldRevalidate, element: <PflegePage /> }
