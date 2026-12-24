# Review 57 – Zentrale: laufende und letzte Läufe

**Stand:** 24.12.2026 · `feat/control-center` · HEAD `7433157` · Basis `86404d2` (`main`) · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt und bestanden. Lint, beide Typechecks und **620/620 Tests in 42 Dateien** sind grün.

**Host-Smoke-Test:** Laut Hauptagent vor dem Commit bestanden. Die neue Desktop-Oberfläche wurde laut `STATUS.md:266` bisher mit einem nachgebildeten Host geprüft.

## 1. Ergebnisübersicht

| Schweregrad | Anzahl | Befunde |
|---|---:|---|
| Kritisch | 0 | Kein unmittelbarer Datenverlust festgestellt |
| Warnung – vor dem Merge | 4 | W214–W217 |
| Hinweis – Folgepunkte | 5 | H127–H131 |

Die Darstellung unbekannter Einzelwerte ist überwiegend korrekt. Die wichtigsten verbleibenden Probleme betreffen das Neuzeichnen bei überlappenden Abrufen, veraltete Zustandsanzeigen und den Umgang mit fehlgeschlagenen Chatprüfungen.

## 2. Vor dem Merge zu beheben

### 🟠 W214 – Überlappende Abrufe können das notwendige Neuzeichnen verhindern

**`gui/init.ts:282–297, 2357–2366`**
**`tests/gui-plugin.test.ts:366–370, 1624–1635`**

`loadRuns()` merkt sich den Vergleichszustand bereits vor dem asynchronen RPC:

```ts
const before = JSON.stringify([
  state.runs,
  state.runsLoaded,
  state.runsLoadError,
  state.runsFileError
]);
```

Nach der Antwort wird der neue Zustand mit diesem ursprünglichen Zustand verglichen.

Bei mehreren gleichzeitig laufenden Abrufen kann sich der sichtbare Zustand inzwischen geändert haben.

**Konkreter Ablauf:**

1. Die Zentrale zeigt die erfolgreich geladene Historie A.
2. Zwei Abrufe beginnen, beide mit Vergleichszustand A.
3. Der ältere Abruf scheitert. Die Fehlermeldung wird gespeichert und `notify()` aufgerufen.
4. Das Panel zeichnet die Fehlermeldung.
5. Der neuere Abruf liefert erfolgreich dieselbe Historie A.
6. `runsLoadError` wird korrekt gelöscht.
7. Der Vergleich mit dem ursprünglichen Zustand A ergibt Gleichheit. `notify()` entfällt.

Die Fehlermeldung bleibt sichtbar, obwohl der interne Zustand bereits wieder korrekt ist.

Derselbe Fehler ist mit wechselnden Laufdaten möglich.

Der Host-Vertrag bestätigt die Auswirkung: `view.Memo()` führt die Renderfunktion nur bei geänderter Version erneut aus (`opencode.d.ts:629–630`). Der Testhost ruft dagegen immer unmittelbar `build()` auf.

**Fix:** Den Vergleichszustand erst nach Eingang der Antwort und nach der Prüfung von `shownRunLoad` unmittelbar vor der Zustandsänderung erfassen.

**Regressionstest:** Zwei parallele Abrufe, zuerst Fehler, danach erfolgreicher Ursprungszustand. Zusätzlich die Änderung der Signalversion beziehungsweise ein tatsächlich zwischenspeicherndes `Memo()` prüfen.

---

### 🟠 W215 – Nach fehlgeschlagenem Abruf werden alte Laufzustände weiterhin als aktuell dargestellt

**`gui/init.ts:292–297, 1788–1789, 1822–1841, 1856–1858, 1877`**

Das Beibehalten der letzten erfolgreich gelesenen Historie ist sinnvoll. Die Darstellung unterscheidet allerdings anschließend nicht ausreichend zwischen bestätigtem und veraltetem Zustand.

**Beispiel:**

1. Die letzte erfolgreiche Antwort enthält keine laufenden Aufträge.
2. Ein Lauf beginnt.
3. Der nächste Abruf scheitert.
4. Die Zentrale zeigt gleichzeitig:
   - „Die Laufhistorie konnte nicht geladen werden: …“
   - „Läuft gerade“
   - „Gerade läuft nichts.“

Auch der umgekehrte Fall ist möglich: Ein abgeschlossener Lauf bleibt mit „Arbeitet …“ und einer entsprechenden Zahl am Tab sichtbar.

Außerhalb der Zentrale ist die Fehlermeldung nicht sichtbar. Dort bleibt allein die veraltete Anzahl am Tab stehen.

Bei einer unlesbaren Historien-Datei können ebenfalls leere Listen zusammen mit der Aussage erscheinen, dass gerade nichts läuft oder noch keine beendeten Läufe existieren.

