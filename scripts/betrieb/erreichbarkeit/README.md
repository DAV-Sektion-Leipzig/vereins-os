# Erreichbarkeitsprüfung (Betriebskonzept Abschnitt 8.1, Auftrag B7)

Der Workflow „Erreichbarkeit“ (`.github/workflows/erreichbarkeit.yml`) prüft alle 15 Minuten von außen, ob das Vereins OS in
Produktiv erreichbar ist. Ist es länger als 30 Minuten nicht erreichbar, legt er ein Issue mit dem Label `betrieb` an und
sendet, wenn eingerichtet, eine E-Mail an Product Owner und Geschäftsstelle. GitHub ist nur der Melder; beim Einordnen
hilft der Claude-Agent (Betriebskonzept Abschnitt 8.2a).

## Was geprüft wird

| Prüfung | Abruf | In Ordnung, wenn |
|---|---|---|
| Oberfläche | `https://vereins-os-leipzig.de` | Antwort 200 und die Seite hat den Titel „Vereins OS“ |
| Supabase PROD | `<PROD_SUPABASE_URL>/auth/v1/settings` mit dem Publishable Key im Kopf `apikey` | Antwort 200 |

Die Prüfung meldet sich nirgends an und sieht keine Daten. Sie braucht keine Zugangsdaten für Produktiv und nutzt nicht die
GitHub-Umgebung „produktiv“.

## Ablauf

1. Beide Prüfungen gelingen: Der Lauf endet nach wenigen Sekunden.
2. Eine Prüfung schlägt fehl: Der Lauf bleibt stehen und prüft jede Minute erneut. Gelingt eine Prüfung, endet er ohne Alarm.
3. Nach 30 Minuten ohne Erfolg: **Alarm.** Issue „Störung: Vereins OS nicht erreichbar seit …“ mit Label `betrieb`, E-Mail
   über Brevo, der Lauf endet rot.
4. Solange das Issue offen ist, prüfen die folgenden Läufe je einmal. Es entsteht kein zweites Issue und keine zweite
   E-Mail. Ändert sich, was betroffen ist (Oberfläche, Supabase), kommt ein Kommentar.
5. Gelingen zwei Prüfungen im Abstand von 30 Sekunden: **Entwarnung.** Kommentar mit Dauer, Issue zu, E-Mail.

Der Alarm kommt 30 bis etwa 50 Minuten nach Beginn des Ausfalls: bis zu 15 Minuten bis zum nächsten Lauf (GitHub startet
zeitgesteuerte Läufe ungenau), dann 30 Minuten Beobachtung. Der Zustand (Beginn, Betroffene, Stand der E-Mail) steht in
einer unsichtbaren Zeile im Text des Issues. Das Issue deshalb nicht von Hand schließen, solange die Störung anhält: Sonst
meldet der Workflow sie nach 30 Minuten neu.

## Einmalige Einrichtung (Product Owner)

GitHub → Repository → Settings → Secrets and variables → Actions. Alles auf Ebene des Repositorys, nicht in einer Umgebung.

| Art | Name | Wert | Pflicht |
|---|---|---|---|
| Variable | `PROD_SUPABASE_PUBLISHABLE_KEY` | Publishable Key von Supabase PROD (`sb_publishable_…`, öffentlich; derselbe Wert wie `VITE_SUPABASE_ANON_KEY` in der Umgebung „produktiv“) | empfohlen |
| Variable | `PROD_SUPABASE_URL` | `https://<project-ref>.supabase.co` von PROD | nein, die Adresse von PROD ist im Skript hinterlegt |
| Secret | `BETRIEB_BREVO_API_KEY` | eigener API-Schlüssel in Brevo für den Betrieb (nicht der aus dem Vault von Supabase) | für E-Mail |
| Secret | `BETRIEB_ALARM_EMPFAENGER` | E-Mail-Adressen von Product Owner und Postfach der Geschäftsstelle, mit Komma getrennt | für E-Mail |
| Secret | `BETRIEB_ALARM_ABSENDER` | in Brevo verifizierte Absenderadresse, nur die Adresse; gilt auch für das Protokoll des Betriebs-Checks. Im Code steht keine Ersatzadresse | für E-Mail |
| Variable | `BETRIEB_ISSUE_ZUSTAENDIG` | GitHub-Namen, denen das Issue zugewiesen wird, mit Komma getrennt | nein |

- Fehlt der Publishable Key, prüft der Workflow bei Supabase nur, ob das Gateway antwortet, und schreibt einen Hinweis in
  die Zusammenfassung des Laufs. Lehnt Supabase den Schlüssel ab (401, 403), gilt das als Fehler der Einrichtung, nicht als
  Ausfall.
- Fehlen die Secrets für Brevo, stehen Alarm und Entwarnung nur im Issue.
- Das Label `betrieb` legt der Workflow beim ersten Alarm selbst an.
- Damit das Issue als Benachrichtigung ankommt: das Repository beobachten (Watch → Custom → Issues) oder
  `BETRIEB_ISSUE_ZUSTAENDIG` setzen.
- Die Empfänger sehen einander im Feld „An“.

## Prüfen, ob es läuft

- GitHub → Actions → „Erreichbarkeit“ → Run workflow. Die Zusammenfassung des Laufs zeigt das Ergebnis und Hinweise zur
  Einrichtung.
- **Test-Alarm:** Run workflow mit Haken bei „Test-Alarm“. Es geht nur eine Test-E-Mail an die Empfänger, kein Issue
  entsteht. Gedacht für den monatlichen Betriebs-Check (Betriebskonzept Abschnitt 6.2, Punkt 16).
- GitHub schaltet zeitgesteuerte Workflows ab, wenn es im Repository 60 Tage keine Aktivität gab.

## Dateien

| Datei | Inhalt |
|---|---|
| `logik.ts` | Bewertung der Antworten, Einstellungen, Zustand im Issue, Texte (ohne Netz) |
| `lauf.ts` | Ablauf eines Laufs mit der 30-Minuten-Regel |
| `anbindung.ts` | Abrufe, GitHub-Issues, E-Mail über Brevo |
| `index.ts` | Einstieg für den Workflow; läuft mit Node 22 ohne `npm ci` |
| `*.test.ts` | Tests, laufen mit `npm test` |
