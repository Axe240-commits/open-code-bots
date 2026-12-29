# OpenCode-APIs für die nächsten Goals

Basis: 24.12.2026 · OpenCode 2.6.7 · `@opencode/plugin` 2.6.7 · GUI-Vertrag 1.23. Ergänzung vom 29.12.2026: Textfelder im Webclient und `npm run test:host` mit OpenCode 2.7.0 geprüft. Der Host-Test prüft auch den Wechsel der Agentenanweisungen am lokalen Testmodell sowie Wiederverwendung und Löschung eines Arbeitschats nach Neustart.

Diese Notiz hält fest, was OpenCode für die Goals 2–6 bereitstellt. Quellen sind die OpenAPI-Beschreibung des laufenden Servers (`opencode api GET /openapi.json`), die Typen und der Adapter in `node_modules/@opencode/plugin/dist/promise/` sowie die mit der App ausgelieferten GUI-Typen. **Am Server gelesen** heißt: mit einer lesenden Anfrage ausprobiert. Alles andere ist aus Schema und Typen abgelesen und vor der Nutzung noch zu testen.

Nach jedem OpenCode-Update prüfen, vor allem alles unter `/api/experimental/`: Diese Schnittstellen dürfen sich ohne Ankündigung ändern.

## Zwei Wege

| Weg | Zugriff | Läuft ohne Fenster |
| --- | --- | --- |
| Server-Teil (`src/`) | `ctx.*`, nur die vom Adapter freigegebenen Methoden | ja |
| GUI (`gui/`) | `Server.RequestAsync` auf die HTTP-API, `Server.OnEvent`; Schreiben über die vorhandene Capability `server-write` | nein |

Was auch bei geschlossener App funktionieren muss (Historie, Limits), gehört in den Server-Teil.

## Überblick

| Bedarf | Server-Teil | HTTP / GUI | Ergebnis |
| --- | --- | --- | --- |
| Offene Freigaben | `ctx.permission.list` (je Session) | `GET /api/permission/request` (je Ordner), Events `permission.asked`, `permission.replied` | möglich |
| Freigabe beantworten | `ctx.permission.reply` | `POST /api/session/{id}/permission/{requestID}/reply` mit `decision`: `once`, `always`, `reject`, dazu optional `message` | möglich |
| Offene Formulare | `ctx.session.form.list`, `.reply`, `.cancel` | `GET /api/form` (je Ordner), Event `form.created` | möglich |
| Laufbeginn und -ende | `ctx.event.subscribe` | `Server.OnEvent` | möglich |
| Kosten und Tokens | `ctx.session.get`, Event `session.usage.updated` | `GET /api/session/{id}` | möglich, Preis oft 0 |
| Lauf abbrechen | `ctx.session.interrupt` | `POST /api/session/{id}/interrupt` | möglich |
| Automation pausieren, fortsetzen, ändern, sofort starten | nicht vorhanden (nur `create`, `list`, `delete`) | `pause`, `resume`, `run` und `PATCH` unter `/api/experimental/automation/{id}` | nur über die GUI |
| MCP-Event als Auslöser | `create` lehnt den Typ `event` ab | ebenso | nein, siehe unten |
| Dateiänderung als Auslöser | Event `filesystem.changed` nur für angemeldete Dateien | – | eigene Beobachtung |
| MCP-Server | `ctx.mcp.list`, `.transform`, `.reload` | `GET /api/mcp`, verbinden/trennen unter `/api/experimental/mcp/{server}` | möglich |
| Integrationen | `ctx.integration` | `GET /api/integration`, verbinden per OAuth, Schlüssel oder Befehl | möglich |
| Fernzugriff | – | Server verlangt Anmeldung; Kopplungscode über `Server.PairAsync` | siehe „Dauerbetrieb und Handy“ |

## Freigaben und Formulare (Goal 2)

- Eine Freigabe enthält `id`, `sessionID`, `action`, `resources` und optional `save`, `metadata`, `source`, `message`. Das reicht für „wer will was“ samt Sprung zur Session.
- OpenCode 2.7.0 meldet bei `ctx.permission.list({sessionID})` dieselbe Anfrage teils in mehreren Ordnern. `src/shared-instance.ts` prüft alle offenen Instanzen erneut vor dem Antworten. Bei mehreren Treffern müssen die vollständigen Objekte übereinstimmen und genau ein Treffer muss zu `session.get().location.directory` der angefragten Session passen. Bei Konflikten, unklarer Zuordnung oder Lesefehlern gibt es keine Antwort aus der Zentrale. Die Eigentums- und Tokenprüfungen in `src/open-requests.ts` gelten weiterhin.
- `always` speichert eine dauerhafte Regel (`/api/permission/saved`). Die Zentrale muss das deutlich von „einmal“ unterscheiden.
- Am Server gelesen: Beide Sammelabfragen antworten; zum Prüfzeitpunkt war nichts offen.

