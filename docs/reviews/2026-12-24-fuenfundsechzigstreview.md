# Review 65 – Hinweise und Zähler

**Stand:** `feat/notices` · `a0a6c50` · Basis `100c51a` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig bestanden, **656/656 Tests in 43 Dateien**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🟠 W223 – Derselbe Fehler kann vor einem Erfolg erneut gemeldet werden**

`src/gui/notifications.ts:14, 82–83`

Der Vergleich berücksichtigt nur den unmittelbar vorherigen abgeschlossenen Lauf desselben Besitzers.

Bei **Fehler A → Fehler B → Fehler A** entstehen drei Hinweise. Laut beiden READMEs darf A erst nach einem erfolgreichen Lauf erneut gemeldet werden. Auch ein Teamlead-Wechsel verändert den Vergleichsschlüssel desselben Teams.

**Fix:** Bereits gemeldete Fehlerarten je Agent beziehungsweise Team bis zum nächsten Erfolg speichern. Beide Fälle testen.

**🟠 W224 – Fehlermeldungen können dem falschen Lauf zugeordnet werden**

`src/gui/notifications.ts:27, 62–77` · `gui/init.ts:1360–1365`

Der Nachrichtenspeicher verwendet ausschließlich die Session-ID. Scheitern zwei Läufe derselben Session vor dem nächsten erfolgreichen Historienabruf, überschreibt die zweite Meldung die erste. Beim anschließenden Durchlauf erhält der ältere Fehler die neuere Meldung.

Verspätete Events können außerdem eine alte Nachricht für einen späteren Fehler hinterlassen.

**Fix:** Nachrichten eindeutig einem Lauf zuordnen oder bei unklarer Zuordnung den allgemeinen Fehlertext verwenden.

**🟠 W225 – Neue Hinweise können beim Start verloren gehen**

`src/gui/notifications.ts:31–35, 67–71` · `gui/init.ts:314–353`

Die erste erfolgreiche Liste gilt vollständig als Startbestand. Scheitert der erste Abruf oder überholt ihn ein ereignisbedingter Abruf, werden inzwischen entstandene Freigaben und Fehler ebenfalls als bekannt behandelt. Bei Fehlern fehlt dann sogar der Zähler.

Umgekehrt können bei einer unvollständigen ersten Freigabeliste später sichtbar gewordene Altanfragen angekündigt werden.

**Fix:** Startbestand und während des Starts eingehende Ereignisse getrennt behandeln. Verzögerte, fehlgeschlagene und unvollständige Erstabrufe testen.

**🟠 W226 – Fehler werden im Hintergrund als gesehen markiert**

`gui/init.ts:298–302, 334–335`

`PanelState === "visible"` bestätigt die Sichtbarkeit des Panels innerhalb der Anwendung. Der Fensterfokus wird nicht geprüft.

Bleibt die Zentrale geöffnet, während der Nutzer in einer anderen Anwendung arbeitet, löscht jeder Historienabruf den Fehlerzähler wieder. Besonders betroffen sind gescheiterte Teilaufgaben, die bewusst keinen eigenen Hinweis auslösen.

**Fix:** Fensterfokus berücksichtigen (`ctx.FocusChanged`) und erst bei tatsächlich betrachteter Zentrale quittieren. Auch das Öffnen über Menü und Tastatur berücksichtigen.

### Folgepunkte

- **H138 – Unbegrenzter Nachrichtenspeicher:** `gui/init.ts:1365` speichert Fehlermeldungen sämtlicher lokalen Sessions, einschließlich fremder Chats. Ohne passenden Historieneintrag bleiben sie dauerhaft im Speicher. Zuordnung einschränken und Einträge begrenzen.
- **H139 – Dokumentation:** Der Host zeigt `Notifications.Notify` laut Vertrag nur bei nicht im Vordergrund befindlichem Fenster. Diese Einschränkung sowie die stille Behandlung des Startbestands in beiden READMEs ergänzen.
- **H130:** Das Zusammenfassen paralleler Aktualisierungen bleibt sinnvoll.

### Bestätigte Punkte

- Gruppierung von Freigaben nach Agent und Team sowie 120-Sekunden-Sperre mit Nachholung funktionieren in den geprüften Standardabläufen.
- Teilaufgaben erzeugen keinen eigenen Fehlerhinweis und werden gezählt.
- `Notify`, `PanelState` und `TitlebarItem.show` entsprechen dem installierten Host-Vertrag. `changed.Fire()` löst die erneute Titelleistenauswertung aus.
- Offene Freigaben haben Vorrang vor Fehlern; unvollständige Anzahlen erhalten korrekt ein `+`.

Keine Dateiänderungen, keine Git-Diffs, keine interaktive Desktop-Prüfung.

**Merge-Freigabe für `a0a6c50`: Nein. W223–W226 vor dem Merge beheben und erneut prüfen.**
