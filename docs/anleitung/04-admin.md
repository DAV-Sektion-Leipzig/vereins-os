# Anleitung für den Admin

Für den Admin mit der Rechtevorlage „Admin“. Der Admin richtet Personen, Zugänge und Rechte ein und pflegt die Stammdaten.

[Zurück zur Übersicht](README.md) · Zuerst lesen: [Erste Schritte](01-erste-schritte.md)

## Was du siehst

| Modul | Deine Rechte |
|---|---|
| Administration | verwalten: alles |
| Ehrenamtsmanagement | verwalten: wie die Geschäftsstelle, dazu vertrauliche Angaben |
| Gruppen, Anwesenheitserfassung | lesen (zum Beispiel für einen Notfall auf einer Ausfahrt) |
| Schnittstellen | verwalten: E-Mail-Versand und Bezahldienst einrichten, Key, Vorlagen, Postausgang, Zahlungen |

Die Seiten der Administration findest du oben in der Leiste: Personen, Rechtevorlagen, Eigenschaftsarten, Qualifikationsarten, Sätze, Abrechnungsarten, Auszahlung, Protokoll.

---

## Personen und Zugänge

### Die Personenliste

![Personenliste mit Name, Login-Adresse, Zugang, Ehrenamtsstatus und Vorlagen](bilder/ad-personen.png)

Hier siehst du **alle Personen** aus allen Modulen. Mit **Suche**, **Zugangsstatus** und **Zugehörigkeit** grenzt du die Liste ein.

Der **Zugang** hat einen von vier Zuständen:

| Zustand | Bedeutung |
|---|---|
| kein Zugang | Die Person kann sich nicht anmelden. Das ist der Normalfall. |
| eingeladen | Die Einladung ist verschickt, das Passwort noch nicht gesetzt. |
| aktiv | Die Person kann sich anmelden. |
| gesperrt | Die Person kann sich nicht mehr anmelden. |

### Einer Person einen Zugang geben

![Ablauf vom Anlegen bis zur ersten Anmeldung](diagramme/zugang.png)

**Schritt 1: Person anlegen**

![Formular „Person anlegen“ mit Vorname, Rufname, Nachname und Login-Adresse](bilder/ad-person-neu.png)

1. Klicke in **„Personen“** auf **„Person anlegen“**.
2. Trage **Vorname**, **Nachname** und die **Login-Adresse** (@dav-leipzig.de) ein.
3. Klicke auf **„Speichern“**.

Gibt es die Person schon, zum Beispiel aus dem Ehrenamtsmanagement, lege sie nicht neu an. Öffne sie in der Liste und klicke bei „Zugang“ auf **„Login-Adresse festlegen“**.

**Schritt 2: Rechtevorlage zuweisen**

![Person mit Zugang, zugewiesener Rechtevorlage und Auswahl für eine weitere Vorlage](bilder/ad-vorlage-zuweisen.png)

1. Öffne die Person.
2. Klicke unter **„Rechtevorlagen“** auf **„Vorlage hinzufügen“**.
3. Wähle die Vorlage, zum Beispiel „Referent:in“.
4. Bei Vorlagen mit Reichweite „Referat“ wählst du die **Referate**.
5. Klicke auf **„Zuweisen“**.

**Schritt 3: Einladen**

Klicke bei „Zugang“ auf **„Einladen“**. Die Person bekommt eine E-Mail. Sobald sie ihr Passwort gesetzt hat, steht der Zugang auf **aktiv**.

### Einen Zugang verwalten

![Detailseite einer Person mit Stammdaten, Zugang, Rechtevorlagen und Eigenschaften](bilder/ad-person.png)

