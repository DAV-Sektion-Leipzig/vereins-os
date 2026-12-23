// Prüfung im Pull Request (Workflow versionen-pruefen.yml): Wer ein Modul ändert, erhöht seine Version.
// Aufruf: tsx scripts/versionen/pruefen.ts <Zielbranch, z. B. origin/main>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pruefeAenderung, type Versionen } from './lib.ts'

const basisRef = process.argv[2] ?? 'origin/main'
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

let basis: Versionen | null = null
try {
  basis = JSON.parse(git('show', `${basisRef}:versionen.json`)) as Versionen
} catch {
  console.log(`versionen.json gibt es auf ${basisRef} noch nicht: nur Aufbau wird geprüft.`)
}
const kopf = JSON.parse(readFileSync('versionen.json', 'utf8')) as Versionen
const geaendert = git('diff', '--name-only', `${basisRef}...HEAD`).split('\n').filter(Boolean)

const fehler = pruefeAenderung(basis, kopf, geaendert)
if (fehler.length) {
  for (const f of fehler) console.error(`::error::${f}`)
  process.exit(1)
}
console.log('Modulversionen in Ordnung.')
