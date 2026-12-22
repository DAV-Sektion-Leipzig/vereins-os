-- Materialausleihe (spec.md MA v0.2, T5 Teil 2; plan.md P14): Modul sichtbar machen, sobald die Oberfläche bereit ist.
update public.ad_modules set is_available = true where code = 'MA';
