# Vierunddreißigstreview – OpenCode Bots

**Datum:** 24.12.2026 · **Stand:** `main`, 0 Commits, 124 gestagte Dateien

**Ergebnis: Vier neue kritische Findings verhindern die Bootstrap-Freigabe.** Außerdem bleibt K156 bei vorübergehend unvollständigen, aber erfolgreich beantworteten Host-Listen offen.

## 🔴 Kritisch

### K159 – Gleichzeitige Schreibvorgänge können Daten überschreiben

**Datei:** `src/index.ts:4614–4623, 4643–4652, 5398–5399, 5900–5901`

**Ablauf:** Zwei OpenCode-Prozesse laden denselben Datenstand. Beide lesen vor dem Schreiben dieselbe unveränderte Datei und bestehen die Konfliktprüfung. Anschließend schreiben beide ihre temporären Dateien und führen `rename` aus. Der zuletzt schreibende Prozess überschreibt die Änderung des anderen. Beide können Erfolg melden.

Zusätzlich werden beim Laden die JSON-Daten und der Vergleichsstand separat gelesen. Eine Änderung dazwischen kann einen veralteten Laufzeitstand mit einem bereits aktualisierten Vergleichsstand verbinden.

**Fix:** Prozessübergreifende Schreibsperre mit erneuter Versionsprüfung innerhalb der Sperre. JSON-Daten und Vergleichsstand aus demselben Lesevorgang gewinnen.

`tests/review34.test.ts:322–331` prüft ausschließlich eine bereits abgeschlossene externe Änderung.

### K160 – Veralteter Prozess kann einen weiterhin benötigten Teamchat löschen

**Datei:** `src/index.ts:11184–11191, 11632–11657, 11922–11935`

**Ablauf:**

1. Zwei Prozesse kennen ein Team mit Mitglied A.
2. Prozess 1 ergänzt Mitglied B und speichert erfolgreich.
3. Prozess 2 löscht A anhand seines veralteten Datenstands.
4. Er betrachtet das Team als leer und entfernt dessen Chat.
5. Erst beim anschließenden `persistTeams()` wird der Dateikonflikt erkannt.

Das Team mit B bleibt gespeichert, sein Chat wurde bereits gelöscht. Die Wiederherstellung lokaler Dateien bringt den Chatverlauf nicht zurück.

**Fix:** Beide Datenbestände vor destruktiven Host-Operationen innerhalb einer prozessübergreifenden Transaktionssperre prüfen. Bei Abweichung vor dem ersten externen Eingriff abbrechen.

### K161 – Agentenlöschung kann eine unsichtbare Automation zurücklassen

**Datei:** `src/index.ts:7317–7331, 11158–11182, 11525–11539, 12044–12051`

**Ablauf:** Der Agent besitzt Automation A in einem Ordner mit deaktivierten Automationen. Die Gesamtliste lässt A aus, die Ordnerabfrage schlägt fehl. `queryAutomation()` meldet trotzdem `missing`.

Die Vorprüfung setzt `automationPreconfirmed` nicht. Bei der späteren Löschprüfung wird der Schritt ohne tatsächlichen Delete-Aufruf als `confirmed` gespeichert. Agent und Journal können anschließend entfernt werden.

Die Automation verliert ihre Zuordnung und kann nach erneuter Aktivierung des Ordners weiterhin vorhanden sein.

**Fix:** Den K157-Schutz auch auf `remove` anwenden. Eine bekannte Automations-ID darf bei ungeklärter Abwesenheit keinen bestätigten Löschschritt ohne belastbaren Entfernungsnachweis erhalten.

### K162 – Fehlgeschlagene Hook-Registrierung kann den Grep-Schutz aussetzen

**Datei:** `src/shared-instance.ts:50–56, 69–71, 129–138`; `src/index.ts:10467–10482, 10500–10508`; `src/permissions.ts:59–63`

**Ablauf:** Zwei Ordner starten gleichzeitig. Beide erhalten die Agentenregistrierung. Die Registrierung von `tool.hook("execute.after")` schlägt für einen Ordner fehl und gelingt für den anderen.

`register()` wirft nur dann einen Fehler, wenn sämtliche Registrierungen fehlschlagen. Der betroffene Ordner kann daher mit unvollständigem Schutz weiterlaufen.

Eine allgemeine Grep-Suche ist durch die Basiseinstellungen erlaubt. Ohne Ergebnisfilter können Treffer aus geschützten Dateien ungefiltert zurückgegeben werden.

**Fix:** Sicherheitsrelevante Registrierungen je Ordner vollständig bestätigen. Bei einem Fehler den betroffenen Ordner für geschützte Agenten sperren oder Grep vorsorglich verweigern. Parallelen Start mit gezielt fehlgeschlagenem Ergebnis-Hook testen.

### K156 – Restfall bei zwei unvollständigen Listen

**Datei:** `src/index.ts:6544–6553, 6707–6741, 6963–6967, 7350–7357`

Der konkret beschriebene Fall eines deaktivierten oder fehlenden Ordners ist korrigiert.

