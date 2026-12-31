// Zweiter Einstieg: öffentliche Seite der Materialausleihe, eingebettet auf dav-leipzig.de (spec.md MA D2).
// Ohne Anmeldung und ohne Code davon, ohne Cookies und Speicher im Browser; scripts/architektur prüft die Importe.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { UmgebungsBand } from '@/components/layout/UmgebungsBand'
import { AusleiheSeite } from '@/features/ma/oeffentlich/AusleiheSeite'
import { umgebung } from '@/lib/umgebung'

if (umgebung() !== 'produktiv') document.title = `[TEST] ${document.title}`

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UmgebungsBand />
    <AusleiheSeite />
  </StrictMode>,
)
