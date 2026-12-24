# Sechsundvierzigstreview – Nachreview zu Review 45

**Stand:** 24.12.2026 · `feat/repair-export` · HEAD `62b3af8` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **522/522 Tests in 40 Dateien**.

## 1. Ergebnisse der bisherigen Findings

| Finding | Ergebnis | Prüfung |
|---|---|---|
| K1 – Export löst Datenübernahme aus | **Behoben** | `rawFile` überspringt die gesamte Übernahmelogik. Der Regressionstest prüft auch das Ende des Fremdprozesses. |
| K2 – Alte Aktionen nach erneutem Ladefehler | **Teilweise behoben** | Die Liste wechselt bei bestätigter Sperre zur Reparaturansicht. Die Routineaktion prüft den Server vor dem POST. Verspätete Antworten bleiben problematisch. |
| W1 – Fehlgeschlagene Besitzprüfung | **Behoben** | `loadFailed && ownsData` verlangt eine ausdrücklich erfolgreiche Besitzprüfung. |
| W2 – Tabwechsel und Importabbruch | **Behoben im ursprünglichen Ablauf** | `state.loadError` bleibt unabhängig von Aktionsfehlern erhalten. Import und Neuanlage verschwinden bei bestätigter Sperre. |
| W3 – Alte Fehlermeldung nach Neuladen | **Teilweise behoben** | Der ursprüngliche Ladefehler wird gelöscht. Nach einer abgewiesenen Routineaktion bleibt eine zweite Kopie der Meldung stehen. |
| W4 – Dateiprüfung und Lesen | **Behoben** | `O_NOFOLLOW`, Prüfung des geöffneten Dateideskriptors, reguläre Datei, genau ein Hardlink und zuverlässiges Schließen. |
| Hinweis – Speicherabbruch | **Behoben** | Der Rückgabewert `false` erzeugt eine neutrale, übersetzte Meldung. |
| Hinweis – Speicherverbrauch | **Weitgehend behoben** | Die Dateiliste prüft nur Metadaten. Der Export ist auf 20 MiB begrenzt; das Zahlenarray bleibt vergleichsweise speicherintensiv. |
| Hinweis – Dokumentation der Teamfehler | **Behoben** | `docs/DATA-FORMAT.md:35` unterscheidet Agenten- und Teamfehler korrekt. |

## 2. Verbleibende und neue Befunde

### Kritisch – K2: Verspätete Antworten können eine bestätigte Sperre umgehen

**`gui/init.ts:218–236, 1000–1017`**

Die laufende Nummer `refreshes` wird ausschließlich im Fehlerpfad geprüft. Erfolgreiche Antworten werden unabhängig davon übernommen, ob inzwischen eine neuere Anfrage abgeschlossen wurde.

**Ablauf:**

1. Eine ältere Listenanfrage läuft noch.
2. Nach einer Neuverbindung bestätigt eine neuere Anfrage die Datensperre. Die Reparaturansicht erscheint.
3. Die ältere erfolgreiche Antwort trifft verspätet ein.
4. Sie setzt `state.loaded = true`, entfernt die Rohdateien und setzt `state.blocked = false`.

Ein entsprechendes Problem besteht beim direkten Routine-POST: Eine bereits laufende `get`-Anfrage kann nach einer inzwischen bestätigten Sperre erfolgreich zurückkehren. Vor dem anschließenden POST wird der aktuelle Sperrzustand nicht erneut geprüft.

**Fix:** Auch erfolgreiche Refresh-Antworten vor jeder Zustandsübernahme auf ihre Aktualität prüfen. Direkt vor dem Routine-POST die aktuelle Sperre und die Gültigkeit der Anfrage erneut kontrollieren. Beide Abläufe mit verzögerten Antworten testen.

### Warnung – Ein Verbindungsfehler hebt eine bestätigte Sperre in der GUI auf

**`gui/init.ts:235–245, 1672–1682`**

**Ablauf:**

1. Der Server bestätigt `blocked: true`, die Reparaturansicht ist sichtbar.
2. Der Nutzer klickt bei unterbrochener Verbindung auf „Erneut laden“.
3. Sowohl `list` als auch `rawFile` scheitern.
4. Wegen `showError === true` wird `state.blocked` auf `false` gesetzt und `state.rawFiles` geleert.
5. Import und Neuanlage erscheinen wieder, obwohl die bisherige Sperre nie aufgehoben wurde.

Die serverseitige RPC-Sperre bleibt wirksam.

