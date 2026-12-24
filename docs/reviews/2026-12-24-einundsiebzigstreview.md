# Review 71 – Nachprüfung der Limits

**Stand:** `feat/limits` · `86c86ad` · drei Commits seit `8a70212` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **696/696 Tests in 44 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

**🔴 K177 – Gewechselte Elternbeziehung kann weiterhin fremden Verbrauch belasten**
`src/limits.ts:193–216, 508–514` · `tests/limits.test.ts:351–362`

`isStill()` verwendet weiterhin die zwischengespeicherte Elternbeziehung, selbst wenn die aktuelle Host-Antwort eine andere `parentID` enthält. Erst `stop()` prüft die Kette frisch.

Der neue Test beendet vorher den ursprünglichen Bot. Bleibt dieser aktiv, kann der fremde Verbrauch seinen Abbruch auslösen.

**Fix:** Elternbeziehung bereits vor der Buchung frisch bestätigen. Test mit weiterhin aktivem Bot und Prüfung des Verbrauchszählers ergänzen.

**🟠 W228 – Verbrauch eines bereits laufenden Folgelaufs kann weiterhin verloren gehen**
`src/limits.ts:426–434`

Ist Lauf A bereits als beendet gespeichert und findet `sync()` nach einer Verbindungsunterbrechung Lauf B laufend vor, überschreibt Zeile 428 den bisherigen Gesamtstand vor `begin()`.

Beispiel: A endet bei 100 Tokens, B steht beim Wiederverbinden bei insgesamt 250. Die bisherigen 150 Tokens von B fehlen anschließend sowohl im Tages- als auch im Laufzähler.

**Fix:** Bei bereits laufendem Nachfolger den bekannten Ausgangsstand erhalten. Diesen Fall zusätzlich zur getesteten Überholung eines noch aktiven Laufs prüfen.

**🟠 W233 – Ausstehende Verbrauchskorrektur deaktiviert Laufgrenzen auch für Teilaufgaben**
`src/limits.ts:272–285, 314–322, 419–434`

Solange `chat.base` gesetzt ist, ignoriert `runReached()` sämtliche Laufgrenzen dieses Chats. Verbrauchsereignisse eines Mitglieds oder Subagenten lösen die ausstehende Korrektur des Hauptlaufs nicht auf.

Wartet der Lead auf ein Mitglied, kann dieses trotz überschrittenem Limit weiterarbeiten. Laut `docs/OPENCODE-API.md:104` kommt der nächste Verbrauchsstand des Leads erst nach Abschluss des Werkzeugs.

**Fix:** Sicher zuordenbaren Verbrauch der Teilaufgaben unabhängig von der ausstehenden Korrektur prüfen.

### Bestätigte Korrekturen

- **W230:** Fehlgeschlagene Löschung beendet die Überwachung nicht mehr vorzeitig. Der zusätzliche Regressionstest zur frühen Bereinigung ist sinnvoll.
- **W232:** Erneutes Aktivieren während desselben Laufs funktioniert im geprüften Ablauf.
- **H141, H142, H144:** Zeitpunkte bei Start und Bereinigung, parallele Elternprüfung und abmeldbare Abbruchbehandlung umgesetzt.
- Der Team-Smoke-Test vergleicht den Verbrauch jetzt mit der Historie.

### Folgepunkt

**H145:** `src/limits.ts:589–601` – Beim fehlgeschlagenen Entfernen eines Limits werden die vier Zustands-Maps zurückgesetzt, bereits gelöschte `counted`-Einträge jedoch nicht. Diese ebenfalls zurückrollen oder erst nach erfolgreichem Speichern entfernen.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `86c86ad`: Nein. K177, W228 und W233 vor dem Merge beheben.**
