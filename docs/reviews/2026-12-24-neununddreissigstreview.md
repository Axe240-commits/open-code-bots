# Review 39 – `feat/server-sprachen`

**Geprüfter Stand:** `0fcf3e9` gegen `main` (`c69cdb3`), 24.12.2026. Ein lokaler Commit, Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Oxlint, beide TypeScript-Prüfungen und **475/475 Tests in 39 Dateien**.

## Kritisch

Keine kritischen Findings. Ich habe keinen konkreten Verlust einer Schutzprüfung oder eine durch die Übersetzung verursachte Datenbeschädigung festgestellt.

## Warnungen

### W188 – Unbestätigte Automation wird als aktiv bezeichnet

`src/index.ts:7890–7915, 9332–9336, 9381, 9567`
`src/messages.de.ts:71–72, 269–270`

`deleteAutomation()` unterscheidet ausdrücklich zwischen unbekanntem Löschergebnis und einer weiterhin vorhandenen Automation. Die anschließende Fehlermeldung behauptet jedoch:

> Automation … bleibt aktiv …

Das ist beispielsweise falsch, wenn die Löschung erfolgreich war, aber die anschließende Listenabfrage scheitert. Beide Sprachfassungen vermitteln hier eine unbelegte Gewissheit.

**Fix:** „Der Status der Automation … ist unbestätigt. Der Reparaturfall … bleibt offen.“ Die englische Fassung entsprechend anpassen. Einen Regressionstest für erfolgreiche Löschung mit fehlgeschlagener Bestätigungsabfrage ergänzen.

### W189 – Fehlende Skill-Sicherung wird als vorhanden bezeichnet

`src/index.ts:5824, 5849–5852`
`src/messages.de.ts:391–392, 829–830`

Bei einer nachweislich fehlenden Sicherung erzeugt `failPreserving()` sinngemäß:

> Erwartete Skill-Sicherung X fehlt; Sicherung bleibt unter X …

Dasselbe Problem besteht auf Englisch. Bei einer manuellen Wiederherstellung ist diese Information irreführend.

**Fix:** Den erwarteten Sicherungspfad neutral benennen oder den Zustand der Sicherung ausdrücklich unterscheiden. Die Fehlerkennung `backup-kept` kann für die interne Fehlerbehandlung bestehen bleiben.

### W190 – Ladefehler behalten die falsche Sprache

`src/index.ts:4598–4604, 5912, 9873, 9909–9917, 12970–12979`

Beim Start werden Fehlermeldungen bereits übersetzt und anschließend als fertiger String in `loadError` gespeichert. Der spätere RPC übersetzt lediglich den äußeren Meldungstext.

Bei deutschem System und englischer Oberfläche kann dadurch Folgendes entstehen:

> The agent data could not be loaded: agents.json hat ein ungültiges Format (Agenten-Liste fehlt).

Gerade bei beschädigten Daten bleibt diese Meldung über sämtliche weiteren Aufrufe bestehen.

**Fix:** Eigene Ladefehler mit Schlüssel und Parametern aufbewahren und beim jeweiligen Aufruf formatieren. Test mit unterschiedlicher Start- und RPC-Sprache ergänzen.

## Hinweise

### H1 – Deutsche Texte in neu erzeugten Team-Inhalten

`src/index.ts:5625, 5642, 7753, 10354, 10486`

Auch bei englischer Oberfläche entstehen unter anderem `Team-Nachrichten`, `Nachrichten`, `Teilaufgabe`, `Aufgabe` und `Ergebnis`. Das betrifft teilweise unmittelbar sichtbare Inhalte im Team-Board (`gui/init.ts:2060–2064`).

Neue Überschriften lokalisieren. Bereits gespeicherte Inhalte unverändert lassen.

### H2 – Sprachkennung mit Unterstrich

`src/server-i18n.ts:17, 31–32`

`de_AT` wird als gültige Sprachkennung akzeptiert, aber wegen der Wortgrenze in `/^de\b/` als Englisch behandelt.

**Fix:** `/^de(?:[-_]|$)/i` verwenden und `de_AT` testen.

### H3 – Sprachkontext bei fehlender Locale und Hintergrundarbeit

`src/server-i18n.ts:24–32`
`src/shared-instance.ts:32–39, 118–124`

Parallele RPCs mit gültiger Locale sind durch `AsyncLocalStorage` sauber getrennt. Der globale Zustand ist für mehrfach geladene Module nachvollziehbar.

