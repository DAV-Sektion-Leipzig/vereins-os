# Vertrag: E-Mails über den Schnittstellen-Connector

Für Fachmodule. Regeln: spec.md Abschnitt 2.3, 5 und 13. Kein Modul spricht direkt mit Brevo.

| Funktion | Empfänger | bei Ablehnung |
|---|---|---|
| `sc_mail_enqueue(p_occasion, p_person uuid, p_values jsonb, p_dedupe_key) returns uuid` | Person (R5) | Fehler |
| `sc_mail_try_enqueue(…)`, gleiche Parameter | Person (R5) | null, Eintrag im Protokoll |
| `sc_mail_enqueue_address(p_occasion, p_email text, p_values jsonb, p_dedupe_key) returns uuid` | Adresse ohne Person | Fehler |
| `sc_mail_try_enqueue_address(…)`, gleiche Parameter | Adresse ohne Person | null, Eintrag im Protokoll ohne Adresse |

- Nicht für `authenticated` freigegeben: Das Modul ruft sie aus einer eigenen `security definer`-Funktion oder einem Job auf.
- Fehler: `SC_OCCASION_UNKNOWN`, `SC_DEDUPE_KEY_REQUIRED`, `SC_MODULE_NOT_ALLOWED`, `SC_PLACEHOLDER_UNKNOWN`, `SC_NO_EMAIL` (keine oder keine gültige Adresse). `sc_email_valid(text)` prüft die Form vorab.
- Gleicher `p_dedupe_key`: keine zweite E-Mail, die vorhandene id kommt zurück. Der Postausgang wird nach 90 Tagen gelöscht; wer länger vor Doppelversand schützen muss, merkt sich den Versand selbst (Beispiel `ma_loan_mails`).
- **Testsystem:** In Supabase TEST leitet `sc-send` jede E-Mail an das Secret `MAIL_REDIRECT_TO` um (`redirect.ts`, Product Owner 25.12.2026) und sperrt den Versand, wenn es fehlt. `sc_outbox` behält den eigentlichen Empfänger. Module müssen nichts beachten.
- `{link}` setzt der Connector aus `link_path` des Anlasses. `link_path` darf eigene Platzhalter enthalten, z. B. `/materialausleihe/ausleihen/{ausleihe}`; den Wert liefert das Modul in `p_values`, in Betreff und Text ist er nicht erlaubt.
