# Vierundvierzigstreview – Nachreview zu Review 43

**Stand:** 24.12.2026 · `feat/data-versions` · HEAD `93e1623` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **515/515 Tests in 40 Dateien**.

## 1. Ergebnisse der drei Findings

### K1 – Zeitfenster beim Ersetzen: ✅ Behoben

**`src/index.ts:4677–4687, 4709–4722, 5519–5528`**

- `beforeReplace` läuft nach dem vollständigen Schreiben der temporären Datei unmittelbar vor `rename()`.
- Die Migration vergleicht den Originalinhalt bytegenau.
- Reguläres Speichern verwendet ebenfalls die zusätzliche Konfliktprüfung.
- Bei einem Konflikt wird die temporäre Datei aufgeräumt. Der Fehlercode `changed-outside` bleibt erhalten.

Die Regressionstests in `tests/data-format.test.ts:150–164` decken Migration und reguläres Speichern ab.

Das technisch verbleibende Zeitfenster zwischen Vergleich und Ersetzen ist in `docs/DATA-FORMAT.md:18` korrekt dokumentiert.

### W1 – Zusatzfelder erstmalig wiederhergestellter Agenten: ✅ Behoben

**`src/index.ts:7071–7107`**

Die Wiederherstellung übernimmt unbekannte Felder aus `journal.createdRecord` vor der Persistierung in `unknownAgentFields`. Das ausgeschlossene Feld `memory` bleibt ausgeschlossen.

Der erweiterte Regressionstest in `tests/server.test.ts:1893–1929` bestätigt den Felderhalt nach Wiederherstellung und erneutem Speichern sowie den Erhalt der Session- und Automationszuordnung.

### W2 – Seiteneffekte bei der Lösch-Vorprüfung: ✅ Behoben

**`src/index.ts:4047–4103, 4465–4501`**

`buildRestoredTeams()` sammelt Zusatzfelder ausschließlich lokal in `nextFields`. Bei einem Konflikt wird der Vorschlag verworfen.

`persistRestoredTeams()` übernimmt Teams und Zusatzfelder gemeinsam und stellt bei einem Schreibfehler beide vorherigen Zustände wieder her. Bestehende Teams behalten ihre aktuellen Zusatzfelder.

Der Regressionstest in `tests/data-format.test.ts:222–250` bildet den beschriebenen Konflikt mit zwei Löschjournalen ab.

## 2. Neue Befunde

**Keine neuen kritischen Findings oder merge-blockierenden Warnungen.**

### Hinweis H1 – Extern gelöschte Dateien beim regulären Speichern

**`src/index.ts:4701–4717`, `docs/DATA-FORMAT.md:18`**

Eine bereits bestehende Ausnahme bleibt erhalten: Wird eine zuvor geladene Datei extern gelöscht, liefert `readForConflictCheck()` den Wert `null`. Die Bedingung `current !== null` überspringt anschließend den Konfliktschutz. Beim Speichern wird die Datei aus dem Arbeitsspeicher neu angelegt.

Die Migration behandelt das Verschwinden der Datei strenger.

**Empfehlung:** Diese Ausnahme dokumentieren oder auch das Verschwinden einer zuvor vorhandenen Datei als Konflikt behandeln und mit einem Regressionstest absichern.

### Hinweis H2 – Rollback der Zusatzfelder gezielt testen

**`src/index.ts:4089–4103`, `tests/data-format.test.ts:222–250`**

Der neue Test prüft die Ablehnung eines widersprüchlichen Journals. Der separate Fehlerpfad nach der Übernahme von `nextFields` bei scheiterndem `persistTeams()` ist im Code korrekt umgesetzt, aber durch diesen Test nicht unmittelbar abgesichert.

**Empfehlung:** Einen simulierten Schreibfehler mit anschließender Wiederherstellung ergänzen.

## 3. Dokumentation

- `docs/DATA-FORMAT.md:18`: Verbleibende technische Grenze des Konfliktschutzes beschrieben.
- `STATUS.md:32`: Teststatistik mit 515 Tests in 40 Dateien korrekt.
- `STATUS.md:265, 273` und `PLAN.md:269–277`: Fortschritt und noch offener Reparaturpfad für beschädigte Dateien stimmen überein.

## 4. Merge-Urteil

**✅ Merge-Freigabe für `93e1623` aus Reviewer-Sicht.**

Alle drei Findings aus Review 43 sind behoben. Die beiden Hinweise sind nicht blockierend. Die lokale Quality-Chain ist vollständig grün.

Die Freigabe gilt für den geprüften Commit unter den bestehenden Projektvorgaben für Secret-Scan, PR und grünen CI-Job `quality`.

Ausschließlich lesend geprüft, ohne Git-Diffs, Dateiänderungen, Commits oder Pushes.
