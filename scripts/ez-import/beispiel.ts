// Erzeugt scripts/ez-import/beispiel.xlsx (fiktiv). Aufruf: npm run ez:import:beispiel
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exampleWorkbook } from './beispiel-daten.ts'

const dir = dirname(fileURLToPath(import.meta.url))
await exampleWorkbook().xlsx.writeFile(join(dir, 'beispiel.xlsx'))
console.log('beispiel.xlsx geschrieben.')
