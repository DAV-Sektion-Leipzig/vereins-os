import { createBrowserRouter, redirect, type RouteObject } from 'react-router-dom'
import { FehlerPage } from '@/components/layout/FehlerPage'
import { LoadingScreen } from '@/components/layout/LoadingScreen'
import { ProtectedLayout } from '@/components/layout/ProtectedLayout'
import type { RouteHandle } from '@/components/layout/AppHeader'
import { LoginPage } from '@/features/auth/LoginPage'
import { PasswortSetzenPage } from '@/features/auth/PasswortSetzenPage'
import { PasswortVergessenPage } from '@/features/auth/PasswortVergessenPage'
import { ZahlungErgebnisPage } from '@/features/sc/ZahlungErgebnisPage'
import { KeinZugriffPage } from '@/features/start/KeinZugriffPage'
import { loadMyModules } from '@/features/start/modules'
import { StartPage } from '@/features/start/StartPage'
import { UeberPage } from '@/features/start/UeberPage'
import { lazyPages } from '@/lib/lazyPages'
import { loadMe, requireSession } from '@/lib/rights'
import { supabase } from '@/lib/supabase'

// Je Modul ein eigenes Paket, erst beim Öffnen geladen; Loader und Oberfläche je Seite stehen in features/<modul>/routes.tsx
const ds = lazyPages(() => import('@/features/ds/routes'))
const ad = lazyPages(() => import('@/features/ad/routes'))
const sc = lazyPages(() => import('@/features/sc/routes'))
const ea = lazyPages(() => import('@/features/ea/routes'))
const gr = lazyPages(() => import('@/features/gr/routes'))
const ez = lazyPages(() => import('@/features/ez/routes'))
const tk = lazyPages(() => import('@/features/tk/routes'))
const ma = lazyPages(() => import('@/features/ma/routes'))
const fi = lazyPages(() => import('@/features/fi/routes'))

const GRAUER_GRUND: RouteHandle = { ground: 'muted' }

/** Fehlerseite für alle Routen darunter, ohne eigenen Pfad; der umgebende Rahmen (Kopfzeile) bleibt stehen. */
function withErrorPage(children: RouteObject[]): RouteObject[] {
  return [{ errorElement: <FehlerPage />, children }]
}