**Fix:**

- Bei `runsLoadError` die erhaltenen Daten ausdrücklich als letzten bekannten Stand kennzeichnen.
- Den Aktualitätsanspruch der Überschrift und der Leerzustände entfernen.
- Die Anzahl laufender Aufträge am Tab bei fehlender Aktualität ausblenden oder entsprechend kennzeichnen.
- Bei einem Dateifehler leere Listen vorsichtig formulieren, etwa „Keine laufenden Aufträge in der verfügbaren Historie“.

**Regressionstests:** Erfolgreiche leere beziehungsweise nicht leere Antwort, anschließend Fehler und danach Wiederherstellung. Dabei Überschrift, Leerzustand und Tab-Badge kontrollieren.

---

### 🟠 W216 – Chat wird auch nach fehlgeschlagener Sessionprüfung geöffnet

**`gui/init.ts:905–910`**
**`node_modules/@opencode/plugin/gui-experimental/opencode.d.ts:8202–8213, 12315–12316`**

```ts
const res = await Server.RequestAsync(...);
if (res.status === 404)
  throw new Error(t("This chat no longer exists."));
openTab(run.sessionID);
```

Nur HTTP 404 verhindert das Öffnen.

Der Host-Vertrag sieht ausdrücklich auch folgende Antworten vor:

| Antwort | Derzeitiges Verhalten |
|---|---|
| 200 | Chat öffnen |
| 404 | Fehlermeldung |
| 403 | Chat öffnen |
| 500 | Chat öffnen |
| Status 0 – keine Antwort | Chat öffnen |

`RequestAsync()` liefert einen `ServerResponse` mit `ok`, `status` und gegebenenfalls `error`. Ein fehlgeschlagener Request muss daher keine Exception auslösen.

Bei einem Verbindungsfehler oder einer fehlenden Berechtigung wird die Prüfung momentan wirkungslos.

**Fix:** Nach der speziellen Behandlung von 404 zusätzlich `!res.ok` prüfen und in diesem Fall eine verständliche Fehlermeldung ausgeben. `Tabs.Open()` erst nach erfolgreicher Prüfung aufrufen.

**Regressionstests:** Status 0, 403 und 500. In allen drei Fällen darf kein Tab geöffnet werden.

---

### 🟠 W217 – Die Detailansicht verspricht einen Verbrauch, der möglicherweise unbekannt bleibt

**`gui/init.ts:1763–1764`**
**`locales/de.json:256`; `locales/en.json:256`**
**`src/types.ts:188–189`; `docs/DATA-FORMAT.md:35–39`**

Während eines laufenden Auftrags steht dort:

> Der Verbrauch steht fest, sobald der Lauf beendet ist.

Diese Zusage widerspricht dem Datenvertrag.

Insbesondere bei einem verpassten Anfang, einer Unterbrechung des Event-Stroms oder einem nicht zuverlässig bestimmbaren Anfangsverbrauch kann `usage` auch nach dem Ende `null` bleiben.

Genau diese Fälle wurden in den vorherigen Reviews ausdrücklich als zulässiger unbekannter Zustand behandelt.

**Fix:** Beide Sprachfassungen entsprechend einschränken.

- DE: „Nach dem Ende wird der Verbrauch angezeigt, sofern er ermittelt werden konnte.“
- EN: „Usage is shown after the run ends, if available.“

Ein kleiner Test kann sicherstellen, dass ein laufender Auftrag mit anschließend unbekanntem Verbrauch konsistent dargestellt wird.

## 3. Prüfung des Datenvertrags

**`src/gui/runs.ts:6–74`; `gui/init.ts:1751–1819`**

Die bereits abgeschlossenen Läufe werden in den wesentlichen Fällen korrekt dargestellt.

| Datenzustand | Darstellung | Bewertung |
|---|---|---|
| `trigger: null` | Auslöser unbekannt | ✅ |
| `outcome: "unknown"` | Ergebnis unbekannt | ✅ |
| `ended: null` bei beendetem Lauf | Nicht beobachtet | ✅ |
| Fehlendes Ende | Keine erfundene Dauer | ✅ |
| `usage: null` | Verbrauch nicht verfügbar | ✅ |
| `usage.cost: 0` | Kein Preis gemeldet | ✅ |
| Bekannte Tokens bei Preis 0 | Tokenwerte bleiben sichtbar | ✅ |
| Teamverbrauch | Hinweis auf getrennte Teilaufgaben | ✅ |
| Fehler | Gespeicherte Fehlerart | ✅ |
| Gelöschter Agent | Gespeicherter damaliger Name | ✅ |
| Laufender Auftrag | Verbindliche Verbrauchszusage | ⚠️ W217 |

