# Review 69 – Limits für Bots und Teams

**Stand:** `feat/limits` · `6bb9c58` · Basis `4d37fb8` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **680/680 Tests in 44 Dateien**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🔴 K177 – Fremde Sessions können unterbrochen werden**
`src/limits.ts:282–298, 302–317` · `src/index.ts:7279–7289`

Ein gespeicherter aktiver Eintrag wird bei `sync()` ohne erneute Prüfung seiner Zuordnung übernommen. Beim Abbruch genügt die Bestätigung des *aktuellen* Besitzers oder irgendeine `parentID`. Der ursprünglich belastete Bot beziehungsweise das Team wird nicht verglichen.

**Fix:** Vor Zählung und Abbruch den erwarteten Besitzer einschließlich vollständiger Elternkette bestätigen. Beschädigte Zuordnungen und Besitzerwechsel testen.

**🔴 K178 – Limits können während der Übernahme überschrieben werden**
`src/index.ts:10294–10306, 12662–12668, 7366–7371`

Bei der Übernahme eines Datenordners wird `ownedElsewhere` bereits vor `recordRuns()` zurückgesetzt. Ein paralleles `setLimits` kann während `reloadRuntime()` oder `runHistory.load()` mit leerem Zustand speichern. Der bisherige Dateiinhalt ist dann noch nicht für die Konfliktprüfung registriert.

**Fix:** Limit-RPCs bis zum abgeschlossenen Laden sperren. Regressionstest analog K164.

**🟠 W228 – `sync()` und nachlaufende Events können Läufe doppelt zählen**
`src/limits.ts:185–204, 282–295, 350–365`

`sync()` erkennt bereits Lauf B, während das Ende von A und der Start von B warten. Das verspätete Ende schließt B, dessen Start erhöht anschließend den Tageszähler erneut. Verbrauch kann ebenfalls dem falschen Lauf zugerechnet werden.

**Fix:** Start und Ende anhand der Laufzeitpunkte zuordnen. Den bestehenden W208-Test der Historie auf Limits übertragen.

**🟠 W229 – Laufgrenzen können bei Hintergrund-Subagenten vollständig ausfallen**
`src/limits.ts:196–204, 225–233, 266–298`

Wird ein Limit erstmals aktiviert, nachdem der Bot fertig ist und sein Subagent noch arbeitet, findet `sync()` diesen Subagenten nicht. Ein späteres Verbrauchsereignis kann ihn zuordnen, erzeugt aber keinen Laufzähler für seine inaktive Wurzelsession. `runReached()` bleibt dadurch wirkungslos.

**Fix:** Aktive Unter-Sessions beim Abgleich ermitteln und den gemeinsamen Laufzähler sicherstellen.

**🟠 W230 – Verbrauch kurzer Teamdelegationen kann fehlen**
`src/index.ts:1883–1886, 1907` · `src/limits.ts:188–192, 343–365`

Vor dem Löschen erhält ausschließlich die Historie den letzten Verbrauch. Bei verspäteten Events kann die Delegation bereits gelöscht oder ihre Zuordnung entfernt sein. Auch ein erster Abruf nach dem Laufende kann den Endverbrauch als Ausgangswert übernehmen.

**Fix:** Den bestätigten Endstand vor dem Löschen ebenfalls dem Limitzähler übergeben und mit Events deduplizieren.

**🟠 W231 – Ein verspäteter Abbruch kann den Folgelauf treffen**
`src/limits.ts:237–262, 333–338` · `src/index.ts:7279–7289`

Zwischen Limitentscheidung und `interrupt()` liegt ein asynchroner Host-Abruf. Endet A inzwischen und beginnt B, wird weiterhin dieselbe Session unterbrochen. Auch die Begründung ist ausschließlich an die Session-ID gebunden.

**Fix:** Laufbeginn und aktuellen Abbruchauftrag unmittelbar vor dem Interrupt erneut prüfen; Abbruchgründe laufbezogen speichern.

### Folgepunkte

- **H141:** `src/limits.ts:130–135, 267–299` – Tageswechsel anhand der Verarbeitungszeit kann verzögerte Ereignisse dem Folgetag zurechnen. Einen Test mit wartenden Events über Mitternacht ergänzen.
- **H142:** `src/limits.ts:104–110, 266–299, 407–410` – Serielle Host-Abfragen mit jeweils zehn Sekunden Wartezeit können Überwachung und Beenden erheblich verzögern. Die zugesagte Überschreitung um einen Modellschritt ist damit nicht garantiert.
- **H143:** `README.de.md:129–134`, `README.md:87–92` – Bereits bekannte Einschränkung bei allein gestoppten Hintergrund-Subagenten sowie die Event-Unterbrechung auch in den READMEs nennen.

**Bestätigt:** Standardmäßig deaktivierte Limits, grundlegende Eingabevalidierung, Cache-Ausschluss, reguläre Teamtrennung, Behandlung der getesteten unlesbaren Datei und H140 sind umgesetzt.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `6bb9c58`: Nein. K177–K178 und W228–W231 vor dem Merge beheben und erneut prüfen.**
