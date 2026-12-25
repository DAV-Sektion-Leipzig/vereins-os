// Läuft im Browser von diagramme.ts: Mermaid mit HTML-Beschriftungen. Seit Version 13 zeichnet Mermaid ohne das
// Zusatzpaket nur reinen Text; <small> aus den Diagrammen stünde dann sichtbar im Bild.
import { htmlLabels } from '@mermaid-js/plugin-html-labels'
import mermaid from 'mermaid'

export async function zeichne(id: string, source: string, config: Record<string, unknown>, ziel: Element) {
  await mermaid.registerPlugins([htmlLabels])
  mermaid.initialize(config)
  const { svg, bindFunctions } = await mermaid.render(id, source)
  ziel.innerHTML = svg
  // Erst hier kommen die Beschriftungen in das Bild (vorher sind es leere Platzhalter).
  bindFunctions?.(ziel)
}
