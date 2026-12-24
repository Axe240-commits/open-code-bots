# Review 41 – Nachreview `feat/server-sprachen`

**Geprüfter Commit:** `a52d05c` vom 24.12.2026
**Basis:** `66c14e3` aus Review 40
**Arbeitsbaum:** sauber

## 1. Bewertung der bisherigen Findings

| Finding | Ergebnis |
|---|---|
| W190 – Gemischtsprachige Ladefehler | ✅ Behoben |
| W191 – Übersetzung unveränderlicher Nutzdaten | ✅ Behoben |
| H6 – Unbestätigte Automationslöschungen | ✅ Behoben |
| H7 – Lücken der Testabdeckung | ✅ Wesentlich behoben |

### W190 – Bestätigt behoben

`src/index.ts:9878–9928`, `src/server-i18n.ts:25–33`

Der gesamte initiale Ladevorgang läuft in einem festen Sprachkontext. Die vollständige Fehlermeldung einschließlich ihrer Details wird einmalig erzeugt und anschließend unverändert ausgegeben. Damit bleiben auch zusammengesetzte Fehlerlisten einsprachig.

Die beiden vorübergehenden Zustände „Daten werden noch geladen“ und „anderer OpenCode-Prozess“ werden korrekt in der jeweiligen Aufrufsprache formuliert.

Die bewusst gewählte Einschränkung für Ladefehler ist in beiden READMEs und in `STATUS.md` dokumentiert und fachlich vertretbar.

### W191 – Bestätigt behoben

`src/server-i18n.ts:30–34`, `tests/server-i18n.test.ts:166–176`

`keepTranslatable` und der Meldungs-Cache sind vollständig entfernt. Die Platzhalterersetzung erfolgt einmalig. IDs, Pfade und fremde Fehlertexte werden nicht mehr nachträglich als Übersetzungsschlüssel interpretiert.

Der Regressionstest mit der Agenten-ID `none` besteht für deutsche und englische Folgeaufrufe.

### H6 – Bestätigt behoben

`src/index.ts:9375, 9532, 10972, 10986, 11026`
`src/messages.de.ts:499–502`

Die beanstandeten Meldungen und Kommentare unterscheiden jetzt korrekt zwischen einer unbestätigten Entfernung und einer nachweislich weiterhin aktiven Automation. Beide Sprachfassungen stimmen inhaltlich überein.

### H7 – Wesentlich behoben

`tests/server-i18n.test.ts:32–69, 156–176, 291–316`

- Der Platzhaltertest prüft wieder gemeinsam verwendete Argumentobjekte und Spread-Ausdrücke.
- Der erfolgreiche Bereinigungspfad von `journal-write` wird ausdrücklich in beiden Sprachen getestet.
- Die unveränderte Wiedergabe einer ID und die einsprachige Ausgabe eines Ladefehlers sind abgedeckt.

Ein eigener Integrationstest mit mehreren gleichzeitigen Wiederherstellungskonflikten fehlt weiterhin. Durch den Wegfall der nachträglichen Übersetzung ist die ursprüngliche Fehlerursache beseitigt.

## 2. Neue Findings

### Kritisch

Keine.

### Warnungen

Keine.

### Hinweis H8 – Systemsprache bei erneuter Initialisierung

`src/server-i18n.ts:13–16, 25–27`
`src/index.ts:9928, 9930–9934`
`README.md:31`, `README.de.md:51`, `STATUS.md:27`

`withCallLocale(undefined, loadState)` übernimmt die zuletzt bekannte Prozesssprache. Beim ersten Start entspricht diese der über `Intl` ermittelten Systemsprache. Bei erneuter Initialisierung im selben Prozess kann bereits eine andere Sprache gesetzt sein. Eine spätere Übernahme des Datenverzeichnisses erfolgt außerdem im Sprachkontext des auslösenden RPCs.

Die Einsprachigkeit bleibt gewährleistet. Die Dokumentation könnte präziser von der „beim Laden geltenden Sprache, beim ersten Start der Systemsprache“ sprechen.

**Kein Merge-Blocker.**

## 3. Quality-Chain

`npm run check` eigenständig ausgeführt:

| Prüfung | Ergebnis |
|---|---|
| Oxlint | ✅ |
| TypeScript Server und Tests | ✅ |
| TypeScript GUI | ✅ |
| Vitest | ✅ 491/491 Tests |
| Testdateien | ✅ 39/39 |

Die Teststatistik in `STATUS.md:32` stimmt. Einen echten Host-Smoke-Test oder manuellen Desktop-Test habe ich nicht durchgeführt.

## Merge-Urteil

**✅ Merge-Freigabe erteilt für `feat/server-sprachen` bei Commit `a52d05c`.**

Die wichtigen Findings aus Review 39 und 40 sind behoben. Die verbleibenden Hinweise rechtfertigen keine weitere Sperre.

Der Branch kann nach erfolgreicher GitHub-CI und gemäß dem bestehenden PR-Verfahren gemergt werden.

Keine Dateien geändert, kein Commit, kein Push.
