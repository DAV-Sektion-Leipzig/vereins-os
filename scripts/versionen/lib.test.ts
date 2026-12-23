// Modulversionen und Gesamtversion (scripts/versionen/lib.ts).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  compareSemver,
  moduleOfPath,
  naechsteGesamtversion,
  pruefeAenderung,
  pruefeAufbau,
  releaseText,
  type Versionen,
} from './lib.ts'

function versionen(ma: string, ad = '1.0.0'): Versionen {
  return {
    module: {
      AD: { name: 'Administration', version: ad, aenderungen: [{ version: ad, datum: '2026-12-22', text: 'Start' }] },
      MA: {
        name: 'Materialausleihe',
        version: ma,
        aenderungen: [
          ...(ma !== '1.0.0' ? [{ version: ma, datum: '2026-12-23', text: 'Export' }] : []),
          { version: '1.0.0', datum: '2026-12-22', text: 'Start' },
        ],
      },
    },
  }
}

test('Dateien werden ihrem Modul zugeordnet', () => {
  assert.deepEqual(moduleOfPath('src/features/ma/UebersichtPage.tsx'), ['MA'])
  assert.deepEqual(moduleOfPath('src/features/start/StartPage.tsx'), ['AD'])
  assert.deepEqual(moduleOfPath('src/features/auth/LoginPage.tsx'), ['AD'])
  assert.deepEqual(moduleOfPath('supabase/migrations/20261101000100_gr_ez_fi_available.sql'), ['GR', 'EZ', 'FI'])
  assert.deepEqual(moduleOfPath('supabase/migrations/20261104000100_ad_tk_module.sql'), ['AD', 'TK'])
  assert.deepEqual(moduleOfPath('supabase/functions/sc-send/index.ts'), ['SC'])
  // neues Modul ohne Eintrag in der Liste
  assert.deepEqual(moduleOfPath('src/features/oa/BeitraegePage.tsx'), ['OA'])
  assert.deepEqual(moduleOfPath('src/features/xy/NeuPage.tsx'), ['XY'])
  assert.deepEqual(moduleOfPath('supabase/migrations/20270101000100_oa_tables.sql'), ['OA'])
  // zählen nicht
  assert.deepEqual(moduleOfPath('supabase/functions/_shared/cors.ts'), [])
  assert.deepEqual(moduleOfPath('src/features/shared/Liste.tsx'), [])
  assert.deepEqual(moduleOfPath('src/components/ui/button.tsx'), [])
  assert.deepEqual(moduleOfPath('supabase/tests/database/ma_test.sql'), [])
  assert.deepEqual(moduleOfPath('docs/specs/ma-materialausleihe/spec.md'), [])
})

test('Versionen vergleichen', () => {
  assert.ok(compareSemver('1.10.0', '1.9.3') > 0)
  assert.equal(compareSemver('2.0.0', '2.0.0'), 0)
  assert.throws(() => compareSemver('1.0', '1.0.0'))
})

test('Geändertes Modul ohne höhere Version fällt auf', () => {
  const fehler = pruefeAenderung(versionen('1.0.0'), versionen('1.0.0'), ['src/features/ma/DetailPage.tsx'])
  assert.equal(fehler.length, 1)
  assert.match(fehler[0], /^MA \(Materialausleihe\) wurde geändert/)
})

test('Geändertes Modul mit höherer Version und Änderungszeile ist in Ordnung', () => {
  assert.deepEqual(pruefeAenderung(versionen('1.0.0'), versionen('1.1.0'), ['src/features/ma/DetailPage.tsx']), [])
})

test('Gemeinsame Bausteine und Tests verlangen keine neue Version', () => {
  const geaendert = ['src/components/ui/button.tsx', 'supabase/tests/database/ma_test.sql', 'docs/glossar.md']
  assert.deepEqual(pruefeAenderung(versionen('1.0.0'), versionen('1.0.0'), geaendert), [])
})

test('Neues Modul ohne Eintrag in versionen.json fällt auf', () => {
  const fehler = pruefeAenderung(versionen('1.0.0'), versionen('1.0.0'), ['src/features/oa/BeitraegePage.tsx'])
  assert.deepEqual(fehler, ['OA: Modul fehlt in versionen.json.'])
})

test('Ohne versionen.json auf dem Zielbranch wird nur der Aufbau geprüft', () => {
  assert.deepEqual(pruefeAenderung(null, versionen('1.0.0'), ['src/features/ma/DetailPage.tsx']), [])
})

test('Version ohne passende Änderungszeile fällt auf', () => {
  const v = versionen('1.0.0')
  v.module.MA.version = '1.0.1'
  assert.equal(pruefeAufbau(v).length, 1)
})

test('Kleinere Version als vorher fällt auf', () => {
  const fehler = pruefeAenderung(versionen('1.0.0', '1.2.0'), versionen('1.0.0', '1.0.0'), [])
  assert.match(fehler.join('\n'), /AD: Version 1.0.0 ist kleiner als 1.2.0/)
})

test('Gesamtversion zählt den Lauf im Monat hoch', () => {
  assert.equal(naechsteGesamtversion([], 2026, 12), '2026.12.1')
  assert.equal(naechsteGesamtversion(['vereins-os-2026.12.1', 'vereins-os-2026.12.2', 'anleitung-v5.0'], 2026, 12), '2026.12.3')
  assert.equal(naechsteGesamtversion(['vereins-os-2026.12.4'], 2027, 1), '2027.1.1')
})

test('Release nennt nur geänderte Module mit ihren neuen Änderungen', () => {
  const text = releaseText(versionen('1.0.0'), versionen('1.1.0'))
  assert.match(text, /### Materialausleihe \(MA\) 1.0.0 → 1.1.0\n- 1.1.0: Export\n/)
  assert.doesNotMatch(text, /### Administration/)
  assert.match(text, /\| Administration \| AD \| 1.0.0 \|/)
})

test('versionen.json im Repository ist gültig', () => {
  const v = JSON.parse(readFileSync('versionen.json', 'utf8')) as Versionen
  assert.deepEqual(pruefeAufbau(v), [])
  assert.deepEqual(Object.keys(v.module).sort(), ['AD', 'DS', 'EA', 'EZ', 'FI', 'GR', 'MA', 'SC', 'TK'])
})
