# Review 137 – Installation, Update und Rückkehr als Paket

**Stand:** `feat/updates` · `a5c1ab6` auf `b6cd45b` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1137 Tests bestanden, 1 übersprungen**, 56 Dateien grün. `scripts/package-smoke.mjs` wurde wie verlangt nicht ausgeführt, nur gelesen.

### Merge-Blocker

Keine.

Die Befehle und Aussagen decken sich im Wesentlichen mit Code, Skript und Messung: `opencode plugin add`, `check`, `update`, `remove` und `#<commit>` werden im Testskript genau so verwendet; der Agent bleibt nach Update, Entfernen und erneutem Hinzufügen auf dem alten Stand erhalten; die Oberfläche wurde aus dem Paket im Browser und von echtem GitHub geprüft, die Desktop-App ist überall korrekt als nicht geprüft markiert. Die Transientmeldung „No plugins found“ direkt nach dem Start ist in `docs/TROUBLESHOOTING*.md` und README aufgenommen; der Konflikt Verknüpfung + Paket ist als „check failed“ dokumentiert. Das Skript isoliert Daten über ein temporäres `HOME` und temporäre `XDG_CONFIG/DATA/STATE/CACHE`-Ordner, klont nur in ein temporäres Bare-Repository, legt den Test-Agenten nur in diesem Datenordner an und entfernt den Temp-Ordner im `finally`.

Die Nachbesserungen aus PR #34 sind bestätigt: `saveDraft()` hat den `if (state.saving) return;`-Schutz (`gui/init.ts:1034`), vor dem Anlegen wird die Liste frisch geladen und erneut geprüft (`gui/init.ts:1300–1302`), die Guide-Texte und Locales sagen „your files“/„deine Dateien“ statt „any files“, und der Guide nennt den Chat-Auswahldialog für bestehende Agenten (`docs/GUIDE.md:11`, `docs/GUIDE.de.md:11`). Der serverseitige Zwei-Fenster-Fall von W294 bleibt offen und ist in `STATUS.md:101` ehrlich vermerkt.

### Folgepunkte

🟠 **W296 – Rückkehr zu einem angepinnten Stand kann nach einer Datenumstellung in eine Sackgasse führen**
`README.md:50–57`, `README.de.md:54–61`, `docs/TROUBLESHOOTING.md:34`, `docs/TROUBLESHOOTING.de.md:34`, `scripts/package-smoke.mjs:86–89`

Ablauf: Ein Nutzer installiert `#<commit>`, eine neuere Version hat die Daten umgestellt, die ältere Version meldet „bitte Plugin aktualisieren“. Die Fehlerhilfe sagt `opencode plugin update`; das Testskript belegt aber ausdrücklich, dass `update` bei einem angepinnten `#<commit>` nur „No plugin updates“ meldet und den Stand nicht verlässt. Die README erwähnt zwar „bis du es wieder ohne Stand hinzufügst“, zeigt aber nicht die nötige Sequenz (angeheftete Kennung mit `#<commit>` entfernen, ohne Stand neu hinzufügen, vollständig neu starten). Auch nach den Rückkehrbefehlen in `README.md:52–55` fehlt der Hinweis, OpenCode vollständig neu zu starten; das Testskript startet zwischen allen Schritten den Dienst neu. Schließlich fehlt die konkrete Anleitung, die vor dem Update kopierte `~/.config/opencode/agent-sidebar`-Sicherung vor dem Start der älteren Version zurückzukopieren. Daten gehen durch das Fail-closed-Verhalten nicht verloren, aber der Nutzer bleibt ohne diese Schritte in einer nicht bedienbaren älteren Version hängen. **Fix:** Unpin-Sequenz, Restart nach jedem Wechsel und Wiederherstellung der Kopie im Vertriebs-/Fehlerhilfeabschnitt explizit nennen; `TROUBLESHOOTING` um den Fall „angeheftete Version“ ergänzen.

**H204 – Englische README hinkt bei Entfernen und Wechsel hinterher**
`README.md:213–221`, `README.md:73`, `README.de.md:310–312`, `docs/DEPLOYMENT.md:20`

- Der englische Abschnitt **Removing it** beschreibt weiterhin nur das Löschen des Klon-Symlinks; die deutsche Fassung nennt `opencode plugin remove github:Axe240-commits/open-code-bots` (mit `#<commit>`, falls so installiert) und den Symlink für Klone. Für Paketnutzer ist der englische Abschnitt damit sachlich unvollständig.
- Beim Wechsel vom Klon zum Paket wird nur zum Löschen des Symlinks aufgefordert; ein eventuell vorhandener Eintrag unter `plugins` in `opencode.jsonc` (Rückfallweg der Fehlerhilfe/alter Installationen) muss ebenfalls entfernt werden, sonst bleibt ein toter Pfad neben dem Paket. Außerdem nennt `docs/DEPLOYMENT.md:20` noch „verknüpften Plugin-Ordner“ als Voraussetzung, obwohl das Paket ohne Symlink funktioniert. Bitte angleichen.

**H205 – Paket-Betrieb nur im Browser geprüft, README formuliert für Desktop; Tag-Aussage ohne Messung**
`README.md:30–37`, `README.de.md:35–41`, `docs/DEPLOYMENT.md:55`

Die README richtet sich an **OpenCode Desktop** („quit the app … open the app again“), gemessen wurde die Paketoberfläche aber im Browser, nicht in der Desktop-App (`docs/DEPLOYMENT.md:55`, `STATUS.md:102`). Die Einschränkung sollte auch in der README-Installation stehen, wie zuvor bei der Klon-Installation. `docs/DEPLOYMENT.md:55` behauptet zudem, `#<commit>` **oder Tag** bleibe bei `update` stehen; `scripts/package-smoke.mjs` testet nur einen Commit, keinen Tag. Entweder Tag testen oder die Aussage streichen.

**H206 – `package-smoke` hängt bei der Dienstisolierung an Annahmen über `opencode service`**
`scripts/package-smoke.mjs:19–27, 71–96`

Die Datenisolierung ist sauber über temporäres `HOME`/`XDG_*` gelöst; das Skript schreibt weder ins Quell-Repo noch in den echten Plugin-Datenordner. Die Dienstbefehle (`service set port`, `restart`, `stop`) und `opencode api` laufen ebenfalls mit dieser Temp-Umgebung. Das Skript prüft aber nicht, dass der gestartete Dienst wirklich der eigene Prozess auf dem freien Port ist: `service stop` wird im `finally` auch bei einem Fehlschlag vor dem Start aufgerufen und sein Fehler verschluckt. Auf einem System, auf dem `opencode service` seinen Dienst global statt unter `HOME`/`XDG_STATE_HOME` verwaltet, könnte der echte Dienst neu gestartet/gestoppt oder `opencode api` gegen ihn sprechen und den Test-Agenten dort anlegen. Der gemessene Lauf war grün und die XDG-Isolation ist gesetzt; das ist ein Restrisiko. **Fix:** Eigenen Port/Prozess vor dem Stoppen verifizieren oder `opencode serve --port 0` mit eigener URL und Aufräumen verwenden; Fehler von `service stop` nicht stumm verschlucken.

Keine Dateien geändert.

**Merge-Freigabe für `a5c1ab6`: Ja, unter Beachtung von W296 und H204–H206 als Folgepunkten.**
