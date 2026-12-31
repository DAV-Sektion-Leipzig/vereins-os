# Betrieb und Notfall

Für den Admin (Product Owner) und für die Vertretung des Product Owners im Betrieb. Die Vertretung sind Mitarbeiter:innen der Geschäftsstelle. Du musst dafür nicht programmieren können.

[Zurück zur Übersicht](README.md) · Zuerst lesen: [Erste Schritte](01-erste-schritte.md)

## Wofür dieser Teil ist

Dieser Teil hilft dir, wenn das Vereins OS in **Produktiv** nicht richtig läuft. Er beschreibt:

- wie du eine Störung meldest,
- was du bei einem Ausfall zuerst tust,
- wie du die Oberfläche zurückrollst,
- wie du Daten aus der Sicherung wiederherstellst,
- wie eine Übergabe nach Produktiv abläuft,
- wie die Geschäftsstelle ohne Vereins OS weiterarbeitet.

Ganz hinten steht eine [Prüfliste zum Ausdrucken](#im-notfall-zuerst).

> **Voraussetzung:** Die Vertretung handelt mit den Zugangsdaten aus **Bitwarden**. Bitwarden wird gerade eingerichtet. Solange dort die Zugangsdaten fehlen, kann die Vertretung nur melden, informieren und den Notbetrieb führen. Alles andere macht dann der Product Owner.

### Wer darf was?

| Wer | Aufgabe |
|---|---|
| **Product Owner** (zugleich Admin) | Betreibt das Vereins OS: Übergabe nach Produktiv, Wiederherstellung, Konten bei den Anbietern. Er ist Ansprechperson für Datenpannen. |
| **Vertretung** (Mitarbeiter:innen der Geschäftsstelle) | Handelt nach diesem Teil, wenn der Product Owner nicht erreichbar ist. Sie nutzt die Zugangsdaten aus Bitwarden. |
| **Geschäftsstelle** | Meldet Störungen, informiert die Nutzer:innen, führt den Notbetrieb und erfasst danach nach. |
| **Notfall-Admin** | Zweiter Admin-Zugang im Vereins OS über das Postfach der Geschäftsstelle. Er ist **nur** ein Schutz vor dem Aussperren. Er ist kein Zugang zu Supabase, Cloudflare oder GitHub. Mehr dazu in der [Anleitung für den Admin](04-admin.md#notfall-admin). |

> **Wichtig:** Der Product Owner betreibt das Vereins OS im Ehrenamt. Nachts und am Wochenende gibt es keine Bereitschaft.

### Wörter in diesem Teil

| Wort | Bedeutung |
|---|---|
| **Oberfläche** | Die Seiten des Vereins OS im Browser. Sie liegen beim Anbieter **Cloudflare**. |
| **Supabase** | Der Anbieter für Anmeldung und Daten. Das Projekt für Produktiv heißt `vereins-os-prod`. |
| **GitHub** | Dort liegt der Code. Von dort startet die Übergabe nach Produktiv. |
| **Dashboard eines Anbieters** | Die Verwaltungsseite des Anbieters im Browser. Nicht verwechseln mit dem Modul Dashboard im Vereins OS. |
| **Sicherung** | Kopie aller Daten, die Supabase jeden Tag selbst anlegt. |
| **Zurückrollen** | Eine frühere Fassung der Oberfläche wieder einschalten. |

---

## Eine Störung erkennen und melden

Eine **Störung** ist alles, was im Vereins OS nicht so läuft wie sonst. Zum Beispiel:

- Die Seite lädt nicht oder die Anmeldung geht bei niemandem.
- Ein Modul oder eine wichtige Aktion geht nicht, zum Beispiel „Ausleihe anlegen“.
- E-Mails kommen nicht an.
- Daten fehlen oder sind falsch.

Zurzeit überwacht niemand das Vereins OS automatisch. Ein Ausfall fällt erst auf, wenn ihn jemand meldet. Melde deshalb lieber einmal zu viel.

### Was in die Meldung gehört

1. **Was geht nicht?** Nenne die Seite und die Aktion.
2. **Seit wann?** Datum und Uhrzeit.
3. **Bei wem?** Bei einer Person oder bei allen?
4. **Die Fehlermeldung im Wortlaut**, oder ein Bildschirmfoto.

> **Wichtig:** Das Bildschirmfoto darf keine Personendaten zeigen. Schneide Namen, Adressen und Bankdaten weg, bevor du es verschickst.

### An wen?

| Wer bemerkt die Störung? | Meldet an | Wie |
|---|---|---|
| Trainer:in, Referent:in, Ehrenamtliche der Materialausleihe | Geschäftsstelle | wie im Alltag üblich |
| Geschäftsstelle | Product Owner | per E-Mail |
| Product Owner | Geschäftsstelle, bei Bedarf Vorstand | per E-Mail |
| Geschäftsstelle | betroffene Trainer:innen und Referent:innen | per E-Mail aus dem eigenen Postfach |

Die Geschäftsstelle informiert Trainer:innen und Referent:innen immer **aus dem eigenen Postfach**, nicht aus dem Vereins OS. Bei einem Ausfall fällt auch der E-Mail-Versand des Vereins OS aus. Telefonlisten gibt es nicht.

Bei einem **Verdacht auf unbefugten Zugriff** gilt ein eigener Weg. Er steht im [nächsten Abschnitt](#verdacht-auf-unbefugten-zugriff).

### Wie schnell reagiert der Product Owner?

| Stufe | Beispiel | Erste Reaktion des Product Owners | Meldung an die Geschäftsstelle |
|---|---|---|---|
| **Ausfall** | Oberfläche oder Anmeldung gehen bei allen nicht. | werktags binnen 4 Stunden | sofort nach der ersten Einschätzung, danach täglich bis zur Entwarnung |
| **Teilausfall** | Ein Modul oder eine wichtige Funktion geht nicht. | 1 Werktag | am selben Tag |
| **Störung ohne Ausfall** | E-Mails bleiben liegen. | 3 Werktage | mit dem nächsten Bericht des Product Owners |
| **Sicherheitsvorfall** | Verdacht auf unbefugten Zugriff, Datenpanne. | sofort | sofort |

---

## Verdacht auf unbefugten Zugriff

### Anzeichen

- Im [Protokoll](04-admin.md#protokoll) steht eine Anmeldung des Notfall-Admins, die in der Geschäftsstelle niemand gemacht hat.
- Jemand bekommt eine E-Mail „Passwort zurücksetzen“ oder eine Einladung, die er nicht angefordert hat. Oder jemand kann sich plötzlich nicht mehr anmelden.
- Daten sind geändert oder gelöscht, und niemand weiß, von wem. Im Protokoll stehen Rechtevergaben oder neue Zugänge, die niemand veranlasst hat.
- Jemand sieht Daten, die er nach seinen Rechten nicht sehen dürfte. Zum Beispiel sieht eine Trainer:in die Abrechnungen anderer.
- Ein Anbieter warnt: GitHub meldet einen Schlüssel im Repository. Oder Supabase, Cloudflare, Brevo oder Stripe melden eine Anmeldung von einem unbekannten Gerät.
- Ein Gerät ist verloren oder gestohlen, auf dem das Vereins OS angemeldet ist oder das Zugang zu Bitwarden hat.
- Jemand hat ein Passwort auf einer gefälschten Seite eingegeben.
- Exportdateien mit echten Daten sind an falsche Empfänger gegangen.

### So meldest du

1. Wer den Verdacht hat, schreibt **sofort eine E-Mail an die Geschäftsstelle**.
2. Die Geschäftsstelle **ruft den Product Owner sofort an**.
3. Erreicht sie ihn nicht, schreibt sie ihm im **Messenger**.

Ein Anruf aus der Geschäftsstelle heißt für den Product Owner: Es ist dringend. Erfährt der Product Owner zuerst von dem Verdacht, informiert er die Geschäftsstelle.

> **Im Zweifel melden.** Bis der Product Owner sich meldet: **nichts löschen, nichts „aufräumen“.** Ändere nur das betroffene Passwort. Sonst gehen Spuren verloren, die der Product Owner für die Prüfung braucht.

Der Product Owner bewertet den Vorfall. Er entscheidet auch, ob die Sektion ihn der Aufsichtsbehörde für den Datenschutz melden muss. Dafür gilt eine Frist von 72 Stunden. Deshalb zählt jede Stunde.

---

## Erste Schritte bei einem Ausfall

![Ablauf bei einem Ausfall: Zeitpunkt notieren und informieren; Statusseiten prüfen; bei Störung des Anbieters abwarten; sonst je nach Fehler Oberfläche zurückrollen, Supabase prüfen oder Sicherung wiederherstellen](diagramme/ausfall.png)

### 1. Aufschreiben und informieren

1. Notiere: Was geht nicht? Seit wann? Bei wem?
2. Notiere den **Zeitpunkt**, an dem du den Ausfall bemerkt hast. Ab dann laufen die Zeiten für den [Notbetrieb](#notbetrieb-ohne-vereins-os).
3. Schreib dem Product Owner eine E-Mail. Bist du der Product Owner, schreib der Geschäftsstelle: Was ist betroffen? Was ist bekannt? Wann kommt die nächste Meldung?

### 2. Statusseiten der Anbieter prüfen

Jeder Anbieter zeigt auf einer eigenen Seite, ob bei ihm gerade etwas gestört ist. Die Seiten sind auf Englisch. Steht dort eine laufende Störung („Incident“, „Degraded“, „Outage“), liegt es wahrscheinlich am Anbieter.

| Anbieter | Wofür im Vereins OS? | Statusseite |
|---|---|---|
| Cloudflare | Oberfläche | https://www.cloudflarestatus.com |
| Supabase | Anmeldung und Daten | https://status.supabase.com |
| GitHub | Übergabe nach Produktiv | https://www.githubstatus.com |
| Brevo | E-Mails aus Abläufen | https://status.brevo.com |
| Stripe | Zahlungen | https://status.stripe.com |

### 3. Einordnen: Cloudflare oder Supabase?

| Was du siehst | Woran es wahrscheinlich liegt | Was du tust |
|---|---|---|
| Die Seite `https://vereins-os-leipzig.de` lädt gar nicht. Oder sie zeigt eine Fehlerseite von Cloudflare. | Cloudflare (Oberfläche) | Statusseite von Cloudflare prüfen. Gab es kurz vorher eine Übergabe nach Produktiv? Dann [Oberfläche zurückrollen](#die-oberfläche-zurückrollen). |
| Die Anmeldeseite erscheint, aber die Anmeldung schlägt bei allen fehl. Oder Seiten laden ohne Daten. | Supabase (Anmeldung, Daten) | Statusseite von Supabase prüfen. Meldet Supabase nichts: im Dashboard von Supabase nachsehen (siehe unten). **Nichts wiederherstellen.** |
| Die Seite ist da, aber seit einer Übergabe nach Produktiv ist etwas kaputt. | die neue Fassung | [Oberfläche zurückrollen](#die-oberfläche-zurückrollen), wenn der Fehler in der Oberfläche liegt. |
| Daten sind falsch oder gelöscht. | Fehlbedienung oder Fehler in einer Änderung | Umfang klären. Weiter bei [Daten aus der Sicherung wiederherstellen](#daten-aus-der-sicherung-wiederherstellen). |
| E-Mails kommen nicht an, eine Zahlung schlägt fehl oder eine Einladung kommt nicht. Sonst läuft alles. | Brevo, Stripe oder das Google-Konto | Das Vereins OS bleibt nutzbar. Siehe [Wenn nur ein Dienst gestört ist](#wenn-nur-ein-dienst-gestört-ist). |

**Im Dashboard von Supabase nachsehen** (`https://supabase.com/dashboard`, Projekt `vereins-os-prod`): Zeigt das Projekt einen Hinweis? Zum Beispiel, dass es pausiert ist, dass eine Zahlung fehlgeschlagen ist oder dass eine Grenze erreicht ist. Notiere den Hinweis im Wortlaut und gib ihn dem Product Owner weiter.

### 4. Abwarten oder handeln?

- **Der Anbieter meldet eine Störung:** Du kannst nur abwarten. Informiere die Nutzer:innen per E-Mail. Schau regelmäßig auf die Statusseite. Dauert es länger, beginnt der [Notbetrieb](#notbetrieb-ohne-vereins-os).
- **Der Anbieter meldet nichts:** Der Product Owner ordnet den Fall ein und handelt.
- **Der Product Owner ist binnen 4 Stunden (werktags) nicht erreichbar:** Dann handelt die Vertretung nach diesem Teil. Zuerst wieder die Statusseiten prüfen. Liegt es am Anbieter: abwarten und Nutzer:innen informieren.

> **Wichtig:** Stelle nie Daten wieder her, solange die Ursache unklar ist. Bei einem Ausfall des Anbieters sind die Daten in der Regel unberührt. Eine Wiederherstellung würde dann nur Eingaben löschen.

### Zeitplan bei einem Ausfall

| Ab dem Bemerken | Was | Wer |
|---|---|---|
| bis 4 Stunden (werktags) | Statusseiten prüfen, Fall einordnen, erste Meldung an die Geschäftsstelle | Product Owner |
| Product Owner nach 4 Stunden nicht erreichbar | Statusseiten prüfen; liegt es am Anbieter: abwarten und Nutzer:innen informieren; sonst nach diesem Teil handeln | Vertretung |
| 1 Werktag | Notbetrieb der Materialausleihe; Trainer:innen informieren, dass sie Trainings notieren | Geschäftsstelle |
| 3 Werktage | Notbetrieb für Anwesenheitserfassung, Finanzen, Ehrenamtsmanagement und Gruppen; Entscheidung über Wiederherstellung oder Neuaufbau | Geschäftsstelle; Product Owner |
| Ende | Entwarnung mit Datenstand, Nacherfassung, Nachbetrachtung | Product Owner; Geschäftsstelle |

### Wenn nur ein Dienst gestört ist

| Was ist gestört? | Woran du es merkst | Was du tust |
|---|---|---|
| Brevo (E-Mails aus Abläufen) | E-Mails bleiben im [Postausgang](04-admin.md#postausgang) liegen. | Abwarten: Das Vereins OS versucht es erneut. Fehlgeschlagene E-Mails später mit „erneut senden“ verschicken. Wichtige Hinweise von Hand per E-Mail weitergeben. |
| Stripe (Zahlungen) | Eine Zahlung schlägt fehl. | Gebühr und Kaution bar oder per Überweisung annehmen. |
| Google-Konto (Einladung, „Passwort vergessen“) | Eine Einladung oder der Link für ein neues Passwort kommt nicht an. | Später in der Administration „Erneut einladen“. |

---

## Die Oberfläche zurückrollen

Cloudflare merkt sich frühere Fassungen der Oberfläche. Du kannst eine frühere Fassung wieder einschalten. Das dauert nur wenige Minuten.

### Wann ist das sinnvoll?

- Der Fehler ist **direkt nach einer Übergabe nach Produktiv** aufgetreten.
- Der Fehler liegt in der **Oberfläche**: Eine Seite bleibt leer, ein Knopf fehlt, eine Seite stürzt ab.

### Wann hilft es nicht?

- **Die Daten sind falsch oder fehlen.** Das Zurückrollen ändert nichts an den Daten.
- **Der Fehler liegt in der Datenbank.** Eine Übergabe ändert oft auch die Datenbank. Diese Änderungen bleiben beim Zurückrollen bestehen. Einen solchen Fehler behebt nur eine neue Änderung über das Testsystem und eine neue Übergabe. Das macht der Product Owner.
- **Cloudflare hat selbst eine Störung.** Dann abwarten.

> **Wichtig:** Ändere nie etwas von Hand in der Datenbank von Produktiv. Auch nicht, um einen Fehler schnell zu beheben.

### So geht es

1. Melde dich im Dashboard von Cloudflare an: `https://dash.cloudflare.com`. Die Zugangsdaten stehen in Bitwarden.
2. Öffne **„Workers & Pages“**.
3. Wähle den Worker **`vereins-os-produktiv`**. Nicht den Worker `vereins-os`: Das ist das Testsystem.
4. Öffne **„Bereitstellungen“** (englisch „Deployments“).
5. Suche die Fassung, die **vor** der letzten Übergabe aktiv war. Achte auf Datum und Uhrzeit.
6. Klicke rechts bei dieser Fassung auf die **drei Punkte** und dann auf **„Rollback“**. Bestätige.
7. Öffne `https://vereins-os-leipzig.de` in einem **neuen** Browserfenster und prüfe, ob der Fehler weg ist.
8. Schreib dem Product Owner und der Geschäftsstelle: wann du zurückgerollt hast und auf welche Fassung.

> **Gut zu wissen:** Wer die Seite noch offen hatte, sieht vielleicht noch die fehlerhafte Fassung. Bitte die Nutzer:innen, die Seite neu zu laden.

Nach dem Zurückrollen zeigt die Seite „Über Vereins OS“ wieder die ältere Version. Die Datenbank ist aber schon auf dem neuen Stand. Meist passt das zusammen. Zeigt die ältere Oberfläche neue Fehler: nicht weiter probieren, sondern auf den Product Owner warten.

---

## Daten aus der Sicherung wiederherstellen

### Was ist die Sicherung?

Supabase legt **jeden Tag automatisch** eine Sicherung aller Daten von Produktiv an. Die Sicherungen der **letzten 7 Tage** sind abrufbar.

Eine Wiederherstellung setzt **die ganze Datenbank** auf den Stand der Sicherung zurück. Einzelne Module oder einzelne Personen lassen sich nicht einzeln wiederherstellen.

### Was dabei verloren geht

- **Alles, was nach der Sicherung eingegeben wurde.** Das kann bis zu einem Tag Arbeit sein. Wählst du eine ältere Sicherung, ist es entsprechend mehr.
- Dazu gehören auch Zugänge: Wer seit der Sicherung eingeladen wurde oder sein Passwort geändert hat, braucht eine neue Einladung oder „Passwort vergessen“.
- Auch Einstellungen in den Schnittstellen stehen wieder auf dem alten Stand, zum Beispiel ein seitdem gewechselter Key.

### Was die Sicherung nicht enthält

- **Die Fotos der Materialausleihe.** Gesichert sind nur die Angaben zum Foto, nicht das Bild selbst. Ein gelöschtes Foto kommt durch die Wiederherstellung nicht zurück.
- Fehler, die **älter als 7 Tage** sind. Dafür gibt es keine Sicherung mehr.

### Wann du NICHT wiederherstellst

- **Die Ursache ist unklar.**
- **Der Anbieter hat einen Ausfall.** Die Daten sind dann nicht beschädigt, nur nicht erreichbar.
- **Nur einzelne Werte sind falsch.** Dann korrigiert die Geschäftsstelle sie von Hand in der Oberfläche.
- **Es gibt einen Verdacht auf unbefugten Zugriff.** Dann zuerst den Product Owner anrufen. Eine Wiederherstellung löscht Spuren.
- **Der Fehler ist älter als 7 Tage.**

> **Wichtig:** Über eine Wiederherstellung entscheidet der Product Owner. Die Vertretung stellt nur wieder her, wenn der Product Owner sie darum bittet. Oder wenn er nicht erreichbar ist und **alle** diese Punkte zutreffen: Der Schaden ist groß, die Ursache ist bekannt und abgestellt, und der Fehler ist höchstens 7 Tage her.

### Davor

1. **Geschäftsstelle informieren.** Ab jetzt arbeitet **niemand** mehr im Vereins OS, bis die Entwarnung kommt. Die Geschäftsstelle gibt das per E-Mail an Trainer:innen und Referent:innen weiter.
2. **Zeitpunkt notieren:** Wann ist der Fehler entstanden? Wann beginnt die Wiederherstellung?
3. **Sicherung auswählen:** die letzte Sicherung **vor** dem Fehler. Notiere Datum und Uhrzeit dieser Sicherung. Das ist später der **Datenstand**.
4. **Aufschreiben, was fehlen wird:** Was wurde seit dieser Sicherung eingegeben? Frag in der Geschäftsstelle nach. Diese Liste brauchst du für die Nacherfassung.

### Schritt für Schritt

Während der Wiederherstellung ist das Vereins OS **nicht erreichbar**. Wie lange es dauert, hängt von der Menge der Daten ab.

1. Melde dich im Dashboard von Supabase an: `https://supabase.com/dashboard`. Die Zugangsdaten stehen in Bitwarden.
2. Öffne das Projekt **`vereins-os-prod`**. Prüfe den Namen zweimal. Das Projekt `vereins-os-test` ist das Testsystem.
3. Öffne im Bereich **„Database“** die Seite **„Backups“**.
4. Du siehst die täglichen Sicherungen mit Datum und Uhrzeit. Die Uhrzeit kann in einer anderen Zeitzone stehen. Achte auf die Angabe daneben.
5. Wähle die Sicherung, die du dir notiert hast, und starte dort die Wiederherstellung (englisch „Restore“).
6. Supabase fragt nach, ob du sicher bist. Lies den Text. Bestätige erst, wenn Projekt und Sicherung stimmen.
7. Warte. Supabase meldet im Dashboard, wenn die Wiederherstellung fertig ist. Schließe das Fenster nicht und starte nichts ein zweites Mal.

> **Wichtig:** Siehst du auf der Seite „Backups“ etwas anderes als hier beschrieben, zum Beispiel keine täglichen Sicherungen: Brich ab und warte auf den Product Owner.

### Danach

1. **Prüfen:** Melde dich in Produktiv an. Öffne in jedem Modul eine Liste, zum Beispiel „Aktive“, „Gruppen“ und den Bestand der Materialausleihe. Sind die Daten da? Ist der Fehler weg?
2. **Version prüfen:** Gab es zwischen der Sicherung und heute eine Übergabe nach Produktiv? Dann passt die Datenbank vielleicht nicht mehr zur Oberfläche. Dann arbeitet weiter niemand im Vereins OS, bis der Product Owner es geprüft hat.
3. **Datenstand nennen:** Schreib der Geschäftsstelle und dem Product Owner: „Das Vereins OS läuft wieder. Datenstand: Sicherung vom … um … Uhr.“
4. **Nacherfassung:** Die Geschäftsstelle erfasst alles nach, was seit dem Datenstand eingegeben wurde. Sie hakt die Liste aus „Davor“ ab. Trainer:innen erfassen ihre Trainings selbst nach.
5. **Zugänge:** Wer sich nicht mehr anmelden kann, nutzt „Passwort vergessen“ oder bekommt eine neue Einladung.
6. **Nachbetrachtung:** Der Product Owner schreibt kurz auf, was passiert ist, wie lange es gedauert hat, was die Ursache war und was geändert wird. Das geht per E-Mail an die Geschäftsstelle, ohne Personendaten.

> **Gut zu wissen:** Eine Wiederherstellung von Produktiv wurde noch nie geprobt. Rechne damit, dass etwas anders aussieht als hier beschrieben. Echte Daten dürfen nie ins Testsystem eingespielt werden, auch nicht zur Probe.

---

## Übergabe nach Produktiv

Neue Funktionen kommen zuerst ins **Testsystem**. Erst die **Übergabe nach Produktiv** bringt sie zu allen Nutzer:innen. Die Übergabe macht der Product Owner. Die Vertretung macht sie nur in seinem Auftrag.

### Ablauf

1. **Im Testsystem prüfen:** `https://vereins-os.sektion-leipzig.workers.dev`. Läuft dort alles, was neu ist?
2. **Pull Request anlegen:** In GitHub unter „Pull requests“ einen neuen Pull Request von `main` nach `produktiv` anlegen (base `produktiv`, compare `main`). Die Liste der Commits zeigt, was nach Produktiv geht.
3. **Mergen** mit „Merge-Commit“, nicht „Squash“.
4. **Bestätigen:** Im Reiter „Actions“ wartet der Lauf **„Produktiv ausrollen“**. Bestätige ihn mit **„Approve and deploy“**.
5. **Warten:** Der Lauf arbeitet in dieser Reihenfolge: Werte prüfen → Datenbank ändern → Serverfunktionen → Oberfläche → Version und Release.

### Woran du den Erfolg siehst

- Der Lauf „Produktiv ausrollen“ hat einen grünen Haken.
- In Produktiv steht auf der Seite **„Über Vereins OS“** (`https://vereins-os-leipzig.de/ueber`) die neue Version des Vereins OS, zum Beispiel 2026.12.7.
- In GitHub gibt es unter „Releases“ ein neues Release `vereins-os-<Version>` mit den geänderten Modulen.

### Wenn der Lauf abbricht

1. Öffne den Lauf und sieh nach, **welcher Schritt** rot ist. Notiere die Fehlermeldung im Wortlaut.
2. Bricht der Lauf **vor** dem Schritt „Frontend ausrollen“ ab, bleibt die alte Oberfläche aktiv. Die Datenbank kann aber schon geändert sein.
3. Prüfe, ob Produktiv noch läuft: anmelden, eine Liste öffnen.
4. Schreib dem Product Owner: Schritt, Fehlermeldung, läuft Produktiv noch?
5. Läuft Produktiv nach der Übergabe nicht mehr richtig: [Erste Schritte bei einem Ausfall](#erste-schritte-bei-einem-ausfall).

> **Wichtig:** Änderungen an der Datenbank laufen nur vorwärts. Sie lassen sich nicht zurückrollen. Einen Fehler behebt eine neue Änderung, die wieder über das Testsystem und eine Übergabe kommt. Starte den Lauf nicht einfach neu, bevor die Ursache klar ist.

---

## Wenn das ganze Projekt verloren ist

Gemeint ist: Das Konto oder das Projekt bei Supabase oder Cloudflare ist gesperrt oder gelöscht. Oder die Adresse `vereins-os-leipzig.de` führt nirgends mehr hin.

**Ehrlich gesagt:** Das Vereins OS neu aufzubauen geht nicht ohne technische Hilfe. Mit dem Projekt bei Supabase gehen auch alle Sicherungen verloren. Eine Kopie der Daten außerhalb von Supabase gibt es heute noch nicht.

Das kann die Vertretung trotzdem tun:

1. **Product Owner einschalten.** Er leitet den Neuaufbau und holt sich die technische Hilfe, die er braucht.
2. **Nichts löschen und nichts neu anlegen.** Kein neues Projekt, kein neues Konto.
3. **Anmeldung beim Anbieter versuchen** und Meldungen im Wortlaut notieren. Sieh im Postfach des Kontos nach E-Mails des Anbieters, zum Beispiel zu einer offenen Rechnung oder einer Sperre.
4. **Anbieter kontaktieren:** über die Hilfe im Dashboard des Anbieters oder als Antwort auf dessen E-Mail. Frag, warum das Konto gesperrt ist und wie es wieder freigegeben wird.
5. **Adresse abgelaufen?** Die Adresse `vereins-os-leipzig.de` ist bei INWX angemeldet. Im Konto bei INWX siehst du, ob sie verlängert werden muss.
6. **Notbetrieb** beginnen, siehe [Notbetrieb ohne Vereins OS](#notbetrieb-ohne-vereins-os).

---

## Zugänge

### Wo liegen die Zugangsdaten?

Die Zugangsdaten für die Konten der Anbieter liegen in **Bitwarden**. Dort liegt auch die **zweite Anmeldestufe** (der Code, den der Anbieter nach dem Passwort verlangt) oder der Ersatz dafür.

> **Voraussetzung:** Bitwarden wird gerade eingerichtet. Prüfe in ruhigen Zeiten, ob du dich bei Bitwarden anmelden kannst und ob die Einträge unten da sind. Fehlt etwas, sag es dem Product Owner. Im Notfall ist es dafür zu spät.

### Welche Konten gibt es?

| Konto | Wofür? |
|---|---|
| Supabase | Anmeldung, Daten und tägliche Sicherung (Projekt `vereins-os-prod`) |
| Cloudflare | Oberfläche (Worker `vereins-os-produktiv`), Einträge für die Adresse |
| GitHub | Code und Übergabe nach Produktiv |
| INWX | Die Adresse `vereins-os-leipzig.de` |
| Brevo | E-Mails aus Abläufen |
| Stripe | Zahlungen |
| Google-Konto der Sektion | E-Mails für Einladung und „Passwort vergessen“ |

### Regeln

- Gib Zugangsdaten **nicht weiter**. Auch nicht an Kolleg:innen, die „nur kurz“ helfen wollen.
- Schick Zugangsdaten **nie per E-Mail** oder Messenger. Schreib sie nicht auf Zettel.
- Zugangsdaten gehören nie in eine Meldung, in ein Bildschirmfoto oder in GitHub. GitHub ist öffentlich.
- Melde dich nur an, wenn es für einen Schritt aus diesem Teil nötig ist. Melde dich danach wieder ab.
- Ändere in den Konten nur, was dieser Teil beschreibt. Mit diesen Zugängen kannst du **alles** ändern und löschen, auch die Adresse und die Daten.
- Schreib mit: Wann hast du dich wo angemeldet, und was hast du getan?
- **Nach dem Notfall:** Sag dem Product Owner, welche Zugänge du benutzt hast. Er wechselt danach die Passwörter.
- Ist ein Gerät mit Zugang zu Bitwarden verloren: Das ist ein [Verdacht auf unbefugten Zugriff](#verdacht-auf-unbefugten-zugriff).

---

## Notbetrieb ohne Vereins OS

Der Notbetrieb beginnt, wenn das Vereins OS länger nicht nutzbar ist als unten je Modul steht. Der Product Owner kann ihn auch früher ausrufen, zum Beispiel vor einer Frist.

> **Wichtig:** Jede Nacht auf Montag entsteht ein **Abzug** mit Excel-Listen im Cloudflare-Konto der Sektion. Er ist höchstens eine Woche alt. Welche Listen es gibt und wie du damit arbeitest, steht in der [Anleitung für die Geschäftsstelle](03-geschaeftsstelle.md#schnittstellen).

### Ab wann und wie?

| Modul | Notbetrieb ab | Was heute geht |
|---|---|---|
| Materialausleihe | 1 Werktag | Ausgabe und Rücknahme auf Übergabezetteln festhalten: wer, welche Stücke (Nummer), von wann bis wann, Zustand. Gebühr und Kaution bar oder per Überweisung. Später alles im Vereins OS nachtragen. |
| Anwesenheitserfassung | 3 Werktage | Trainer:innen **notieren** Training und Anwesenheit selbst, zum Beispiel als Notiz. Sie erfassen den Einsatz nach, sobald das Vereins OS wieder läuft. Das gilt schon ab dem ersten Tag. Die Geschäftsstelle informiert die Trainer:innen per E-Mail. |
| Finanzen | 3 Werktage | Keine neuen Abrechnungen und Auszahlungsrunden. Schon heruntergeladene Überweisungsdateien wie gewohnt bei der Bank einreichen. Auszahlungen verschieben. |
| Ehrenamtsmanagement, Gruppen | 3 Werktage | In einer Kopie der Listen aus dem letzten Abzug weiterarbeiten, zum Beispiel neue Teilnehmer:innen, Austritte und neue Qualifikationen. Der Admin spielt die Änderungen später ein. |
| Planungshilfe Touren und Kurse, Dashboard, Administration, Schnittstellen | 1 Woche und länger | Warten. Dringende Planungen in der bisherigen Form. |

Alle Module hängen an denselben zwei Anbietern. Fällt Supabase aus, fallen alle Module aus. Die Zeiten sagen nur, **ab wann** die Geschäftsstelle je Modul ohne Vereins OS weiterarbeitet.

### Was du vorher herunterladen kannst

Diese Dateien gibt es heute schon in den Modulen. Sie helfen nur, wenn sie **vor** dem Ausfall gespeichert wurden:

| Modul | Datei | Wo beschrieben? |
|---|---|---|
| Ehrenamtsmanagement | Liste „Ablauf“ der Lizenzen und Qualifikationen als CSV | [Welche Lizenzen laufen ab?](02-referentinnen.md#welche-lizenzen-laufen-ab) |
| Finanzen | Abrechnungsdokument (PDF), Auszahlliste (PDF) und Überweisungsdatei (XML) | [Finanzen](03-geschaeftsstelle.md#finanzen) |
| Planungshilfe Touren und Kurse | Planung als PDF, Kostenauswertung als CSV | [Planungshilfe Touren und Kurse](03-geschaeftsstelle.md#planungshilfe-touren-und-kurse) |

> **Tipp:** Speichere die Dateien einer Auszahlungsrunde gleich nach dem Erzeugen in der gemeinsamen Ablage der Geschäftsstelle, nicht nur im Download-Ordner. Dann sind sie auch bei einem Ausfall kurz vor einer Frist da.

Die Listen der Aktiven, der Gruppen, der Teilnehmer:innen, der Anwesenheiten und der Materialausleihe liegen in jedem wöchentlichen Abzug.

### Zurück in den Normalbetrieb

1. Der Product Owner gibt das Vereins OS wieder frei und nennt den **Datenstand**.
2. Der Admin [spielt die bearbeiteten Listen ein](04-admin.md#änderungen-aus-den-listen-zurückspielen) und gibt der Geschäftsstelle den Bericht.
3. Die Geschäftsstelle erfasst alles Übrige nach, was seit dem Datenstand auf Zetteln und in Listen entstanden ist. Sie hakt jeden Vorgang ab.
4. Zettel und Listen mit Personendaten werden nach der Nacherfassung vernichtet oder gelöscht.

---

## Kommt später

Diese Dinge sind geplant, aber **noch nicht gebaut**. Verlass dich im Notfall nicht darauf:

- Ein **Skript zum Wiederherstellen** der Tabellen aus einem Abzug, für den Fall, dass das Projekt verloren ist.
- **Automatische Prüfung**, ob das Vereins OS erreichbar ist, mit Alarm per E-Mail.
- **Monatlicher Betriebs-Check** und ein täglicher Betriebs-Agent, der auf Auffälligkeiten achtet.
- Eine **Sicherung der Fotos** der Materialausleihe.

Sobald etwas davon gebaut ist, wird dieser Teil ergänzt.

<div class="seitenumbruch"></div>

## Im Notfall zuerst

Prüfliste zum Ausdrucken. Die Einzelheiten stehen in den Abschnitten oben.

**Immer zuerst**

- [ ] Aufschreiben: Was geht nicht? Seit wann? Bei wem? Fehlermeldung im Wortlaut.
- [ ] Zeitpunkt notieren. Ab jetzt laufen die Zeiten für den Notbetrieb.
- [ ] Product Owner und Geschäftsstelle per E-Mail informieren.
- [ ] Verdacht auf unbefugten Zugriff? Geschäftsstelle ruft den Product Owner **sofort an**. Nichts löschen, nichts aufräumen, betroffenes Passwort ändern.

**Statusseiten prüfen**

- [ ] Cloudflare (Oberfläche): https://www.cloudflarestatus.com
- [ ] Supabase (Anmeldung, Daten): https://status.supabase.com
- [ ] GitHub: https://www.githubstatus.com · Brevo: https://status.brevo.com · Stripe: https://status.stripe.com
- [ ] Anbieter meldet eine Störung? **Abwarten.** Nutzer:innen aus dem eigenen Postfach informieren.

**Product Owner nach 4 Stunden (werktags) nicht erreichbar**

- [ ] Zugangsdaten aus Bitwarden holen. Mitschreiben, was du tust.
- [ ] Fehler direkt nach einer Übergabe nach Produktiv, in der Oberfläche? Cloudflare → „Workers & Pages“ → `vereins-os-produktiv` → „Bereitstellungen“ → frühere Fassung → „Rollback“.
- [ ] Anmeldung geht nicht, Seiten ohne Daten? Im Dashboard von Supabase beim Projekt `vereins-os-prod` nach Hinweisen sehen. **Nichts wiederherstellen.**
- [ ] Daten falsch oder gelöscht? Wiederherstellen **nur**, wenn der Schaden groß ist, die Ursache bekannt und abgestellt ist und der Fehler höchstens 7 Tage her ist. Vorher: Niemand arbeitet im Vereins OS. Sicherung vor dem Fehler wählen. Datenstand notieren.

**Notbetrieb**

- [ ] Nach 1 Werktag: Materialausleihe mit Übergabezetteln. Trainer:innen informieren: Trainings notieren, später nacherfassen.
- [ ] Nach 3 Werktagen: Anwesenheitserfassung, Finanzen, Ehrenamtsmanagement und Gruppen ohne Vereins OS.

**Am Ende**

- [ ] Prüfen, ob alles läuft. Datenstand an die Geschäftsstelle melden.
- [ ] Nacherfassen und abhaken.
- [ ] Dem Product Owner sagen, welche Zugänge benutzt wurden. Er wechselt die Passwörter.
- [ ] Nachbetrachtung: Was ist passiert, wie lange, warum, was ändern wir?
