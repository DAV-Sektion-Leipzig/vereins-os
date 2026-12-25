# Übergabe: Materialausleihe → Schnittstellen-Connector und Finanzen (Zahlungsdienstleister)

Stand: 25.12.2026 · Version 1.2 · Status: offen (einzuarbeiten vor Iteration 3 der Materialausleihe, Online-Zahlung)
Änderungen v1.2: Zum Start nur Überweisung über Stripe, keine Karte, kein PayPal, keine SEPA-Lastschrift; Gebühren trägt vorerst die Sektion; Online-Zahlung erst in Iteration 3 (Product Owner 25.12.2026, Q-MA38, Q-MA39, Q-MA49, Q-MA50). Die Begründung vom 22.12.2026 bleibt als Stand der Recherche stehen.
Änderungen v1.1: Bezahldienst vor DATEV und ohne DATEV Datenservice Zahlungsdienstleister (Product Owner 23.12.2026, Q-SC11); Stand von S1; Fragen umbenannt in Q-MA38 bis Q-MA41.
Änderungen v1.0: Ersterstellung nach der Entscheidung Q-MA16 (Product Owner 22.12.2026).
Grundlage: specs/ma-materialausleihe/00-steckbrief.md v1.1 (Q-MA16, Q-MA38 bis Q-MA41), 01-erhebung.md v0.6, specs/sc-schnittstellen/00-steckbrief.md v0.7 (Q-SC3, Q-SC11), specs/sc-schnittstellen/spec.md v0.3 (Abschnitt 12), tech-stack.md v0.13.

Kennzeichnung: **[ANNAHME]** = Vorschlag, mit dem Product Owner zu bestätigen. **[OFFEN]** = Entscheidung fehlt.

## Entscheidung des Product Owners (22.12.2026)

- Zahlungsdienstleister für Gebühr und Kaution der Materialausleihe ist **Stripe** mit einem **eigenen Konto der Sektion**.
- Das bestehende Stripe-Subkonto unter dem Hauptkonto von Yolawo (Kursbuchung) ist dafür nicht nutzbar: Die Sektion sieht dort nur Zahlungen und löst Auszahlungen aus, hat aber keine Einstellungen.
- **PayPal ist Pflicht** (geändert 25.12.2026: zum Start nur Überweisung über Stripe, Q-MA49). Erwartet werden mehr als 200 Ausleihen im Jahr.
- Die Kaution wird als **Zahlung eingezogen und nach Freigabe automatisch erstattet** (Karte, PayPal), bei Schaden teilweise. Keine Kartenreservierung.

## Begründung (Recherche 22.12.2026)

| Kriterium | Stripe | Mollie |
|---|---|---|
| Kartenreservierung | 7 Tage, Visa teils 5; PayPal 10 Tage, einmal verlängert auf 20 | Mastercard 30 Tage, Visa und American Express 7, PayPal 29 (Beta) |
| Karte EWR (Verbraucher) | 1,5 % + 0,25 € | 1,80 % + 0,25 € |
| Erstattung | kostenlos; Gebühr der Zahlung bleibt einbehalten | 0,25 € je Erstattung |
| Kaution 100 €, Karte, mit Erstattung | 1,75 € | ca. 2,30 € |
| SEPA-Lastschrift | 0,35 €; keine Reservierung möglich | 0,35 € + 0,25 € Erstattung |
| PayPal | Abwicklung über das Stripe-Guthaben möglich; Erstattung aus dem Stripe-Guthaben | Erstattung aus dem PayPal-Guthaben, eigenes PayPal-Geschäftskonto nötig |
| DATEV | DATEV Datenservice Zahlungsdienstleister, ab 10 € im Monat | Datenservice oder eigener DATEV-Export (nur Saldoberichte) |
| Sitz | Irland, Konzernmutter USA [ANNAHME] | Niederlande |

