# Review 49 – Nachreview der Laufhistorie

**Stand:** 24.12.2026 · `feat/run-history` · HEAD `b4959b0` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden – Lint, beide Typechecks und **567/567 Tests in 41 Dateien**.

**Host-Smoke-Test:** Laut Hauptagent bestanden. Die aktualisierten Testschritte habe ich im Code geprüft.

## 1. Nachprüfung der Befunde aus Review 48

| Befund | Ergebnis | Prüfung |
|---|---|---|
| K166 – Fremde Sessions | 🔴 **Teilweise offen** | Neue Läufe werden geprüft. Bereits offene Einträge können weiterhin fremden Verbrauch übernehmen. `src/run-history.ts:286–304, 329–337` |
| K167 – Doppelte Erfassung durch `sync` | ✅ **Behoben im gemeldeten Ablauf** | Bereits abgeschlossene Läufe werden beim Start berücksichtigt. Regressionstest `tests/run-history.test.ts:340–350`. |
| K168 – Verbrauch des folgenden Laufs | ✅ **Behoben im gemeldeten Ablauf** | Sofortiges Lesen der Session, Prüfung des Startzeitpunkts und Rückgriff auf Verbrauchs-Events. `src/run-history.ts:252–267, 302–304, 396–415`. |
| K169 – Verbrauch gelöschter Delegationen | ✅ **Beide gemeldeten Abläufe behoben** | Neue Delegationen erhalten den Anfangsstand null; vor dem Laden beobachtete Werte bleiben erhalten. `src/run-history.ts:230–243, 355–370, 383–388`. Weiterer Verlustpfad siehe W202. |
| W192 – Kurze aufeinanderfolgende Läufe | 🟠 **Teilweise offen** | Das Ein-Sekunden-Fenster entfällt bei bekanntem Hoststart. Bei verspätetem Lesen bleibt ein 100-ms-Fenster. `src/run-history.ts:255–260`. |
| W193 – Verspätetes Ende | ✅ **Behoben im gemeldeten Ablauf** | Die Auswahl berücksichtigt ausschließlich Läufe, die vor dem Ende begonnen haben. `src/run-history.ts:281–292`. |
| W194 – Frühere Chats beim Ordnerwechsel | ✅ **Behoben** | Frühere Chats und aktive Delegationen gehören zum Abgleich. `src/index.ts:7237–7240`, `tests/run-history.test.ts:427–433`. |
| W195 – Schließen und ausstehende Schreibvorgänge | 🔴 **Teilweise offen** | Der normale Abschluss wartet auf die Queue. Nach Ablauf der drei Sekunden können bereits begonnene Schreibvorgänge weiterlaufen. Siehe K170. |
| W196 – Beschädigte Einträge | ✅ **Gemeldete Strukturfehler behoben** | Deutlich erweiterte Prüfung einschließlich mehrfach offener Sessions. `src/run-history.ts:121–155`. Weitere Einschränkung siehe W204. |
| W197 – Spezialdatei blockiert Start | ✅ **Behoben für den Start** | Nicht blockierendes Öffnen, Dateityp- und Größenprüfung. FIFO-Regressionstest `tests/run-history.test.ts:470–477`. |
| W198 – Vertrauliche Fehlermeldungen | ✅ **Behoben für neue Ereignisse** | Nur Fehlerart und Statuscode werden übernommen. `src/run-history.ts:88–93, 293–300`, `tests/run-history.test.ts:77–86`. |
| W199 – Veraltete manuelle Vormerkung | 🟠 **Teilweise offen** | Abgewiesene Prompts werden entfernt, Routinen haben Vorrang. Die Entscheidung anhand des noch nicht aktualisierten Historienzustands bleibt problematisch. |
| W200 – Externe Änderungen | ✅ **Behoben** | Erkannte Konflikte sperren weitere Schreibversuche bis zum nächsten Laden. Das Verhalten bei Löschung ist dokumentiert. `src/run-history.ts:186–195`, `docs/DATA-FORMAT.md:39`. |

---

## 2. 🔴 Kritische Befunde

### K166 – Bestehende offene Einträge übernehmen weiterhin fremde Sessiondaten

