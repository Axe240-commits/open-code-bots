# Fünfundvierzigstreview – `feat/repair-export`

**Stand:** 24.12.2026 · HEAD `401881e` · Basis `4c340a5` (`main`) · ein Commit · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **519/519 Tests in 40 Dateien**.

## Kritisch

### K1 – Der Rohdatei-Export kann Schreibvorgänge auslösen

**`src/index.ts:13153–13154, 10073–10078, 10027–10053`**

Die Ausnahme für `rawFile` greift erst nach `retryOwnership()`.

**Ablauf:**

1. Eine zweite OpenCode-Instanz hält das Datenverzeichnis.
2. Die erste Instanz befindet sich im gesperrten Zustand.
3. Die zweite Instanz beendet sich.
4. Eine Anfrage an `rawFile` löst die Übernahme des Datenverzeichnisses aus.
5. `loadState()` kann Migrationen, Journal-Recovery, Skill-Synchronisation und weitere Änderungen durchführen.

Selbst bei weiterhin aktivem Fremdprozess erzeugt `claimDataDirectory()` eine temporäre Datei (`src/data-owner.ts:79–84, 113–115`).

**Fix:** `rawFile` vor der Übernahmelogik separat behandeln. Die Übernahme weiterhin über reguläre RPCs wie `list` ermöglichen. Zusätzlich einen Test mit fremdem Besitzer und anschließendem Prozessende ergänzen.

### K2 – Nach erneutem Ladefehler bleiben alte Aktionen erreichbar

**`gui/init.ts:210–227, 975–992, 1069–1089, 1245–1248`**

`state.loaded` wird nach erfolgreichem Laden dauerhaft auf `true` gesetzt.

**Ablauf:**

1. Die Oberfläche lädt Agenten und Routinen erfolgreich.
2. Nach einer Server-Neuverbindung kann das Plugin die Datendateien nicht mehr laden.
3. `refresh(false)` verwirft den Fehler vollständig.
4. Auch `refresh(true)` beendet sich wegen `state.loaded` vor der Abfrage der Rohdateien.
5. Die bisherigen Agentenkarten bleiben sichtbar. „Routine pausieren/fortsetzen“ sendet weiterhin direkt einen HTTP-POST an den Server und umgeht damit `guardedHandlers`.

Der Reparaturpfad fehlt in diesem Zustand, während eine schreibende Aktion weiterhin möglich ist.

**Fix:** Einen bestätigten Ladefehler unabhängig von einem früheren Ladeerfolg behandeln. Alte Aktionen sperren, Reparaturansicht anzeigen und direkte HTTP-Mutationen ebenfalls absichern. Vorübergehende Verbindungsfehler dabei gesondert behandeln.

## Warnungen

### W1 – Fehlgeschlagene Besitzprüfung kann den Export freigeben

**`src/index.ts:10024–10029, 10054–10068, 12426`**

Wirft `claimDataDirectory()` beispielsweise wegen eines Dateisystemfehlers eine Exception, bleibt `foreign` auf seinem Initialwert `false`. Anschließend werden `loadFailed = true` und `ownedElsewhere = false` gesetzt.

Damit ist der Export erlaubt, obwohl die Zuständigkeit für das Datenverzeichnis nicht bestätigt wurde.

**Fix:** Eine erfolgreiche Besitzübernahme ausdrücklich erfassen und als Voraussetzung für `rawFile` verlangen.

### W2 – Tabwechsel und Importabbruch entfernen die Reparaturansicht

**`gui/init.ts:387–393, 995–1005, 1460–1465, 1544–1549, 1638–1668`**

Nach einem Ladefehler löscht `switchTab()` den Wert `state.error`. Bei weiterhin bestehendem `state.loaded === false` erscheint anschließend nur die Ladeanzeige. Die Exportbuttons verschwinden.

Dasselbe geschieht nach dem Start und Abbruch eines Imports. Ein erneuter manueller Refresh kann die Ansicht zurückholen.

**Fix:** Ladefehler getrennt von Editor- und Aktionsfehlern verwalten. Während eines bestätigten Ladefehlers Import und Neuanlage deaktivieren.

### W3 – Erfolgreiches Neuladen lässt die alte Fehlermeldung stehen

**`gui/init.ts:210–219, 1540, 1623`**

