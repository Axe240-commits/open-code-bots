# Review 60 – Zentrale: offene Freigaben und Formulare

**Stand:** `feat/approvals` · HEAD `73d2e4c` · Basis `c084252` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **641/641 Tests in 43 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent bestanden. Den erweiterten Test und den installierten Host-Vertrag von OpenCode 2.6.7 habe ich gelesen.

## 1. Ergebnisübersicht

| Schweregrad | Anzahl | Befunde |
|---|---:|---|
| Kritisch | 3 | K173–K175 |
| Warnung – vor dem Merge | 5 | W218–W222 |
| Hinweis – Folgepunkte | 4 | H133–H136 |

Die erneute serverseitige Prüfung vor einer Antwort ist grundsätzlich richtig. Allerdings kann die Oberfläche derzeit Freigaben anbieten, deren tatsächlicher Umfang aus den angezeigten Informationen nicht zuverlässig hervorgeht.

## 2. Kritische Merge-Blocker

### 🔴 K173 – Unvollständige Shell-Befehle können freigegeben werden

**`src/open-requests.ts:53–66`**
**`src/gui/requests.ts:30–34`**
**`gui/init.ts:1914–1925`**

Fehlt der vollständige Werkzeugaufruf oder scheitert dessen Abruf, wird der Fehler abgefangen. Anschließend verwendet die Oberfläche:

```ts
return request.command ?? request.resources.join("\n");
```

Laut eigener Hostmessung in `docs/OPENCODE-API.md:96` enthalten die Ressourcen lediglich einzelne Befehlsteile. Verknüpfungen und Umleitungen können fehlen.

Der Host-Smoke-Test liefert bereits das passende Beispiel:

```text
touch a.txt && echo fertig > b.txt
```

Bei fehlendem Werkzeugaufruf kann daraus in der Zentrale folgende Darstellung werden:

```text
touch a.txt
echo fertig
```

Das Schreiben nach `b.txt` ist damit nicht mehr erkennbar. Beide Erlauben-Schaltflächen bleiben verfügbar.

Die bestehenden Tests in `tests/open-requests.test.ts:93–102` und `tests/gui-plugin.test.ts:1786–1807` bestätigen ausdrücklich diesen Rückfall auf Einzelressourcen.

**Fix:** Fehlenden oder nicht eindeutig zuordenbaren vollständigen Shell-Befehl sichtbar kennzeichnen. In diesem Fall ausschließlich Ablehnen und Öffnen des Chats anbieten. Die Einschränkung auch serverseitig durchsetzen.

### 🔴 K174 – Bei geschützten Dateisuchen fehlt gerade die sicherheitsrelevante Dateiauswahl

**`src/open-requests.ts:53–67`**
**`src/gui/requests.ts:14–16, 31–34`**
**`src/permissions.ts:163–187`**
**`src/index.ts:10826–10842, 10861–10869`**

Bei `grep` enthält `resources` den Suchtext. Ob eine Suche gezielt geschützte Dateien betrifft, steht in `metadata.path` beziehungsweise `metadata.include`.

Diese Informationen werden in `OpenRequest` verworfen.

**Konkreter Ablauf:**

1. Ein Bot möchte gezielt in einer geschützten Datei suchen.
2. Der bestehende Schutzmechanismus verlangt deshalb eine Freigabe.
3. Die Zentrale zeigt „Möchte Dateien durchsuchen“ und den Suchbegriff.
4. Die geschützte Zieldatei bleibt unsichtbar.
5. Der Nutzer erlaubt die Suche.
6. Der bereits vorhandene Mechanismus für ausdrücklich bestätigte Suchen lässt deren Ergebnis anschließend ungefiltert passieren.

Das Verhalten der Schutzmechanismen ist in `tests/permissions.test.ts:544–566` bereits abgedeckt.

**Folge:** Der Nutzer kann die entscheidende Schutzabfrage bestätigen, ohne den Grund dieser Abfrage zu sehen.

**Fix:** Suchmuster, Zielverzeichnis beziehungsweise Dateipfad und `include` vollständig übertragen und getrennt darstellen. Bei nicht zuverlässig feststellbarem Suchumfang keine direkte Zustimmung anbieten.

### 🔴 K175 – Gekürzte oder fehlende Dateiänderungen bleiben direkt genehmigungsfähig

**`src/open-requests.ts:7–8, 28–35`**
**`gui/init.ts:1916–1925`**