**`src/run-history.ts:278–304, 309–337, 396–402`**
**`src/index.ts:7232–7235`**

Die neue Eigentumsprüfung schützt das Anlegen eines Laufs. Beim Abschluss eines bereits vorhandenen Laufs fehlt sie weiterhin.

**Auslöser:**

1. Für Agent A existiert ein offener Historieneintrag mit einem Anfangsstand von 100 Tokens.
2. Die Session gehört inzwischen einem anderen Agenten oder ihre Eigentumsdaten widersprechen der gespeicherten Zuordnung.
3. Der Host meldet ein Ende mit einem Gesamtstand von 350 Tokens.
4. `confirmed()` verhindert gegebenenfalls das Anlegen eines neuen Laufs.
5. `onEnded()` verwendet anschließend trotzdem den vorhandenen Eintrag und dessen aktuelle Sessionwerte.

Auch `syncSession()` übernimmt im Zweig `open.started >= busy` Verbrauch und Ergebnis ohne erneute Eigentumsprüfung.

**Folge:** Fremder Verbrauch und fremde Ergebnisse können einem bestehenden Agentenlauf zugeschrieben werden. Die Aussage in `docs/DATA-FORMAT.md:34` ist damit noch nicht vollständig abgesichert.

Die beiden K166-Tests beginnen mit leerer Historie. Ein bereits gespeicherter offener Eintrag fehlt als Gegenprobe.

**Fix:** Vor der Übernahme von Verbrauch und Ergebnis auch bei vorhandenen Einträgen den gespeicherten Besitzer prüfen. Bei einem bestätigten Eigentumskonflikt den bisherigen Lauf ohne Übernahme fremder Daten abschließen.

### K170 – Nach dem Schließtimeout kann der alte Kern weiterhin `runs.json` ersetzen

**`src/index.ts:7204–7209, 13281–13286, 4681–4689, 4717–4724`**
**`src/shared-instance.ts:171–172, 182–192`**

`runsReleased` wird ausschließlich beim Eintritt in den Schreibcallback geprüft. Ein bereits begonnener Schreibvorgang wird durch das spätere Setzen der Variable nicht angehalten.

**Auslöser:**

1. Der alte Kern beginnt einen Schreibvorgang und besteht die Prüfung `runsReleased === false`.
2. Der Schreibvorgang verzögert sich während einer Dateisystemoperation.
3. Der letzte Ordner wird geschlossen.
4. Nach drei Sekunden gewinnt der Timer gegen `runHistory.settled()`.
5. `runsReleased` wird gesetzt und der alte Kern aus der Registry entfernt.
6. Ein neuer Kern öffnet dasselbe Datenverzeichnis.
7. Der bereits begonnene Schreibvorgang des alten Kerns läuft weiter.

Hat der alte Schreibvorgang die letzte Konfliktprüfung bereits bestanden, kann sein späteres `rename()` einen neueren Stand ersetzen. Bei anderer Reihenfolge kann der neue Kern stattdessen einen externen Konflikt feststellen und seine Speicherung dauerhaft einstellen.

Die Prozesssperre verhindert diesen Ablauf nicht: `claimDataDirectory()` akzeptiert denselben Prozess ausdrücklich (`src/data-owner.ts:90`).

**Folge:** Datenverlust oder dauerhaft ausgefallene Historienpersistenz nach schnellem Schließen und Wiederöffnen.

**Fix:** Ausstehende Hostanfragen und bereits laufende Dateischreibvorgänge getrennt behandeln. Der Timeout darf wartende Hostanfragen aufgeben. Ein neuer Kern darf erst schreiben, wenn kein alter Dateischreibvorgang mehr veröffentlichen kann. Dafür eignet sich eine pro Datenverzeichnis gemeinsam genutzte Schreibsperre über den Kernwechsel hinweg.

### K171 – Der neue Wartepunkt kann Registry-Schlüssel und Datenverzeichnis trennen

**`src/shared-instance.ts:169–176, 200–202`**
**`src/index.ts:41–42, 471–476`**

Durch das neue Warten auf `closing` liegt jetzt ein asynchroner Unterbrechungspunkt zwischen zwei unabhängigen Auswertungen von `configRoot()`.

**Auslöser:**