| Was du willst | So geht es |
|---|---|
| Einladung noch einmal schicken | **„Erneut einladen“**. Der alte Link wird ungültig. |
| Login-Adresse korrigieren | **„Login-Adresse ändern“**. Geht nur, solange der Zugang noch nicht aktiv ist. |
| Person darf sich nicht mehr anmelden | **„Sperren“**. Mit **„Entsperren“** machst du das rückgängig. |
| Referate einer Vorlage ändern | bei der Vorlage **„Referate ändern“** |
| Rechte wegnehmen | bei der Vorlage **„Entziehen“** |
| Name korrigieren | **„Stammdaten bearbeiten“** |

> **Gut zu wissen:** Ein Amt bringt keine Rechte mit. Wird jemand Referent:in, musst du die Vorlage selbst zuweisen. Hört jemand auf, entziehe die Vorlage oder sperre den Zugang.

> **Schutz vor Aussperren:** Deinen eigenen Zugang kannst du nicht sperren. Den Zugang des Notfall-Admins kannst du nicht sperren und ihm die Admin-Rechte nicht entziehen. Mindestens ein aktiver Zugang muss die Administration verwalten können: Den letzten solchen Zugang kannst du nicht sperren, ihm die Vorlage nicht entziehen und in seiner Vorlage die Stufe für die Administration nicht herabsetzen.

### Eigenschaften einer Person