Jeder Patch wird nach 20.000 Zeichen abgeschnitten. Die Oberfläche zeigt dafür einen Hinweis, lässt aber weiterhin „Einmal erlauben“ und gegebenenfalls „Immer erlauben“ zu.

Zusätzlich wird ein fehlender Patch als leerer String übernommen. In diesem Fall erscheint weder der Patch noch eine Warnung über die fehlende Darstellung.

Bei mehreren Dateien wird der jeweilige Dateiname außerhalb der Kürzungswarnung ebenfalls nicht ausdrücklich dem Patch zugeordnet.

**Folge:** Der Nutzer kann eine vollständige Dateiänderung genehmigen, obwohl ein Teil der Änderung oder die gesamte Änderung unsichtbar ist.

**Fix:**

- Jede Änderung mit ihrem Dateinamen kennzeichnen.
- Fehlende und gekürzte Vorschauen ausdrücklich als unvollständig behandeln.
- Direkte Zustimmung nur bei vollständig überprüfbarer Darstellung ermöglichen.
- Alternativ die vollständige Änderung über einen gesonderten Abruf anzeigen.

Die bisherige Gegenprobe in `tests/gui-plugin.test.ts:1827–1832` prüft lediglich den Kürzungshinweis.

## 3. Weitere Merge-Blocker

### 🟠 W218 – Die Antwort ist nicht an den bestätigten Umfang der Freigabe gebunden

**`gui/init.ts:946–965`**
**`src/open-requests.ts:105–115`**
**`src/shared-instance.ts:98–102`**

Die GUI übermittelt ausschließlich Session-ID, Freigabe-ID und Entscheidung.

Der Server sucht erneut nach einer offenen Freigabe mit diesen IDs. Bei `always` prüft er zusätzlich, ob irgendeine speicherbare Regel vorhanden ist.

Ein Vergleich mit den tatsächlich angezeigten Aktionen, Ressourcen und Regeln fehlt.

Der installierte Host-Vertrag erlaubt bei der Erstellung einer Permission eine vorgegebene ID (`@opencode/protocol/dist/groups/permission.js:58–67`). Eine dauerhafte Unveränderlichkeit beziehungsweise Nichtwiederverwendung dieser ID konnte ich im Vertrag nicht nachweisen.

**Risiko:** Sollte sich unter denselben IDs der Inhalt einer Anfrage ändern, könnte eine bereits angezeigte Bestätigung für andere Regeln verwendet werden.

Eine solche Wiederverwendung habe ich am echten Host nicht reproduziert. Die fehlende Bindung der Zustimmung ist im Code eindeutig.

**Fix:** Eine serverseitig erzeugte Kennung des angezeigten Freigabeumfangs mitliefern und bei der Antwort gegen die aktuelle Anfrage prüfen. Bei Abweichung abbrechen und neu anzeigen.

### 🟠 W219 – Projekt und Arbeitsordner der dauerhaften Freigabe bleiben unklar

**`gui/init.ts:950–957, 1895–1915`**
**`src/types.ts:195–214`**

Der Bestätigungsdialog spricht von „diesem Projekt“. Die Zentrale sammelt jedoch bewusst Freigaben aus mehreren Ordnern.

Weder die Karte noch der Bestätigungsdialog nennen den tatsächlichen Arbeitsordner oder das betroffene Projekt.

Gerade bei relativen Datei- und Shell-Zielen kann derselbe Befehl in unterschiedlichen Projekten völlig unterschiedliche Folgen haben.

Die Messung in `docs/OPENCODE-API.md:97` bestätigt zusätzlich, dass die gespeicherte Regel auch für weitere Bots des Projekts gilt.

**Fix:** Den vom Host bestätigten Ordner und, soweit verfügbar, das Projekt der anfragenden Session anzeigen. Im Dialog für dauerhafte Freigaben das konkrete Ziel erneut nennen. Die Regeln einzeln darstellen, damit Kommata innerhalb einer Regel keine Mehrdeutigkeit erzeugen.

### 🟠 W220 – Eigentumsprüfung kann vor einer Antwort veralten

**`src/open-requests.ts:40–81, 84–99, 108–115`**
**`src/index.ts:7265–7285`**

`reply()` löst eine vollständige Auflistung sämtlicher Sessions aus. Die Eigentumsprüfung einer einzelnen Session kann bereits abgeschlossen sein, während andere Sessions noch abgefragt werden.

**Ablauf:**

1. Die angefragte Session wird als eigener Botchat bestätigt.
2. Die Auflistung wartet noch auf weitere Sessions.
3. Die erste Session wird inzwischen einem anderen Agenten zugeordnet.
4. Die Auflistung endet.
5. Die Fassade prüft nur noch, ob die Freigabe-ID vorhanden ist, und beantwortet sie.

