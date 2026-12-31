-- Materialausleihe Iteration 2 (spec.md MA Teil D, D3; D-T1): Zustand „angefragt“. Eigene Migration, weil ein neuer Wert
-- erst nach dem Commit verwendet werden kann.
alter type public.ma_loan_status add value if not exists 'requested' before 'reserved';
