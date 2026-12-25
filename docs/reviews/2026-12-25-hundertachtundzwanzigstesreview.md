# Review 128 – Nachprüfung Fehlerhilfe

**Stand:** `docs/goal-7` · `f53f04b` auf `24615e6` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1116 Tests bestanden, 1 übersprungen**, 56 Dateien grün.

### Merge-Blocker

Keine.

K214 ist korrekt behoben: Der Text nennt in beiden Sprachen **Reload** / **Erneut laden**, und genau diesen Knopf zeigt `loadErrorView()` im blockierten Zustand (`gui/init.ts:1341–1344, 3123`); einen Refresh-Knopf gibt es dort nicht.

K215 ist ebenfalls behoben: Die Fehlerhilfe trennt jetzt **MCP-Server** und **Dienst**. Die genannten Server-Knöpfe **Sign in** (nur bei `needs_auth` mit `integrationId`) und **Try again** (bei `failed`/`needs_auth`) entsprechen `serverActions()` (`gui/init.ts:2405–2414`), und **Sign in again** / **Neu anmelden** ist der einzige Aktionsknopf auf Dienst-Karten mit Problem (`gui/init.ts:2456–2460`). **Enter code** wird nur bei tatsächlich angebotenem Code/Paste-Modus gezeigt (`gui/init.ts:2425`). Der neue Test in `tests/docs.test.ts:33–42` prüft die fett gesetzten Knopfnamen gegen die Locale-Texte; seine bekannte Grenze (nur Existenz, nicht die richtige Stelle) ist in `STATUS.md:84` zutreffend beschrieben und wurde manuell gegen die Oberfläche geprüft.

W285 ist übernommen (`CHANGELOG.md:12`: Tokens/Geld pro Lauf und Tag, Läufe pro Tag), H191 ebenfalls: FAQ steht unter „Offen“ (`PLAN.md:378`), und der Control-Center-Punkt nennt Integrationen mit Problemen (`CHANGELOG.md:11`).

### Folgepunkte

🟠 **W286 – „Repairs whatever is wrong with its account“ ist zu absolut und weicht von der deutschen Fassung ab**
`docs/TROUBLESHOOTING.md:77`, `docs/TROUBLESHOOTING.de.md:69`, Beleg `src/gui/connect.ts:158–160`

Für Dienste heißt es auf Englisch: „Whatever is wrong with its account, this is the button that repairs it.“ Tatsächlich filtert `connect()` Methoden mit Formular heraus und Umgebungsvariablen werden nicht über den Verbinden-Dialog verwaltet; ein Dienst, dessen einzige Methoden ein Formular oder eine Umgebungsvariable verlangen, führt auch nach **Sign in again** nur zur Meldung „… needs more details to connect …“ (die direkt darunter zitierte Ausnahme). Die deutsche Fassung sagt an dieser Stelle nur „der einzige Knopf dafür“ und ist damit zurückhaltender als der englische Text. **Fix:** Beide Fassungen angleichen und auf unterstützte Wege begrenzen, z. B.: „For a service, press **Sign in again**. If it only offers a form or environment variables, you will see the message below and need to connect it in OpenCode itself.“ (deutsch entsprechend); kein Blocker, da die Ausnahme unmittelbar darunter erklärt wird.

### Geprüft

- Der neue Dokumentationstest erfasst die fett gesetzten Knopfnamen und prüft sie gegen die Werte in `locales/en.json` bzw. `locales/de.json`; die bekannte Grenze (vorhandener Knopf am falschen Ort) ist dokumentiert und die Platzierung der Knöpfe wurde gegen `loadErrorView()`, `serverActions()`, `renderAttempt()` und die Dienst-Karten in `gui/init.ts` geprüft.
- Die inhaltlichen Ergänzungen zu MCP-Servern (Sign in ohne Knopf → Try again/Konfiguration, Fehler → Try again, Ausschalten nur bis Neustart) und Diensten (Sign in again) stimmen mit dem Code überein; auch die Hinweise zu **Enter code**, Formular-/Umgebungsdiensten und zur Konfiguration in OpenCode sind gedeckt.
- Die übrigen Fehlerhilfe-Anleitungen (Neustart, Sperre, Ladefehler, neuere Datenversion, Reparaturfall, Routinen, Limits, MCP-Regeln, Benachrichtigungen, Handy, Problembericht) sind unverändert korrekt und sicher; die deutsche und englische Fassung stimmen inhaltlich überein, abgesehen von der Formulierung aus W286 und weiterhin unterschiedlichen Zitatblöcken (ohne inhaltlichen Widerspruch).
- `CHANGELOG.md`, `PLAN.md` und `STATUS.md` sind konsistent zum Stand; die neue Testgrenze ist korrekt dokumentiert.

Keine Dateien geändert.

**Merge-Freigabe für `f53f04b`: Ja, unter Beachtung von W286 als Folgepunkt.**