Der Host unterstützt einen Agentenwechsel innerhalb derselben Session. Ob eine bereits offene Freigabe dabei in jedem Fall erhalten bleibt, ist noch gesondert zu messen.

Hinzu kommt: Freigaben und Formulare besitzen laut Vertrag ein eigenes `sessionID`-Feld. Dieses wird beim Aufbau der Antwort nicht überprüft. Stattdessen wird die gerade abgefragte Session-ID eingesetzt.

**Fix:**

- Zurückgelieferte Session-ID bei Freigaben und Formularen strikt vergleichen.
- Vor der Antwort gezielt die betreffende Session einschließlich ihrer Besitzerzuordnung erneut bestätigen.
- Bei Subagenten auch die Zuordnung zur bestätigten Ursprungssession überprüfen.
- Die Antwort bei widersprüchlichen Angaben verweigern.

Eine vollständige Auflistung aller anderen Sessions ist für die einzelne Antwort unnötig.

### 🟠 W221 – Geschlossene Ordner und mehrfach ausgeführte Abfragen in der Fassade

**`src/shared-instance.ts:86–104, 210–215`**

In `permissionCalls.reply` steht:

```ts
for (const instance of live()) {
  const { data } = await listEverywhere(
    () => instance.ctx.permission.list(...)
  );
  ...
}
```

`listEverywhere()` iteriert bereits über sämtliche aktiven Instanzen. Der übergebene Callback ignoriert allerdings deren Kontext und verwendet immer die äußere Instanz.

Bei drei geöffneten Ordnern kann damit dieselbe Liste dreimal pro Schleifendurchlauf abgefragt werden. Im ungünstigsten Fall entstehen neun Abfragen für die abschließende Suche.

Zusätzlich wird nach dem `await` nicht geprüft, ob die gefundene Instanz weiterhin aktiv ist. Eine während der Abfrage geschlossene Instanz kann deshalb noch für `permission.reply()` verwendet werden.

Das widerspricht der Schutzabsicht von `assertLive()` in `src/shared-instance.ts:39–48`.

**Fix:** Jeden Ordner gezielt einmal abfragen, die zurückgelieferte Session und Freigabe prüfen und unmittelbar vor der Antwort die Instanz erneut auf Aktivität kontrollieren.

**Regressionstest:** Ordner während einer zurückgehaltenen Permission-Abfrage schließen. Keine Antwort über den geschlossenen Kontext zulassen.

### 🟠 W222 – Unvollständige Subagentenlisten werden als vollständig gemeldet

**`src/index.ts:7272–7276`**
**`src/open-requests.ts:44–79, 84–99`**

Die Abfrage der Kind-Sessions verwendet:

```ts
ctx.session.list({ parentID: sessionID, limit: 100 })
```

Der Rückgabecursor wird verworfen. Der installierte Host-Vertrag unterstützt ausdrücklich weitere Seiten über `cursor.next` (`@opencode/protocol/dist/groups/session.js:97–115`).

Zusätzlich wird nach fünf Ebenen die Suche beendet, selbst wenn weitere Kinder gefunden wurden.

In beiden Fällen kann `incomplete: false` zurückgegeben werden. Die GUI behauptet anschließend „Gerade wartet nichts auf dich.“

**Fix:** Folgeseiten mit Cursorprüfung abarbeiten. Bei erreichten Sicherheitsgrenzen oder weiteren nicht untersuchten Kindern `incomplete: true` setzen.

Der vorhandene Testhelfer unterstützt bereits paginierte Sessionlisten (`tests/harness.ts:334–345`).

## 4. Prüfung auf Regressionen

| Bereich | Bewertung |
|---|---|
| Herausziehen von `runSources` | ✅ Keine Verhaltensänderung gegenüber der bisherigen Laufhistorie festgestellt |
| Aktuelle und frühere Botchats | ✅ Bestehende Besitzerprüfung wiederverwendet |
| Team- und Delegationssessions | ✅ Bestehende Zuordnungsfunktionen verwendet |
| Fremder gewöhnlicher Botchat | ✅ Gezielter Test weist Ablehnung nach |
| Subagenten | ✅ Zusätzliche Prüfung des zurückgegebenen `parentID` |
| Session-Fassade | 🟡 Aktueller Hostadapter verwendet gebundene Funktionsabschlüsse; für bestehende Sessionmethoden keine konkrete Regression festgestellt |
| Formulare | ✅ Öffnen im Chat, keine irrtümlichen Permission-Schaltflächen |
| Verspätete GUI-Antworten | ✅ Versionsprüfung und Vergleich nach Eingang der Antwort vorhanden |
| Fehlerhafte Historienabrufe | ✅ Bisherige Korrekturen bleiben erhalten |

