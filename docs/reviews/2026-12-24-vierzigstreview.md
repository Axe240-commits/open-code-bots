# Review 40 – Nachreview `feat/server-sprachen`

**Geprüfter Commit:** `66c14e3` vom 24.12.2026
**Basis:** `0fcf3e9` aus Review 39
**Arbeitsbaum:** sauber

`npm run check` eigenständig ausgeführt: **489/489 Tests in 39 Dateien bestanden**, Oxlint und beide TypeScript-Prüfungen grün.

## 1. Bewertung der bisherigen Findings

| Finding | Ergebnis | Begründung |
|---|---|---|
| W188 – Automation fälschlich aktiv | ✅ Behoben | Die drei beanstandeten Meldungen bezeichnen den Zustand jetzt ausdrücklich als unbestätigt (`src/index.ts:9387, 9573, 9607`). |
| W189 – Fehlende Skill-Sicherung | ✅ Behoben | Fehlende und erwartete Sicherung werden unterschieden (`src/index.ts:5824–5829, 5858`). Zweisprachige Regressionstests vorhanden. |
| W190 – Sprache von Ladefehlern | ⚠️ Teilweise behoben | Einfache und unmittelbar verschachtelte Meldungen funktionieren. Zusammengesetzte Fehlerlisten bleiben problematisch. |
| H1 – Deutsche Team-Inhalte | ✅ Behoben | Neue Überschriften, Delegationstitel und Rollenbezeichnungen verwenden `say()` (`src/index.ts:5625, 5642, 7759, 10361, 10493`). |
| H2 – `de_AT` | ✅ Behoben | Korrekte Spracherkennung und Regressionstest (`src/server-i18n.ts:32`, `tests/server-i18n.test.ts:86`). |
| H3 – Sprachkontext | ✅ Behoben | Auch Aufrufe ohne gültige Locale erhalten einen stabilen Kontext. Die Sprachbindung erfolgt vor `assertLive()` (`src/shared-instance.ts:121–124`). |
| H4 – Testabdeckung | ⚠️ Teilweise behoben | Wesentlich verbessert. Der erfolgreiche Bereinigungspfad von `journal-write` bleibt ohne direkten zweisprachigen Test. |
| H5 – Dokumentation | ✅ Weitgehend behoben | Sprachumfang, gespeicherte Inhalte, Automationsnamen und Testzahl sind ergänzt. Die Einschränkung aus W190 bleibt relevant. |

## 2. Offene und neue Findings

### Kritisch

Keine kritischen Findings.

### Warnung – W190 bleibt bei mehreren Ladefehlern offen

**Dateien:** `src/server-i18n.ts:40–48`, `src/index.ts:1986–2005, 4415, 4435, 4489, 4501, 9916`

`keepTranslatable()` rekonstruiert Übersetzungen anhand bereits formatierter Strings aus `recent`.

Bei mehreren Problemen einer Löschsicherung werden jedoch einzelne übersetzte Meldungen mit `join("; ")` zusammengefügt. Dieser zusammengesetzte String besitzt keinen eigenen Eintrag in `recent`.

Damit entsteht bei deutschem Start und englischem RPC beispielsweise weiterhin:

> The deletion backup for agent … could not be fully restored (…): Konflikt bei …; Weder Quelle noch Sicherung für … vorhanden

Der neue Test in `tests/server-i18n.test.ts:152–162` prüft ausschließlich einen einfachen Ladefehler.

**Fix:** Zusammengesetzte Fehler bis zur Ausgabe strukturiert erhalten und die einzelnen Bestandteile erst in der Zielsprache zusammenfügen. Als Regressionstest eignet sich die Konfliktkonstellation aus `tests/review8.test.ts:172–227`, erweitert um einen zweiten Konflikt und einen Sprachwechsel.

### Warnung – W191: `keepTranslatable()` kann Nutzdaten als Übersetzung interpretieren

**Dateien:** `src/server-i18n.ts:30–48`, `src/index.ts:138–139, 5931, 11172`

Die neue Map unterscheidet nicht zwischen übersetzbaren Meldungen und unveränderlichen Argumenten. Jeder String wird rekursiv auf eine frühere Übersetzung geprüft.

Ein konkretes Beispiel:

1. Eine englische Meldung registriert `say("none")` im Cache.
2. Ein späterer Ladefehler enthält die zulässige Agenten-ID `none`.
3. `keepTranslatable()` behandelt auch diese ID als übersetzbare Meldung.
4. Eine deutsche Ausgabe kann die ID als `keine` anzeigen.

