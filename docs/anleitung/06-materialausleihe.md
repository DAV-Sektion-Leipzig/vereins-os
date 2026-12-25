# Anleitung für die Materialausleihe

Für alle mit der Rechtevorlage „Materialausleihe“: die Ehrenamtlichen, die den Bestand der Materialausleihe pflegen und Material ausleihen.

[Zurück zur Übersicht](README.md) · Zuerst lesen: [Erste Schritte](01-erste-schritte.md)

*Die Bilder zeigen erfundene Testdaten.*

## Was du tust

In der Materialausleihe steht der ganze Bestand: Klettergurte, Helme, LVS-Geräte und anderes Material, das die Sektion verleiht. Du legst Material an, trägst ein, in welchem **Zustand** jedes **Stück** ist und wann es zuletzt **geprüft** wurde. Du legst **Ausleihen** an und siehst im **Belegungsplan**, wann welches Stück ausgeliehen ist. Die alte Excel-Liste und den Excel-Kalender brauchst du nicht mehr.

Du findest das Modul auf der Startseite unter **Materialausleihe**. Oben gibt es vier Reiter:

| Reiter | Was du dort findest |
|---|---|
| **Bestand** | alles Material mit seinen Stücken, Zustand und Prüfung |
| **Belegungsplan** | welches Stück wann ausgeliehen ist |
| **Ausleihen** | die Liste aller Ausleihen (nur mit dem Recht „bearbeiten“) |
| **Auswertung** | wie oft Material ausgeliehen war |

| Wer | Was er oder sie darf |
|---|---|
| Rechtevorlage „Materialausleihe“ (du) | alles ansehen, Material anlegen und ändern, Zustand und Prüfung eintragen, aussondern, Ausleihen anlegen, ändern und absagen |
| Geschäftsstelle | zusätzlich: ausgesonderte Stücke zurückholen, Material löschen |
| alle anderen mit Zugang | nur ansehen; im Belegungsplan steht „belegt“ statt des Namens |

So hängt alles zusammen:

![Ablauf: Material anlegen, Stücke entstehen mit Zustand neu; Prüfung eintragen; wird die Prüfung fällig, erscheint ein Hinweis; defekte oder kaputte Stücke werden ausgesondert](diagramme/materialausleihe.png)

---

## Die Übersicht

Die Übersicht zeigt jedes Material mit Foto, Kategorie, wie viele Stücke **verfügbar** sind, den Größen, der **Ausleihgebühr** und der Kaution. Die Ausleihgebühr gilt für 3 Wochen.

Steht bei der Ausleihgebühr „noch nicht eingetragen“? Früher gab es eine Gebühr je Tag und je Woche. Öffne das Material, klicke auf **Bearbeiten** und trage den Betrag aus der Preisliste ein.

![Übersicht der Materialausleihe](bilder/ma-uebersicht.png)

- **Suchen:** Tippe ein Wort in das Suchfeld, zum Beispiel „gurt“. Gesucht wird im Namen, in der Kategorie und in der Beschreibung.
- **Kategorien:** Tippe auf eine oder mehrere Kategorien, um nur dieses Material zu sehen.
- **nur verfügbare:** zeigt nur Material, von dem mindestens ein Stück verfügbar ist.
- **Prüfung fällig:** zeigt nur Material mit Hinweisen zur Prüfung.
- **ausgesondertes Material anzeigen:** zeigt auch Material, bei dem alle Stücke ausgesondert sind.

Die Filter stehen in der Adresse. Du kannst die Adresse also als Lesezeichen speichern oder weitergeben.