- Eine Ausleihe dauert mindestens 7 Tage (Ausgabe und Rücknahme mittwochs). Eine Reservierung deckt das bei Visa bei keinem Anbieter sicher ab; deshalb Zahlung mit Erstattung.
- Ausschlag für Stripe: PayPal als Pflicht (ein Guthaben, ein Bericht) und das Volumen (Ersparnis ca. 0,55 € je Kartenkaution gegenüber Mollie; die Kosten des DATEV Datenservice von ca. 120 € im Jahr sind ab etwa 220 Kautionen im Jahr gedeckt). Nachtrag 23.12.2026: Der Datenservice wird nicht genutzt, seine Kosten entfallen.
- Nicht weiter verfolgt: PAYONE (19 € Grundgebühr im Monat), Unzer (monatliche Servicegebühr), Adyen (große Händler), PayPal direkt (nur PayPal).
- Preise und Fristen ändern sich; vor Vertragsschluss prüfen.

Quellen:
- https://docs.stripe.com/payments/place-a-hold-on-a-payment-method?locale=de-DE
- https://docs.stripe.com/payments/paypal/choose-settlement-preference
- https://stripe.com/de/pricing
- https://support.stripe.com/questions/understanding-fees-for-refunded-payments?locale=de-DE
- https://docs.mollie.com/docs/place-a-hold-for-a-payment
- https://help.mollie.com/hc/en-gb/articles/115000014489
- https://help.mollie.com/hc/en-us/articles/4407521562130-What-do-I-need-to-know-about-Mollie-s-DATEV-export
- https://www.datev.de/web/de/shop/produkt-details/datev-datenservice-zahlungsdienstleister-20499

## Anforderungen an den Schnittstellen-Connector (SC)

| Nr | Anforderung | Stand |
|---|---|---|
| S1 | Neue Anbindung „Stripe“ (Dienst) mit eigenem Konto der Sektion; API-Keys nur im Supabase Vault, getrennt für TEST (Testmodus) und PROD. Berührt Q-SC3 („vorerst keine weiteren Dienste“). | entschieden: vor DATEV (Q-SC11, Product Owner 23.12.2026); Stufe 1 |
| S2 | Zahlung anlegen für eine Ausleihe: Gebühr und Kaution als getrennt ausgewiesene Beträge; Bezahlseite von Stripe (keine Kartendaten im Vereins OS). | [ANNAHME] |
| S3 | Zahlart Überweisung über Stripe; Karte und PayPal nicht zum Start, keine SEPA-Lastschrift (Q-MA39, Q-MA49). | entschieden (Product Owner 25.12.2026) |
| S4 | Erstattung der Kaution ganz oder teilweise auf dasselbe Zahlungsmittel, ausgelöst durch „Kaution freigegeben“ in der Materialausleihe. Bei Überweisung geht sie auf ein Bankkonto; fehlen Stripe die Bankdaten, fragt Stripe sie beim Mitglied ab (01-erhebung.md Abschnitt J). | entschieden |
| S5 | Rückmeldungen von Stripe (Webhooks) serverseitig mit Signaturprüfung: bezahlt, fehlgeschlagen, erstattet, Rückbuchung; Status an der Ausleihe. | [ANNAHME] |
| S6 | Protokoll je Aufruf wie bei den anderen Anbindungen, ohne Zahlungsdaten; im Vereins OS nur Stripe-Kennung, Betrag, Status und Zeitpunkt. | [ANNAHME] |
| S7 | Datenschutz: Auftragsverarbeitung mit Stripe, Eintrag im Verarbeitungsverzeichnis, Datenschutzhinweis der Buchung. | [OFFEN], Product Owner |

## Anforderungen an Finanzen (FI)

| Nr | Anforderung | Stand |
|---|---|---|
| F1 | Kautionen sind keine Einnahme: eigenes Verrechnungskonto in DATEV; Einzug und Erstattung gleichen sich aus, einbehaltene Beträge (Schaden) werden Einnahme. | [OFFEN], mit der Buchhaltung klären (Q-MA40) |
| F2 | Weg der Stripe-Zahlungen nach DATEV: Export oder von Hand, **ohne** DATEV Datenservice Zahlungsdienstleister (Product Owner 23.12.2026); heutiger Weg der Yolawo-Zahlungen als Vergleich. | [OFFEN] (Q-MA40) |
| F3 | „Eine Quelle für Geld“ bleibt: Einnahmen der Materialausleihe im Dashboard nur aus dem DATEV-Import, nicht aus Stripe. | [ANNAHME] |