## Läufe erfassen (Goal 2)

- Events: `session.execution.started`, `.succeeded`, `.failed` (mit `error`) und `.interrupted` (mit `reason`: `user`, `shutdown`, `superseded`, `inactivity`).
- Der Event-Stream umfasst laut Beschreibung alle Ordner des Servers, ist aber **flüchtig**: Bei langsamer Verarbeitung bricht er ab, und während einer Unterbrechung gehen Events verloren. Er darf deshalb nicht die einzige Quelle sein.
- Zum Nachtragen eignet sich `ctx.session.get`: `outcome` (`succeeded`, `failed`, `interrupted`) sowie `time.busy` und `time.idle`. Am Server gelesen: Die Felder sind vorhanden, `outcome` fehlt aber bei vielen Sitzungen.
- Das dauerhafte Ereignisprotokoll `/api/experimental/session/{id}/log` gibt es nur über HTTP.

## Kosten und Limits (Goal 2)

- Eine Session trägt `cost` (US-Dollar) und `tokens` (`input`, `output`, `reasoning`, `cache.read`, `cache.write`), jeweils als Summe über die ganze Session. Die Werte eines Laufs sind die Differenz zwischen Ende und Beginn.
- **Der Preis ist oft 0.** Am Server gelesen: Von 96 Sitzungen mit Token-Verbrauch hatten 91 den Preis 0. Ein reines Kostenlimit wäre dort wirkungslos. Limits brauchen deshalb zusätzlich Tokens und Läufe, und die Oberfläche darf „0 $“ nicht als „kostenlos“ ausgeben.
- `session.usage.updated` liefert laufend den neuen Stand und eignet sich für die Überwachung während eines Laufs.
- Delegationssessions werden nach der Teilaufgabe gelöscht. Ihr Verbrauch muss **vorher** gelesen werden. Er ist nicht im Verbrauch des Team-Chats enthalten und muss für den Teamlauf addiert werden.
- `/api/experimental/usage/limits` betrifft nur OpenCode-Go- und Console-Budgets, keine Limits je Bot.

## Routinen und Auslöser (Goal 3)

- Auslöser: `at`, `every`, `cron` (jeweils mit optionaler Zeitzone) und `event` (MCP-Server mit Push-Unterstützung).
- **MCP-Event:** Laut Schnittstelle verlangt das Anlegen das Werkzeug `automation_create` in einer lokalen Session; eine Session-ID über HTTP genügt nicht. Dasselbe gilt für `ctx.experimental.automation.create`: Der Host (2.6.7) lehnt mit und ohne `sessionID` ab: „Create or update an event automation from a tool call in a local session“. Das Plugin kann solche Auslöser also nicht verwalten.
- **Dateiänderungen:** `filesystem.changed` kommt nur für Dateien, die einzeln über `POST /api/experimental/fs/watch` angemeldet sind. Für neue, geänderte und gelöschte Dateien im Arbeitsordner kam am isolierten Host kein Event, mit und ohne Git. Das Plugin beobachtet Ordner deshalb selbst (`src/file-watch.ts`).
- **Eigener Start einer Routine:** `ctx.session.synthetic` mit `metadata: { source: "automation" }` startet einen Lauf, den die Historie wie den einer Automation erkennt. Im Host-Smoke-Test geprüft.
- `PATCH` ändert eine Automation am Ort und behält ID, Session und Zähler. Das wäre deutlich einfacher als das heutige Löschen und Neuanlegen, steht dem Server-Teil aber nicht zur Verfügung.
- `Automation.Info` enthält `lastRunAt`, `lastOutcome` (`fired`, `late`, `skipped`, `disabled`, `failed`, `expired`), `lastOutput`, `nextDueAt`, `runCount` und `running`. Damit lässt sich „letzter Lauf“ und „nächster Termin“ ohne eigene Buchführung anzeigen.
- Das Feld `state` bleibt über Läufe (Aktion `prompt`) und Neustarts unverändert, gemessen im Host-Smoke-Test. Das Plugin legt dort die Kennung der Routine ab.
- **Ungültige Zeitpläne** lehnt der Host erst beim Anlegen ab, mit englischer Meldung (gemessen: falsche Teile oder Werte, unbekannte Zeitzone, Tage, die es nie gibt, weniger als 1 Minute). Das Plugin prüft das Eindeutige vorher selbst (`src/schedule.ts`), weil die alte Automation dann schon entfernt wäre.
- **Doppelt ausgelöst:** Wird eine Automation während ihres eigenen Laufs erneut gestartet, tritt der Auftrag diesem Lauf bei; von zwei gleichzeitigen Starten wurde einer als `skipped` vermerkt. Es entstand kein zweiter Lauf.
- `lastOutcome: "fired"` heißt nur, dass gestartet wurde, auch wenn der Lauf scheiterte. Das Ergebnis steht in der Historie.
- Jede Automation hat höchstens einen Auslöser. Mehrere Routinen je Bot sind also mehrere Automationen.

