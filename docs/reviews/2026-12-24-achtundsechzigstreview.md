# Review 68 – Nachprüfung

**Stand:** `feat/notices` · `86ad476` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **664/664 Tests**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

Keine.

- **W223 behoben:** Nachgetragene Fehlerarten werden dem richtigen Abschnitt zwischen zwei Erfolgen zugeordnet. Die Regression aus Review 67 ist abgedeckt.
- **W227 behoben:** Eine leere Historienliste erhält bekannte Läufe und ungelesene Fehler. Bei Rückkehr entstehen keine Doppelmeldungen.

### Folgepunkte

- **H140:** `gui/init.ts:301–305` – Wird die Zentrale während einer unlesbaren Historie geöffnet, kann `seen()` weiterhin den Zähler quittieren, obwohl die Fehler gerade nicht angezeigt werden. Die Quittierung bei leerer, fehlerhafter Historie aussetzen.
- **H130:** Ereignisbedingte Mehrfachabrufe weiterhin zusammenfassen.

Keine weiteren Regressionen im geprüften Umfang festgestellt.

**Merge-Freigabe für `86ad476`: Ja.**