Positiv ist insbesondere, dass für einen unbekannten Verbrauch keine künstlichen Nullwerte erzeugt werden. Der gespeicherte Name des Laufs bleibt auch nach einer späteren Umbenennung oder Löschung des Agenten erhalten.

## 4. Host-API und Ereignisverarbeitung

### Vertragsprüfung

| API | Ergebnis |
|---|---|
| `Server.OnEvent("session.execution.", { server: "local" })` | ✅ Präfix ausdrücklich unterstützt |
| `Server.RpcAsync(..., { server: "local" })` | ✅ |
| `Server.RequestAsync("GET", …)` | ✅ Signatur korrekt; Fehlerbehandlung siehe W216 |
| `Sessions.Get(sessionID, "local")` | ✅ |
| `Tabs.Open({ sessionId, server, focus })` | ✅ |
| `I18n.Number(value)` | ✅ |
| `I18n.Number(value, { style, currency, maxFraction, localePattern })` | ✅ |
| `ui.tabs` einschließlich Badge und `onChange` | ✅ |
| `ui.box` mit `role: "button"`, Label und `onPress` | ✅ |
| `ui.text`, `ui.frame`, `ui.button` und Scroll-Props | ✅ Typecheck bestanden |
| `view.Memo()` | ✅ API korrekt; Aktualisierungslücke siehe W214 |

**Belege:** Host-Vertrag `opencode.d.ts:629–630, 5435–5446, 5536–5544, 8001–8016, 10677–10698, 12266–12269, 12313–12323, 12520–12524, 13472–13485`.

Das Manifest verwendet Contract 1.23. Für die neu verwendeten Funktionen ist keine zusätzliche Capability erforderlich.

### Ereignisse und Polling

**`gui/init.ts:1303–1310, 1346–1354, 2445–2456`**

Der unmittelbare Abruf mit einem zweiten Abruf nach zwei Sekunden berücksichtigt korrekt, dass der Server dasselbe Ereignis zunächst selbst verarbeiten muss.

Die erneute Abfrage nach Wiederverbindung und das zusätzliche 30-Sekunden-Polling sind sinnvolle Rückfallebenen.

Die Prüfung gegen verspätet eintreffende ältere Antworten funktioniert grundsätzlich. W214 betrifft gezielt die Benachrichtigung über eine bereits übernommene Änderung.

## 5. Chat und Teilaufgaben

**`gui/init.ts:1755–1782`; `src/index.ts:1881–1898, 10588–10610`**

| Situation | Bewertung |
|---|---|
| Vorhandener Agentenchat | ✅ Direkte Öffnung |
| Vorhandener Teamchat | ✅ Direkte Öffnung |
| Gelöschte Session mit HTTP 404 | ✅ Verständliche Meldung |
| Abgeschlossene Teilaufgabe | ✅ Kein Öffnen eines normalerweise gelöschten Chats |
| Laufende Teilaufgabe | ✅ Öffnen vorgesehen |
| Inzwischen gelöschte laufende Teilaufgabe | ✅ 404 wird behandelt |
| Fehlgeschlagene Sessionprüfung | ⚠️ W216 |

Die Verwendung der gespeicherten `sessionID` ist hier wichtig. Die Oberfläche legt beim Öffnen eines historischen Laufs keinen Ersatzchat an.

## 6. Folgepunkte ohne Merge-Blockade

### 🟡 H127 – Extrem kleine positive Kosten können als Nullbetrag erscheinen

**`src/gui/i18n.ts:25–29`; `src/run-history.ts:69–70`; `tests/runs.test.ts:13–16`**

Die Darstellung begrenzt die Nachkommastellen auf acht. Der Server bewahrt Kosten mit bis zu zehn Nachkommastellen auf.

Ein positiver Wert von beispielsweise `0.000000001` kann daher als Nullbetrag formatiert werden.

Die vorhandenen Tests reichen bis `0.000012`.

**Empfehlung:** Für Beträge unterhalb der darstellbaren Grenze eine Kleiner-als-Angabe verwenden oder die Präzision an den Server angleichen.

### 🟡 H128 – Außerhalb des gültigen Datumsbereichs kann die gesamte Zentrale beim Rendern scheitern

**`gui/init.ts:1752, 1792`; `src/run-history.ts:50, 123–124`**

Der Server akzeptiert endliche, nicht negative Zeitstempel ohne obere Datumsgrenze. Ein beschädigter Eintrag mit einem übergroßen Zeitstempel kann daher die Prüfung bestehen.

`new Date(ms).toISOString()` wirft für ein ungültiges Datum einen `RangeError`, bevor `formatDateTime()` den Wert prüfen kann.

