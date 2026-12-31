// Prüft die Architekturregeln aus docs/architektur.md. Läuft mit `npm test` und damit im Check frontend-checks.
// Erster Teil: der Code hält sich an die Regeln. Zweiter Teil: die Prüfungen erkennen Verstöße (und nur diese).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AUSNAHMEN } from './ausnahmen.ts'
import { doppelteHelfer, eigenerEdgeZugang, importe, importrichtung, MUSTER, oeffentlicheSeite, ungenutzteDateien, verboteneMuster, type Dateien, type Fund } from './regeln.ts'
import { geltendeOhneWhere, heuteInUtc, ohneWhere } from './sql.ts'

function lies(ordner: string, endung: RegExp): Dateien {
  const namen = readdirSync(ordner, { recursive: true, encoding: 'utf8' }).map((name) => name.replaceAll('\\', '/'))
  return new Map(namen.filter((name) => endung.test(name)).sort().map((name) => [`${ordner}/${name}`, readFileSync(`${ordner}/${name}`, 'utf8')]))
}

const src = lies('src', /\.tsx?$/)
const migrationen: Dateien = new Map([...lies('supabase/migrations', /\.sql$/)].map(([pfad, sql]) => [pfad.replace('supabase/migrations/', ''), sql]))

/** Grün, wenn es außer den Ausnahmen keine Funde gibt und jede Ausnahme noch gebraucht wird. */
function pruefe(regel: string, funde: Fund[]) {
  const ausnahmen = AUSNAHMEN[regel] ?? {}
  const verstoesse = funde.filter((f) => !Object.hasOwn(ausnahmen, f.ort)).map((f) => `  ${f.stelle}\n    ${f.meldung}`)
  const unnoetig = Object.keys(ausnahmen).filter((ort) => !funde.some((f) => f.ort === ort)).map((ort) => `  ${ort}`)
  const teile: string[] = []
  if (verstoesse.length) {
    teile.push(
      `Verstoß gegen docs/architektur.md (Regel „${regel}“):\n${verstoesse.join('\n')}\n` +
        '  Nur wenn das nicht passt: mit Grund in scripts/architektur/ausnahmen.ts eintragen und im Pull Request nennen.',
    )
  }
  if (unnoetig.length) teile.push(`Ausnahme nicht mehr nötig, bitte in scripts/architektur/ausnahmen.ts unter „${regel}“ löschen:\n${unnoetig.join('\n')}`)
  if (teile.length) assert.fail(`\n${teile.join('\n')}`)
}

// ---------------------------------------------------------------- Der Code hält sich an die Regeln

test('Architektur: Dateien gefunden', () => {
  assert.ok(src.has('src/main.tsx') && src.size > 100, 'src nicht gelesen: npm test bitte im Hauptordner aufrufen.')
  assert.ok(migrationen.size > 100, 'supabase/migrations nicht gelesen.')
})

test('Architektur: Module holen nichts aus anderen Modulen, lib und components kennen keine Module', () => {
  pruefe('importrichtung', importrichtung(src))
})

test('Architektur: keine ungenutzten Dateien in src', () => pruefe('ungenutzt', ungenutzteDateien(src)))

test('Architektur: öffentliche Seite ohne Code der Anmeldung', () => pruefe('oeffentlich', oeffentlicheSeite(src)))

test('Architektur: keine zweite Fassung gemeinsamer Helfer und Bausteine', () => pruefe('doppelt', doppelteHelfer(src)))

const musterFunde = verboteneMuster(src)
for (const { regel } of MUSTER) {
  test(`Architektur: ${regel}`, () => pruefe(regel, musterFunde.filter((f) => f.regel === regel)))
}

test('Architektur: UPDATE und DELETE in Migrationen immer mit WHERE', () => {
  pruefe(
    'sql-where',
    geltendeOhneWhere(migrationen).map((f) => ({
      regel: 'sql-where',
      ort: f.datei,
      stelle: `supabase/migrations/${f.datei}:${f.zeile}`,
      meldung: `${f.befehl.toUpperCase()} auf ${f.tabelle} ohne WHERE${f.funktion ? ` in ${f.funktion}` : ''}. Über die Schnittstelle weist die Datenbank das ab (Code 21000), auch bei Hilfstabellen. Sind alle Zeilen gemeint: „where true“.`,
    })),
  )
})