Zwei Randfälle bleiben:

- Aufrufe ohne gültige Locale erhalten keinen eigenen Sprachkontext. Ein paralleler Aufruf kann ihre Sprache während einer asynchronen Operation ändern.
- `assertLive()` läuft vor der RPC-Sprachbindung. Seine Fehlermeldung kann deshalb in der zuletzt verwendeten Sprache erscheinen.

Für Hintergrundarbeit sollte dokumentiert sein, dass die zuletzt bekannte Sprache pro Prozess gilt und aus einem RPC gestartete asynchrone Arbeit dessen Kontext erben kann.

### H4 – Tests für Fehlerkennungen noch unvollständig

`tests/server-i18n.test.ts:72–78, 105–136`

Der AST-Test erfasst nur bestimmte Methodenaufrufe auf `message`. Er beweist keine vollständige Unabhängigkeit von Meldungstexten.

Insbesondere `src/index.ts:859, 1003` sucht weiterhin einen Marker innerhalb von `repair.reason`. Die aktuellen Übersetzungen erhalten diesen Marker; langfristig wäre ein strukturiertes Feld robuster.

Direkte zweisprachige Regressionstests fehlen insbesondere für `backup-kept`, `lead-switch`, `journal-write` und die Reparaturpfade der beiden Team-Werkzeuge.

### H5 – Dokumentation beschreibt die Sprachabdeckung zu umfassend

`README.md:31`, `README.de.md:51`, `STATUS.md:27`, `PLAN.md:394–395`

Die dokumentierte Einschränkung für bereits gespeicherte Reparaturgründe ist richtig. Die verbleibenden Ladefehler und deutschen Team-Inhalte fehlen jedoch. Auch die bewusst zurückgestellten Automationsnamen sollten explizit aufgeführt werden.

Die Testgesamtzahl in `STATUS.md:32` stimmt.

## Prüfung der fünf Fehlerkennungen

| Kennung | Geprüfte Stellen in `src/index.ts` | Ergebnis |
|---|---|---|
| `backup-kept` | 5824, 5862 | Wurf und Abfrage passen zusammen. Meldungsproblem W189. |
| `lead-switch` | 7563, 7570 | Fehler bleibt vom regulären Session-Not-found-Pfad getrennt. |
| `journal-write` | 9327, 9329 | Korrekte Unterscheidung zwischen Journalfehler und fehlgeschlagener Bereinigung. |
| `foreign-chat` | 10573, 10619, 11043 und jeweilige Catches | Alle drei geprüften Eigentumsprüfungen sind abgedeckt. |
| `repair-open` | 1302, 5273–5376; Abfragen 10076, 10415, 10477 | Die fachlichen Reparatursperren sind erfasst. Keine eindeutig fehlende Wurfstelle festgestellt. |

**Prüfgrenze:** Das Review-Preset hat den vollständigen Zugriff auf die frühere Dateifassung und den inhaltlichen Git-Diff verweigert. Der öffentlich abrufbare Quelltext war nur gekürzt auswertbar. Ich konnte die aktuellen Wurf- und Fangstellen direkt prüfen, aber die exakte Gleichwertigkeit sämtlicher früherer Textvergleiche nicht abschließend bestätigen.

## GUI und Übersetzungen

- **Kein Server-Code im geprüften GUI-Importgraphen.** `src/permissions.ts:199–202` erhält die Übersetzungsfunktion über einen Parameter. `node:async_hooks` und der Serverkatalog gelangen dadurch nicht in die GUI.
- Die Weitergabe der Sprache über `gui/init.ts:193` ist korrekt.
- Die geprüften Übersetzungen zu Löschsperren, Eigentumsprüfungen und Reparaturfällen erhalten die wesentlichen Negationen und Handlungsfolgen. Die inhaltlichen Ausnahmen sind oben aufgeführt.
- Den echten Host-Smoke-Test und einen Desktop-Klicktest habe ich nicht ausgeführt.

## Merge-Urteil

**Noch keine Merge-Freigabe.**

W188–W190 sollten vor dem Merge behoben und durch Regressionstests abgesichert werden. Anschließend empfehle ich ein kurzes Nachreview einschließlich des vollständigen Vergleichs der früheren Textprüfungen.

Keine Dateien geändert, kein Commit, kein Push.