**Empfehlung:** Die Umwandlung absichern und für ungültige Zeitstempel einen unbekannten Zeitpunkt anzeigen. Ein einzelner beschädigter Lauf sollte die übrige Historie lesbar lassen.

### 🟡 H129 – Zusätzliche Gegenproben für temporäre Chats

**`tests/gui-plugin.test.ts:1592–1608`**

Der vorhandene Test prüft einen normalen Chat, einen gelöschten Chat und eine abgeschlossene Teilaufgabe.

Ergänzen würde ich:

- laufende Teilaufgabe mit vorhandenem Chat;
- laufende Teilaufgabe, deren Session zwischen Anzeige und Öffnen gelöscht wurde;
- `Tabs.Open()` liefert `null`;
- Teilaufgabe mit fehlgeschlagener Sessionabfrage.

Bei laufenden Teilaufgaben wäre zudem ein Hinweis sinnvoll, dass der angezeigte Chat nach Abschluss automatisch entfernt wird.

### 🟡 H130 – Viele gleichzeitige Events erzeugen zahlreiche vollständige Historienabrufe

**`gui/init.ts:282–297, 1303–1310`**

Jedes lokale `session.execution.*`-Event löst zwei vollständige Historienabrufe aus. Das gilt auch für Sessions außerhalb der eigenen Agenten und Teams.

Bei parallelen Teamaufgaben entstehen dadurch mehrere gleichzeitige RPCs mit jeweils vollständigem JSON-Vergleich der Historie.

**Empfehlung:** Zeitlich nahe Aktualisierungsanforderungen zusammenfassen und höchstens einen verzögerten Nachabruf gleichzeitig vormerken. Die erneute Aktualisierung nach Abschluss der Serververarbeitung sollte erhalten bleiben.

### 🟡 H131 – Dokumentation an die tatsächlichen Ausnahmen angleichen

**`README.md:79`; `README.de.md:119`; `docs/DATA-FORMAT.md:31–40`**

Die README-Texte beschreiben die neue Zentrale grundsätzlich zutreffend. Einige Aussagen sind zu allgemein:

- Ein Klick auf einen Lauf klappt zunächst die Details auf. Der Chat wird über einen weiteren Button geöffnet.
- Abgeschlossene Teilaufgaben besitzen normalerweise keinen verfügbaren Chat mehr.
- Laufende Einträge bleiben auch über die angegebenen Aufbewahrungsgrenzen hinaus erhalten.
- Die Aufzeichnung wurde bereits mit der Laufhistorie auf `main` eingeführt. Bereits vorhandene Aufzeichnungen bleiben nach dem Update sichtbar.

Ein kurzer Zusatz in beiden Sprachfassungen genügt.

## 7. Tests und Projektstand

| Prüfung | Ergebnis |
|---|---|
| Branch und Arbeitsbaum | `feat/control-center`, sauber |
| Basis | `86404d2` |
| Geprüfter Commit | `7433157` |
| Lint | Bestanden |
| Server-Typecheck | Bestanden |
| GUI-Typecheck | Bestanden |
| Vitest | **620/620 bestanden** |
| Neue GUI-Tests zur Zentrale | 8 bestanden |
| Neue Tests der Lauftexte | 2 bestanden |
| Sprachkataloge und Platzhalter | Bestanden |
| Host-Smoke-Test | Laut Hauptagent bestanden |
| `PLAN.md:285–294` | Umgesetzter Umfang und offene Ziele passend getrennt |
| `STATUS.md:32, 266` | Teststatistik und bisherige GUI-Prüfung korrekt dokumentiert |
| Serveränderungen | Keine im geprüften Commit |

Offene Freigaben, harte Limits und Fehler-Badges habe ich entsprechend dem vereinbarten Umfang nicht als fehlende Funktionen bewertet.

Die neuen Findings wurden anhand des Codes, der Tests und des Host-Vertrags hergeleitet. Eine interaktive Prüfung in der Desktop-App oder zusätzliche eigene Hostmessungen habe ich nicht durchgeführt.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen, kein Commit und kein Push.

## 8. Merge-Urteil

Vor dem Merge sollten vier Punkte behoben werden:

1. **W214:** Zuverlässiges Neuzeichnen nach überlappenden Historienabrufen.
2. **W215:** Veraltete oder unvollständige Zustände eindeutig kennzeichnen.
3. **W216:** Chat ausschließlich nach erfolgreicher Sessionprüfung öffnen.
4. **W217:** Verfügbarkeit des abschließenden Verbrauchs korrekt formulieren.

H127 bis H131 können als Folgepunkte weitergeführt werden.

**Merge-Freigabe für `7433157`: Nein.**
