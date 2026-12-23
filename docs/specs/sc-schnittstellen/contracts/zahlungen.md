# Vertrag: Zahlungen über den Schnittstellen-Connector

Für Fachmodule (zuerst Materialausleihe). Regeln: spec.md Abschnitt 12. Kein Modul spricht direkt mit Stripe.

## 1. Zahlung anlegen (Datenbank)

`sc_payment_request(p_module text, p_reference text, p_description text, p_amount_cents int) returns uuid`

Nicht für `authenticated` freigegeben. Das Modul ruft sie aus einer eigenen `security definer`-Funktion auf, prüft dort seine Rechte und **berechnet den Betrag selbst** (nie aus dem Frontend übernehmen):

```sql
create function public.ma_request_loan_payment(p_loan uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform public.ma_require('edit');
  return public.sc_payment_request('MA', 'ma_loan:' || p_loan, 'Leihgebühr', /* Gebühr aus der Ausleihe */ 1200);
end $$;
```

Das Beispiel nutzt Ausleihen, die es noch nicht gibt (MA Iteration 1). Denselben Weg prüft `930_sc_payments.test.sql`.

- `p_reference` ist der Schlüssel des Vorgangs. Wiederholter Aufruf mit gleichem Betrag liefert dieselbe Zahlung; anderer Betrag → `SC_PAYMENT_CONFLICT` (erst stornieren).
- `p_reference` und `p_description` **ohne Personendaten**; die Beschreibung sieht die zahlende Person und Stripe.
- Fehler: `SC_PAYMENT_UNAVAILABLE`, `SC_MODULE_NOT_ALLOWED`, `SC_AMOUNT_INVALID` (0,50 € bis 1.000 €), `SC_PAYMENT_CONFLICT`.

## 2. Link, Stand, Storno (Frontend)

`src/lib/payments.ts`: `paymentLink(id)`, `syncPayment(id)`, `cancelPayment(id)`; Ergebnis `{ state, url }`. Recht: „bearbeiten“ im Modul der Zahlung oder in SC.

Edge Function `sc-pay` (JWT), `POST`:

| Request | Antwort |
|---|---|
| `{ "action": "link" \| "sync" \| "cancel", "payment_id" }` | `200 { state, url }` |
| `{ "action": "test", "connection_id" }` (SC bearbeiten) | `200 { ok, message }` |

Fehler `{ code }`: 400 `SC_BAD_REQUEST`, 401 `SC_UNAUTHENTICATED`, 403 `SC_FORBIDDEN`, 404 `SC_CONNECTION_UNKNOWN`, 409 `SC_PAYMENT_STATE`, 502 `SC_PROVIDER_ERROR`.

## 3. Stand lesen

Das Modul liest `sc_payments` (RLS: „bearbeiten“ im Modul oder SC lesen) über `module_code` und `reference`. Bezahlt ist eine Zahlung nur bei `state = 'paid'` bzw. (teilweise) erstattet; der Rücksprung auf `/zahlung` ist kein Nachweis.

| Zustand | Bedeutung |
|---|---|
| `requested` | angelegt, noch kein Link |
| `open` | Link gültig (höchstens 24 Stunden) |
| `processing` | bezahlt, Geld noch nicht bestätigt (z. B. Lastschrift) |
| `paid` | bezahlt |
| `failed`, `expired` | neuer Link möglich |
| `canceled` | storniert; Referenz wieder frei |
| `partially_refunded`, `refunded` | im Stripe-Konto erstattet |

## 4. Meldungen von Stripe

Edge Function `sc-stripe-webhook?anbindung=<id>` (ohne JWT, Signatur `Stripe-Signature`). Ereignisse: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Antworten: 200 übernommen oder ohne Wirkung, 400 ungültige Signatur, 409 später erneut (Erstattung vor „bezahlt“).
