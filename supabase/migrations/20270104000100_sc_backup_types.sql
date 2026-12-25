-- Schnittstellen-Connector, wöchentliche Abzüge (Betriebskonzept 5.3, Auftrag B3 Teil 1; nachtrag-abzuege.md):
-- neue Werte der Aufzählungen. Eigene Migration, weil neue Enum-Werte erst nach dem Commit verwendbar sind.
alter type public.sc_connection_kind add value if not exists 'storage_r2';
alter type public.sc_log_kind add value if not exists 'backup';
