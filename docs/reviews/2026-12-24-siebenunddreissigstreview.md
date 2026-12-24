# Review 37 – OpenCode Bots

**Datum:** 24.12.2026 · **Branch:** `feat/ui-sprachen` · **Commit:** `ba2af72` · **Basis:** `main` (`f1bff4b`)

**Ergebnis:** Keine kritischen Funktionsfehler festgestellt. Eine sicherheitsrelevante Beschreibung sollte vor dem Merge korrigiert werden.

## 🟠 Warnungen

### W185 – „Autonomous“ verspricht zu weitreichenden Schutz

**Dateien:** `gui/init.ts:1904–1908`, `src/gui/helpers.ts:105–106`, `locales/en.json:221,245`, `locales/de.json:221,245`, `README.md:61–64`

Die Oberfläche verspricht, dass bei Secrets, destruktiven Befehlen und Außenwirkungen weiterhin nachgefragt wird.

Tatsächlich erlaubt `src/permissions.ts:254–306,356–360` grundsätzlich alle Aktionen und beschränkt ausgewählte Befehlsmuster. Der zusätzliche Shell-Hook greift ausschließlich bei `readonly` und `review` (`src/index.ts:10561–10563`).

Beispielsweise wird `cat .env` durch die autonomen Regeln nicht abgefangen. Die englische README erwähnt diese Einschränkung sogar ausdrücklich.

**Risiko:** Nutzer wählen das Preset im Vertrauen auf einen umfassenderen Schutz, als technisch gewährleistet ist.

**Fix:** Beide Sprachfassungen einschließlich der Preset-Beschreibung präzisieren: Schutz für Read/Grep und ausgewählte riskante Befehle; keine vollständige Absicherung beliebiger Shell-Befehle.

### W186 – Sprachwechsel lässt einzelne GUI-Texte zurück

**Datei:** `gui/init.ts:663,706,711,1204–1210,1307–1311,2129–2133`

Der Sprachwechsel aktualisiert Panel und Befehlspalette korrekt. Zwei Stellen behalten jedoch die bisherige Sprache:

- Der Titel des Skill-Dialogs wird einmalig bei der Registrierung übersetzt. Nach einem Sprachwechsel kann der Dialog einen deutschen Titel mit englischem Inhalt zeigen.
- Lokale Validierungsfehler werden bereits übersetzt in `state.error` gespeichert und beim erneuten Rendern unverändert ausgegeben.

**Fix:** Dialogregistrierung beim Sprachwechsel aktualisieren und lokale Validierungsfehler als Übersetzungsschlüssel speichern.

### W187 – Deinstallationsanleitung unvollständig

**Dateien:** `README.md:21–25,95–97`, `README.de.md:190`, `scripts/host-smoke.mjs:29–38`

Die Installation legt einen Symlink im Plugin-Verzeichnis an. Die Deinstallation beschreibt ausschließlich das Entfernen des Konfigurationseintrags.

Der Host-Smoke-Test verwendet bereits allein den Symlink zur Plugin-Erkennung. Damit kann das Plugin trotz entferntem Konfigurationseintrag weiterhin geladen werden.

**Fix:** Auch das Entfernen des Symlinks und einen Neustart dokumentieren. Datenordner ausdrücklich erhalten.

## 🟡 Hinweise

- **H1 – Deutscher Kopiename:** `gui/init.ts:880–884`, `src/index.ts:12135`: Auch bei englischer Oberfläche erhält ein duplizierter Agent dauerhaft den Namenszusatz `(Kopie)`. Das betrifft einen gespeicherten Namen und geht über die bewusst offenen Serverfehlermeldungen hinaus.
- **H2 – Sprachwechseltests:** `tests/gui-plugin.test.ts:365–369,1214–1227`: Der Test prüft Schaltfläche und Befehlspalette. Das simulierte `Memo` rendert grundsätzlich neu. Dialogtitel, Validierungsfehler, offene Entwürfe und tatsächliche Cache-Invalidierung bleiben ungeprüft.
- **H3 – Löschdialogtests:** `tests/gui-plugin.test.ts:1144–1177`: Bestätigung und Abbruch sind abgedeckt. Tests für die tatsächlichen Warntexte in beiden Sprachen, insbesondere bei Teamauflösung und Lead-Wechsel, fehlen.
- **H4 – Projektplan:** `STATUS.md:27` dokumentiert die Sprachumstellung, in `PLAN.md` fehlt der entsprechende Fortschrittseintrag.

## ✅ Positiv geprüft

| Bereich | Ergebnis |
|---|---|
| Agenten- und Teamlöschung | Warnungen und Folgen in beiden Sprachen sinngemäß korrekt |
| Rechteauswahl | Interne Preset-IDs und Effektwerte bleiben sprachunabhängig |
| Vorlagen | Alle 14 vorhanden; Rechte und Zeitpläne werden übernommen |
| Avatarnamen | Übersetzung über Katalogschlüssel, stabile Avatar-IDs |
| Sprach-Fallback | Englisch für weitere Sprachen entsprechend dem I18n-Vertrag |
| Laufzeitwechsel | Panel und Befehlspalette grundsätzlich korrekt aktualisiert |
| Bestehende Entwürfe | Kein erkennbares Überschreiben durch den Sprachwechsel |

## Prüfungen

- ✅ `npm run check`: Oxlint und beide TypeScript-Prüfungen erfolgreich.
- ✅ **462/462 Tests in 38 Dateien bestanden.**
- ✅ Arbeitsbaum sauber.
- ⚪ Manueller Desktop-Klicktest weiterhin offen.

Der vollständige Git-Patch gegen `main` war durch das Review-Preset gesperrt. Die Prüfung erfolgte anhand der Commit-Dateistatistik und der direkt gelesenen Dateien. Die bekannten deutschen Serverfehlermeldungen wurden nicht als Finding gewertet.

## Merge-Urteil

W185 sollte vor dem Merge behoben werden, weil die Beschreibung unmittelbar die Entscheidung über die Rechtevergabe beeinflusst. W186 und W187 empfehle ich im selben Korrekturcommit zu erledigen.

Die eigentliche Internationalisierung ist insgesamt schlüssig umgesetzt.

Ich habe keine Dateien verändert.

**Branch zum Merge freigegeben: Nein – bis zur Korrektur von W185.**