## Integrationen und MCP (Goal 5)

- `GET /api/mcp` nennt je Server den Status `connected`, `pending`, `disabled`, `failed` oder `needs_auth`. Bei `failed` und `needs_auth` steht ein `error` dabei. Entfernte Server mit OAuth tragen eine `integrationID`. Die Liste gilt je Ordner; `ctx.mcp.list({ location: { directory } })` fragt einen anderen ab (gemessen). Direkt nach dem ersten Öffnen eines Ordners ist sie kurz leer, ohne `pending`; das Plugin fragt dann nach einer Sekunde noch einmal.
- `GET /api/integration` listet auch alle Modellanbieter (am Server gelesen: 341 Einträge). Ein Merkmal für Modellanbieter gibt es nicht; die Ansicht zeigt deshalb verbundene Einträge und nennt von den übrigen nur die Zahl. Einträge von MCP-Servern haben `metadata.source: "mcp"`.
- **Einen MCP-Server für einen Agenten sperren** (gemessen): `{ action: "<server>_*", resource: "*", effect: "deny" }` in den Regeln des Agenten; im Servernamen wird alles außer Buchstaben, Ziffern, `_` und `-` zu `_`. Der Agent sieht die Werkzeuge dann auch in Code Mode nicht, ein Aufruf endet mit „Unknown tool“ und erreicht den Server nicht. Ressourcen sind eigene Aktionen: `opencode_read_mcp_resource` mit `<server>:*` und `opencode_list_mcp_resources` mit `<server>`, dort mit dem ursprünglichen Namen. Beides wurde mit „Permission denied“ abgelehnt. Ohne Angabe eines Servers nennt `opencode_list_mcp_resources` alle Server als `resources`.
- **Prüfung im Moment der Nutzung** (gemessen): `permission.hook("evaluate")` sieht jeden MCP-Aufruf als `<server>_<tool>` mit `resources: ["*"]`, auch erlaubte und auch mit `codemode: false`; `effect: "deny"` samt `message` wirkt. Was eine Regel schon ablehnt, erreicht den Hook nicht. So bleiben auch Server gesperrt, die erst nach dem Aufbau der Regeln dazukommen.
- Agenten mit `* deny` brauchen für MCP-Werkzeuge zusätzlich `execute`. Jedes Werkzeug darin wird einzeln geprüft. `fetch` darin gilt als `webfetch`, kann aber auch senden; die Methode steht in `metadata.method`.
- **Verbinden** (gemessen, aus der GUI über HTTP, nur mit Attrappen): `POST …/connect/key` speichert sofort und nimmt auch einen leeren Schlüssel an; ein zweiter kommt dazu. `POST …/connect/oauth` liefert `attemptID`, `url`, `mode` und beim Modus `auto` meist `paste`; danach wird der Versuch abgefragt (`pending`, `complete`, `failed`), Abbrechen per `DELETE`, danach 404. Ein abgelehnter Code antwortet nur mit einer allgemeinen Meldung, der Versuch bleibt offen. `connect/command` läuft genauso und zeigt Ausgaben in `message`.
- Nach der Anmeldung verbindet sich ein MCP-Server von selbst. `DELETE /api/credential/{id}` trennt und setzt ihn auf `needs_auth`; eine unbekannte ID ergibt trotzdem 204.
- `POST /api/experimental/mcp/{server}/connect` und `/disconnect` wirken bis zum Neustart, auch bei ausgeschalteten und fehlgeschlagenen Servern.
- 13 von 355 nutzbaren Anmeldewegen verlangen ein Formular (`form`), etwa Cloud-Anbieter. Einen `command` hatte keiner der 343 Einträge.
- Testschlüssel standen danach nur in `opencode.db` von OpenCode, nicht in Plugin-Dateien oder Logs.
- Zugangsdaten bleiben in OpenCode. `ctx.integration.connection.resolve` kann sie im Klartext liefern und wird von diesem Plugin nicht verwendet.

