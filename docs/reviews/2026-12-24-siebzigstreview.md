# Review 70 – Nachprüfung der Limits

**Stand:** `feat/limits` · `8a70212` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **689/689 Tests in 44 Dateien**. Host-Smoke-Test einschließlich Team laut Hauptagent grün.

### Merge-Blocker

**🔴 K177 – Fremder Verbrauch kann weiterhin andere Läufe stoppen**
`src/limits.ts:182–193, 446–468`

Bei bekannten Sessions übernimmt `handle()` Verbrauchsereignisse ungeprüft. Nach einem Besitzerwechsel belastet der Verbrauch weiterhin den bisherigen Besitzer. Erreicht dieser dadurch sein Tageslimit, werden seine übrigen aktiven Sessions unterbrochen. Der neue K177-Test prüft ausschließlich den Abbruch der gewechselten Session.

Außerdem verwendet `placeOf()` gespeicherte Elternbeziehungen auch bei der erneuten Abbruchprüfung.

**Fix:** Zuordnung vor der Belastung bestätigen, Elternkette vor dem Abbruch frisch prüfen. Besitzerwechsel mit zweiter aktiver Session testen.

**🟠 W228 – Laufverbrauch geht beim überholenden `sync()` verloren**
`src/limits.ts:374–384` · `tests/limits.test.ts:350–369`

Das Doppelzählen der Laufanzahl ist korrigiert. Der Verbrauch bleibt problematisch: Erkennt `sync()` bereits Lauf B, wird dessen bisheriger Verbrauch zunächst Lauf A zugeschlagen. Anschließend beginnt B mit einem zurückgesetzten Laufzähler.

Der Regressionstest prüft nur Tagesverbrauch und Laufanzahl. Ein bereits erreichtes Tokenlimit von B kann dadurch unbemerkt bleiben.

**Fix:** Verbrauch anhand der Laufgrenzen zuordnen und den tatsächlichen Abbruch von B testen.

**🟠 W230 – Fehlgeschlagene Löschung beendet die Überwachung vorzeitig**
`src/index.ts:1884–1899` · `src/limits.ts:473–493`

`observe()` setzt die Delegation bereits vor bestätigter Löschung auf `over` und entfernt ihren Eintrag. Scheitert die Löschung bei noch laufender Teilaufgabe, werden weitere Verbrauchsereignisse und spätere Beobachtungen ignoriert.

**Fix:** Endstand übernehmen, endgültig abschließen erst nach bestätigtem Laufende oder erfolgreicher Löschung.

**🟠 W232 – Erneutes Aktivieren eines Limits kann den laufenden Lauf unüberwacht lassen**
`src/limits.ts:216–225, 516–535`

Beim Entfernen aller Limits eines Bots verschwinden seine Session-Einträge, während `counted` erhalten bleibt. Wird während desselben Laufs wieder ein Limit aktiviert, verwirft `begin()` den bereits bekannten Beginn. Auch weitere Verbrauchsereignisse stellen die Überwachung nicht wieder her.

**Fix:** Deduplizierung der Laufanzahl und Wiederherstellung der aktiven Überwachung trennen.

### Bestätigte Korrekturen

- **K178:** Ladebarriere schützt vor vorzeitigem Überschreiben.
- **W229:** Laufende Hintergrund-Subagenten werden beim Abgleich gefunden.
- **W231:** Erneute Prüfung des Laufbeginns unmittelbar vor dem Abbruch umgesetzt. Das beschriebene Restfenster des Hosts bleibt.
- **H143:** Beide READMEs ergänzt.

### Folgepunkte

- **H141:** `src/limits.ts:236, 487` – Verbrauch beim Start und bei der Delegationsbereinigung verwendet weiterhin die Verarbeitungszeit. Tageswechsel für diese Pfade ergänzen.
- **H142:** `src/limits.ts:353–366, 539–544` – Die ersten Abfragen laufen parallel. Elternprüfungen erfolgen anschließend teilweise seriell; die Drei-Sekunden-Grenze beim Schließen betrifft Host-Antworten, nicht sämtliche ausstehenden Schreibvorgänge.
- **H144:** `src/limits.ts:110–127` – Das gemeinsame, bis zum Schließen unerledigte `gaveUp`-Promise sammelt durch wiederholtes `Promise.race()` dauerhaft Reaktionen an. Abmeldbare Abbruchsignale verwenden.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `8a70212`: Nein. K177, W228, W230 und W232 vor dem Merge beheben.**
