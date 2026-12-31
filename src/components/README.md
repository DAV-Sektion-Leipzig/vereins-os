# Gemeinsame Bausteine

Zuerst hier nachsehen, bevor ein Modul etwas Eigenes baut. `ui/` enthält die einfachen Bauteile, dieser Ordner die
zusammengesetzten, `src/lib/` die Helfer ohne Oberfläche. Was mehrere Module fachlich teilen, liegt in
`src/features/shared/`. Module importieren keine Bausteine aus anderen Modulen.

| Baustein | Wofür |
|---|---|
| `ModuleLayout` | Rahmen eines Moduls mit Navigation; `band` für Module mit grauem Grund |
| `BackLink` | Zurück-Link über der Überschrift |
| `Section` | Abschnitt einer Seite mit Überschrift |
| `FormError`, `LoadFailed`, `HintBadge` (`Meldungen`) | Fehlermeldung, Ladefehler mit „Erneut laden“, Hinweis ohne Sperre |
| `ConfirmDialog` | Rückfrage ohne Eingaben |
| `FormDialog` | Dialog mit Eingaben |
| `ui/select`, `ui/textarea` | natives Auswahlfeld (`compact` in Filterleisten), mehrzeiliges Feld |
| `ResponsiveTable`, `Pagination`, `WideTableBar` | Listen |
| `useAction` (`src/lib`) | „läuft“ und Fehlermeldung für einen Aufruf |

## Dialog mit Speichern

```tsx
const { pending, error, setError, run } = useAction()

async function save() {
  if (!reason.trim()) return setError(EZ_MESSAGES.cancelReason)
  if (await run(() => ezRpc('ez_cancel_event', { p_id: id, p_reason: reason.trim() }))) onDone()
}

return (
  <FormDialog title="Einsatz absagen" submitLabel="Absagen" pendingLabel="Wird abgesagt …" pending={pending} error={error} onSubmit={save} onClose={onClose}>
    …
  </FormDialog>
)
```

`FormDialog` setzt `noValidate`: Pflichtfelder prüft `save`, nicht der Browser.

Dialoge geben den Fokus beim Schließen von selbst an das auslösende Element zurück, auch nach mehreren Schritten.