Damit hängt die Ausgabe eines Ladefehlers von zuvor erzeugten, fachlich unabhängigen Meldungen ab. Gerade bei Reparaturdiagnosen müssen IDs und Pfade unverändert bleiben.

**Fix:** Übersetzbare Bestandteile ausdrücklich kennzeichnen und Schlüssel sowie Argumente strukturiert speichern. Rohdaten, IDs, Pfade und fremde Fehlermeldungen unverändert übernehmen.

Beide Warnungen lassen sich mit derselben strukturellen Korrektur lösen.

### Hinweis – H6: Meldungen über unbestätigte Löschungen vereinheitlichen

**Dateien:** `src/index.ts:7911–7915, 9531, 10982, 11022`, `src/messages.de.ts:445–448`

W188 ist an den ursprünglich beanstandeten Stellen behoben. Verwandte Pfade formulieren weiterhin „konnte nicht entfernt werden“, obwohl lediglich die nachträgliche Bestätigung fehlen kann.

Präziser wäre „Die Entfernung der Automation konnte nicht bestätigt werden“. Auch die Kommentare in `src/index.ts:9374, 10968` unterstellen weiterhin eine aktive Automation.

### Hinweis – H7: Neue Testabdeckung hat noch Lücken

**Dateien:** `tests/server-i18n.test.ts:47–50, 75–80, 210–275`

- Der Platzhaltertest überspringt nun gemeinsam verwendete Argumentobjekte und Spread-Ausdrücke. Für die aktuellen Sicherungsmeldungen bestehen Verhaltenstests; zukünftige Aufrufe könnten unbemerkt durch diese Ausnahme fallen.
- Der W188-Test lässt die Bestätigungsabfrage scheitern. Dadurch erreicht er die eigene `journal-write`-Wurfstelle in `src/index.ts:9333` nicht.
- Ein Test für mehrere zusammengesetzte Ladefehler und einer für die unveränderte Wiedergabe von IDs fehlen.

Die bekannten Markerprüfungen in `src/index.ts:859, 1003` bleiben unabhängig von der konkreten Sprache, solange die Marker als Platzhalter erhalten bleiben.

## 3. Abgleich der fünf Fehlerkennungen

Unter Einbeziehung des vom Hauptagenten gelieferten maschinellen Altvergleichs und meiner direkten Prüfung der aktuellen Stellen:

| Kennung | Ergebnis |
|---|---|
| `backup-kept` | ✅ Passende Wurf- und Fangstelle |
| `lead-switch` | ✅ Passende Wurf- und Fangstelle |
| `foreign-chat` | ✅ Alle drei relevanten Paare vorhanden |
| `journal-write` | ✅ Korrekte Unterscheidung vom Bereinigungsfehler |
| `repair-open` | ✅ Die genannten fachlichen Reparatursperren sind gekennzeichnet |

Eine Präzisierung: `assertNoOpenTeamLeadJournalForAgent()` wird aktuell ausschließlich beim Entfernen eines Agenten aufgerufen (`src/index.ts:11202`). Seine Kennung ist dort unschädlich; die drei Werkzeug-Catches erreichen diese Funktion gegenwärtig nicht.

**Keine fehlende oder verhaltensändernd überzählige Fehlerkennung festgestellt.** Den historischen Vergleich übernehme ich aus dem mitgelieferten Prüfergebnis des Hauptagenten.

## 4. Dokumentation und Architektur

- `README.md:31`, `README.de.md:51`, `STATUS.md:27` und `PLAN.md:394–395` berücksichtigen die bewusst verbleibenden deutschen Inhalte.
- Die Testgesamtzahl in `STATUS.md:32` stimmt.
- Die verschobene Sprachbindung in `shared-instance.ts` bleibt serverseitig. Kein neuer GUI-Import von Server-Code festgestellt.
- Die auf 200 Einträge begrenzte Map verhindert unbegrenztes Wachstum der Eintragszahl. Eine strukturierte Fehlerdarstellung würde diesen zusätzlichen Cache einschließlich der darin festgehaltenen Meldungsinhalte überflüssig machen.

## Merge-Urteil

**Noch keine Merge-Freigabe für `66c14e3`.**

W188 und W189 sind behoben. Die verbleibende Schwachstelle ist die Rekonstruktion übersetzbarer Ladefehler aus bereits formatierten Strings. W190 und W191 sollten gemeinsam korrigiert und mit den beschriebenen Regressionstests abgesichert werden.

Die übrigen Hinweise sind für sich genommen keine Merge-Blocker.

Keine Dateien geändert, kein Commit, kein Push.