1. Eine neue Instanz berechnet ihren Registry-Schlüssel für Datenverzeichnis A.
2. Der vorherige Kern von A schließt noch. Die neue Instanz wartet in Zeile 171.
3. Währenddessen ändert sich `XDG_CONFIG_HOME`, beispielsweise durch einen parallelen Test oder die Wiederherstellung der Prozessumgebung.
4. Die Instanz setzt ihren Start fort und registriert sich unter Schlüssel A.
5. Der eigentliche Kern liest `configRoot()` erneut und bindet sich an Datenverzeichnis B.

**Folge:** Ein unter A geführter Kern kann Daten aus B laden und verändern. Für B kann gleichzeitig bereits ein eigener Kern existieren. Die Trennung der Datenverzeichnisse aus H16 ist damit beim Wiederöffnen nicht durchgehend gewährleistet.

Der vorhandene Isolationstest prüft die Änderung der Umgebung nach abgeschlossenem Setup. Der neue Wartezustand wird nicht abgedeckt.

**Fix:** Das Datenverzeichnis beim Eintritt in `sharedSetup()` einmal bestimmen und denselben unveränderlichen Wert an den Kern weiterreichen. Regressionstest mit verzögertem `dispose`, erneutem Setup und zwischenzeitlicher Änderung der Testumgebung ergänzen.

---

## 3. 🟠 Warnungen

### W192 – Das verbleibende Zeitfenster kann schnelle Läufe verschlucken

**`src/run-history.ts:9–10, 254–260`**

Wenn der gelesene Hostzustand bereits einen späteren Lauf zeigt, wird weiterhin anhand eines Zeitfensters dedupliziert.

**Auslöser:**

- Lauf A beginnt bei 1000 ms und endet.
- Lauf B beginnt bei 1050 ms.
- Beim Lesen des Start-Events von B zeigt die Session bereits Lauf C mit `busy = 1100`.
- Das Start-Event von B trägt den Zeitstempel 1052.

Die Suche umfasst jetzt den Bereich 952–1052. Der bereits gespeicherte Lauf A genügt, um das Start-Event von B zu verwerfen.

**Folge:** B kann vollständig fehlen. Der neue W192-Test verwendet 400 ms Abstand und jeweils den passenden Hostzustand.

**Fix:** Einen bereits vor dem neuen Start abgeschlossenen Lauf bei der Duplikaterkennung ausschließen. Drei unmittelbar aufeinanderfolgende Läufe mit verspätetem Sessionzustand testen.

### W199 – Ein bereits abgeschlossener Lauf kann die manuelle Vormerkung verhindern

**`src/run-history.ts:212–226, 375–381`, `src/index.ts:7245–7252`**

`expect()` verlässt sich darauf, dass ein offener Historieneintrag einem tatsächlich aktiven Hostlauf entspricht.

**Auslöser:**

1. Der Host hat Lauf A bereits abgeschlossen.
2. Sein Ende-Event wartet noch hinter einem langsamen Dateizugriff.
3. Der Nutzer startet Lauf B manuell.
4. `expect()` findet A noch als offen und kehrt ohne Vormerkung zurück.
5. Nach Verarbeitung des alten Endes wird B als `chat` klassifiziert.

**Folge:** Ein manueller Lauf erscheint mit falschem Auslöser. Umgekehrt kann eine bereits empfangene, aber noch nicht verarbeitete Startmeldung eine später gesetzte Vormerkung verbrauchen, da `takeExpected()` die absolute Zeitdifferenz verwendet.

**Fix:** Die Vormerkung an die Reihenfolge der empfangenen Ereignisse beziehungsweise einen bestätigten Hostzustand koppeln. Die Tests um einen manuellen Start bei wartendem Ende-Event erweitern.

### W201 – Ein schneller Abgleich verwirft nachgelieferte Verbrauchs- und Fehlerdaten

**`src/run-history.ts:203–209, 259–260, 291–304, 324–348`**

Die neue Duplikatvermeidung verhindert doppelte Einträge, übernimmt aber fehlende Informationen aus später verarbeiteten Events nicht.

**Auslöser:**

