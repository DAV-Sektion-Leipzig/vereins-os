// Monatlicher Betriebs-Check: Auswertung von npm audit, npm outdated, Werkzeugversionen, Workflows und Übergabe
// (scripts/betrieb/check/audit.ts, veraltet.ts, github.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Versionen } from '../../versionen/lib.ts'
import { bewerteAudit, nurWerkzeuge, zaehleAudit, zaehleWarnungen } from './audit.ts'
import { bewerteUebergabe, bewerteWorkflows, wartendeModule, type Lauf } from './github.ts'
import { hauptversion } from './typen.ts'
import { auswerteOutdated, bewerteVeraltet, leseActions, leseSupabaseCli, leseWerte, nodeAblauf, sprung, type Werkzeuge } from './veraltet.ts'

const keine = { kritisch: 0, hoch: 0, mittel: 0, niedrig: 0 }
const auditJson = (v: Record<string, number>) => ({
  auditReportVersion: 2,
  vulnerabilities: { 'geheimes-paket': { name: 'geheimes-paket', severity: 'high', via: [{ title: 'Geheime Beschreibung', url: 'https://example.org/GHSA-xxxx' }] } },
  metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0, ...v } },
})

test('npm audit: zählt je Schweregrad, info zählt als niedrig', () => {
  assert.deepEqual(zaehleAudit(auditJson({ info: 1, low: 2, moderate: 3, high: 4, critical: 5 })), { kritisch: 5, hoch: 4, mittel: 3, niedrig: 3 })
  assert.equal(zaehleAudit({ error: { code: 'ENOLOCK' } }), null)
  assert.equal(zaehleAudit(null), null)
})

test('npm audit: Entwicklungswerkzeuge = alle abzüglich ausgelieferter Code', () => {
  assert.deepEqual(nurWerkzeuge({ kritisch: 1, hoch: 3, mittel: 2, niedrig: 0 }, { kritisch: 1, hoch: 1, mittel: 0, niedrig: 0 }), {
    kritisch: 0,
    hoch: 2,
    mittel: 2,
    niedrig: 0,
  })
})

test('Sicherheitslücken: in Ordnung nur, wenn auch die Dependabot-Warnungen lesbar und leer sind', () => {
  assert.equal(bewerteAudit(keine, keine, keine).zustand, 'ok')
  const ohneWarnungen = bewerteAudit(keine, keine, null)
  assert.equal(ohneWarnungen.zustand, 'unbekannt')
  assert.match(ohneWarnungen.befund, /von Hand/)
  assert.equal(bewerteAudit(null, null, keine).zustand, 'unbekannt')
})

test('Sicherheitslücken: Frist nach Schwere und Ort (Betriebskonzept 7.2)', () => {
  const hochAusgeliefert = zaehleAudit(auditJson({ high: 1 }))!
  assert.match(bewerteAudit(hochAusgeliefert, hochAusgeliefert, keine).frist!, /^7 Tage/)
  // dieselbe Lücke nur in Entwicklungswerkzeugen
  const nurDev = bewerteAudit(keine, hochAusgeliefert, keine)
  assert.equal(nurDev.zustand, 'zu-tun')
  assert.equal(nurDev.frist, 'mit diesem Betriebs-Check')
  assert.match(nurDev.befund, /Ausgelieferter Code: keine · Entwicklungswerkzeuge: 1 hoch/)
  const kritisch = zaehleAudit(auditJson({ critical: 1 }))!
  assert.match(bewerteAudit(kritisch, kritisch, null).frist!, /2 Werktage/)
  // Dependabot-Warnung allein reicht
  assert.match(bewerteAudit(keine, keine, zaehleWarnungen(['high', 'medium'])).frist!, /^7 Tage/)
})