## Offen, vor der Nutzung zu testen

1. ~~Meldet `ctx.event.subscribe` Läufe aus allen geöffneten Ordnern?~~ Ja, siehe „Gemessen“. Ob das auch für `permission.asked` gilt, ist offen; die Zentrale verlässt sich nicht darauf, sondern fragt zusätzlich alle 30 Sekunden ab.
2. ~~Für welche Ordner und Dateien kommt `filesystem.changed`?~~ Nur für einzeln angemeldete Dateien, siehe oben.
3. ~~Lässt sich ein MCP-Event-Auslöser aus dem Server-Teil anlegen?~~ Nein, siehe oben.
4. ~~Zählt der Verbrauch einer Session ihre Unter-Sessions mit?~~ Nein, siehe „Gemessen“.

## Gemessen (24.12.2026)

Mit einem Sonden-Plugin auf einem isolierten Server (OpenCode 2.6.7) und einem lokalen Ersatz-Modell:

- **Ein Abo genügt:** Jedes Plugin bekommt die Lauf-Events aller Ordner, auch wenn es nur in einem Ordner läuft. Wer je Ordner abonniert, zählt doppelt.
- **Beginn und Ende:** `time.busy` ist der Beginn, `time.idle` das Ende des letzten Laufs; die Events folgen wenige Millisekunden später. Aktiv ist eine Session, solange `idle` fehlt oder kleiner als `busy` ist.
- **`outcome` bleibt stehen:** Während eines neuen Laufs zeigt es noch das Ergebnis des vorigen.
- **Harter Absturz:** Danach bleibt `busy` größer als `idle`, obwohl nichts mehr läuft; ein Ende-Event kommt nicht nach.
- **Verbrauch:** Beim Start-Event enthält die Session meist noch den alten Stand (nicht garantiert), beim Ende-Event den neuen. Beim ersten Lauf kommt der Verbrauch für den automatischen Titel hinzu.
- **Unter-Sessions** (`parentID`) zählen nicht zum Verbrauch der übergeordneten Session.
- **Mehrere Prompts** in der Warteschlange können zu einem einzigen Lauf werden.
- **Routine:** Ihr Auftrag steht als Nachricht vom Typ `synthetic` mit `metadata.source: "automation"` in der Session.
- **Auslösender Auftrag:** Er ist die erste Nachricht vom Typ `user` oder `synthetic` ab `time.busy` und erscheint wenige Millisekunden nach dem Beginn. Aufträge, die einem laufenden Lauf beitreten, stehen dahinter; nach dem Lauf folgt eine Nachricht vom Typ `idle`. `created` des Start-Events ist gleich `time.busy`, das des Ende-Events gleich `time.idle`; der nächste Lauf begann frühestens 2 ms danach.
- **Eigene RPC-Events** erscheinen im Event-Stream als `rpc.<plugin>.<name>`, hier `rpc.agent-sidebar.changed`, einmal je offenem Ordner. Die Oberfläche hört darauf und lädt die Historie neu.
- **Löschen im Lauf:** Es folgen `interrupted` (`reason: "user"`) und `session.deleted`; die Session ist dann schon nicht mehr lesbar.

**Freigaben** (gleicher Aufbau, im Host-Smoke-Test geprüft):