1. `sync()` läuft bereits und bearbeitet zunächst andere Sessions.
2. Für eine weitere Session trifft ein Start-Event mit einem gültigen Anfangsstand von 100 Tokens ein.
3. Der Lauf endet mit 150 Tokens und einem Providerfehler.
4. Der Abgleich erreicht die Session vor der Verarbeitung der beiden wartenden Events.
5. Der Abgleich legt den bereits beendeten Lauf mit `base: null` an.
6. `onStarted()` erkennt das Duplikat und kehrt zurück.
7. `onEnded()` erkennt den abgeschlossenen Eintrag und kehrt ebenfalls zurück.

**Folge:** Trotz tatsächlich vorhandener Start- und Ende-Daten bleiben Verbrauch und Fehlerart unbekannt. Fehlt im Hostzustand zusätzlich `outcome`, kann sogar das Ergebnis `unknown` stehen bleiben.

Der K167-Test prüft die Anzahl, Zeiten und das Ergebnis eines bereits abgeschlossenen Erfolgsfalls. Fehlende Verbrauchs- und Fehlerdaten werden dort nicht geprüft.

**Fix:** Vorhandene Einträge anhand der Laufidentität ergänzen. Ein zeitgerecht empfangener Anfangsstand und ein eindeutiges Ende-Event sollten unvollständige Abgleichdaten vervollständigen.

### W202 – Eine vollständig während der Abo-Unterbrechung ausgeführte Delegation geht verloren

**`src/index.ts:1880–1905, 7237–7240, 10578–10599`**
**`src/run-history.ts:383–388, 420–425`**

**Auslöser:**

1. Beim Ordnerwechsel ist das Event-Abo vorübergehend unterbrochen.
2. Eine kurze Delegation startet und endet innerhalb dieser Unterbrechung.
3. Die Bereinigung liest vor dem Löschen den vollständigen Verbrauch.
4. `observe()` findet keinen offenen Historieneintrag und verwirft den Wert.
5. Die Session und die Zuordnung in `teamDelegations` werden gelöscht.
6. Der anschließende Abgleich kennt diese Session nicht mehr.

**Folge:** Die komplette Teilaufgabe einschließlich ihres verfügbaren Verbrauchs fehlt dauerhaft.

Dieser Fall ist vermeidbar, weil bei der Bereinigung eine bestätigte Session samt Besitzer und Verbrauch vorliegt.

**Fix:** Der Bereinigung die Möglichkeit geben, einen fehlenden Delegationslauf aus den bestätigten Sessiondaten anzulegen und abzuschließen. Dabei die bestehende Zuordnung vor der Löschung verwenden.

### W203 – Der neue Sofortabruf liest auch vollständig fremde Chats

**`src/run-history.ts:390–415`, `src/index.ts:7211–7214`**

Die Bedingung

```ts
owner || !starts
```

führt bei jedem Ende-Event zu `readSession(sessionID)`, selbst wenn die Session keinem Bot oder Team zugeordnet ist und kein offener Historieneintrag existiert.

Die Prüfung in Zeile 413 erfolgt erst nach dem Start der Hostanfrage.

**Folge:** Das Plugin liest für sämtliche beendeten Sessions des Servers zusätzliche Sessioninformationen. Das erhöht die Last und erweitert den Datenzugriff unnötig über die verwalteten Chats hinaus.

**Fix:** Vor dem sofortigen Abruf prüfen, ob eine Zuordnung, ein offener Lauf oder ein bereits entgegengenommener Start für diese Session existiert. Einen Test ergänzen, der für fremde Sessions auch die Anzahl der `session.get`-Aufrufe kontrolliert.

### W204 – Die Historie kann eine Datei erzeugen, die sie beim nächsten Start selbst ablehnt

**`src/index.ts:7193–7197, 7204–7209`, `src/run-history.ts:186–195`**

Die neue 20-MiB-Grenze gilt ausschließlich beim Laden.

**Auslöser:** Eine gültige, knapp unterhalb der Grenze liegende `runs.json` enthält umfangreiche unbekannte Zusatzfelder. Die Historie erhält diese Felder und schreibt beim nächsten Ereignis zusätzlich neue Einträge sowie eingerücktes JSON.