test('Sicherheitslücken: öffentlich nur Zahlen, nie Paket, Kennung oder Beschreibung', () => {
  const z = zaehleAudit(auditJson({ high: 1 }))!
  const e = bewerteAudit(z, z, zaehleWarnungen(['critical']))
  const text = [e.befund, e.frist, ...(e.einzelheiten ?? [])].join('\n')
  assert.doesNotMatch(text, /geheim|GHSA|CVE|example\.org/i)
  assert.match(e.befund, /^Sicherheitsupdate offen/)
})

test('npm outdated: Sprung bestimmen, Hauptversionen zuerst, ausgeliefert oder Werkzeug', () => {
  assert.equal(sprung('19.3.1', '20.0.0'), 'haupt')
  assert.equal(sprung('8.3.4', '8.4.0'), 'unter')
  assert.equal(sprung('8.3.4', '8.3.5'), 'korrektur')
  assert.equal(sprung('git', '8.3.5'), 'unbekannt')
  const liste = auswerteOutdated(
    {
      vite: { current: '8.3.4', wanted: '8.3.9', latest: '8.3.9', dependent: 'vereins-os' },
      react: { current: '19.3.1', wanted: '19.3.1', latest: '20.0.0', dependent: 'vereins-os' },
      doppelt: [{ current: '1.0.0', latest: '1.1.0' }, { current: '0.9.0', latest: '1.1.0' }],
      fehlt: { wanted: '1.0.0', latest: '1.0.0' },
    },
    { dependencies: { react: '^19.3.1' }, devDependencies: { vite: '^8.3.4' } },
  )
  assert.deepEqual(liste.map((v) => [v.paket, v.sprung, v.ausgeliefert]), [
    ['react', 'haupt', true],
    ['doppelt', 'unter', false],
    ['vite', 'korrektur', false],
  ])
  assert.deepEqual(auswerteOutdated({}, {}), [])
  assert.deepEqual(auswerteOutdated(null, {}), [])
})

const WORKFLOW = `
jobs:
  a:
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - uses: supabase/setup-cli@v1
        with:
          version: 2.121.0
      - uses: denoland/setup-deno@v2
        with:
          deno-version: v2.x
      - name: Lokal
        uses: ./.github/actions/lokal
      - uses: github/codeql-action/init@0123456789abcdef0123456789abcdef01234567 # v3
`

test('Workflows: Actions, Node, Deno und Supabase CLI auslesen', () => {
  const dateien = { 'a.yml': WORKFLOW, 'b.yml': "      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: '24'\n" }
  const actions = leseActions(dateien)
  assert.deepEqual(actions.map((a) => `${a.action}@${a.ref.slice(0, 7)}`), [
    'actions/checkout@v4',
    'actions/setup-node@v4',
    'denoland/setup-deno@v2',
    'github/codeql-action/init@0123456',
    'supabase/setup-cli@v1',
  ])
  assert.deepEqual(actions[0].dateien, ['a.yml', 'b.yml'])
  assert.equal(actions[3].festAufCommit, true)
  assert.deepEqual(leseWerte(dateien, 'node-version'), ['22', '24'])
  assert.deepEqual(leseWerte(dateien, 'deno-version'), ['v2.x'])
  assert.deepEqual(leseSupabaseCli(dateien), ['2.121.0'])
})

test('Workflows dieses Repositorys: Supabase CLI und Node werden gefunden', async () => {
  const { readdirSync, readFileSync } = await import('node:fs')
  const dateien: Record<string, string> = {}
  for (const d of readdirSync('.github/workflows')) dateien[d] = readFileSync(`.github/workflows/${d}`, 'utf8')
  assert.ok(leseSupabaseCli(dateien).length >= 1)
  assert.ok(leseWerte(dateien, 'node-version').length >= 1)
  assert.ok(leseActions(dateien).some((a) => a.action === 'actions/checkout'))
})