Nach erfolgreichem Neuladen wird `state.rawFiles` geleert, `state.error` bleibt jedoch bestehen. Bei einer nicht leeren Agenten- oder Teamliste zeigt `errorBanner()` weiterhin den vorherigen Ladefehler.

Der neue Test prüft lediglich, dass der Kopierhinweis verschwindet (`tests/gui-plugin.test.ts:1114–1117`).

**Fix:** Den zugehörigen Ladefehler bei erfolgreichem Refresh löschen und das Verschwinden der ursprünglichen Fehlermeldung ebenfalls testen.

### W4 – Dateiprüfung und tatsächliches Lesen sind getrennt

**`src/index.ts:59–85, 12427–12433`**

Die feste Dateiauswahl und die Prüfung bestehender Symlinks funktionieren. Zwischen `realpath()` und `fs.readFile()` bleibt jedoch ein Wechsel des Dateiziels möglich. Zudem fehlt eine Prüfung auf reguläre Dateien; Hardlinks werden durch `realpath()` nicht erkannt.

**Fix:** Die Datei ohne Verfolgung des letzten Symlinks öffnen, den geöffneten Dateideskriptor prüfen und anschließend über denselben Deskriptor lesen. Die Behandlung mehrfach verlinkter Dateien ausdrücklich festlegen.

## Hinweise

- **`gui/init.ts:896–910`:** Laut GUI-Vertrag (`opencode.d.ts:12918–12923`) liefert `SaveFileAsAsync()` sowohl bei Abbruch als auch bei einem Fehlschlag `false`. Aktuell bleibt beides kommentarlos. Eine neutrale Meldung „Datei wurde nicht gespeichert“ wäre hilfreicher.
- **`src/index.ts:12438–12444`:** Bereits die Dateiliste liest beide Dateien vollständig. Der anschließende Export erzeugt zusätzlich ein großes Zahlenarray. Bei sehr großen beschädigten Dateien kann der Speicherverbrauch erheblich steigen.
- **`docs/DATA-FORMAT.md:35`:** Die Aussage zur Nummer oder ID fehlerhafter Einträge gilt nicht durchgehend für Teams. `validateTeamPayload()` liefert beispielsweise nur „ungültige Mitglieds-ID“ (`src/index.ts:2105–2120`).

## Positiv geprüft

- Die RPC-Auswahl akzeptiert ausschließlich die beiden vorgesehenen Dateinamen. Pfadbestandteile, fremde Namen und nicht-stringförmige Eingaben werden abgewiesen.
- Bereits vorhandene Symlinks auf andere Dateien werden abgelehnt.
- Der eigentliche `rawFile`-Handler enthält keine Schreiboperation.
- Binärdaten einschließlich ungültiger UTF-8-Bytes werden unverändert übertragen.
- Alle anderen registrierten RPCs durchlaufen weiterhin `assertLoaded()`. Die vier Agentenwerkzeuge prüfen ebenfalls `loadError`.
- Die neue Speicheraktion behält bei geworfenen Fehlern die ursprüngliche Fehlermeldung und löst die Beschäftigungssperre im `finally` auf.
- Deutsche und englische Übersetzungen sind vorhanden. Die neuen Oberflächentexte werden beim Sprachwechsel neu gerendert. Die ursprüngliche Ladefehlermeldung behält wie vereinbart ihre Startsprache.
- Die Teststatistik in `STATUS.md:32` stimmt.

## Goal 1

**Noch nicht vollständig erfüllt.**

Der grundlegende Rohdatei-Export funktioniert. Die Abschlussbedingung aus `PLAN.md:275–277` verlangt jedoch auch einen zuverlässigen Reparaturpfad und die Sperrung von Schreibvorgängen im Fehlerfall. K1 und K2 widersprechen dieser Bedingung.

Die Erledigt-Markierung und die Aussage in `STATUS.md:265` sind damit verfrüht.

## Merge-Urteil

**Keine Merge-Freigabe für `401881e`.**

Zwei kritische Befunde und vier Warnungen sollten vor dem Merge behoben und durch Regressionstests abgesichert werden. Anschließend gezieltes Nachreview.

Die Prüfung erfolgte ausschließlich lesend anhand der Dateien und der lokalen Quality-Chain. Kein Git-Diff, keine Repository-Änderungen und kein manueller Desktop-Klicktest.