**Folge:** Die gespeicherte Datei kann größer als 20 MiB werden. Beim nächsten Start lehnt das Plugin seine eigene Datei ab und speichert weitere Läufe ausschließlich im Arbeitsspeicher.

**Fix:** Vor der Veröffentlichung auch die tatsächliche UTF-8-Bytegröße des neuen Inhalts prüfen. Bei Überschreitung den bisherigen Stand erhalten und einen ausdrücklichen Speicherfehler melden.

### W205 – Laufzeit-Konfliktprüfung kann weiterhin an einer Named Pipe hängen

**`src/index.ts:4704–4723, 7190–7209`**

Die Prüfung beim Start verwendet jetzt `O_NONBLOCK`. Die Konfliktprüfung vor dem Speichern verwendet weiterhin ein gewöhnliches `fs.readFile()`.

**Auslöser:** Nach erfolgreichem Start wird `runs.json` durch eine Named Pipe ohne schreibende Gegenstelle ersetzt.

**Folge:** Der nächste Speicherversuch kann dauerhaft warten. Die Historienqueue verarbeitet keine weiteren Ereignisse mehr. Beim Schließen greift schließlich der Timeout aus K170.

Die übrigen Bot-RPCs laufen grundsätzlich weiter; betroffen ist hier primär die Historie.

**Fix:** Dasselbe abgesicherte Leseverfahren auch bei beiden Konfliktprüfungen der Historie einsetzen. Dabei vor dem Öffnen beziehungsweise am Dateideskriptor auch den Schutz vor einem zwischenzeitlichen Symlinkwechsel berücksichtigen.

---

## 4. 🟡 Hinweise

### H109 – Der neue Schließtest prüft kein tatsächliches Wiederöffnen

**`tests/run-history.test.ts:435–449`**

Der Integrationstest bestätigt die Abo-Übergabe, das Schreiben beim normalen Schließen und das Ausbleiben weiterer Abos. Das ist eine deutliche Verbesserung gegenüber Review 48.

Er öffnet jedoch nach dem Schließen keinen neuen Kern und hält keinen Schreibvorgang über die Timeoutgrenze hinaus zurück.

**Empfehlung:** Ergänzen um:

- erneutes Setup während eines wartenden `dispose`;
- zwei gleichzeitig wartende neue Ordner;
- verzögerten Dateiersatz über die Drei-Sekunden-Grenze;
- Prüfung des endgültigen Dateiinhalts nach Freigabe sämtlicher alter Operationen;
- erfolgreiches weiteres Schreiben durch den neuen Kern.

### H110 – Prüfung beschädigter Einträge ist strukturell verbessert, semantisch noch unvollständig

**`src/run-history.ts:121–155`**

Leere IDs, negative Startzeiten und widersprüchliche Kombinationen wie ein laufender Eintrag mit bereits ausgefülltem Abschlussverbrauch werden weiterhin akzeptiert.

**Folge:** Solche Einträge gelten als verwendbar und können bei späteren Änderungen neu gespeichert werden.

**Empfehlung:** Nicht leere Identifikatoren, gültige Zeitwerte und die zulässigen Kombinationen aus Ergebnis, Ende, Anfangs- und Abschlussverbrauch festlegen und prüfen.

### H111 – Die vollständig geschlossene Ereigniswarteschlange bleibt ungetestet

**`src/run-history.ts:428–429, 453–460`, `tests/run-history.test.ts:441–445`**

Der Test wartet nach dem Senden der Events ausdrücklich ein `setImmediate()` ab. Dadurch können die Events vor dem Schließen in die Historienqueue übernommen werden.

Beim unmittelbaren Schließen kann ein bereits vom Stream bereitgestelltes Event dagegen noch vor `history.handle()` an der Prüfung `closed.aborted` verworfen werden.

**Empfehlung:** Zusätzlich den Ablauf ohne `setImmediate()` testen und die Grenze zwischen bereits empfangenen und erst noch erwarteten Ereignissen ausdrücklich festlegen.

---

## 5. Dokumentation und bisherige Hinweise