test('Hauptversion aus Tag, Version und Bereich', () => {
  assert.equal(hauptversion('v4'), 4)
  assert.equal(hauptversion('v4.1.2'), 4)
  assert.equal(hauptversion('2.121.0'), 2)
  assert.equal(hauptversion('v2.x'), 2)
  assert.equal(hauptversion('^19.3.1'), 19)
  assert.equal(hauptversion('main'), null)
  assert.equal(hauptversion('0123456789abcdef0123456789abcdef01234567'), null)
})

test('Node: Ende der Unterstützung aus dem Zeitplan', () => {
  const plan = { v22: { start: '2024-04-24', end: '2027-04-30' }, v24: { end: '2028-04-30' } }
  assert.deepEqual(nodeAblauf(plan, ['22', '24', '22'], '2027-04-20'), [
    { hauptversion: 22, ende: '2027-04-30', tageBisEnde: 10 },
    { hauptversion: 24, ende: '2028-04-30', tageBisEnde: 376 },
  ])
  assert.deepEqual(nodeAblauf(null, ['22'], '2027-04-20'), [{ hauptversion: 22, ende: null, tageBisEnde: null }])
})

const werkzeuge = (aendern: Partial<Werkzeuge> = {}): Werkzeuge => ({
  actions: [{ action: 'actions/checkout', ref: 'v4', dateien: ['a.yml'], festAufCommit: false, neueste: 'v4.3.0' }],
  supabaseCli: { workflows: ['2.121.0'], installiert: '2.121.0', neueste: 'v2.130.1' },
  node: [{ hauptversion: 22, ende: '2027-04-30', tageBisEnde: 300 }],
  deno: { workflows: ['v2.x'], neueste: 'v2.6.0' },
  ...aendern,
})

test('Veraltet: in Ordnung, zu tun mit Frist, nicht ermittelt', () => {
  assert.equal(bewerteVeraltet([], werkzeuge()).zustand, 'ok')

  const unter = bewerteVeraltet([{ paket: 'vite', aktuell: '8.3.4', neueste: '8.4.0', sprung: 'unter', ausgeliefert: false }], werkzeuge())
  assert.equal(unter.zustand, 'zu-tun')
  assert.match(unter.frist!, /gesammelt, einmal im Monat/)
  assert.doesNotMatch(unter.frist!, /Hauptversion/)

  const haupt = bewerteVeraltet([{ paket: 'react', aktuell: '19.3.1', neueste: '20.0.0', sprung: 'haupt', ausgeliefert: true }], werkzeuge())
  assert.match(haupt.befund, /1 npm-Paket veraltet, davon 1 Hauptversion/)
  assert.match(haupt.frist!, /eigene Aufgabe/)
  assert.ok(haupt.einzelheiten!.some((z) => z.includes('`react`') && z.includes('**Hauptversion**') && z.includes('ausgelieferter Code')))

  const action = bewerteVeraltet([], werkzeuge({ actions: [{ action: 'actions/checkout', ref: 'v4', dateien: [], festAufCommit: false, neueste: 'v6.0.1' }] }))
  assert.equal(action.zustand, 'zu-tun')
  assert.match(action.befund, /1 Action mit neuer Hauptversion/)

  assert.equal(bewerteVeraltet(null, werkzeuge()).zustand, 'unbekannt')
  assert.equal(
    bewerteVeraltet([], werkzeuge({ actions: [{ action: 'actions/checkout', ref: 'v4', dateien: [], festAufCommit: false, neueste: null }] })).zustand,
    'unbekannt',
  )
})

test('Veraltet: Node kurz vor Ende der Unterstützung, Supabase CLI weicht ab, Deno mit neuer Hauptversion', () => {
  const node = bewerteVeraltet([], werkzeuge({ node: [{ hauptversion: 22, ende: '2027-04-30', tageBisEnde: 29 }] }))
  assert.equal(node.zustand, 'zu-tun')
  assert.match(node.befund, /Node 22: Unterstützung endet am 30\.04\.2027/)
  assert.match(bewerteVeraltet([], werkzeuge({ node: [{ hauptversion: 20, ende: '2026-04-30', tageBisEnde: -200 }] })).befund, /ohne Unterstützung seit 30\.04\.2026/)

  const cli = bewerteVeraltet([], werkzeuge({ supabaseCli: { workflows: ['2.121.0'], installiert: '2.125.0', neueste: 'v3.0.0' } }))
  assert.match(cli.befund, /Supabase CLI: package-lock\.json hat 2\.125\.0: angleichen, neue Hauptversion/)

  assert.match(bewerteVeraltet([], werkzeuge({ deno: { workflows: ['v2.x'], neueste: 'v3.0.0' } })).befund, /Deno: neue Hauptversion/)
})

