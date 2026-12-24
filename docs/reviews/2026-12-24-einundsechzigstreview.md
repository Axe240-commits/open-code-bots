# Review 61 – Nachreview der Freigaben

**Stand:** `feat/approvals` · `b178f68` · Arbeitsbaum sauber.
**Quality-Chain:** `npm run check` bestanden, **649/649 Tests** in 43 Dateien. Den erweiterten Host-Smoke-Test habe ich gelesen, nicht selbst ausgeführt.

## Merge-Blocker

### 🔴 K176 – Tatsächliche Freigabeziele können weiterhin unsichtbar bleiben

`src/open-requests.ts:38–41, 70–82` · `src/gui/requests.ts:31–35`

Sobald `input` oder `files` vorhanden ist, zeigt die GUI die vom Host angeforderten `resources` nicht mehr an.

- Bei `external_directory` genügt praktisch jeder Werkzeugaufruf außer `execute`. Der tatsächlich angeforderte externe Ordner kann von der Eingabe abweichen.
- Bei `edit` werden nur die vorhandenen Patcheinträge geprüft. Ob sämtliche angeforderten Dateien darin enthalten sind, bleibt ungeprüft.
- Bei `grep` genügt bereits ein leeres Eingabeobjekt. Die sicherheitsrelevanten Host-Metadaten werden weiterhin nicht abgeglichen.

Auch bei solchen widersprüchlichen Angaben ist `reviewable: true` möglich. Der Token schützt dann einen unvollständig dargestellten Umfang.

**Fix:** Host-Ressourcen zusätzlich anzeigen und die Vollständigkeit aktionsbezogen überprüfen. Bei fehlender oder widersprüchlicher Zuordnung direkte Zustimmung verweigern. Regressionstests für alle drei Fälle ergänzen.

### 🟠 W218/W220 – Letzte Ordnersuche erfolgt nach der Sicherheitsprüfung

`src/open-requests.ts:196–205` · `src/shared-instance.ts:98–112`

Token und Eigentümer werden erneut geprüft. Danach beginnt jedoch eine weitere asynchrone Suche über sämtliche Ordner, die nur Session-ID und Freigabe-ID vergleicht.

Ändern sich zwischenzeitlich Besitzer oder Freigabeinhalt, erfolgt keine erneute inhaltliche Prüfung. Bei gleichlautenden IDs verwendet die Auflistung außerdem den letzten Treffer (`Map.set`), die Antwort dagegen den ersten aktiven Treffer (`find`).

Die Wiederverwendung einer Freigabe-ID am echten Host ist weiterhin nicht nachgewiesen. Die Lücke zwischen Prüfung und Antwort besteht im Code.

**Fix:** Zuständigen Ordner vor der abschließenden Prüfung bestimmen, widersprüchliche Treffer ablehnen und die geprüfte Anfrage unmittelbar über genau diesen Kontext beantworten.

## Folgepunkte

- **H134 – Zeitgrenze unvollständig:** `src/shared-instance.ts:104–112`, `src/open-requests.ts:205`. Die abschließende Ordnersuche und die Antwort besitzen keine Zeitgrenze. Ein hängender Abruf kann weiterhin die gesamte Oberfläche über `busyId` blockieren. Insbesondere die Ordnersuche begrenzen; bei einer bereits abgesendeten Antwort einen unklaren Ausgang ausdrücklich melden.
- **H130:** Ereignisbedingte Mehrfachabrufe weiterhin zusammenfassen.

## Ergebnis der bisherigen Korrekturen

| Befund | Ergebnis |
|---|---|
| K173 – fehlender Shell-Befehl | Behoben |
| K174/K175 – Suchumfang und Patches | Ursprüngliche Fälle behoben, Restlücke K176 |
| W218/W220 – Inhaltsbindung und Eigentum | Teilweise behoben |
| W219 – Ordner und dauerhafte Regeln | Behoben |
| W221/W222 – geschlossene Ordner und Pagination | Behoben |
| H133/H135/H136 | Behoben |

Die Vollständigkeitszusage beider READMEs ist wegen K176 noch zu weitgehend.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `b178f68`: Nein. K176 und die Restlücke aus W218/W220 vor dem Merge beheben.**
