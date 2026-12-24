// Ausnahmen von den geprüften Regeln (docs/architektur.md). Die Liste soll nur kürzer werden:
// - Ein neuer Eintrag braucht einen Grund und wird im Pull Request genannt.
// - Wird ein Eintrag nicht mehr gebraucht, meldet das der Test; dann hier löschen.
// „Altfall“ = sollte bei Gelegenheit umgestellt werden, die übrigen sind so gewollt.

/** Regel → Ort → Grund. Bei Importen ist der Ort „modul → ziel“, bei Doppelungen „datei: name“, sonst die Datei. */
export const AUSNAHMEN: Record<string, Record<string, string>> = {
  importrichtung: {
    // Daten und Begriffe, die einem Modul gehören und in anderen nur gelesen werden
    'ea → ad/personen/data': 'Personen und ihre Eigenschaften gehören der Administration; Ehrenamt zeigt dieselben Daten.',
    'ea → ad/qualifikationsarten/data': 'Bezeichnung der Qualifikationsarten gehört der Administration.',
    'shared → ad/eigenschaftsarten/data': 'Typen und Bezeichnungen der Eigenschaftsarten gehören der Administration.',
    'shared → ad/qualifikationsarten/data': 'Typen und Bezeichnungen der Qualifikationsarten gehören der Administration.',
    'ad → ez/labels': 'Einsatzarten gehören der Anwesenheitserfassung.',
    'fi → ez/labels': 'Einsatzarten und Rollen gehören der Anwesenheitserfassung.',
    // Altfälle: gemeinsam genutzt, liegen aber noch in einem Modul
    'ea → ad/personen/EigenschaftenAbschnitt': 'Altfall: gehört nach src/features/shared.',
    'gr → ad/personen/data': 'Altfall: Dublettensuche findSimilarPersons gehört nach src/features/shared.',
    'fi → ez/kletterhalle/data': 'Altfall: previousMonth gehört nach src/lib/dates, ReportRow nach src/features/shared.',
    'fi → ez/shared/locations': 'Altfall: Laden der Orte gehört nach src/features/shared.',
    'tk → ez/shared/AktivenSuche': 'Altfall: Personensuche Aktive gehört nach src/features/shared.',
    'tk → ez/config': 'Altfall: Datenschutzhinweise für neue Personen gehören nach src/features/shared.',
    'shared → ez/config': 'Altfall: Datenschutzhinweise für neue Personen gehören nach src/features/shared.',
  },
  dialog: {
    'src/features/shared/DublettenDialog.tsx': 'Trefferliste mit Aktion je Treffer, weder Rückfrage noch Formular.',
    'src/features/ea/aktive/StatusDialog.tsx': 'Mehrere Schritte; in FormDialog könnte Enter im letzten Schritt speichern.',
    'src/features/gr/gruppen/FunktionDialog.tsx': '„Funktion hinzufügen“ enthält eine Personensuche mit eigenem Formular.',
    'src/features/ma/KategorienDialog.tsx': 'Mehrere Formulare in einem Dialog.',
    'src/features/ma/StueckDialog.tsx': 'Auswahl aus einer Liste, nur „Fertig“.',
    'src/features/ma/VerlaufDialog.tsx': 'Reine Ansicht.',
    'src/features/sc/PostausgangPage.tsx': 'Reine Ansicht („Inhalt der E-Mail“).',
    'src/features/sc/ZahlungenPage.tsx': 'Reine Ansicht („Zahlungslink“).',
    'src/features/ma/AbsagenDialog.tsx': 'Altfall: „Zurück“ statt „Abbrechen“, FormDialog kennt noch kein cancelLabel.',
  },
  auswahlfeld: {
    'src/features/shared/QualifikationsartAuswahl.tsx': 'Offene Liste mit mehreren Zeilen (size), Select ist einzeilig.',
  },
  fehlermeldung: {
    'src/features/ez/detail/EinsatzDetailPage.tsx': 'Hinweis „nicht gefunden“ in Grau, kein Fehler.',
    'src/features/fi/detail/AbrechnungDetailPage.tsx': 'Warnung zur abgelaufenen Frist vor dem Speichern, kein Fehler.',
    'src/features/auth/LoginPage.tsx': 'Altfall: auf FormError umstellen (bekommt dann ein Symbol).',
  },
  ladefehler: {
    'src/features/ez/erfassen/EinsatzFormular.tsx': 'Lädt nur die Anwesenheitsliste neu; LoadFailed lädt alle Daten der Seite.',
  },
  'zahl-lesen': {
    'src/features/ds/budget/parse/csv.ts': 'DATEV-Export: dort ist der Punkt immer Tausendertrenner.',
    'src/features/ma/filter.ts': 'Liefert Text für die Datenbank und lässt bis zu sechs Nachkommastellen zu.',
    'src/features/shared/Eigenschaftsformular.tsx': 'Zahlenfeld des Browsers (type="number"), liefert schon eine Zahl mit Punkt.',
  },
  doppelt: {
    'src/features/ma/formular.tsx: Section': 'Formularabschnitt mit Linie und Beschreibung, sieht anders aus als Section.',
    'src/features/tk/detail/fields.tsx: Section': 'Formularabschnitt mit größerer Überschrift und Beschreibung.',
    'src/features/ma/ui.tsx: HintBadge': 'Kennzeichen zur Prüfung des Materials mit eigenen Stufen und Farben.',
    'src/features/ma/zeitraum.ts: isoWeekday': 'Altfall: isoWeekday aus src/lib/dates verwenden.',
  },
  'sql-where': {
    '20261030000200_ez_settlement_lock.sql':
      'Altfall, noch offener Fehler: ez_save_event ändert ez_tmp_att ohne WHERE. Beheben mit einer neuen Migration („where true“), dann hier löschen.',
    '20261103000100_ad_ds_module.sql': 'Läuft nur einmal beim Einspielen, nicht über die Schnittstelle.',
  },
}
