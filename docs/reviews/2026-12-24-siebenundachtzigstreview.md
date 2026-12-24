# Review 87 – Nachprüfung der Fehlerzustände

**Stand:** `feat/error-states` · `d018f93` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **759/759 Tests in 45 Dateien**. Zufallstest und Host-Smoke-Tests laut Hauptagent grün.

### Merge-Blocker

Keine.

### Bestätigte Korrekturen

- **W241 geschlossen:** Timeout und Abbruch bereinigen Timer und Set-Eintrag unabhängig von der Host-Antwort.
- **W242 geschlossen:** Fehlgeschlagene und hängende Startereignisse werden ohne Wiederverbindung nachgeholt. Die Eigentumsprüfung bleibt erhalten.
- **H153 geschlossen:** Der Regressionstest prüft parallele Wartezeiten und wiederholte dauerhaft ausbleibende Antworten.

### Folgepunkte

**H154 – Auslöser nachgetragenen Laufs**
`src/run-history.ts:358–361, 517–518`

Beim Nachtragen geht die zuvor ermittelte Information über manuellen Start oder Chatnachricht verloren. Falls eindeutig zuordenbar, künftig übernehmen.

**H155 – Zeitmessung stabilisieren**
`tests/run-history.test.ts:453–458`

Die reale Zeitgrenze von 390 ms kann unter hoher Systemlast vereinzelt überschritten werden. Eine kontrollierte Testuhr wäre robuster.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `d018f93`: Ja.**