// Routen nach spec.md AD Abschnitt 6 und contracts/routes.md.
export const router = createBrowserRouter(withErrorPage([
  {
    path: '/login',
    loader: async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session) throw redirect('/')
      return null
    },
    element: <LoginPage />,
    HydrateFallback: LoadingScreen,
  },
  { path: '/passwort-vergessen', element: <PasswortVergessenPage /> },
  { path: '/passwort-setzen', element: <PasswortSetzenPage /> },
  // Rückkehr von der Bezahlseite, ohne Anmeldung und ohne Daten
  { path: '/zahlung', element: <ZahlungErgebnisPage /> },
  {
    // Geschützter Bereich: ohne Sitzung → /login (US-AD-02 AK5)
    id: 'protected',
    loader: async () => {
      await requireSession()
      return { me: await loadMe() }
    },
    element: <ProtectedLayout />,
    HydrateFallback: LoadingScreen,
    children: withErrorPage([
      { index: true, loader: loadMyModules, element: <StartPage /> },
      { path: 'kein-zugriff', element: <KeinZugriffPage /> },
      { path: 'ueber', element: <UeberPage /> },
      {
        // Dashboard mit DS ≥ lesen in irgendeiner Reichweite; Budgetpflege nur mit „darf Budget pflegen“
        // (spec.md DS v0.2 Abschnitte 3 und 6).
        id: 'ds',
        path: 'dashboard',
        lazy: ds('layout'),
        handle: { moduleName: 'Dashboard', moduleCode: 'DS' } satisfies RouteHandle,
        children: [
          { index: true, lazy: ds('ueberblick'), handle: GRAUER_GRUND },
          { path: 'budget', lazy: ds('budget'), handle: GRAUER_GRUND },
          { path: 'gruppen', lazy: ds('gruppen'), handle: GRAUER_GRUND },
          { path: 'verein', lazy: ds('verein'), handle: GRAUER_GRUND },
          { path: 'budget/posten/:id', lazy: ds('posten') },
          { path: 'gruppen/:id', lazy: ds('gruppe') },
          { path: 'budget/pflege', lazy: ds('pflege') },
          { path: '*', loader: () => redirect('/dashboard') },
        ],
      },
      {
        // AD nur mit AD ≥ lesen; sonst /kein-zugriff ohne Datenabfrage (US-AD-05 AK3)
        id: 'ad',
        path: 'ad',
        lazy: ad('layout'),
        handle: { moduleName: 'Administration', moduleCode: 'AD' } satisfies RouteHandle,
        children: [
          { index: true, lazy: ad('personen') },
          { path: 'personen/neu', lazy: ad('personNeu') },
          { path: 'personen/:id', lazy: ad('person') },
          { path: 'rechtevorlagen', lazy: ad('rechtevorlagen') },
          { path: 'rechtevorlagen/neu', lazy: ad('rechtevorlageNeu') },
          { path: 'rechtevorlagen/:id', lazy: ad('rechtevorlage') },
          { path: 'eigenschaftsarten', lazy: ad('eigenschaftsarten') },
          { path: 'eigenschaftsarten/neu', lazy: ad('eigenschaftsartNeu') },
          { path: 'eigenschaftsarten/:id', lazy: ad('eigenschaftsart') },
          { path: 'qualifikationsarten', lazy: ad('qualifikationsarten') },
          { path: 'qualifikationsarten/neu', lazy: ad('qualifikationsartNeu') },
          { path: 'qualifikationsarten/:id', lazy: ad('qualifikationsart') },
          { path: 'saetze', lazy: ad('saetze') },
          { path: 'abrechnungsarten', lazy: ad('abrechnungsarten') },
          { path: 'auszahlung', lazy: ad('auszahlung') },
          { path: 'protokoll', lazy: ad('protokoll') },
          { path: '*', loader: () => redirect('/ad') },
        ],
      },
      {
        // Schnittstellen mit SC ≥ lesen; Pflege mit bearbeiten bzw. verwalten (spec.md SC v0.2 Abschnitte 3 und 6).
        id: 'sc',
        path: 'schnittstellen',
        lazy: sc('layout'),
        handle: { moduleName: 'Schnittstellen', moduleCode: 'SC' } satisfies RouteHandle,
        children: [
          { index: true, lazy: sc('anbindungen') },
          { path: 'vorlagen', lazy: sc('vorlagen') },
          { path: 'postausgang', lazy: sc('postausgang') },
          { path: 'zahlungen', lazy: sc('zahlungen') },
          { path: 'protokoll', lazy: sc('protokoll') },
          { path: '*', loader: () => redirect('/schnittstellen') },
        ],
      },
      {
        // EA mit EA ≥ lesen in irgendeiner Reichweite; sonst /kein-zugriff ohne Datenabfrage (US-EA-01 AK4)
        id: 'ea',
        path: 'ea',
        lazy: ea('layout'),
        handle: { moduleName: 'Ehrenamtsmanagement', moduleCode: 'EA' } satisfies RouteHandle,
        children: [
          { index: true, loader: () => redirect('/ea/aktive') },
          { path: 'aktive', lazy: ea('aktive') },
          { path: 'aktive/neu', lazy: ea('personNeu') },
          { path: 'aktive/:id', lazy: ea('person') },
          { path: 'ablauf', lazy: ea('ablauf') },
          // nur mit verwalten (US-EA-01 AK5)
          { path: 'gremien', lazy: ea('gremien') },
          // Seiten der Administration unter /ea (US-EA-15, T052)
          { path: 'eigenschaftsarten', lazy: ad('eigenschaftsartenEa') },
          { path: 'eigenschaftsarten/neu', lazy: ad('eigenschaftsartNeuEa') },
          { path: 'eigenschaftsarten/:id', lazy: ad('eigenschaftsartEa') },
          { path: 'qualifikationsarten', lazy: ad('qualifikationsartenEa') },
          { path: 'qualifikationsarten/neu', lazy: ad('qualifikationsartNeuEa') },
          { path: 'qualifikationsarten/:id', lazy: ad('qualifikationsartEa') },
          { path: 'stammdaten', lazy: ea('stammdaten') },
          { path: '*', loader: () => redirect('/ea/aktive') },
        ],
      },
      {
        // GR mit GR ≥ lesen; sonst /kein-zugriff ohne Datenabfrage (GR spec.md 3, contracts/routes.md).
        id: 'gr',
        path: 'gr',
        lazy: gr('layout'),
        handle: { moduleName: 'Gruppen', moduleCode: 'GR' } satisfies RouteHandle,
        children: [
          { index: true, lazy: gr('gruppen') },
          { path: 'aufnahmen', lazy: gr('aufnahmen') },
          { path: 'gruppen/neu', lazy: gr('gruppeNeu') },
          { path: 'gruppen/:id', lazy: gr('gruppe') },
          { path: 'gruppen/:id/aufnehmen', lazy: gr('aufnahme') },
          { path: 'personen/:id', lazy: gr('person') },
          { path: '*', loader: () => redirect('/gr') },
        ],
      },
      {
        // EZ mit EZ ≥ lesen in irgendeiner Reichweite; sonst /kein-zugriff ohne Datenabfrage (EZ spec.md 3,
        // contracts/routes.md). Weitere Seiten folgen je Story auf eigenen Branches (plan.md „Branches“).
        id: 'ez',
        path: 'ez',
        lazy: ez('layout'),
        handle: { moduleName: 'Anwesenheitserfassung', moduleCode: 'EZ' } satisfies RouteHandle,
        children: [
          { index: true, lazy: ez('einsaetze') },
          { path: 'neu', lazy: ez('einsatzNeu') },
          { path: 'kletterhalle', lazy: ez('kletterhalle') },
          { path: ':id', lazy: ez('einsatz') },
          { path: ':id/bearbeiten', lazy: ez('einsatzBearbeiten') },
          { path: '*', loader: () => redirect('/ez') },
        ],
      },
      {
        // TK mit TK ≥ lesen in irgendeiner Reichweite (spec.md TK 3, Routenschutz).
        id: 'tk',
        path: 'tk',
        lazy: tk('layout'),
        handle: { moduleName: 'Planungshilfe Touren und Kurse', moduleCode: 'TK' } satisfies RouteHandle,
        children: [
          { index: true, lazy: tk('planungen') },
          { path: 'neu', lazy: tk('planungNeu') },
          { path: 'auswertung', lazy: tk('auswertung') },
          { path: ':id', lazy: tk('planung') },
          { path: '*', loader: () => redirect('/tk') },
        ],
      },
      {
        // MA mit MA ≥ lesen; Anlegen und Bearbeiten mit bearbeiten (spec.md MA 3, contracts/routes.md).
        id: 'ma',
        path: 'materialausleihe',
        lazy: ma('layout'),
        handle: { moduleName: 'Materialausleihe', moduleCode: 'MA' } satisfies RouteHandle,
        children: [
          { index: true, lazy: ma('uebersicht') },
          { path: 'neu', lazy: ma('materialNeu') },
          // Feste Pfade vor ':id' (contracts/routes.md, Teil B)
          { path: 'belegung', lazy: ma('belegung') },
          { path: 'ausleihen', lazy: ma('ausleihen') },
          { path: 'ausleihen/neu', lazy: ma('ausleiheNeu') },
          { path: 'ausleihen/:loanId', lazy: ma('ausleihe') },
          { path: 'ausleihen/:loanId/ausgeben', lazy: ma('ausgeben') },
          { path: 'ausleihen/:loanId/zuruecknehmen', lazy: ma('zuruecknehmen') },
          { path: 'rueckzahlungen', lazy: ma('rueckzahlungen') },
          { path: 'auswertung', lazy: ma('auswertung') },
          { path: ':id', lazy: ma('material') },
          { path: ':id/bearbeiten', lazy: ma('materialBearbeiten') },
          { path: '*', loader: () => redirect('/materialausleihe') },
        ],
      },
      {
        // FI mit FI ≥ lesen in irgendeiner Reichweite; Auszahlungsrunden und Kletterhalle nur mit „FI verwalten“
        // (spec.md FI 3, Routenschutz).
        id: 'fi',
        path: 'fi',
        lazy: fi('layout'),
        handle: { moduleName: 'Finanzen', moduleCode: 'FI' } satisfies RouteHandle,
        children: [
          { index: true, lazy: fi('abrechnungen') },
          { path: 'abrechnung/:id', lazy: fi('abrechnung') },
          { path: 'auszahlungen', lazy: fi('auszahlungen') },
          { path: 'auszahlungen/:id', lazy: fi('auszahlungsrunde') },
          { path: 'einzug', lazy: fi('einzug') },
          { path: 'einzug/:id', lazy: fi('einzugLauf') },
          { path: 'kletterhalle', lazy: fi('kletterhalle') },
          { path: '*', loader: () => redirect('/fi') },
        ],
      },
    ]),
  },
  { path: '*', loader: () => redirect('/') },
]))
