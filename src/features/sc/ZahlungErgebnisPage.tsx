import { useSearchParams } from 'react-router-dom'
import logoUrl from '@/assets/brand/DAVLogo-lg_Leipzig-1378_RGB.svg'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

// Rückkehr von der Bezahlseite (spec.md SC Abschnitt 12). Öffentlich, weil Mitglieder keinen Zugang haben; zeigt keine
// Daten und ändert nichts. Ob bezahlt wurde, sagt nur die signierte Meldung von Stripe.
export function ZahlungErgebnisPage() {
  const [params] = useSearchParams()
  const canceled = params.get('ergebnis') === 'abgebrochen'
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-14 border-t-3 border-t-brand-band px-4 py-14">
      <img src={logoUrl} alt="DAV Sektion Leipzig" className="h-20 w-auto" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            <h1>{canceled ? 'Zahlung abgebrochen' : 'Danke!'}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">
            {canceled
              ? 'Du hast nichts bezahlt. Mit demselben Link kannst du es noch einmal versuchen, solange er gültig ist.'
              : 'Deine Zahlung ist bei uns angekommen oder wird gerade verarbeitet. Du kannst dieses Fenster schließen.'}
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
