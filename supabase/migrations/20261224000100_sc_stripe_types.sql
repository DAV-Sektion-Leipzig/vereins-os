-- Schnittstellen-Connector, Bezahldienst Stripe (Auftrag Product Owner 22.12.2026): neue Werte der Aufzählungen.
-- Eigene Migration, weil neue Enum-Werte erst nach dem Commit verwendbar sind.
alter type public.sc_connection_kind add value if not exists 'payment_stripe';
alter type public.sc_log_kind add value if not exists 'payment';
alter type public.sc_log_kind add value if not exists 'webhook_changed';
