// Seiten des Moduls Administration: Loader und Oberfläche je Route. src/App.tsx lädt diese Datei erst beim Öffnen des Moduls.
import { loadAdAccess, requireAdEdit } from '@/features/ad/access'
import { AdLayout } from '@/features/ad/AdLayout'
import { loadNewPropertyType, loadPropertyType, loadPropertyTypes, newPropertyTypeLoader, propertyTypeLoader, propertyTypesLoader } from '@/features/ad/eigenschaftsarten/data'
import { EigenschaftsartBearbeiten } from '@/features/ad/eigenschaftsarten/EigenschaftsartBearbeiten'
import { EigenschaftsartenListe } from '@/features/ad/eigenschaftsarten/EigenschaftsartenListe'
import { loadPersonDetail, loadPersonOverview } from '@/features/ad/personen/data'
import { PersonDetail } from '@/features/ad/personen/PersonDetail'
import { PersonenUebersicht } from '@/features/ad/personen/PersonenUebersicht'
import { PersonNeu } from '@/features/ad/personen/PersonNeu'
import { loadAuditLog } from '@/features/ad/protokoll/data'
import { AbrechnungsartenPage } from '@/features/ad/abrechnungsarten/AbrechnungsartenPage'
import { loadRemuneration } from '@/features/ad/abrechnungsarten/data'
import { AuszahlungPage } from '@/features/ad/auszahlung/AuszahlungPage'
import { loadPayoutAdmin } from '@/features/ad/auszahlung/data'
import { loadRates } from '@/features/ad/saetze/data'
import { SaetzePage } from '@/features/ad/saetze/SaetzePage'
import { ProtokollPage } from '@/features/ad/protokoll/ProtokollPage'
import { loadNewQualificationType, loadQualificationType, loadQualificationTypes, newQualificationTypeLoader, qualificationTypeLoader, qualificationTypesLoader } from '@/features/ad/qualifikationsarten/data'
import { QualifikationsartenListe } from '@/features/ad/qualifikationsarten/QualifikationsartenListe'
import { QualifikationsartFormular } from '@/features/ad/qualifikationsarten/QualifikationsartFormular'
import { loadNewTemplate, loadTemplate, loadTemplateList } from '@/features/ad/rechtevorlagen/data'
import { RechtevorlageBearbeiten } from '@/features/ad/rechtevorlagen/RechtevorlageBearbeiten'
import { RechtevorlagenListe } from '@/features/ad/rechtevorlagen/RechtevorlagenListe'

export const layout = { loader: loadAdAccess, element: <AdLayout /> }
export const personen = { loader: loadPersonOverview, element: <PersonenUebersicht /> }
export const personNeu = { loader: requireAdEdit, element: <PersonNeu /> }
export const person = { loader: loadPersonDetail, element: <PersonDetail /> }
export const rechtevorlagen = { loader: loadTemplateList, element: <RechtevorlagenListe /> }
export const rechtevorlageNeu = { loader: loadNewTemplate, element: <RechtevorlageBearbeiten /> }
export const rechtevorlage = { loader: loadTemplate, element: <RechtevorlageBearbeiten /> }
export const eigenschaftsarten = { loader: loadPropertyTypes, element: <EigenschaftsartenListe /> }
export const eigenschaftsartNeu = { loader: loadNewPropertyType, element: <EigenschaftsartBearbeiten /> }
export const eigenschaftsart = { loader: loadPropertyType, element: <EigenschaftsartBearbeiten /> }
export const qualifikationsarten = { loader: loadQualificationTypes, element: <QualifikationsartenListe /> }
export const qualifikationsartNeu = { loader: loadNewQualificationType, element: <QualifikationsartFormular /> }
export const qualifikationsart = { loader: loadQualificationType, element: <QualifikationsartFormular /> }
export const saetze = { loader: loadRates, element: <SaetzePage /> }
export const abrechnungsarten = { loader: loadRemuneration, element: <AbrechnungsartenPage /> }
export const auszahlung = { loader: loadPayoutAdmin, element: <AuszahlungPage /> }
export const protokoll = { loader: loadAuditLog, element: <ProtokollPage /> }
export const eigenschaftsartenEa = { loader: propertyTypesLoader('EA'), element: <EigenschaftsartenListe basePath="/ea/eigenschaftsarten" /> }
export const eigenschaftsartNeuEa = { loader: newPropertyTypeLoader('EA'), element: <EigenschaftsartBearbeiten basePath="/ea/eigenschaftsarten" /> }
export const eigenschaftsartEa = { loader: propertyTypeLoader('EA'), element: <EigenschaftsartBearbeiten basePath="/ea/eigenschaftsarten" /> }
export const qualifikationsartenEa = { loader: qualificationTypesLoader('EA'), element: <QualifikationsartenListe basePath="/ea/qualifikationsarten" /> }
export const qualifikationsartNeuEa = { loader: newQualificationTypeLoader('EA'), element: <QualifikationsartFormular basePath="/ea/qualifikationsarten" /> }
export const qualifikationsartEa = { loader: qualificationTypeLoader('EA'), element: <QualifikationsartFormular basePath="/ea/qualifikationsarten" /> }
