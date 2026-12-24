# Zweiundvierzigstreview – `feat/data-versions`

**Stand:** 24.12.2026 · HEAD `4e190b2` · Basis `9139003` (`main`) · zwei Commits · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **503/503 Tests in 40 Dateien**.

## Kritisch

### K1 – Migration kann zwischenzeitlich geänderte Bestandsdaten überschreiben

**`src/index.ts:5426–5427, 5446–5459`**

Die Migration liest die Originaldateien ein, sichert diese Kopien und ersetzt anschließend die Dateien ohne erneuten Inhaltsvergleich.

**Ablauf:**

1. Das Plugin liest `agents.json` in Version 0.
2. Während der Sicherung ersetzt ein externer Editor die Datei durch einen aktualisierten Bestand oder Version 2.
3. `writeFileAtomic()` ersetzt diesen Bestand durch die Migration der ursprünglich gelesenen Version 0.
4. Auch die Sicherung enthält ausschließlich den alten Stand.

Die zwischenzeitliche Änderung geht vollständig verloren. Der bestehende Konfliktschutz aus `writeOwnedFile()` (`4665–4673`) wird umgangen.

**Fix:** Vor dem Ersetzen den aktuellen Dateiinhalt bytegenau mit dem eingelesenen Original vergleichen. Bei Abweichung oder verschwundener Datei abbrechen. Regressionstest mit Änderung während der Sicherung ergänzen.

### K2 – Unbekannte Teamfelder gehen bei unterbrochener Agentenlöschung verloren

**`src/index.ts:5543, 11379–11380, 11408–11410, 12056–12057, 2349–2363, 4047, 4450–4454`**

Unbekannte Teamfelder liegen ausschließlich in `unknownTeamFields`. Das Löschjournal enthält nur den normalisierten Teamdatensatz.

**Ablauf:**

1. Ein Team mit `futureField` hat genau einen Agenten.
2. Dieser Agent wird gelöscht. Das Journal enthält das Team ohne `futureField`.
3. `persistTeams()` entfernt das Team erfolgreich aus `teams.json`.
4. Der Prozess stürzt vor `persist()` für `agents.json` ab.
5. Beim Neustart ist der Agent noch vorhanden. Die Recovery stellt das Team aus dem Journal wieder her.
6. Weder die neu geladene Map noch der Journal-Snapshot enthalten `futureField`.

Das Feld ist dauerhaft verloren. `docs/DATA-FORMAT.md:23–24` verspricht dessen Erhalt und nennt lediglich wiederhergestellte Bots als Ausnahme.

**Fix:** Unbekannte Teamfelder im Löschjournal separat mitführen, beim Einlesen erhalten und bei der Wiederherstellung fehlender Teams wieder zuordnen. Bestehende Teamfelder dürfen dabei nicht durch ältere Snapshot-Werte ersetzt werden.

## Warnungen

### W1 – Beschädigte Dateien verhindern die Migration der jeweils anderen Datei nicht

**`src/index.ts:5425–5440, 5457–5463, 9961–9970`**

Bei fehlerhaftem JSON, Lesefehlern oder gescheiterter Strukturvalidierung wird mit `continue` fortgefahren. Ist beispielsweise `agents.json` ein gültiger Altbestand und `teams.json` beschädigt, wird die Agentendatei trotzdem umgestellt. Erst danach scheitert der Start.

Außerdem kann ein vorübergehender Lesefehler dazu führen, dass ein später erfolgreich geladener Altbestand ohne vorherige Migrationssicherung gespeichert wird.

**Fix:** Nur `ENOENT` als fehlende Datei akzeptieren. Beide vorhandenen Dateien vollständig prüfen, bevor Sicherungen oder Umstellungen beginnen. Migrationsfehler ausdrücklich melden.

### W2 – Alte Zusatzfelder können an neue Datensätze gelangen

**`src/index.ts:1197–1198, 4684, 4705, 9029, 12049–12057, 12495, 12864–12866`**

Nach erfolgreicher Löschung bleiben die Einträge in `unknownAgentFields` und `unknownTeamFields` bis zum nächsten Laden bestehen. Bei Wiederverwendung einer ID erhält ein neuer Datensatz die Zusatzfelder seines Vorgängers.

Die zufälligen ID-Suffixe machen diesen Ablauf unwahrscheinlich; eine Kollisionsprüfung fehlt.

**Fix:** Maps nach endgültig erfolgreicher Löschung bereinigen und neue IDs auf Kollisionen prüfen. Rollbacks müssen die bisherigen Einträge behalten.

### W3 – Unbekannte Felder können die Routine-Recovery blockieren

**`src/index.ts:5021–5030, 6004–6005, 6137, 6211–6214`**

Ein Routinejournal eines neueren, formatkompatiblen Plugin-Stands kann ein zusätzliches Feld in `finalState.record` enthalten. Beim Laden wird dieser Snapshot vollständig übernommen. Der aktuelle Agent enthält dasselbe Feld ausschließlich in der separaten Map.

Der direkte `canonicalJson`-Vergleich scheitert deshalb trotz übereinstimmender bekannter Daten. Das Journal bleibt unter Umständen dauerhaft offen.

**Fix:** Zusatzfelder beim Vergleich auf beiden Seiten konsistent behandeln und den Fall mit einem vollständigen, kompatiblen Journal testen.

## Hinweise

- **`tests/data-format.test.ts:94–108`:** Der Beschädigungstest kombiniert zwei defekte Dateien. Dadurch bleibt W1 unentdeckt. Tests für eine einzelne beschädigte Datei neben gültigem Altbestand, Abbruch nach der ersten Umstellung, offene Journale und ID-Wiederverwendung fehlen.
- **`STATUS.md:32, 273`:** Teststatistik auf 503 Tests in 40 Dateien aktualisieren. Goal 1 ist bereits begonnen.
- **`docs/OPENCODE-API.md:51–54, 76`:** Die Addition des Delegationsverbrauchs sollte ausdrücklich unter dem Vorbehalt stehen, dass die übergeordnete Session diesen Verbrauch nicht bereits enthält. Andernfalls droht eine Doppelzählung in Goal 2.

## Positiv geprüft

- Neuere und explizit ungültige Versionen sperren bei unverändertem Dateibestand beide Dateien vor der Migration.
- Sämtliche vorgesehenen Sicherungen werden vor der ersten Umstellung geschrieben und bytegenau kontrolliert.
- Ein Prozessabbruch zwischen den beiden atomaren Umstellungen ist grundsätzlich durch erneute Migration der verbliebenen Altdatei auffangbar.
- Reguläres Speichern erhält unbekannte Felder. Bekannte optionale Felder und das ausgeschlossene `memory` werden korrekt behandelt.
- Der Rohdatenpfad für offene Lead-Journale bleibt erhalten.
- Die wesentlichen API-Aussagen stimmen mit dem installierten Adapter und den lokalen Schemas von OpenCode 2.6.7 überein. Die dokumentierten Live-Abfragen habe ich nicht wiederholt.

## Merge-Urteil

**Keine Merge-Freigabe.**

Zwei kritische Befunde betreffen unmittelbar den Bestandsschutz. K1 und K2 sowie die drei Warnungen sollten vor dem Merge behoben und durch Regressionstests abgesichert werden. Anschließend erneutes Review.

Die Prüfung erfolgte direkt anhand der Dateien, ohne Git-Diffs und ohne Änderungen am Repository.