const lauf = (name: string, ergebnis: string | null, vorhanden = true): Lauf => ({ name, vorhanden, ergebnis, datum: '01.12.2026', url: 'https://github.com/o/r/actions/runs/1' })

test('Workflows: grün, rot, offene Pull Requests von Dependabot, noch nicht eingerichtet', () => {
  const gruen = [lauf('Produktiv ausrollen', 'success'), lauf('TEST aktualisieren', 'success'), lauf('Erreichbarkeit', null, false)]
  const ok = bewerteWorkflows(gruen, { gesamt: 2, dependabot: 0 }, 0)
  assert.equal(ok.zustand, 'ok')
  assert.match(ok.befund, /2 offene Pull Requests, davon 0 von Dependabot/)
  assert.ok(ok.einzelheiten!.some((z) => z.includes('Erreichbarkeit') && z.includes('noch nicht eingerichtet')))

  const rot = bewerteWorkflows([lauf('Produktiv ausrollen', 'failure'), lauf('TEST aktualisieren', 'success')], { gesamt: 0, dependabot: 0 }, 3)
  assert.equal(rot.zustand, 'zu-tun')
  assert.match(rot.befund, /Letzter Lauf nicht grün: Produktiv ausrollen/)

  const dependabot = bewerteWorkflows(gruen, { gesamt: 3, dependabot: 2 }, 0)
  assert.equal(dependabot.zustand, 'zu-tun')
  assert.match(dependabot.frist!, /Dependabot/)

  assert.equal(bewerteWorkflows(gruen, null, null).zustand, 'unbekannt')
  assert.equal(bewerteWorkflows([lauf('TEST aktualisieren', null)], { gesamt: 0, dependabot: 0 }, 0).zustand, 'unbekannt')
})

const versionen = (ma: string, fi: string): Versionen => ({
  module: {
    MA: { name: 'Materialausleihe', version: ma, aenderungen: [{ version: ma, datum: '2026-12-23', text: 'x' }] },
    FI: { name: 'Finanzen', version: fi, aenderungen: [{ version: fi, datum: '2026-12-23', text: 'x' }] },
  },
})

test('Übergabe: wartende Commits und Module laut versionen.json', () => {
  const module = wartendeModule(versionen('1.2.0', '1.0.0'), versionen('1.3.0', '1.0.0'))
  assert.deepEqual(module, [{ code: 'MA', name: 'Materialausleihe', von: '1.2.0', nach: '1.3.0' }])
  assert.equal(wartendeModule(null, versionen('1.0.0', '1.0.0')).length, 2)

  const url = 'https://github.com/o/r/compare/produktiv...main'
  assert.equal(bewerteUebergabe(0, [], url).zustand, 'ok')
  const wartet = bewerteUebergabe(12, module, url)
  assert.equal(wartet.zustand, 'zu-tun')
  assert.match(wartet.befund, /12 Commits warten auf Übergabe nach Produktiv \(geänderte Module: MA\)/)
  assert.ok(wartet.einzelheiten!.some((z) => z.includes('Materialausleihe (MA) | 1.2.0 | 1.3.0')))
  assert.match(bewerteUebergabe(1, [], url).befund, /1 Commit wartet .*keine Modulversion geändert/)
  assert.equal(bewerteUebergabe(null, null, url).zustand, 'unbekannt')
})
