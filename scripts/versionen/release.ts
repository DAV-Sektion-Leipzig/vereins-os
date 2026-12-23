// Übergabe nach Produktiv (Workflow produktiv-ausrollen.yml): nächste Gesamtversion und Text des Releases.
// Aufruf: tsx scripts/versionen/release.ts <Ausgabeordner>
// Schreibt release.json (liest vite.config.ts beim Build für Produktiv, wird nicht eingecheckt) und release-text.md.
// Hat der Stand schon einen Tag (erneuter Lauf), bleibt seine Version.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { naechsteGesamtversion, releaseText, type Versionen } from './lib.ts'

const ausgabe = process.argv[2] ?? '.'
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' })

// Datum in Leipzig, nicht in UTC
const [jahr, monat, tag] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })
  .format(new Date())
  .split('-')
  .map(Number)
const tags = git('tag', '--list', 'vereins-os-*').split('\n').filter(Boolean)
const vorhanden = git('tag', '--list', 'vereins-os-*', '--points-at', 'HEAD', '--sort=-creatordate').split('\n').find(Boolean)
const version = vorhanden?.replace('vereins-os-', '') ?? naechsteGesamtversion(tags, jahr, monat)

const letzter = git('tag', '--list', 'vereins-os-*', '--sort=-creatordate').split('\n').find((t) => t && t !== vorhanden)
let vorher: Versionen | null = null
if (letzter) {
  try {
    vorher = JSON.parse(git('show', `${letzter}:versionen.json`)) as Versionen
  } catch {
    vorher = null
  }
}
const jetzt = JSON.parse(readFileSync('versionen.json', 'utf8')) as Versionen
const datum = `${jahr}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`

mkdirSync(ausgabe, { recursive: true })
writeFileSync(path.join(ausgabe, 'release.json'), `${JSON.stringify({ version, datum }, null, 2)}\n`)
writeFileSync(
  path.join(ausgabe, 'release-text.md'),
  `Übergabe nach Produktiv am ${tag}.${monat}.${jahr}${letzter ? ` (vorher ${letzter.replace('vereins-os-', '')})` : ''}.\n\n${releaseText(vorher, jetzt)}\n`,
)
console.log(version)
