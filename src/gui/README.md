# Chat- & History-Hinweise (Arbeitsnotizen)

- „Neuer Chat“ (`rpc.newChat`) schiebt die bisherige Session-ID in `previousSessions` und legt eine neue Session mit Titel, Agent, Modell und Arbeitsordner an.
- „Frühere Chats“ (`rpc.listChats`) liefert nicht archivierte frühere Sessions (neueste zuerst) mit Titel und Erstellungsdatum.
- „Chat öffnen“ / Klick auf Karte öffnet weiterhin die aktuelle Session (bzw. legt sie an).
- Beim Löschen eines Agenten werden aktuelle und frühere Sessions entfernt und `previousSessions` bereinigt.
- Poll-Reconciliation in `src/gui/state.ts` erhält Objekt-Identität unveränderter Agenten/Teams, damit Listenzeilen und Unterbäume nicht unnötig neu aufgebaut werden.
- Die neue Psychoscript-GUI liegt unter `gui/init.ts` und nutzt die hier liegenden Helfer (`helpers.ts`, `state.ts`, `notifications.ts`) sowie den Avatar-Katalog aus `src/avatars.ts`.
