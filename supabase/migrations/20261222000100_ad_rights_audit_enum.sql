-- Sicherheitsprüfung 22.12.2026, Befund M-2: neuer Protokollwert für Rechteänderungen an Vorlagen.
-- Eigene Migration, weil neue Enum-Werte erst nach dem Commit genutzt werden dürfen (research.md R-17).

alter type public.ad_audit_action add value if not exists 'rights_changed' after 'referate_changed';