- **`ctx.permission.list` sieht nur den Ordner, zu dem der Plugin-Kontext gehört.** Für Sessions anderer Ordner kommt ohne Fehler eine leere Liste. `src/shared-instance.ts` fragt deshalb alle offenen Ordner ab und antwortet dort, wo die Freigabe liegt. Über HTTP liefert `GET /api/session/{id}/permission` sie unabhängig vom angegebenen Ordner.
- **Shell:** `resources` enthält die einzelnen Teile (`touch a.txt`, `echo fertig`), nicht den ganzen Befehl. Er steht im Werkzeugaufruf, auf den `source` zeigt. Bei Dateiänderungen steht der Patch in `metadata.files`.
- **`always`** speichert für jeden Eintrag in `save` eine Regel für das ganze Projekt, etwa `touch *`. Sie gilt danach auch für andere Bots in diesem Projekt.
- **`reject`** ohne Nachricht beendet den Lauf (`interrupted`, `reason: "user"`).
- **Subagenten** fragen in ihrer eigenen Session (`parentID` zeigt auf den Bot). Sie haben eigene Rechte: Der eingebaute Agent `general` führte Shell-Befehle ohne Nachfrage aus, obwohl der startende Bot das Preset „Vorsichtig“ hatte. `src/subagent-permissions.ts` lässt deshalb jede Entscheidung zusätzlich für den Bot treffen; die strengere gilt. Wer einen Subagenten gestartet hat, liefert der Host nicht mit. Das Plugin merkt sich dafür beim Start-Event den Agenten des übergeordneten Chats. Fehlt dieses Event oder kommt es verspätet, zählt der Agent, den der Chat bei der ersten Prüfung hat.
- **`permission.hook("evaluate")`** darf asynchron sein, der Host wartet darauf. Er läuft erst, nachdem gespeicherte „Immer“-Regeln berücksichtigt sind: Setzt der Hook dann `ask`, wird trotz „Immer“ gefragt. Verbietet eine Regel den Aufruf, läuft der Hook gar nicht.
- **`ctx.permission.assert`** entscheidet für eine beliebige Session und einen beliebigen Agenten, mit denselben Regeln und gespeicherten Freigaben, und durchläuft denselben Hook. Setzt dieser `deny`, erscheint keine Frage. So erfährt das Plugin, was der Bot dürfte.
- Einen Agenten mit `mode: "primary"` startet der Host nicht als Subagenten. Mit einer Session löscht er auch ihre Unter-Sessions.

**Limits** (im Host-Smoke-Test geprüft):

- **Subagenten laufen im Hintergrund:** Der Lauf des Bots kann zu Ende sein, während sein Subagent noch arbeitet. Endet dieser, meldet OpenCode das dem Bot und löst damit einen weiteren Lauf aus. `src/limits.ts` zählt deshalb weiter, solange noch ein Subagent aktiv ist.
- **Verbrauch je Schritt:** Er kommt erst, wenn auch die Werkzeuge des Schritts fertig sind. Ein Lead, der auf ein Mitglied wartet, steht so lange noch beim alten Stand.
- **`ctx.session.interrupt`** stoppt auch einen Subagenten, dessen Bot nicht mehr läuft.

## Dauerbetrieb und Handy (Goal 6, gemessen mit 2.6.7 am isolierten Host)

- **Weboberfläche:** Der Server liefert sie selbst aus. Sie bietet dieses Plugin zum Einschalten an und führt es aus, auch bei 390 × 844 Punkten mit Touch; das Panel steht dort unter „More...“. Die Doku sagt für die Web-Fassung noch das Gegenteil. Nachricht senden, Freigabe in der Zentrale, Läufe sowie Routinen pausieren und fortsetzen funktionierten. Die Eingabetaste schickte dort nichts ab, der Knopf „Send“ schon.
- **Kopplung:** `POST /api/pair` oder `opencode pair` liefert einen Code für `/auth/connect/{code}`, der einmal gilt. Das so erhaltene Token überlebt einen Neustart des Dienstes und wird mit einem neuen Passwort ungültig. Im Log stand es nicht.
- **Ohne Anmeldung** antworten alle 214 in `/openapi.json` beschriebenen Methoden und die Datei selbst mit 401, nur die leere Weboberfläche lädt. Eine `OPTIONS`-Anfrage fremder Herkunft bekam kein `access-control-allow-origin`. In den Ordnern für Konfiguration, Daten, Zustand und Cache des Hosts standen weder Passwort noch Kopplungscode. 30 falsche Passwörter hintereinander wurden weder gebremst noch gesperrt.
- **Dienst:** `opencode service start` ist wiederholbar. Nach einem Absturz startet er nicht von selbst wieder.
- **Das Plugin lädt erst, wenn jemand es braucht.** Nach einem Neustart ohne verbundene App bleiben Datei-Auslöser stumm, und die Änderung wird nicht nachgeholt. Ein RPC-Aufruf (oder ein Lauf nach Zeitplan) lädt es; danach blieb es auch nach 6 Minuten ohne Client wach. Läufe nach Zeitplan starten ohne App, landen im Verlauf und werden durch Limits aufgehalten.

## Textfelder im Panel (2.7.0)