test('Architektur: „heute“ in der Datenbank über ad_today()', () => {
  const sql = new Map([...migrationen, ...lies('supabase/tests', /\.sql$/), ...[...lies('supabase', /^seed[^/]*\.sql$/)]])
  pruefe(
    'sql-heute',
    [...sql].flatMap(([datei, text]) => heuteInUtc(datei, text)).map((f) => ({
      regel: 'sql-heute',
      ort: f.datei,
      stelle: `${f.datei.startsWith('supabase/') ? '' : 'supabase/migrations/'}${f.datei}:${f.zeile}`,
      meldung: '„Heute“ über public.ad_today(), ein Zeitpunkt über (spalte at time zone \'Europe/Berlin\')::date. current_date rechnet in UTC und liefert nach Mitternacht noch den Vortag.',
    })),
  )
})

test('Architektur: Edge Functions mit gemeinsamem Zugang zu Supabase', () => {
  const funktionen = lies('supabase/functions', /\.ts$/)
  assert.ok(funktionen.has('supabase/functions/_shared/supabase.ts'), 'supabase/functions nicht gelesen.')
  pruefe('edge-supabase', eigenerEdgeZugang(funktionen))
})

test('Architektur: jede Ausnahme gehört zu einer Regel und hat einen Grund', () => {
  const regeln = ['importrichtung', 'ungenutzt', 'doppelt', 'sql-where', 'sql-heute', 'edge-supabase', ...MUSTER.map((m) => m.regel)]
  for (const [regel, orte] of Object.entries(AUSNAHMEN)) {
    assert.ok(regeln.includes(regel), `Unbekannte Regel „${regel}“ in ausnahmen.ts`)
    for (const [ort, grund] of Object.entries(orte)) assert.ok(grund.trim().length > 10, `Ausnahme „${ort}“ ohne Grund`)
  }
})

// ---------------------------------------------------------------- Die Prüfungen erkennen Verstöße

/** Je Regel: das muss auffallen, das nicht. */
const BEISPIELE: Record<string, { falsch: string[]; richtig: string[] }> = {
  dialog: {
    falsch: [
      `import { Dialog,\n  DialogContent } from '@/components/ui/dialog'`,
      `import { Dialog } from '../../components/ui/dialog'`,
      `import { Dialog } from 'radix-ui'`,
      `<div role="dialog">`,
      `<dialog open>`,
    ],
    richtig: [`import { FormDialog } from '@/components/FormDialog'`, `import { StatusDialog } from './StatusDialog'`, `// from '@/components/ui/dialog'`],
  },
  browserfenster: { falsch: [`if (window.confirm('Löschen?')) go()`], richtig: [`async function confirm() {}`, `window.print()`] },
  auswahlfeld: { falsch: [`<select\n  value={x}>`], richtig: [`<Select compact>`, `{/* statt <select> */}`] },
  textfeld: { falsch: [`<textarea rows={3} />`], richtig: [`<Textarea rows={3} />`] },
  'zurueck-link': {
    falsch: [
      `<Link to="/gr"><ArrowLeftIcon aria-hidden="true" className="size-4" /> Gruppen</Link>`,
      `<Link to="/gr">\n  <ChevronLeftIcon aria-hidden="true" />\n  {title}\n</Link>`,
      `<Link to="/gr">← Gruppen</Link>`,
    ],
    richtig: [`<BackLink to="/gr">Gruppen</BackLink>`, `<Button aria-label="Früher"><ChevronLeftIcon /></Button>`, `<ArrowLeftRightIcon /> Umschichten`],
  },
  fehlermeldung: { falsch: [`<p role="alert" className="text-destructive">`], richtig: [`<FormError text={error} />`, `<p role="status">`] },
  ladefehler: { falsch: [`<Button>Erneut laden</Button>`], richtig: [`<LoadFailed />`, `// „Erneut laden“ lädt nur die Liste`] },
  supabase: { falsch: [`const db = createClient(url, key)`], richtig: [`import { supabase } from '@/lib/supabase'`] },
  pdf: { falsch: [`import { jsPDF } from 'jspdf'`, `await import('jspdf-autotable')`], richtig: [`import { createPdf } from '@/lib/pdf'`] },
  download: { falsch: [`const a = document.createElement('a')`], richtig: [`document.createElement('canvas')`] },
  'betrag-anzeigen': { falsch: [`new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })`], richtig: [`new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })`] },
  'zahl-lesen': { falsch: [`Number(text.replace(',', '.'))`, `parseFloat(text.replace(/,/g, '.'))`], richtig: [`parseEuro(text)`, `text.replace(',', ';')`] },
  heute: { falsch: [`new Date().toISOString().slice(0, 10)`, `new Date().toISOString().split('T')[0]`], richtig: [`todayIso()`, `{ savedAt: new Date().toISOString() }`] },
}

