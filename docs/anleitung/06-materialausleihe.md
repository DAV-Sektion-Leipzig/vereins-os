# Anleitung für die Materialausleihe

Für alle mit der Rechtevorlage „Materialausleihe“: die Ehrenamtlichen, die den Bestand der Materialausleihe pflegen.

[Zurück zur Übersicht](README.md) · Zuerst lesen: [Erste Schritte](01-erste-schritte.md)

*Die Bilder zeigen erfundene Testdaten.*

## Was du tust

In der Materialausleihe steht der ganze Bestand: Klettergurte, Helme, LVS-Geräte und anderes Material, das die Sektion verleiht. Du legst Material an, trägst ein, in welchem **Zustand** jedes **Stück** ist und wann es zuletzt **geprüft** wurde. Die alte Excel-Liste brauchst du nicht mehr.

Du findest das Modul auf der Startseite unter **Materialausleihe**.

| Wer | Was er oder sie darf |
|---|---|
| Rechtevorlage „Materialausleihe“ (du) | alles ansehen, Material anlegen und ändern, Zustand und Prüfung eintragen, aussondern |
| Geschäftsstelle | zusätzlich: ausgesonderte Stücke zurückholen, Material löschen |
| alle anderen mit Zugang | nur ansehen |

So hängt alles zusammen:

![Ablauf: Material anlegen, Stücke entstehen mit Zustand neu; Prüfung eintragen; wird die Prüfung fällig, erscheint ein Hinweis; defekte oder kaputte Stücke werden ausgesondert](diagramme/materialausleihe.png)

---

## Die Übersicht

Die Übersicht zeigt jedes Material mit Foto, Kategorie, wie viele Stücke **verfügbar** sind, den Größen, den Gebühren und der Kaution.

![Übersicht der Materialausleihe](bilder/ma-uebersicht.png)

- **Suchen:** Tippe ein Wort in das Suchfeld, zum Beispiel „gurt“. Gesucht wird im Namen, in der Kategorie und in der Beschreibung.
- **Kategorien:** Tippe auf eine oder mehrere Kategorien, um nur dieses Material zu sehen.
- **nur verfügbare:** zeigt nur Material, von dem mindestens ein Stück verfügbar ist.
- **Prüfung fällig:** zeigt nur Material mit Hinweisen zur Prüfung.
- **ausgesondertes Material anzeigen:** zeigt auch Material, bei dem alle Stücke ausgesondert sind.

Die Filter stehen in der Adresse. Du kannst die Adresse also als Lesezeichen speichern oder weitergeben.

**Verfügbar** heißt: Das Stück ist im Bestand und nicht defekt. Ausgesonderte Stücke zählen nicht zum Bestand.

### Hinweise zur Prüfung

| Hinweis | Bedeutung |
|---|---|
| **überfällig** (rot) | Die nächste Prüfung liegt in der Vergangenheit. |
| **bald fällig** (gelb) | Die nächste Prüfung ist in den nächsten 30 Tagen. |
| **nicht geprüft** (grau) | Für das Stück ist noch keine Prüfung eingetragen. |

Die Zahl davor sagt, wie viele Stücke es betrifft. Ist bei einem Material kein Prüfabstand eingetragen, gibt es keine Hinweise.

Sind Prüfungen überfällig, siehst du auf der **Startseite** einen Hinweis, zum Beispiel „Materialausleihe: 3 Stücke überfällig zur Prüfung“. Ein Klick darauf öffnet die Übersicht mit dem Filter „Prüfung fällig“.

Auf dem Handy siehst du statt der Tabelle Karten:

![Übersicht auf dem Handy](bilder/ma-uebersicht-mobil.png)

---

## Kategorien pflegen

Klicke in der Übersicht auf **Kategorien**.

![Kategorien](bilder/ma-kategorien.png)

- **Anlegen:** Namen eintragen, **Anlegen**.
- **Umbenennen:** auf den Stift klicken, neuen Namen eintragen, Haken.
- **Löschen:** auf den Papierkorb klicken und bestätigen. Das geht nur, wenn der Kategorie kein Material zugeordnet ist.

Eine neue Kategorie kannst du auch direkt beim Anlegen eines Materials anlegen.

---

## Material anlegen

1. Klicke in der Übersicht auf **Material anlegen**.
2. Trage **Name** und **Kategorie** ein. Eine Beschreibung ist freiwillig.
3. Trage die **Gebühr je Tag** und **je Woche** ein. Die **Kaution** ist freiwillig; leer heißt „keine Kaution“.
4. **Prüfabstand:** Wie viele Monate nach einer Prüfung ist die nächste fällig? Leer heißt: Das Material wird nicht geprüft.
5. **Stücke:**
   - Ohne Größen: Trage die **Anzahl** ein.
   - Mit Größen: Setze den Haken **hat Größen**, trage je Größe den Namen (zum Beispiel S, M, L) und die Anzahl ein. Mit den Pfeilen änderst du die Reihenfolge.