`view.Memo` muss die `Version()` der angezeigten Editoren berücksichtigen. Sie ändert sich laut GUI-Vertrag auch bei Fokus, Auswahl und Texteingabe über eine Eingabemethode. Mit `changed.Version()` allein blieb die Ansicht beim Klick auf das Feld im Cache: Der Mauszeiger löste eine Hervorhebung aus, die Tastatur blieb beim Canvas. Stabile Feldschlüssel und weniger Aktualisierungen durch `Sessions.Changed` reichten dafür nicht aus.

Im isolierten Webclient mit Chromium: Unter „Neues Team“ ließen sich Teamname, Emoji, Kurzbeschreibung, Teamziel und Arbeitsordner anklicken und bearbeiten. Nach Speichern und erneutem Öffnen waren alle fünf Werte erhalten. Bei 323 Pixeln Fensterbreite liegt der Ordnerknopf jetzt vollständig in der Karte. Die native Ordnerauswahl und die Desktop-App sind damit noch nicht geprüft.

## Tastatur und Screenreader (2.6.7)

Gemessen in der Weboberfläche mit Chromium, 1400×900. OpenCode zeichnet in ein Canvas und legt für Screenreader eigene Elemente daneben. Ein echter Screenreader wurde nicht benutzt.

- **`label` bei `ui.field`** wird nicht zum Namen: Das Textfeld heißt wie sein Platzhalter, ohne Platzhalter hat es keinen Namen. Darum steht jedes Feld in einer Gruppe (`role: "group"`) mit seinem Namen. Bei `mono` (Memory, Team-Board) legt OpenCode diese Gruppe selbst an. Bei `ui.select` kommt `label` an.
- **`selected`** kommt bei `role: "button"` nicht an. Die Auswahl steht deshalb im Namen („…, ausgewählt“).
- **`focusReturn`** wirkt nur, wenn auch der Knopf, der verschwindet, einen `key` hat, und zwar einen, den die nächste Ansicht nicht kennt. Bei gesperrten Knöpfen und solchen mit `loading` geht der Fokus vorher verloren.
- **`Layout.Focus(key)`** setzt den Fokus gezielt, auch gleich nach `Invalidate`, wenn das Ziel erst mit der nächsten Ansicht erscheint. Es scrollt nicht zum Ziel. Ein gerade gesperrter Knopf nimmt ihn erst, wenn er wieder freigegeben gezeichnet ist (0,1 s warten). `Layout.RegionFocused()` hilft nicht: Hat ein gesperrter Knopf den Fokus verloren, meldet es mal ja (Routine pausieren), mal nein (Integration ausschalten); `Composer.Focused()` und `Focused()` der eigenen Felder sagen laut Vertrag, ob jemand gerade schreibt. Im Browser ist das nicht bestätigt: Der simulierte Klick setzte den Fokus nicht in ein Feld.
- **Farben** (`Theme.Resolve`, Standardthema hell und dunkel), Kontrast auf den benutzten Flächen, nötig sind 4,5:1: `text-base` 4,8–6,9 (auf `surface-2` hell nur 4,49), `text-weak` 2,7–3,7, `text-weaker` 1,5–2,7, `status-warning` als Schrift hell 2,2–2,5, `status-danger-strong` auf den Flächen mit Fehlern ab 5,4. Das Panel benutzt deshalb nur `text-strong`, `text-base` und die Farben für Fehler. Andere Themen und die von OpenCode gezeichneten Knöpfe, Plaketten und Platzhalter sind nicht gemessen.
- **Überschriften** (`role: "heading"`) kommen an.

Ergebnis: Mit Tab erreichbar sind alle Bedienelemente der Agentenliste, des Agenten- und des Team-Editors. Nach „Zurück“ und „Abbrechen“ geht es bei bestehenden Einträgen beim Knopf weiter, der den Editor geöffnet hat, auch im Routinen-Editor. Nach „Speichern“ steht er auf dem gespeicherten Eintrag, auch auf einem neuen, nach „Löschen“ auf dem nächsten; das gilt für Agenten und Routinen gemessen, für Teams nur im Test. Wer inzwischen im Chat schreibt, wird nicht unterbrochen. Offen: Beim Öffnen einer Ansicht steht der Fokus vor dem Panel. Nach dem Speichern einer Routine liegt der Fokus richtig, die Ansicht steht aber oben. Zentrale und Integrationen sind ebenfalls vollständig erreichbar; nach Einschalten, Ausschalten, Pausieren, Fortsetzen und einem geschlossenen Dialog geht es dort weiter. Offen: Nach dem Beantworten einer Freigabe gibt es kein Ziel. Nicht gemessen: Freigaben und die Routinenansicht aus dem Menü.