**Fix:** Eine bestätigte Sperre bis zu einem erfolgreichen, aktuellen Listenabruf beibehalten. Verbindungsfehler separat anzeigen.

### Warnung – W3: Routinefehler erscheint nach erfolgreicher Wiederherstellung erneut

**`gui/init.ts:230–231, 839–848, 1006–1011, 1572`**

Der neue Test `tests/gui-plugin.test.ts:1180–1187` endet unmittelbar nach der bestätigten Sperre.

**Ablauf:**

1. `get` verweigert das Pausieren einer Routine.
2. `refresh(false)` aktiviert die Reparaturansicht.
3. Der Fehler wird erneut geworfen und von `withBusy()` zusätzlich in `state.error` gespeichert.
4. Nach erfolgreicher Wiederherstellung löscht `refresh()` zwar `state.loadError`, aber diese zweite Meldung bleibt bestehen, weil `refreshError` dafür nicht gesetzt wurde.
5. Die wiederhergestellte Agentenliste zeigt weiterhin „Daten gesperrt“.

**Fix:** Bereits als Ladefehler behandelte Meldungen nicht nochmals als Aktionsfehler speichern. Den bestehenden Test bis zum erfolgreichen Neuladen fortführen.

### Warnung – Geöffnete Editoren zeigen die Reparaturansicht nicht

**`gui/init.ts:238–246, 2169–2175`**

Tritt der bestätigte Ladefehler während eines geöffneten Agenteneditors, Teameditors oder der Vorlagenauswahl auf, bleibt die bisherige Ansicht aktiv. `renderPanel()` berücksichtigt die Sperre vor der Auswahl dieser Ansichten nicht.

Der Nutzer erhält erst nach der Rückkehr zur Liste Zugriff auf die Rohdateien. Speichern und Löschen bleiben sichtbar, auch wenn der Server sie verweigert.

**Fix:** Bei bestätigter Sperre die Reparaturansicht auch vor den Editoransichten berücksichtigen. Ungespeicherte Entwürfe dabei erhalten.

### Warnung – Routineprüfung verwendet weiterhin die alte Automations-ID

**`gui/init.ts:1000–1015`, `src/index.ts:11349–11353, 7533–7549`**

Die neue `get`-Abfrage liefert den aktuellen Agenten einschließlich Routine und Automations-ID. Ihre Antwort wird jedoch verworfen.

Hat sich die Routine zwischen dem Öffnen des Menüs und dem Ausführen der Aktion geändert, sendet die Oberfläche den POST weiterhin an die vorherige Automations-ID.

**Fix:** Die zurückgegebene Routine mit der ausgewählten Routine vergleichen. Bei abweichender ID, fehlender Routine oder verändertem Status abbrechen und die Liste aktualisieren.

## 3. Tests und Dokumentation

Positiv geprüft:

- `tests/data-format.test.ts:206–272` deckt unveränderte Bytes, unerlaubte Dateinamen, Symlinks, Hardlinks, Verzeichnisse, Fremdbesitz und fehlgeschlagene Besitzprüfung ab.
- `tests/gui-plugin.test.ts:1075–1136` prüft Speicherung, Fehler, Abbruch, Tabwechsel und erfolgreiches Neuladen.
- Die neuen deutschen und englischen Übersetzungen sind vorhanden.
- `STATUS.md:32` nennt korrekt 522 Tests in 40 Dateien.

**Hinweis:** Für die neue Größenbegrenzung fehlen Grenzwerttests. Außerdem sollte `STATUS.md:265` die vollständige Behebung erst nach Abschluss der offenen GUI-Befunde bestätigen.

## 4. Goal 1

**Noch nicht vollständig erfüllt.**

Die serverseitige Rohdatei-Ausgabe erfüllt die geprüften Anforderungen. Die Abschlussbedingung in `PLAN.md:275–277` verlangt zusätzlich eine zuverlässige Schreibsperre und eine verständliche Fehleransicht. Beides ist bei den beschriebenen asynchronen GUI-Abläufen noch nicht durchgehend gewährleistet.

## 5. Merge-Urteil

**Keine Merge-Freigabe für `62b3af8`.**

Die serverseitigen Korrekturen sind überzeugend. Der verbleibende kritische Befund und die vier Warnungen betreffen die Oberfläche und sollten vor dem Merge mit Regressionstests behoben werden.

Danach genügt ein gezieltes GUI-Nachreview einschließlich vollständiger Quality-Chain.

Ausschließlich lesend geprüft, ohne Git-Diffs, Repository-Änderungen oder manuellen Desktop-Klicktest.
