# Architektur: Regeln für den Code

Gilt für jede Änderung an `src/` und `supabase/` (Migrationen, Edge Functions, Datenbanktests, Testdaten). Abgeleitet aus dem
Aufräumen im Dezember 2026 (PR #146 bis #173).

- **[geprüft]** = `npm test` wird bei einem Verstoß rot, auch im Check `frontend-checks` auf jedem Pull Request.
- **[geprüft in `db-tests`]** = der Check `db-tests` wird rot, `npm test` merkt es nicht.
- **[lesen]** = nicht automatisch prüfbar, vor dem Pull Request am eigenen Diff durchgehen.

Hier steht nur der Aufbau des Codes. Bausteine und Beispiel für Dialoge: [src/components/README.md](../src/components/README.md).
Aussehen und Seitenbreite: [DESIGN.md](../DESIGN.md). Rechte, Namen, Umgebungen, Git: [CLAUDE.md](../CLAUDE.md).

## 1. Ordner und Richtungen

| Ordner | Inhalt | darf nutzen |
|---|---|---|
| `src/lib` | Helfer ohne Oberfläche | nur `lib` |
| `src/components` (`ui/` = einfache Bauteile) | Bausteine ohne Fachwissen | `lib` |
| `src/features/shared` | was mehrere Module fachlich teilen, z. B. Person anlegen | `components`, `lib` |
| `src/features/<modul>` | ein Modul | `shared`, `components`, `lib` |
| `src/ausleihe.tsx` | zweiter Einstieg: öffentliche Seite `/ausleihe` ohne Anmeldung (`ma/oeffentlich/`); lädt weder Anmelde-Client noch Router **[geprüft]** | `ma`, `components`, `lib` |
| `src/features/start`, `src/App.tsx` | Startseite und Routen, setzen die Module zusammen | alles |

**Aufbau eines Moduls [lesen]:** Oben liegen die Dateien, die das ganze Modul braucht (z. B. `<Modul>Layout.tsx`, `routes.tsx`, `access.ts`,
`data.ts`, `errors.ts`, `labels.ts`, reine Rechenlogik). Seiten mit ihren Dialogen liegen in Unterordnern nach Aufgabe (`liste/`,
`detail/`, `erfassen/` …), Bausteine für mehrere Seiten in `shared/`. Ein kleines Modul mit einer Datei je Seite bleibt flach
(Beispiel: `sc`); Unterordner lohnen sich ab etwa 20 Dateien (Beispiel: `ma`).

- **Module holen nichts aus anderen Modulen. [geprüft]** Sonst ändert eine Anpassung in einem Modul unbemerkt ein anderes;
  vor dem Aufräumen hingen 51 Dateien an einer Datei aus Gruppen.
- **Ausnahme:** Daten und Begriffe, die einem Modul gehören (z. B. Einsatzarten aus `ez/labels`, Personen aus
  `ad/personen/data`), dürfen andere lesen. Jede solche Verbindung steht mit Grund in der Ausnahmeliste.
- **Gemeinsam wird etwas, sobald ein zweites Modul dasselbe braucht. [lesen]** Dann verschieben, nicht kopieren. Sieht es nur
  ähnlich aus oder verhält es sich anders, bleibt es im Modul, unter einem anderen Namen als der Baustein.
- **Keine zweite Fassung eines gemeinsamen Helfers oder Bausteins. [geprüft]**, soweit er gleich heißt.
- **Kein toter Code.** Alte Fassungen im selben Pull Request löschen, Git behält die Historie. Ungenutzte Dateien in `src`
  **[geprüft]**; ungenutzte Funktionen, Pakete und npm-Skripte **[lesen]**.

## 2. Bausteine der Oberfläche

| Wofür | Baustein | |
|---|---|---|
| Rahmen und Navigation eines Moduls | `ModuleLayout` | [lesen] |
| Dialog mit Eingaben / Rückfrage | `FormDialog` / `ConfirmDialog`, nie `window.confirm` | [geprüft] |
| Auswahlfeld, mehrzeiliges Feld | `Select`, `Textarea` aus `components/ui` | [geprüft] |
| Fehlermeldung / Seite lädt nicht | `FormError` / `LoadFailed` | [geprüft] |
| Zurück-Link | `BackLink` | [geprüft] |
| Abschnitt einer Seite / Hinweis, der nichts sperrt | `Section` / `HintBadge` | [lesen] |
| Listen | `ResponsiveTable`, `Pagination`, `WideTableBar` | [lesen] |

Warum: Verhalten wie „während des Speicherns nicht schließbar“, Scrollen auf niedrigen Bildschirmen und die Rückgabe des Fokus
gibt es so nur einmal und überall gleich. Fehlt einem Baustein etwas, wird er erweitert (Beispiel: `cancelLabel`), nicht nachgebaut.

**`ui/dialog` direkt** nur für reine Ansichten, mehrstufige Dialoge und Dialoge mit eigenem Formular darin (in `FormDialog`
könnte Enter in einem späteren Schritt speichern). Beispiel: `ea/aktive/StatusDialog.tsx`; kommt in die Ausnahmeliste.

## 3. Speichern [lesen]

- **Über `useAction`** (`src/lib/useAction.ts`): sperrt den zweiten Klick, zeigt „läuft“ und die Fehlermeldung.
- Eigene Prüfungen vor dem Aufruf: `return setError(MESSAGES.…)`. Mehrere Schritte (Freigeben und Herunterladen) in ein `run`.
- **Folgt auf das Speichern ein Seitenwechsel**, `run(…, { stayPending: true })`: Der Knopf bleibt bis dahin gesperrt, sonst legt
  ein zweiter Klick doppelt an. Bleibt die Seite stehen und lädt neu, auch `revalidator.state` sperren, sonst rechnet die
  nächste Änderung mit alten Daten (`ez/detail/EinsatzDetailPage.tsx`).
- **Nicht `useAction`**, mit kurzem Kommentar im Code, wenn
  - der Fehlercode gebraucht wird, z. B. bei Konflikt oder Meldung am Feld (`tk/detail/PlanungPage.tsx`),
  - mehrere schnelle Klicks alle zählen sollen (`gr/personen/Beziehungen.tsx`).
- Supabase sendet erst mit `await`: Gibt eine Funktion in `data.ts` den Aufruf zurück, muss jeder Aufrufer ihn abwarten.
- Ändert sich die Rückgabe einer Datenfunktion, alle Aufrufer prüfen. `if (result)` ist bei `{ data, error }` immer wahr.

## 4. Laden [lesen]

- **Ein Fehler ist nie ein leeres Ergebnis.** Ladefehler anzeigen, sonst sieht eine Störung aus wie „nichts vorhanden“.
- **Rechte** über `src/lib/rights.ts` (`hasLevel`, `rpcBool` …): Eine Störung wirft einen Fehler, statt als fehlendes Recht zu gelten.
  Antworten werden 30 Sekunden gemerkt, deshalb nur eigene Rechte darüber abfragen, nichts zu einzelnen Datensätzen.
- **Listen, die über 1.000 Zeilen wachsen können**, mit `loadAllRows` und eindeutiger Sortierung oder seitenweise laden. Die
  Schnittstelle kürzt sonst ohne Meldung. Beispiel: `ma/ausleihen.ts`.
- Neue Routen in `src/App.tsx` liegen unter `withErrorPage`, damit keine englische Fehlerseite erscheint.
- **Module erst beim Öffnen laden:** Loader und Oberfläche je Seite stehen in `features/<modul>/routes.tsx`, `src/App.tsx` verweist
  mit `lazy: fi('abrechnungen')` darauf. Nichts aus einem Modul direkt in `src/App.tsx` importieren, sonst landet es im Startpaket.
  Ausnahme: `sc/ZahlungErgebnisPage`, eine kleine Seite ohne Anmeldung und ohne Daten. Auch Hinweise auf der Startseite
  (`ma/StartHinweis`, `sc/StartHinweise`) landen im Startpaket, deshalb klein halten.
- Große Pakete (PDF, Excel) erst bei Bedarf mit `import()` laden.

## 5. Gemeinsame Helfer in `src/lib`

| Wofür | Helfer | |
|---|---|---|
| Heute, Datum, Uhrzeit | `todayIso`, `formatDate`, `formatTime` (`format`), Wochentag und Zeitraum (`dates`) | „heute“ über UTC [geprüft] |
| Betrag anzeigen | `formatEuro`, `formatWholeEuro`, `formatEuroPlain` (`format`) | [geprüft] |
| Betrag, Zahl lesen | `parseEuro`, `parseDecimal` (`money`) | Komma ersetzen [geprüft] |
| Name einer Person | `personName` (`format`) | [lesen] |
| Fehlertexte | `errorText`, `toMessage`, `MESSAGES` (`errors`) | [lesen] |
| Datenbankfunktion mit Meldungen des Moduls | `callRpc` (`rpc`), je Modul umhüllt, z. B. `grRpc` | [lesen] |
| Edge Function aufrufen | `callFunction` (`functions`); die öffentliche Seite nutzt `ma/oeffentlich/api.ts` | [lesen] |
| Verbindung zur Datenbank | `supabase` (`supabase`) | [geprüft] |
| Filter und Seite in der Adresse | `hrefWith`, `pageParam` (`url`), `redirectBeyondLastPage` (`lastPage`) | [lesen] |
| Referate | `loadReferate`, `loadActiveReferate` (`referate`) | [lesen] |
| Datei, CSV | `downloadBlob`, `downloadCsv` (`download`), `toCsv` (`csv`) | Download [geprüft] |
| PDF | `createPdf`, `drawLogo`, `fileSafe` (`pdf`) | [geprüft] |

Warum: Eigene Fassungen waren der Grund für falsche Tage nach Mitternacht (UTC) und für „1.250“, gespeichert als 1,25.
Rechnende Helfer bekommen einen Test unter `scripts/`.

## 6. Datenbank und Edge Functions

- **`UPDATE` und `DELETE` immer mit `WHERE`, auch auf Hilfstabellen. [geprüft]** Über die Schnittstelle weist die Datenbank
  sie sonst ab (Erweiterung `safeupdate`, Code 21000). Sind alle Zeilen gemeint: `where true`.
- Die Datenbanktests merken das nicht, weil sie nicht über die Schnittstelle laufen. Neue Schreibfunktionen deshalb einmal
  über die Oberfläche am lokalen Stack auslösen. **[lesen]**
- **„Heute“ ist `public.ad_today()`, nie `current_date`. [geprüft]** Die Datenbank läuft in UTC, nachts wäre es noch der Vortag.
  Ein Zeitpunkt wird mit `(spalte at time zone 'Europe/Berlin')::date` zum Tag. Gilt auch für Datenbanktests und Testdaten.
- SQL, das erst zur Laufzeit als Text entsteht (`execute '…'`), sieht die Prüfung nicht. **[lesen]**
- **Testdaten (`supabase/seed*.sql`) lassen sich zweimal hintereinander laden. [geprüft in `db-tests`]** Ändert eine Migration eine
  Tabelle, im selben Pull Request auch die Testdaten anpassen.
- **Edge Functions holen den Zugang zu Supabase aus `_shared/supabase.ts`**, nicht mit eigenem `createClient`. **[geprüft]**
- Fehlerantworten kommen aus `_shared/responses.ts` (nur `sc-stripe-webhook` antwortet Stripe selbst). In den SC-Funktionen steht im Protokoll nur der Name des Fehlers, nie der Text:
  Er könnte einen Key enthalten. **[lesen]**
- Logik in `handler.ts`, Anbindung in `index.ts` oder `deps.ts`. Die Tests laufen mit Attrappen, die Anbindung sichert nur die
  Typprüfung ab **[geprüft in `db-tests`]**. Änderungen daran einmal gegen den lokalen Stack ausprobieren. **[lesen]**

## 7. Vor dem Pull Request

1. `npx tsc -b`, `npm run lint`, `npm test`, `npx tsx scripts/versionen/pruefen.ts origin/main`.
2. Eigenen Diff gegen die Punkte mit **[lesen]** durchgehen.
3. Umbau ohne neue Funktion: vorher und nachher vergleichen (auch Fehlerfall und Handy) und sichtbare Änderungen im Pull
   Request nennen. Dabei gefundene alte Fehler melden, nicht nebenbei beheben.

## Ausnahmen

Passt eine Regel nicht, wird abgewichen, aber nie still: im Pull Request nennen, was und warum. Bei geprüften Regeln zusätzlich
mit Grund in [scripts/architektur/ausnahmen.ts](../scripts/architektur/ausnahmen.ts) eintragen. Die Liste soll nur kürzer werden; nicht
mehr nötige Einträge meldet der Test. Neue Regeln kommen mit Beispiel für richtig und falsch in `architektur.test.ts`.
