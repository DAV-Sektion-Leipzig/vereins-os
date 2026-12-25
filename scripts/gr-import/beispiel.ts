// Erzeugt scripts/gr-import/beispiel.xlsx und beispiel-fehler.xlsx (fiktiv). Aufruf: npm run gr:import:beispiel
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { errorWorkbook, exampleWorkbook } from './beispiel-daten.ts'

const dir = dirname(fileURLToPath(import.meta.url))
await exampleWorkbook().xlsx.writeFile(join(dir, 'beispiel.xlsx'))
await errorWorkbook().xlsx.writeFile(join(dir, 'beispiel-fehler.xlsx'))
console.log('beispiel.xlsx und beispiel-fehler.xlsx geschrieben.')