for (const { regel } of MUSTER) {
  test(`Prüfung „${regel}“ erkennt Verstöße und lässt Richtiges durch`, () => {
    const { falsch, richtig } = BEISPIELE[regel]
    const trifft = (code: string) => verboteneMuster(new Map([['src/features/xy/Seite.tsx', code]])).some((f) => f.regel === regel)
    for (const code of falsch) assert.ok(trifft(code), `nicht erkannt: ${code}`)
    for (const code of richtig) assert.ok(!trifft(code), `Fehlalarm: ${code}`)
  })
}

test('Prüfung „importrichtung“ erkennt jede Schreibweise', () => {
  const orte = (datei: string, code: string) => importrichtung(new Map([[datei, code]])).map((f) => f.ort)
  const tk = 'src/features/tk/liste/Seite.tsx'
  assert.deepEqual(orte(tk, `import { A } from '@/features/ez/a'`), ['tk → ez/a'])
  assert.deepEqual(orte(tk, `import type {\n  A,\n} from '../../ez/a'`), ['tk → ez/a'])
  assert.deepEqual(orte(tk, `export { A } from '@/features/ez/a.ts'`), ['tk → ez/a'])
  assert.deepEqual(orte(tk, `const a = await import('@/features/ez/a')`), ['tk → ez/a'])
  assert.deepEqual(orte('src/lib/a.ts', `import { B } from '@/components/BackLink'`), ['lib → components/BackLink'])
  assert.deepEqual(orte('src/components/A.tsx', `import { a } from '@/features/shared/a'`), ['components → shared/a'])
  // erlaubt: eigenes Modul, gemeinsame Ordner, Kommentare, Startseite und App
  const erlaubt = `import { a } from '@/features/tk/a'\nimport { b } from '../b'\nimport { c } from '@/features/shared/c'\nimport { d } from '@/lib/d'\n// import { e } from '@/features/ez/e'`
  assert.deepEqual(orte(tk, erlaubt), [])
  assert.deepEqual(orte('src/features/start/StartPage.tsx', `import { A } from '@/features/ma/A'`), [])
  assert.deepEqual(orte('src/App.tsx', `import { A } from '@/features/ma/A'`), [])
  assert.equal(importe(tk, `import '@/x'\nimport y from 'y'`).length, 2)
})

test('Prüfungen „ungenutzt“ und „doppelt“ erkennen Verstöße', () => {
  const dateien: Dateien = new Map([
    ['src/main.tsx', `import { A } from '@/features/xy/A'`],
    ['src/features/xy/A.tsx', `import { todayIso } from '@/lib/format'\nexport function A() {}`],
    ['src/features/xy/Alt.tsx', `import { A } from './A'\nconst todayIso = () => ''\nconst LEVELS = [1]`],
    ['src/lib/format.ts', `export function todayIso() {}\nexport const LEVELS = [2]\nfunction intern() {}`],
    ['src/features/xy/intern.ts', `export async function intern() {}`],
  ])
  assert.deepEqual(ungenutzteDateien(dateien).map((f) => f.ort), ['src/features/xy/Alt.tsx', 'src/features/xy/intern.ts'])
  assert.deepEqual(doppelteHelfer(dateien).map((f) => f.ort), ['src/features/xy/Alt.tsx: todayIso'])
})

