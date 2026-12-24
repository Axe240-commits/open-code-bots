# Review 38 – OpenCode Bots (Nachreview)

**Datum:** 24.12.2026 · **Branch:** `feat/ui-sprachen` · **Commit:** `72c5ee6` · **Vorstand:** `ba2af72`

**Ergebnis: Alle drei Warnungen aus Review 37 sind behoben. Keine neuen kritischen oder mergeblockierenden Findings.**

## Überprüfung der bisherigen Findings

| Finding | Ergebnis | Prüfung |
|---|---|---|
| **W185** – Schutzversprechen | ✅ Behoben | `gui/init.ts:1908–1910`, `src/gui/helpers.ts:105–106`, `locales/{en,de}.json:221,246`, `README.md:61–64`, `README.de.md:91` – Grenzen der Shell-Regeln werden ausdrücklich und zutreffend beschrieben. |
| **W186** – Sprachwechsel | ✅ Behoben | `gui/init.ts:663,706–711,1205–1234,1310–1314,2132–2137` – Validierungsfehler werden beim Rendern übersetzt, der Skill-Dialog wird neu registriert. |
| **W187** – Deinstallation | ✅ Behoben | `README.md:95–103`, `README.de.md:190` – Konfigurationseintrag, Symlink, Neustart und Datenerhalt sind beschrieben. |
| **H1** – Kopiename | ✅ Behoben | `gui/init.ts:882`, `src/index.ts:12127–12140` – Sprachabhängiger Kopiename mit abwärtskompatiblem Fallback. |
| **H2** – Sprachwechseltests | 🟡 Teilweise behoben | `tests/gui-plugin.test.ts:1214–1244` – Dialogtitel und sichtbare Validierungsfehler getestet. Cache-Invalidierung und Erhalt eigener Eingaben bleiben ungeprüft. |
| **H3** – Löschdialogtests | 🟡 Weitgehend behoben | `tests/gui-plugin.test.ts:1246–1271` – Lead-Wechsel, Teamauflösung und Unwiderruflichkeit in beiden Sprachen geprüft. Der eigenständige Team-Löschdialog wird weiterhin nur funktional getestet. |
| **H4** – Projektplan | ✅ Behoben | `PLAN.md:391–394`, `STATUS.md:27,260` – Umsetzung und verbleibende Übersetzungsarbeit dokumentiert. |

## Neue Findings

### 🟡 H5 – Fehlerbanner übersetzt auch fremde Fehlermeldungen

**Datei:** `gui/init.ts:1309–1314`

`errorBanner()` übergibt sämtliche Fehlermeldungen an `t(message)`, einschließlich unveränderter Server- und Hostmeldungen.

Bei einer Übereinstimmung mit einem Katalogschlüssel kann dadurch eine fremde Meldung unbeabsichtigt übersetzt werden. Enthaltene `{{…}}`-Platzhalter können außerdem verloren gehen.

**Empfehlung:** Lokale Validierungsschlüssel und bereits formulierte Fehlermeldungen getrennt behandeln.

### 🟡 H6 – Teststatistik und Erledigt-Markierung

**Datei:** `STATUS.md:32,260`

- `tests/server.test.ts` enthält inzwischen 73 statt der angegebenen 72 Tests.
- H2 und H3 sind als vollständig behoben vermerkt, obwohl einzelne Testlücken verbleiben.

**Empfehlung:** Statistik und Erledigt-Markierungen präzisieren.

## Regressionstests

Positiv hervorzuheben:

- `tests/server.test.ts:2750–2763` prüft übersetzte Kopienamen, den bisherigen Fallback und unterschiedliche Agenten-IDs.
- `tests/locales.test.ts:25–28` berücksichtigt jetzt auch gespeicherte Validierungsschlüssel bei der Katalogprüfung.
- Die Änderungen am Duplizieren erhalten die bisherige Behandlung von Memory, Routinen und neuen Agenten-IDs.
- Die tatsächlichen Berechtigungsregeln wurden durch die Textkorrekturen nicht verändert.

## Lokale Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | ✅ Erfolgreich |
| Oxlint | ✅ |
| TypeScript Server und GUI | ✅ |
| Vitest | ✅ 466/466 Tests in 38 Dateien |
| Arbeitsbaum und Staging-Bereich | ✅ Sauber |
| Manueller Desktop-Klicktest | Offen |
| Gitleaks und GitHub-CI | In diesem Nachreview nicht ausgeführt |

## Merge-Urteil

Der bisherige Freigabeblocker W185 ist vollständig ausgeräumt. Die verbleibenden Hinweise betreffen Testabdeckung, Dokumentationsgenauigkeit und eine geringfügige Robustheitsverbesserung.

Der Branch kann aus Sicht des Code-Reviews nach erfolgreicher regulärer CI gemergt werden.

Ich habe keine Dateien verändert, keinen Commit erstellt und nichts gepusht.

**Branch zum Merge freigegeben: Ja.**