Der Host-Smoke-Test deckt den erfolgreichen ordnerübergreifenden Ablauf, einmalige und dauerhafte Zustimmung, Ablehnung, Subagenten und Formulare sinnvoll ab. Die problematischen Fehler- und Wechselabläufe sind darin noch nicht enthalten.

## 5. Folgepunkte

### 🟡 H133 – Ausfall eines Ordners verwirft erfolgreiche Teilergebnisse

`src/shared-instance.ts:86–94`

`Promise.all()` verwirft beim Fehler einer einzelnen Instanz auch die erfolgreichen Antworten der anderen Instanzen.

Besser wären getrennte Ergebnisse mit expliziter Unvollständigkeitskennzeichnung. Ein Fehler eines fremden Ordners sollte die verfügbare Freigabe eines anderen Ordners möglichst nicht verdecken.

### 🟡 H134 – Unbegrenzte Wartezeit und zahlreiche parallele Aktualisierungen

`src/open-requests.ts:84–99`; `gui/init.ts:1367–1378, 2589–2597`

Ein dauerhaft ausstehender Hostaufruf kann die gesamte Auflistung und eine Antwort blockieren. Weitere Ereignisse starten zusätzliche vollständige Abfragen.

Zeitbegrenzungen und das Zusammenfassen paralleler Aktualisierungen sind empfehlenswert. Das erweitert den bereits bekannten Folgepunkt H130.

### 🟡 H135 – Subagentenstart sollte auf abweichende Rechte hinweisen

`src/gui/requests.ts:23–24`; `docs/OPENCODE-API.md:99`

Die README beschreibt korrekt, dass Subagenten weitergehende Rechte besitzen können. Direkt bei der Freigabe eines Subagentenstarts fehlt dieser für die Entscheidung wichtige Hinweis.

Empfehlung: Die abweichenden Rechte bereits auf der Freigabekarte erwähnen und den konkreten Unterauftrag anzeigen, sofern er verfügbar ist.

### 🟡 H136 – Unvollständige beziehungsweise veraltete Anfragen deutlicher kennzeichnen

`gui/init.ts:1901, 1939–1951, 1994–1998`

Nach einem fehlgeschlagenen Abruf bleiben alte Freigabekarten bedienbar. Bei unvollständigen Listen zeigt der Tab weiterhin eine scheinbar exakte Anzahl.

Empfehlung: Veraltete Anfragen bis zur erfolgreichen Prüfung für direkte Zustimmung sperren. Bei einer Teilliste die Anzahl als Mindestzahl kennzeichnen.

## 6. Dokumentation und Tests

`README.md:79` und `README.de.md:121` versprechen derzeit die Anzeige des ganzen Befehls beziehungsweise der Dateiänderungen. Diese Aussage ist angesichts von K173 und K175 noch nicht durchgehend erfüllt.

Die Dokumentation zur projektweiten Wirkung von „Immer“ und zu den eigenständigen Rechten von Subagenten ist dagegen korrekt und wichtig.

| Prüfung | Ergebnis |
|---|---|
| Lint | Bestanden |
| Server- und GUI-Typecheck | Bestanden |
| Vitest | **641/641 bestanden** |
| Neue serverseitige Tests | 6 bestanden |
| Neue GUI-Tests für Freigaben | 6 bestanden |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| Arbeitsbaum | Sauber |

Ich habe keinen zusätzlichen Host-Smoke-Test und keine interaktive Desktop-Prüfung durchgeführt. Die Befunde beruhen auf direkter Codeprüfung, vorhandenen Tests, den dokumentierten Hostmessungen und den installierten API-Verträgen.

Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 7. Merge-Urteil

Vor dem Merge müssen insbesondere die tatsächlich genehmigten Befehle, geschützten Suchziele, Dateiänderungen und dauerhaften Regeln vollständig und eindeutig erkennbar sein. Zusätzlich müssen die Zuordnung zur anfragenden Session, das Verhalten beim Schließen eines Ordners und die Aussagekraft unvollständiger Listen abgesichert werden.

**K173–K175 und W218–W222 vor dem Merge beheben und erneut prüfen.** H133–H136 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `73d2e4c`: Nein.**
