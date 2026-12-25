-- Materialausleihe Iteration 1b (spec.md MA Teil C, C2.1; C-T1): neue Werte der Aufzählungen. Eigene Migration, weil
-- Postgres neue Werte erst in der nächsten Transaktion verwenden lässt.
alter type public.ma_loan_status add value if not exists 'issued';
alter type public.ma_loan_status add value if not exists 'returned';
alter type public.ma_borrower_kind add value if not exists 'family';
