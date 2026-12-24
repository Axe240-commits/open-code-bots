# Review 62 – Nachprüfung der Freigaben

**Stand:** `feat/approvals` · `6f33287` · Arbeitsbaum sauber.
**Quality-Chain:** `npm run check` eigenständig bestanden, **651/651 Tests**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🔴 K176 – Leere Zielpfade bleiben genehmigungsfähig**

`src/open-requests.ts:49–50, 99–113` · `gui/init.ts:1919`

Die Prüfung akzeptiert `resources: [""]`, weil sie lediglich Anzahl und Datentyp kontrolliert. Bei `external_directory` genügt anschließend beispielsweise ein `read`-Aufruf mit nichtleerem Eingabeobjekt.

Damit entsteht `reviewable: true`, obwohl die Oberfläche als angefordertes Ziel lediglich „–“ anzeigt. Auch der installierte Host-Vertrag erlaubt leere Strings.

**Fix:** Leere und ausschließlich aus Leerzeichen bestehende Zielangaben serverseitig ausschließen. Regressionstests für `[""]` und `["   "]` ergänzen. Der bisherige Test prüft nur `[]`.

Der Befund ergibt sich aus der Codeprüfung; eine zusätzliche ausführbare Gegenprobe war durch die Rechtebeschränkung gesperrt.

### Erfolgreich korrigiert

- **K176:** Ressourcen und Metadaten werden zusätzlich angezeigt; Dateimengen und Suchangaben werden abgeglichen.
- **W218/W220:** Ordner vorab bestimmt, mehrdeutige Treffer abgelehnt, Anfrage und Besitzer abschließend geprüft, Antwort über denselben aktiven Kontext.
- **H134:** Zeitgrenzen für Ordnersuche und Antwort vorhanden; unbestätigte Antworten werden ausdrücklich gemeldet.

### Folgepunkte

- **H137:** `src/open-requests.ts:220–223` ersetzt die konkrete Fehlermeldung bei mehreren zuständigen Ordnern durch eine allgemeine Prüfmeldung. Den Hinweis auf die Entscheidung im Chat durchreichen.
- **H130:** Ereignisbedingte Mehrfachabrufe weiterhin zusammenfassen.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `6f33287`: Nein. Ausschließlich die verbleibende K176-Lücke blockiert den Merge.**