| Punkt | Ergebnis |
|---|---|
| H105 – Aufbewahrungsgrenzen | ✅ `docs/DATA-FORMAT.md:31` und `PLAN.md:290` beschreiben die Ausnahme für laufende Einträge. |
| H106 – Unbegrenzte Warteschlange | 🟠 Weiterhin offen und vom Hauptagenten ausdrücklich vermerkt. |
| H107 – Übergabe des Event-Abos | ✅ Integrationstest für den normalen Ordnerwechsel vorhanden. Wiederöffnen siehe H109. |
| H108 – Grenzen des nachträglichen Abgleichs | ✅ `docs/DATA-FORMAT.md:35` beschreibt die Beschränkung und ihre Bedeutung für harte Limits. |
| Datenschutz | ✅ Die Beschreibung der neu aufgezeichneten Fehlerarten entspricht dem geänderten Verhalten. |
| Teststatistik | ✅ `STATUS.md:32` stimmt mit 567 Tests in 41 Dateien überein. |

Die in `docs/OPENCODE-API.md:78–90` dokumentierten Hostbeobachtungen sind eine sinnvolle Grundlage. Die daraus abgeleiteten zeitlichen Annahmen reichen für sämtliche geprüften Überlappungen noch nicht aus.

Die beiden abgehakten Punkte in `PLAN.md:290–291` sind wegen der verbleibenden Zuordnungs- und Verbrauchsprobleme noch nicht vollständig nachgewiesen.

## 6. Merge-Urteil

**❌ Keine Merge-Freigabe für `b4959b0`.**

Die Korrekturen schließen wesentliche Fehler aus Review 48. Besonders die normalen Speicher-, Delegations- und Wiederverbindungsabläufe sind verbessert.

Vor dem Merge müssen mindestens folgende Punkte abgesichert werden:

- **K166:** Eigentumsprüfung auch bei vorhandenen offenen Läufen.
- **K170:** Keine Veröffentlichung alter Schreibvorgänge nach Freigabe des Kerns.
- **K171:** Unveränderliche Bindung von Registry-Schlüssel und Datenverzeichnis über den neuen Wartepunkt hinweg.
- **W201/W202:** Erhalt bereits verfügbarer Verbrauchsdaten bei Abgleich und Delegationsbereinigung.
- **W203:** Begrenzung der Sessionabrufe auf relevante Chats.

Anschließend gezieltes Nachreview mit verzögerten Schreibvorgängen, tatsächlichem Wiederöffnen und überlappenden Session-Events.

Die zusätzlichen Fehlerabläufe sind aus dem Code hergeleitet. Die lokale Quality-Chain wurde vollständig ausgeführt; der Host-Smoke-Test wurde als vom Hauptagenten bestanden übernommen.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

---

## Umgang mit den Befunden (Hauptagent)

| Befund | Ergebnis |
|---|---|
| K166 | Behoben: Auch offene Läufe werden vor der Übernahme geprüft; bei Konflikt Abschluss als `unknown` ohne Verbrauch |
| K170 | Behoben: Nach der Freigabe beginnt kein Schreibvorgang mehr, und auf einen laufenden wird ohne Zeitgrenze gewartet |
| K171 | Behoben: Der Datenordner wird nach dem Warten neu bestimmt; bis zum Start des Kerns liegt kein weiterer Wartepunkt |
| W192 | Behoben: Ein vorher beendeter Lauf gilt nicht mehr als Duplikat |
| W199 | Behoben: Vormerkung und Start werden in der Reihenfolge des Eintreffens zugeordnet |
| W201 | Behoben: Spätere Events ergänzen einen vom Abgleich angelegten Lauf |
| W202 | Behoben: Die Bereinigung trägt eine unbeobachtete Teilaufgabe nach |
| W203 | Behoben: Fremde Chats werden nicht mehr gelesen |
| W204, W205 | Behoben: Größengrenze auch beim Schreiben, Konfliktprüfung blockiert nicht mehr |
| H109, H111 | Tests für Wiederöffnen mit hängendem Schreibvorgang und sofortiges Schließen ergänzt |
| H110 | Behoben: leere IDs, negative Zeiten und widersprüchliche Verbrauchsangaben werden abgelehnt |

Zu K166, K170, K171, W192, W199, W201 bis W205 und H111 ist geprüft, dass ein Test ohne die Korrektur fehlschlägt.