test('Prüfung „oeffentlich“ erkennt Code der Anmeldung, auch über Umwege', () => {
  const orte = (inhalt: string) =>
    oeffentlicheSeite(new Map([['src/ausleihe.tsx', `import { a } from '@/features/ma/a'`], ['src/features/ma/a.ts', inhalt], ['src/features/ma/b.ts', `import { supabase } from '@/lib/supabase'`]])).map((f) => f.ort)
  assert.deepEqual(orte(`import { b } from '@/features/ma/b'`), ['src/features/ma/b.ts'])
  assert.deepEqual(orte(`import { Link } from 'react-router-dom'`), ['src/features/ma/a.ts'])
  assert.deepEqual(orte(`import type { B } from '@/features/ma/b'\nimport { c } from '@/lib/format'`), [])
})

const rumpf = (name: string, sql: string) => `create or replace function public.${name}() returns void language plpgsql as $$\nbegin\n  ${sql}\nend $$;\n`

test('Prüfung „sql-where“ erkennt UPDATE und DELETE ohne WHERE', () => {
  const funde = (sql: string) => ohneWhere('m.sql', sql).map((f) => `${f.funktion} ${f.befehl} ${f.tabelle}`)
  assert.deepEqual(funde(rumpf('f', `update pg_temp.t a set x = (select 1 from b where b.id = a.id);`)), ['f update pg_temp.t'])
  assert.deepEqual(funde(rumpf('f', `delete from t; -- where id = 1`)), ['f delete t'])
  assert.deepEqual(funde(`update public.t set a = 'where';`), ['null update public.t'])
  assert.deepEqual(funde(rumpf('f', `with g as (delete from t returning id) select 1 from g where true;`)), ['f delete t'])
  const erlaubt = [
    `update t set a = 1 where true;`,
    `UPDATE t SET a = $1\n  WHERE id = $2;`,
    `delete from t using b where t.id = b.id;`,
    `insert into t values (1) on conflict (id) do update set a = 1;`,
    `perform 1 from t for update;`,
    `-- update t set a = 1;`,
    `raise exception 'update t set a = 1;';`,
  ]
  for (const sql of erlaubt) assert.deepEqual(funde(rumpf('f', sql)), [], sql)
  assert.deepEqual(funde(`create table a (b int references c on delete cascade on update set null);\ncreate policy p on a for update using (true);`), [])
})

test('Prüfung „sql-where“: behoben ist, was eine spätere Migration ersetzt', () => {
  const alt = rumpf('f', `delete from t;`)
  assert.equal(geltendeOhneWhere(new Map([['1.sql', alt]])).length, 1)
  assert.equal(geltendeOhneWhere(new Map([['1.sql', alt], ['2.sql', rumpf('f', `delete from t where true;`)]])).length, 0)
  assert.deepEqual(geltendeOhneWhere(new Map([['1.sql', alt], ['2.sql', alt]])).map((f) => f.datei), ['2.sql'])
})

test('Prüfung „sql-heute“ erkennt current_date und Zeitpunkte in UTC', () => {
  const zeilen = (datei: string, sql: string) => heuteInUtc(datei, sql).map((f) => f.zeile)
  assert.deepEqual(zeilen('20270201000000_x.sql', rumpf('f', `v := CURRENT_DATE;`)), [3])
  assert.deepEqual(zeilen('supabase/seed.sql', `select now()::date;\nselect p.created_at::date from p;`), [1, 2])
  for (const sql of [`v := public.ad_today();`, `v := (created_at at time zone 'Europe/Berlin')::date;`, `-- statt current_date`, `v := starts_on::date;`]) {
    assert.deepEqual(zeilen('20270201000000_x.sql', rumpf('f', sql)), [], sql)
  }
  assert.deepEqual(zeilen('20261001000000_alt.sql', `select current_date;`), [])
})

test('Prüfung „edge-supabase“ erkennt einen eigenen Zugang', () => {
  const orte = (datei: string, code: string) => eigenerEdgeZugang(new Map([[datei, code]])).map((f) => f.ort)
  const deps = 'supabase/functions/sc-send/deps.ts'
  assert.deepEqual(orte(deps, `import { createClient } from 'npm:@supabase/supabase-js@2'`), [deps])
  assert.deepEqual(orte(deps, `const db = createClient(url, key)`), [deps])
  assert.deepEqual(orte(deps, `import { serviceClient } from '../_shared/supabase.ts'\n// nicht createClient`), [])
  assert.deepEqual(orte('supabase/functions/_shared/supabase.ts', `export const c = () => createClient(url, key)`), [])
})