6. Freiwillig: **Foto** und **Zusatzfelder** (siehe unten).
7. Klicke auf **Material anlegen**.

![Material anlegen](bilder/ma-material-neu.png)

Jedes Stück bekommt eine **Nummer** (1, 2, 3 …) und den Zustand **neu**. Die Nummer schreibst du am besten auf das Stück.

---

## Material ändern

Öffne das Material und klicke auf **Bearbeiten**.

![Material bearbeiten](bilder/ma-material-bearbeiten.png)

- Du kannst alle Angaben ändern, auch Gebühren und Prüfabstand.
- **Mehr Stücke:** Trage bei **Anzahl erhöhen um** ein, wie viele neue Stücke dazukommen. Bei Größen steht daneben, wie viele **im Bestand** sind.
- **Weniger Stücke?** Das geht nicht über die Anzahl. Sondere das Stück aus (siehe unten). So bleibt nachvollziehbar, was mit dem Stück passiert ist.
- **Neue Größe:** **Größe hinzufügen**. Eine Größe mit Stücken im Bestand kannst du nicht entfernen.

### Foto

Unter **Foto** lädst du ein Bild hoch. Auf dem Handy kannst du direkt die **Kamera** nehmen. Das Foto wird automatisch verkleinert. Mit **Foto ersetzen** tauschst du es aus, mit **Foto entfernen** löschst du es.

### Zusatzfelder

Manches Material braucht weitere Angaben je Stück, zum Beispiel die **Seriennummer** eines LVS-Geräts oder wann die **Batterie gewechselt** wurde.

- Trage den Namen des Felds ein, wähle die Art (**Text**, **Datum** oder **Zahl**) und klicke auf **Hinzufügen**.
- Die Werte trägst du beim Material in der Tabelle der Stücke ein.
- Die Art eines Felds kannst du nicht mehr ändern, sobald Werte eingetragen sind.
- Löschst du ein Feld, sind auch alle Werte weg. Deshalb fragt das Vereins OS nach.

---

## Ein Material ansehen

Klicke in der Übersicht auf den Namen. Oben stehen Foto, Gebühren, Kaution, Prüfabstand und wie viele Stücke im Bestand und verfügbar sind. Darunter siehst du alle **Stücke** mit Nummer, Größe, Zustand, Anschaffung, letzter und nächster Prüfung.

![Material mit seinen Stücken](bilder/ma-material.png)

- Mit **Größe** zeigst du nur eine Größe.
- **ausgesonderte Stücke anzeigen** zeigt auch die ausgesonderten Stücke.
- Das Symbol mit der Uhr öffnet den **Verlauf** eines Stücks: Wer hat wann welchen Zustand eingetragen, mit Bemerkung. Das Neueste steht oben.

Auf dem Handy tippst du auf ein Stück, um die Angaben aufzuklappen.

### Werte der Zusatzfelder eintragen

Hat das Material Zusatzfelder, gibt es für jedes eine Spalte. Tippe in das Feld, trage den Wert ein und tippe daneben. Der Wert wird sofort gespeichert. Ein leeres Feld löscht den Wert.

![Zusatzfelder bei den Stücken](bilder/ma-zusatzfelder.png)

---

## Zustand, Prüfung und Anschaffung eintragen

Du kannst mehrere Stücke auf einmal ändern:

1. Setze bei den Stücken einen Haken. Mit dem Haken oben in der Tabelle wählst du alle aus.
2. Wähle in der Leiste darüber (auf dem Handy unten am Rand), was du tun möchtest.

![Prüfung eintragen](bilder/ma-pruefung.png)

| Knopf | Was passiert |
|---|---|
| **Zustand ändern** | neu, gut, gebraucht oder defekt. Bei **defekt** brauchst du eine Bemerkung, zum Beispiel „Schnalle klemmt“. Defekte Stücke sind nicht verfügbar. |
| **Prüfung eintragen** | Datum der Prüfung, Vorschlag ist heute. Die nächste Prüfung rechnet das Vereins OS aus dem Prüfabstand aus. |
| **Anschaffung eintragen** | Datum, an dem das Stück gekauft wurde. |
| **Aussondern** | Das Stück kommt aus dem Bestand, zum Beispiel weil es kaputt oder zu alt ist. Du musst einen Grund eintragen. |

Ein Datum in der Zukunft geht nicht. Ausgesonderte Stücke werden beim Ändern übersprungen.

### Aussondern

Ausgesonderte Stücke zählen nicht mehr zum Bestand und sind nicht verfügbar. Sie bleiben aber mit Verlauf erhalten und werden erst **5 Jahre** nach dem Aussondern automatisch gelöscht.

Hast du ein Stück aus Versehen ausgesondert? Sag der **Geschäftsstelle** Bescheid. Nur sie kann es zurückholen.