Ein Absturz nach erfolgreicher Anlage von B und vor Speicherung ihrer ID bleibt jedoch problematisch, wenn Gesamt- und Ordnerliste vorübergehend beide erfolgreich, aber ohne B zurückgegeben werden. `creationLeftNothingBehind()` akzeptiert diesen Zustand als Abwesenheitsnachweis. Die Recovery kann erneut anlegen oder das Journal eines neuen Agenten schließen.

`tests/harness.ts:498–503` kann diesen Zustand über `hiddenAutomations` darstellen. Der K156-Test verwendet ausschließlich `disabledDirectories`.

**Fix:** Bei ungeklärtem Create-Ausgang den Marker erhalten, bis eine belastbare Entscheidung möglich ist. Den fehlenden Test mit tatsächlich vorhandener, aus beiden Listen ausgeblendeter B ergänzen.

**Einordnung:** Dieser Restfall hängt von der zugelassenen Annahme vorübergehend unvollständiger Listen ab. Für das konkret beschriebene Verhalten deaktivierter Ordner ist die Korrektur wirksam.

## 🟠 Warnungen

| ID | Befund und Fix |
|---|---|
| **W178** | `src/index.ts:10461–10482, 10500–10507`: Der Suchschlüssel wird bereits bei der Berechtigungsprüfung hinterlegt, auch bei `deny`. Eine tatsächliche Zustimmung wird nicht nachgewiesen. Abgebrochene Anfragen hinterlassen wiederverwendbare Einträge. Freigabe an den konkreten Tool-Aufruf binden und bei Ablehnung oder Abbruch entfernen. |
| **W179** | `src/index.ts:5980–5994, 9151–9165`: Das Verschieben erfolgt vor Speicherung des neuen Session-Verzeichnisses. Ein Absturz dazwischen lässt die Recovery einen unbekannten Ordner feststellen und offen bleiben. Zielverzeichnis vor dem Move journalisieren. |
| **W181** | `src/shared-instance.ts:43–48, 124–142`: Beim Schließen eines Ordners können laufende Aufrufe auf einen anderen Kontext zurückfallen. Beim letzten `leave()` wird der gemeinsame Kern unmittelbar aus der Registry entfernt, obwohl noch Operationen laufen können. Laufende Aufrufe bis zum Abschluss an ihren Ursprung binden und den Kern erst anschließend freigeben. |
| **W182** | `src/shared-instance.ts:131–142`: Scheitert der erste Kernstart, können bereits beigetretene Instanzen mit unvollständigen Registrierungen zurückbleiben. Gemeinsamen Startzustand und Fehlerweitergabe an alle betroffenen Instanzen vorsehen. |

## Bestätigte Korrekturen

| Punkt | Ergebnis |
|---|---|
| K156 – deaktivierter oder fehlender Ordner | ✅ |
| K157 – Save und `newChat` mit unsichtbarer A | ✅ Für die getesteten Abläufe |
| K158 – Wiederherstellung mit archivierter Ausgangssession | ✅ |
| W178 – Filterung ohne passenden Suchschlüssel | ✅ Teilkorrektur |
| W179 – Rücknahme nach journalisiertem Ordnerwechsel | ✅ Teilkorrektur |
| W180 – `lstat`-Fehler als unbekannter Zustand | ✅ |
| Gemeinsamer Datenstand bei regulärem Ordnerwechsel | ✅ |
| Deklarierter RPC-Fehler `failed` und `callContext.error` | ✅ |
| Angepasster K127-Test | ✅ Plausible Anpassung der Listenfolge |
| Host-Smoke-Konflikttest | ✅ Erwartet jetzt die konkrete Fehlermeldung |

## Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | ✅ 446/446 Tests, 37 Dateien |
| Oxlint und beide TypeScript-Prüfungen | ✅ |
| `npm run check:whitespace` | ✅ 124 Dateien |
| Ungestagte Änderungen | Keine |
| Host-Smoke-Test | ✅ 11/11 laut Auftraggeber |
| Audit ab Schweregrad hoch | ✅ Laut Auftraggeber |
| Beide Gitleaks-Scans | ✅ Laut Auftraggeber |
| Manueller Desktop-Klicktest | Offen |

Die neuen kritischen Abläufe wurden statisch nachvollzogen. Der tatsächliche parallele Prozessbetrieb und die fehlgeschlagene Hook-Registrierung wurden nicht experimentell reproduziert.

Die bekannten Folgearbeiten W168–W171, W173 und W174 habe ich entsprechend dem begrenzten Auftrag nicht als zusätzliche Freigabeblocker bewertet.

**Entscheidend sind K159–K162:** Sie betreffen mögliche Datenverluste, den Verlust einer Automationszuordnung und den Schutz vertraulicher Dateien. Dafür sind keine mehrfachen unabhängigen Fehler erforderlich.

Ich habe keine Projektdateien verändert, keinen Commit erstellt und nichts gepusht.

**Bootstrap-Commit freigegeben: Nein**