**Verfügbar** heißt: Das Stück ist im Bestand und nicht defekt. Ausgesonderte Stücke zählen nicht zum Bestand. Ob ein Stück gerade ausgeliehen ist, siehst du im [Belegungsplan](#der-belegungsplan).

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
3. Trage die **Ausleihgebühr** aus der Preisliste ein. Sie gilt für 3 Wochen. Die **Kaution** ist freiwillig; leer heißt „keine Kaution“.
4. **Prüfabstand:** Wie viele Monate nach einer Prüfung ist die nächste fällig? Leer heißt: Das Material wird nicht geprüft.
5. **Stücke:**
   - Ohne Größen: Trage bei **Nummern der Stücke** für jedes Stück seine **Nummer** ein, zum Beispiel KG-01. Mit **Enter** oder **Stück hinzufügen** kommt das nächste Feld dazu, mit dem **×** entfernst du ein Feld. Daneben siehst du, wie viele Stücke es werden.
   - Mit Größen: Setze den Haken **hat Größen**, trage je Größe den Namen (zum Beispiel S, M, L) und darunter die Nummern der Stücke dieser Größe ein. Mit den Pfeilen änderst du die Reihenfolge.
   - Tipp: Hast du die Nummern schon in einer Liste (zum Beispiel in Excel, je Zeile eine)? Kopiere sie und füge sie in das erste Feld ein. Sie verteilen sich auf mehrere Felder.
   - Freiwillig: **Anschaffungspreis je Stück**. Er gilt für alle neuen Stücke.
6. Freiwillig: **Foto** und **Zusatzfelder** (siehe unten).
7. Klicke auf **Material anlegen**.

![Material anlegen](bilder/ma-material-neu.png)

Jedes Stück bekommt die Nummer, die du eingetragen hast, und den Zustand **neu**. Nimm am besten die Nummer, die schon auf dem Stück steht. Eine Nummer gibt es im **ganzen Bestand nur einmal**, egal bei welchem Material; Groß- und Kleinschreibung zählt dabei nicht. Gibt es sie schon, steht zum Beispiel: „Die Nummer KG-01 gibt es schon bei Kindergurt.“

---

## Material ändern

Öffne das Material und klicke auf **Bearbeiten**.

![Material bearbeiten](bilder/ma-material-bearbeiten.png)

- Du kannst alle Angaben ändern, auch Ausleihgebühr und Prüfabstand.
- **Mehr Stücke:** Klicke bei **Neue Stücke** (bei Größen: unter der Größe) auf **Stück hinzufügen** und trage die Nummer jedes neuen Stücks ein. Bei Größen steht daneben, wie viele **im Bestand** sind.
- **Weniger Stücke?** Das geht nicht beim Bearbeiten. Sondere das Stück aus (siehe unten). So bleibt nachvollziehbar, was mit dem Stück passiert ist.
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

Klicke in der Übersicht auf den Namen. Oben stehen Foto, Ausleihgebühr, Kaution, Prüfabstand und wie viele Stücke im Bestand und verfügbar sind. Darunter siehst du alle **Stücke** mit Nummer, Größe, Zustand, Anschaffung, Anschaffungspreis, letzter und nächster Prüfung. **Ausleihen dieses Jahr** zeigt, wie oft und an wie vielen Tagen das Stück ausgeliehen war.

![Material mit seinen Stücken](bilder/ma-material.png)

- Mit **Größe** zeigst du nur eine Größe.
- **ausgesonderte Stücke anzeigen** zeigt auch die ausgesonderten Stücke.
- Die Stücke stehen nach ihrer Nummer, KG-2 vor KG-10.
- Mit dem **Stift** in der Zeile änderst du die **Nummer** eines Stücks (auf dem Handy: Stück aufklappen, **Nummer ändern**). Auch hier gibt es jede Nummer nur einmal. So kannst du Stücke, die noch eine einfache Nummer wie 1, 2, 3 haben, auf eure Kürzel umstellen.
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
| **Anschaffungspreis eintragen** | Was ein Stück gekostet hat. Ein leeres Feld löscht den Preis. |
| **Aussondern** | Das Stück kommt aus dem Bestand, zum Beispiel weil es kaputt oder zu alt ist. Du musst einen Grund eintragen. |

Ein Datum in der Zukunft geht nicht. Ausgesonderte Stücke werden beim Ändern übersprungen.

Ist ein Stück noch ausgeliehen, steht beim Zustand „defekt“ und beim Aussondern zum Beispiel: „Stück Nr. KIG-03 ist ab 13.01. ausgeliehen.“ Du kannst trotzdem speichern. Plane dann ein anderes Stück ein ([Ein Stück fällt aus](#ein-stück-fällt-aus)).

### Aussondern

Ausgesonderte Stücke zählen nicht mehr zum Bestand und sind nicht verfügbar. Sie bleiben aber mit Verlauf erhalten und werden erst **5 Jahre** nach dem Aussondern automatisch gelöscht.

Hast du ein Stück aus Versehen ausgesondert? Sag der **Geschäftsstelle** Bescheid. Nur sie kann es zurückholen.

---

## Der Belegungsplan

Im Belegungsplan ist jede Zeile ein **Stück** und jede Spalte ein **Tag**. Ein grüner Balken heißt: Das Stück ist in dieser Zeit ausgeliehen.

![Belegungsplan über 4 Wochen](bilder/ma-belegungsplan.png)

- **1 Woche**, **4 Wochen** oder **8 Wochen:** So viele Tage zeigt der Plan am Stück, auch über das Monatsende hinaus. Am Anfang siehst du 4 Wochen, auf dem Handy 1 Woche.
- Der Plan beginnt **3 Tage vor heute**. So siehst du die letzten Rückgaben und vor allem die nächsten Wochen.
- **‹** und **›** gehen eine Woche zurück oder vor. **Heute** springt zurück. Im Datumsfeld springst du zu jedem Tag; er steht dann an 4. Stelle.
- Über den Tagen stehen die **Monate**. Ein dunkler Strich zeigt den Monatswechsel.
- **Kategorien** und **Material:** zeigen nur, was du auswählst.
- **ausgesonderte zeigen:** zeigt auch Stücke, die nicht mehr im Bestand sind.

Gelb ist heute, grau ist das Wochenende, hellgrün ist der **Mittwoch** (Übergabezeit). Vergangene Tage sind leicht schraffiert.

Im Balken stehen der Name und das Datum, zum Beispiel „13.01.–20.01.“. Geht eine Ausleihe über den Rand des Plans hinaus, zeigt der Balken einen Pfeil und „seit 14.12.“ oder „bis 22.01.“. Bei 8 Wochen steht nur der Name im Balken; das Datum siehst du, wenn du mit der Maus darauf zeigst.

Auf einem großen Bildschirm machst du den Plan mit **Breiter anzeigen** breiter.

Klickst du auf einen Balken, öffnet sich die Ausleihe. Wer nur ansehen darf, sieht „belegt“ ohne Namen.

**Rückgabe und neue Ausgabe am selben Tag** sind möglich. Im Plan teilen sich die beiden Ausleihen dann diesen Tag.

Auf dem Handy:

![Belegungsplan auf dem Handy](bilder/ma-belegungsplan-mobil.png)

### Freie Stücke finden

1. Trage oben bei **Zeitraum prüfen** die Ausgabe und die Rückgabe ein.
2. Klicke auf **Freie Stücke zeigen**. Du siehst je Material zum Beispiel „frei 3 von 4“ und die Nummern der freien Stücke.
3. Setze im Plan bei den freien Stücken einen Haken. Belegte und defekte Stücke kannst du nicht auswählen.
4. Klicke auf **Ausleihe anlegen**. Zeitraum und Stücke sind schon eingetragen.

![Zeitraum prüfen mit freien Stücken](bilder/ma-zeitraum-pruefen.png)

Prüfen kannst du höchstens drei Monate auf einmal.

**Schneller Weg für ein Stück:** Klicke im Plan bei dem Stück auf den Tag der Ausgabe und dann auf den Tag der Rückgabe.

---

## Eine Ausleihe anlegen

So läuft es ab:

![Ablauf: Anfrage per E-Mail, Zeitraum prüfen, freie Stücke auswählen, Ausleihe anlegen, reserviert; ändern oder absagen; 6 Monate nach der Rückgabe werden Name und E-Mail unkenntlich](diagramme/materialausleihe-ausleihe.png)

1. Klicke bei **Ausleihen** oder im **Belegungsplan** auf **Ausleihe anlegen**.
2. **Für wen?**
   - **Aktive:r:** Tippe mindestens zwei Buchstaben des Namens und wähle die Person aus. Es erscheinen nur Personen mit Ehrenamtsstatus „aktiv“.
   - **Mitglied:** Trage Name und E-Mail ein.
3. **Wann?** Vorgeschlagen ist der nächste Mittwoch für eine Woche. Du kannst jedes andere Datum wählen, nur die Ausgabe nicht in der Vergangenheit.
4. **Was?** Klicke auf **Stück hinzufügen**, wähle das Material und setze Haken bei den Stücken. Du kannst mehrere Materialien nacheinander wählen. Klicke dann auf **Fertig**.
5. Eine **Bemerkung** ist freiwillig.
6. Klicke auf **Ausleihe anlegen**.

![Ausleihe anlegen](bilder/ma-ausleihe-neu.png)

Die Stücke sind jetzt für diese Zeit **reserviert**. Niemand kann sie doppelt vergeben. Ist ein Stück inzwischen belegt, sagt dir das Vereins OS, von wann bis wann. Nimm dann ein anderes Stück oder einen anderen Zeitraum.

Zur Reservierung schickt das Vereins OS **keine E-Mail**. Sag selbst Bescheid. Später erinnert es von allein, siehe [Erinnerungen per E-Mail](#erinnerungen-per-e-mail).

---

## Ausleihen ansehen, ändern und absagen

Unter **Ausleihen** siehst du alle laufenden und künftigen Ausleihen. Mit **vergangen** siehst du die alten, mit **abgesagte zeigen** auch die abgesagten. Du kannst nach dem **Namen** suchen.

![Liste der Ausleihen](bilder/ma-ausleihen.png)

Klicke auf den Zeitraum, um eine Ausleihe zu öffnen.

- **Ändern:** Du kannst Person, Zeitraum, Stücke und Bemerkung ändern. Um ein Stück zu **tauschen**, entferne es mit dem **×** und füge ein anderes hinzu.
- **Absagen:** Die Stücke sind sofort wieder frei. Einen Grund kannst du eintragen. Eine Absage lässt sich **nicht zurücknehmen**; lege sonst eine neue Ausleihe an.

Nach dem Tag der Rückgabe kannst du eine Ausleihe nicht mehr ändern.

### Ein Stück fällt aus

Ist ein Stück einer laufenden oder künftigen Ausleihe defekt oder ausgesondert, steht dort **„Stück fällt aus“**. Du siehst den Hinweis im Plan, in der Liste, in der Ausleihe und auf der **Startseite**. Öffne die Ausleihe, klicke auf **Stück tauschen** und wähle ein anderes Stück. Dann verschwindet der Hinweis.

![Ausleihe mit ausgefallenem Stück](bilder/ma-ausleihe.png)

### Erinnerungen per E-Mail

Das Vereins OS erinnert von allein, jeden Morgen gegen 8 Uhr (im Sommer 9 Uhr). Du musst nichts tun.

| Wann | Wer bekommt die E-Mail | Was steht darin |
|---|---|---|
| 1 Tag nach der geplanten Ausgabe, wenn das Material nicht abgeholt ist | ausleihende Person | Das Material liegt bereit. Brauchst du es noch? |
| 2 Tage vor der Rückgabe | ausleihende Person | Tag der Rückgabe, Stücke und Übergabezeit |
| 1, 8, 15 und 22 Tage zu spät | ausleihende Person | Bitte um Rückgabe und Hinweis auf die Überziehungsgebühr |
| 7 Tage zu spät | Geschäftsstelle | Bitte nachfragen, mit Link zur Ausleihe |

- Jede E-Mail kommt nur **einmal**. Bekommt die Ausleihe ein neues Datum, gelten die Erinnerungen für das neue Datum.
- Ist das Material zurück, kommt keine E-Mail mehr.
- Liegen Ausgabe und Rückgabe weniger als 2 Tage auseinander, entfällt die Erinnerung vor der Rückgabe.
- In den E-Mails steht **kein Name**. Antworten gehen an die Geschäftsstelle.

Öffne eine Ausleihe: Unter **E-Mails** siehst du, was wann verschickt wurde. Achte auf diese Hinweise:

| Hinweis | Was du tust |
|---|---|
| **Keine E-Mail-Adresse, bitte selbst erinnern.** | Ruf die Person an oder sprich sie an. |
| **nicht zugestellt** | Die E-Mail kam nicht an. Prüfe die Adresse und erinnere die Person selbst. |
| **nicht verschickt** | Meist ist die Materialausleihe für E-Mails nicht freigegeben. Sag einem **Admin** Bescheid. |

Die Texte ändert ein Admin unter **Schnittstellen**, **Vorlagen**.

### Was mit den Namen passiert

**6 Monate** nach der Rückgabe löscht das Vereins OS automatisch Name, E-Mail und Bemerkung. Das gilt auch für abgesagte Ausleihen. Dann steht dort „unkenntlich“. In der Auswertung zählt die Ausleihe weiter.

---

## Die Auswertung

Die Auswertung zeigt je Kategorie, wie oft und an wie vielen Tagen Material ausgeliehen war und was die Stücke gekostet haben. Namen stehen dort nicht.

![Auswertung](bilder/ma-auswertung.png)

- **Zeitraum:** Wähle ein Jahr oder **von – bis …**.
- Klicke auf eine **Kategorie**, um das Material darin zu sehen.
- Klicke auf eine **Überschrift**, um danach zu sortieren.

Gezählt wird je Stück: Eine Ausleihe mit drei Helmen zählt bei Helm dreimal. Abgesagte Ausleihen zählen nicht. „Preis fehlt bei 2 Stücken“ heißt: Trage dort noch den Anschaffungspreis ein.