Unten auf der Detailseite pflegst du die **Eigenschaften** der Person, zum Beispiel Kontaktdaten oder Funktionen. Das geht genauso wie im [Ehrenamtsmanagement](02-referentinnen.md#eine-person-ansehen). Als Admin siehst du auch **vertrauliche** Eigenschaften, zum Beispiel ein Hauptamt.

### Notfall-Admin

Es gibt einen zweiten Admin-Zugang über das Postfach der Geschäftsstelle. Er ist nur dafür da, dass niemand ausgesperrt wird. Meldet sich der Notfall-Admin an, siehst du oben in der Personenliste einen gelben Hinweis. Prüfe, ob die Anmeldung in Ordnung war, und klicke auf **„Zur Kenntnis genommen“**.

---

## Rechtevorlagen

![Liste der Rechtevorlagen](bilder/ad-rechtevorlagen.png)

Eine Rechtevorlage legt fest, was jemand in jedem Modul darf. Eine Person kann mehrere Vorlagen haben. Je Modul gilt dann die höchste Stufe.

![Rechtevorlage „Referent:in“ mit Stufe, Reichweite und „darf freigeben“ je Modul](bilder/ad-rechtevorlage.png)

1. Klicke auf eine Vorlage oder auf **„Neu“**.
2. Wähle je Modul eine Stufe: **kein Zugriff**, **lesen**, **bearbeiten** oder **verwalten**.
3. **Reichweite:** „alle“ oder „Referat“. Die Referate wählst du später bei der Zuweisung an eine Person.
4. **darf freigeben:** In Finanzen heißt das, Abrechnungen als „sachlich richtig“ bestätigen. Beim Dashboard steht an dieser Stelle **„Budget pflegen“**: Finanzplan, Zuordnung und DATEV-Import pflegen und Anträge entscheiden. Das geht nur mit Reichweite „alle“.
5. Klicke auf **„Speichern“**.

Änderungen gelten sofort für alle Personen mit dieser Vorlage.

| Vorlage | Für wen |
|---|---|
| Admin | Product Owner |
| Geschäftsstelle | Mitarbeiter:innen der Geschäftsstelle |
| Referent:in | Referent:innen und Hüttenwart:innen, mit ihren Referaten |
| Vorstand | Dashboard lesen (alle Referate) |
| Budgetpflege | 1. Vorsitzende:r und Schatzmeister:in: Dashboard lesen und Budget pflegen |
| Materialausleihe | Ehrenamtliche der Materialausleihe: Materialausleihe bearbeiten (Anleitung: [Materialausleihe](06-materialausleihe.md)) |

![Rechtevorlage „Budgetpflege“: Dashboard lesen mit „Budget pflegen“](bilder/ad-rechtevorlage-budget.png)

Die Rechtevorlage „Referent:in“ hat im Dashboard „lesen“ mit Reichweite „Referat“: Referent:innen sehen das Budget ihrer Referate mit Einzelbuchungen und die Summen aller anderen.

In der **Materialausleihe** haben alle Vorlagen zum Start „lesen“, die Geschäftsstelle „verwalten“ und die Vorlage „Materialausleihe“ „bearbeiten“.

---

## Eigenschaftsarten

![Liste der Eigenschaftsarten mit Kategorie, Lesestufe, Bezug, Feldern und „sichtbar in“](bilder/ad-eigenschaftsarten.png)

Eine Eigenschaftsart legt fest, **was** man zu einer Person eintragen kann. Beispiele: Funktion, Lizenz, Bankverbindung, Erste-Hilfe-Kurs.

Mit **„Neu“** legst du eine Eigenschaftsart an:

- **Zweck:** wofür die Angabe gebraucht wird (Pflicht).
- **Kategorie:** Bereich auf der Detailseite, zum Beispiel „Nachweise“.
- **Lesestufe:** Wer darf die Angabe sehen?
  - *alle mit Zugriff:* alle, die die Person sehen dürfen
  - *nur Geschäftsstelle und Admin:* zum Beispiel Bankverbindung
  - *vertraulich:* nur der Admin
- **Bezug:** optional ein Referat, Gremium oder eine Gruppe.
- **Felder:** eine oder mehrere Angaben mit Datentyp, zum Beispiel Text, Datum, Ja/Nein, Auswahlliste oder Qualifikationsart.
- **Sichtbar in:** in welchen Modulen die Angabe angezeigt wird.

Eigenschaftsarten mit dem Zeichen **System** braucht das Vereins OS selbst. Ändere sie vorsichtig.

## Qualifikationsarten

![Liste der Qualifikationsarten](bilder/ad-qualifikationsarten.png)

Hier stehen die Lizenzen und Ausbildungen des DAV mit Kürzel, Lizenzstufe und Gültigkeitsdauer. Die Spalte **„Personen“** zeigt, wie viele Personen die Qualifikation gerade haben. **„DOSB-lizenzfähig“** ist wichtig für Finanzen: Nur mit einer förderfähigen Lizenz gibt es den Trainer:innen-Satz. Gelöscht wird nichts.

---

## Einstellungen für Finanzen

### Sätze

![Sätze und Pauschalen mit Wert, gültig ab und Quelle](bilder/ad-saetze.png)

Hier stehen die Beträge aus der Vergütungsordnung, zum Beispiel der Tagessatz für Trainer:innen. Ändert sich ein Betrag, klicke auf **„Neuer Wert“** und trage den Betrag und das Datum **„gültig ab“** ein. Der alte Wert bleibt in der Historie. Finanzen rechnet immer mit dem Wert, der am Tag des Einsatzes galt.

### Abrechnungsarten

![Abrechnungsarten mit ihren Positionen und Sätzen](bilder/ad-abrechnungsarten.png)

Eine Abrechnungsart legt fest, **welcher Satz** für welche Position gilt, zum Beispiel „Trainingseinheiten: Trainer:in 6 €, Helfer:in 4 €“. Jeder Einsatzart ist eine Abrechnungsart vorbelegt.

### Auszahlung

![Einstellungen für die Auszahlung: Abgabefristen, Referate mit halbjährlicher Abrechnung, Angaben der Sektion](bilder/ad-auszahlung.png)

- **Abgabefristen** je Halbjahr.
- **Halbjährliche Abrechnung je Referat:** Für diese Referate rechnet Finanzen je Halbjahr ab.
- **Angaben der Sektion:** Name, IBAN und BIC für die Überweisungsdatei.

---

## Protokoll

![Protokoll mit Einladungen, Rechtevergaben, Sperren und Anmeldungen des Notfall-Admins](bilder/ad-protokoll.png)

Das Protokoll zeigt, wer wann jemanden eingeladen, gesperrt oder Rechte vergeben hat. Es wird 5 Jahre aufbewahrt.

---

## Schnittstellen

Über die **Schnittstellen** verschickt das Vereins OS E-Mails aus Abläufen, zum Beispiel wenn sich der Notfall-Admin anmeldet oder wenn ein API-Key bald abläuft. Die E-Mails gehen über den Dienst **Brevo** von der Adresse `noreply@vereins-os-leipzig.de`. Die Einladung und „Passwort vergessen“ laufen **nicht** hierüber.

![So kommt eine E-Mail an: Ein Modul legt sie in den Postausgang, alle 5 Minuten verschickt das Vereins OS wartende E-Mails über Brevo; bei Fehlern bis zu 3 Versuche](diagramme/postausgang.png)

Außerdem nimmt es darüber Zahlungen an, mit dem Dienst **Stripe**.

Oben stehen fünf Reiter: **Anbindungen**, **Vorlagen**, **Postausgang**, **Zahlungen**, **Protokoll**. Ist etwas gestört, siehst du oben einen roten Hinweis – auch auf der Startseite.

### Den E-Mail-Versand einrichten

![Anbindung mit Zustand, Absender, Key, Grenzen und freigegebenen Modulen](bilder/sc-anbindungen.png)

1. Im Brevo-Konto der Sektion einen **API-Key** erzeugen (für TEST und PROD je einen eigenen).
2. **„Anbindung anlegen“**: Name, Absenderadresse und Absendername sind schon vorbelegt. Ein Ablaufdatum für den Key ist freiwillig.
3. **„Key hinterlegen“**: den Key einfügen und speichern. Danach siehst du nur noch die letzten 4 Zeichen, zum Beispiel „…k3x9“.
4. **„Module freigeben“**: Häkchen bei Administration und Schnittstellen setzen, für die Erinnerungen an Ausleihende auch bei Materialausleihe. Nur freigegebene Module dürfen E-Mails verschicken.
5. **„Test-E-Mail senden“**: Die E-Mail geht an deine Login-Adresse. Schau nach, ob sie im Posteingang liegt (nicht im Junk-Ordner). Im Testsystem geht sie an die Umleitungsadresse, siehe unten.
6. **„aktivieren“**: geht erst nach einer erfolgreichen Test-E-Mail.

**Zustände einer Anbindung:**

| Zustand | Bedeutung | Was tun? |
|---|---|---|
| aktiv | E-Mails gehen hinaus. | nichts |
| abgeschaltet | Du hast die Anbindung abgeschaltet. Wartende E-Mails bleiben liegen. | „aktivieren“ |
| gestört | 3 Fehler hintereinander oder ein neuer Key ohne Test. | Fehler lesen, ggf. Key wechseln, „Test-E-Mail senden“ |
| abgelaufen | Das Ablaufdatum des Keys ist erreicht. | „Key wechseln“ mit neuem Datum, dann „Test-E-Mail senden“ |

**Grenzen:** Höchstens **100 E-Mails je Stunde** und **300 je Tag** (kostenloser Tarif von Brevo). Weitere E-Mails warten bis zur nächsten Stunde bzw. bis zum nächsten Tag. TEST und PROD teilen sich das Konto; in TEST deshalb höchstens 50 am Tag.

**Im Testsystem** haben die Testzugänge keine echten Postfächer. Darum gehen dort **alle** E-Mails aus den Schnittstellen an **eine** Adresse, die der Product Owner in Supabase hinterlegt. In der ersten Zeile steht „Eigentlich an: …“. Im Postausgang siehst du weiter den eigentlichen Empfänger. Ist keine Adresse hinterlegt, geht im Testsystem keine E-Mail hinaus. Einladungen und „Passwort vergessen“ laufen nicht über die Schnittstellen und werden nicht umgeleitet.

**Key wechseln:** „Key wechseln“, neuen Key einfügen, speichern, dann „Test-E-Mail senden“. Bis der Test klappt, ist die Anbindung „gestört“. 30 und 7 Tage vor dem Ablaufdatum bekommst du eine Erinnerung per E-Mail.

**Abschalten:** zum Beispiel, wenn ein Key in falsche Hände geraten ist. Wartende E-Mails bleiben im Postausgang; nach 7 Tagen gelten sie als „zu alt“.

### Den Bezahldienst Stripe einrichten

Mit Stripe bezahlen Mitglieder online über einen **Zahlungslink**. Im Vereins OS stehen dabei keine Namen und keine Kartendaten. Beginne immer mit dem **Testmodus**: Dort fließt kein echtes Geld.

1. **„Anbindung anlegen“**: Art „Bezahldienst (Stripe)“ wählen. Der Name „Stripe Test“ ist vorbelegt.
2. Im Stripe-Konto den Testmodus einschalten und einen **eingeschränkten Key** erzeugen. Er darf nur **Checkout-Sitzungen schreiben** („Checkout Sessions: Write“) und beginnt mit `rk_test_`.
3. **„Key hinterlegen“**: den Key einfügen und speichern.
4. **„Meldungen einrichten“**: Das Fenster zeigt eine Adresse und fünf Ereignisse. Lege im Stripe-Konto einen **Webhook** mit dieser Adresse und diesen Ereignissen an. Kopiere danach den Signaturschlüssel (`whsec_…`) aus Stripe in das Fenster. So erfährt das Vereins OS, ob bezahlt wurde.
5. **„Verbindung testen“**, dann **„aktivieren“**.
6. **„Module freigeben“**: Häkchen bei Schnittstellen für Testzahlungen und bei jedem Modul, das Zahlungen anlegen darf.

**Echtes Geld:** Lege dafür eine **zweite Anbindung** mit dem Live-Key (`rk_live_…`) und einem eigenen Webhook an. Es kann nur eine Stripe-Anbindung aktiv sein; schalte zuerst „Stripe Test“ ab.

**Hinweis:** Die Materialausleihe legt noch keine Zahlungen an. Gebühren und Kaution kommen später dazu.

### Die wöchentlichen Abzüge einrichten

Jede Nacht auf Montag schreibt das Vereins OS einen **Abzug**: alle Tabellen als CSV-Dateien und die **Listen für den Notbetrieb** als Excel-Dateien, abgelegt im Speicher **Cloudflare R2** außerhalb der Datenbank. Der Abzug ist für den Notfall da, wenn die tägliche Sicherung nicht reicht. Die Dateien enthalten alle Daten, auch Bankverbindungen und Hinweise zu Unverträglichkeiten. Du findest sie nur im Cloudflare-Konto der Sektion, nie im Vereins OS und nie in einer E-Mail.

Bilder zu diesem Abschnitt folgen.

1. Im Cloudflare-Konto unter R2 einen **privaten Bucket** anlegen, mit **Rechtsraum EU** („Specify jurisdiction“). Am Bucket eine **Löschregel nach 56 Tagen** einrichten. Dann ein **API-Token** mit „Object Read & Write“ nur für diesen Bucket erzeugen. Cloudflare zeigt „Access Key ID“ und „Secret Access Key“ nur einmal: Lege beide gleich in Bitwarden ab.
2. **„Anbindung anlegen“**: Art „Speicher (Cloudflare R2)“ wählen, **Account-ID** und **Bucket** eintragen.
3. **„Zugangsdaten hinterlegen“**: Access Key ID und Secret Access Key einfügen. Danach siehst du nur noch die letzten 4 Zeichen.
4. **„Verbindung testen“**: Das Vereins OS legt die Datei `verbindungstest.txt` in den Bucket. Sie enthält keine Daten.
5. **„aktivieren“**: geht erst nach einem erfolgreichen Test.
6. **„Abzug jetzt erstellen“**: startet einen Abzug von Hand, zum Beispiel vor einer großen Änderung. Er dauert wenige Minuten. Lade die Seite dann neu.

Unter den Anbindungen steht der Abschnitt **Abzüge** mit den letzten Läufen: Zeitpunkt, Ordner, Auslöser (zeitgesteuert oder von Hand), Ergebnis, Zahl der Tabellen und Zeilen. Ein Abzug ist nur vollständig, wenn dort **„erfolgreich“** steht. Bei „fehlgeschlagen“ steht der Grund darunter.

**Im Speicher** liegt je Abzug ein Ordner mit dem Datum, zum Beispiel `2027-01-04`. Darin: der Ordner `tabellen` mit einer Datei je Tabelle, der Ordner `listen` mit den Listen für den Notbetrieb und die Datei `inhalt.csv` mit der Zahl der Zeilen je Datei. Ist `inhalt.csv` leer, ist der Abzug unvollständig.

**E-Mails:** Nach einem erfolgreichen Abzug bekommen alle mit „Schnittstellen lesen“ die E-Mail „Abzug liegt bereit“ mit dem Link zu Cloudflare. Schlägt ein Abzug fehl, bekommst du als Admin die E-Mail „Abzug fehlgeschlagen“ mit dem Grund. Dafür muss die E-Mail-Anbindung für das Modul Schnittstellen freigegeben sein.

**Abzug fehlgeschlagen – was tun?** Grund lesen. Steht dort, dass **Listen für den Notbetrieb fehlen**, sind die Tabellen trotzdem gesichert: „Abzug jetzt erstellen“ versucht es noch einmal. Meist sind die Zugangsdaten abgelaufen oder der Bucket heißt anders: „Zugangsdaten wechseln“ oder „bearbeiten“, dann „Verbindung testen“ und „Abzug jetzt erstellen“.

### Änderungen aus den Listen zurückspielen

Hat die Geschäftsstelle bei einem Ausfall in den **Listen für den Notbetrieb** gearbeitet, holst du ihre Änderungen mit einem Skript ins Vereins OS. Das Skript zeigt zuerst nur, was sich ändern würde. Es schreibt erst, wenn du das bestätigst.

**Du brauchst:** das Projekt auf deinem Rechner (wie bei den Importen der Altdaten), die **Projekt-URL** und den **Secret Key** aus Supabase, und die **Login-Adresse eines Zugangs mit den Rechten der Geschäftsstelle**. In seinem Namen werden die Änderungen gespeichert, damit alle Prüfungen gelten.

1. Lege zwei Ordner an, beide außerhalb des Projekts: einen mit den **unveränderten Dateien** aus dem Abzug und einen mit den **bearbeiteten Kopien**. Die Dateinamen sind in beiden gleich, zum Beispiel `teilnehmer.xlsx`. Lege alle bearbeiteten Dateien zusammen hinein, denn sie verweisen aufeinander.
2. Starte den **Probelauf**. Er schreibt nichts:

   ```bash
   npm run sc:listen -- --abzug <Ordner aus dem Abzug> --kopie <Ordner mit den Kopien> --dry-run
   ```

3. Lies den Bericht `listen.pruefbericht.md` im Ordner mit den Kopien:
   - **Fehler:** Damit wird nichts geschrieben. Korrigiere die genannte Stelle in der Kopie und starte den Probelauf neu.
   - **Nicht übernommen:** Der Wert wurde inzwischen auch im Vereins OS geändert, der Eintrag wurde dort gelöscht, oder der Einsatz ist schon abgerechnet. Der Grund steht bei jeder Stelle. Liegt es an einer einzelnen Angabe, bleibt nur sie liegen, der Rest der Zeile wird übernommen. Das Vereins OS behält seinen Wert. Die Geschäftsstelle entscheidet, ob sie ihn von Hand ändert.
   - **Hinweise:** zum Beispiel fehlende Zeilen. Es wird nie etwas gelöscht. Steht dort, dass es eine Person mit diesem Namen schon gibt, kläre das **vor** dem Einspielen.
4. Starte den **Lauf** mit `--run` statt `--dry-run`. Das Skript prüft noch einmal und fragt dann nach der **Projekt-Ref** als Bestätigung.
5. Gib der Geschäftsstelle den Bericht `listen.abschlussbericht.md`. Lösche danach die Kopien: Sie enthalten Bankverbindungen und Angaben zur Gesundheit.

Entweder kommt alles an oder nichts. Du kannst dieselben Dateien noch einmal einspielen: Was schon da ist, wird nicht doppelt angelegt. Ändere aber eine **neue** Zeile nach dem Einspielen nicht mehr in der Kopie, sondern im Vereins OS. Sonst kann der Eintrag doppelt entstehen. Die Materialausleihe wird nicht zurückgespielt, sie trägst du von Hand nach.

**Ist das ganze Projekt verloren**, müssen zuerst die Tabellen aus dem Abzug wiederhergestellt sein. Erst danach passen die Kennungen in den Listen.

### Zahlungen

![Zahlungen mit Zweck, Betrag, Zustand und Aktionen](bilder/sc-zahlungen.png)

Hier stehen alle Zahlungen der Module.

- **„Testzahlung anlegen“** erzeugt eine Zahlung über 1,00 € (nur im Testmodus). Bezahle sie mit einer Testkarte aus der Hilfe von Stripe.
- **„Zahlungslink“** zeigt den Link zum Kopieren. Er gilt höchstens 24 Stunden; danach erzeugt „Zahlungslink“ einen neuen.
- **„Stand prüfen“** fragt direkt bei Stripe nach, zum Beispiel wenn eine Meldung fehlt.
- **„stornieren“** macht den Link ungültig. Das geht nur, solange nicht bezahlt ist.
- **Geld erstatten** kannst du nur im Stripe-Konto. Der Zustand wechselt hier von selbst auf „erstattet“ oder „teilweise erstattet“.

Nach 5 Jahren löscht das Vereins OS Zahlungen automatisch.

### Vorlagen

![Vorlage bearbeiten mit Betreff, Text, Platzhaltern und Vorschau](bilder/sc-vorlage.png)

Jeder **Anlass** hat eine eigene E-Mail. Du kannst Betreff (höchstens 150 Zeichen) und Text (höchstens 2.000 Zeichen) ändern.

- **Platzhalter** wie `{zeitpunkt}` oder `{link}` setzt das Vereins OS beim Versand ein. Klick auf einen Platzhalter fügt ihn in den Text ein.
- **Keine Namen und keine anderen Personendaten** in die E-Mail schreiben. Die Anrede ist „Hallo,“. Die E-Mail enthält nur einen kurzen Hinweis und einen Link ins Vereins OS.
- Mit **„Vorschau“** siehst du die E-Mail mit Beispielwerten.
- Der neue Text gilt für E-Mails, die nach dem Speichern verschickt werden.

### Postausgang

![Postausgang mit Filtern, Zustand und Aktionen](bilder/sc-postausgang.png)

Hier stehen alle E-Mails der letzten **90 Tage** mit Zustand: **wartet**, **versendet**, **fehlgeschlagen** oder **verworfen**.

- **„Inhalt“** zeigt Betreff und Text.
- **„erneut senden“** bei fehlgeschlagenen E-Mails, zum Beispiel nachdem du den Key gewechselt hast.
- **„verwerfen“**, wenn die E-Mail nicht mehr gesendet werden soll.

Nach 90 Tagen löscht das Vereins OS E-Mails und Protokolleinträge automatisch.

### Protokoll der Schnittstellen

![Protokoll der Schnittstellen mit Versand, Tests und Änderungen](bilder/sc-protokoll.png)

Das Protokoll zeigt jeden Versand, jede Zahlung, jeden Test und jede Änderung an Anbindungen, Freigaben und Vorlagen. Den Key und den Inhalt der E-Mails zeigt es nie.
