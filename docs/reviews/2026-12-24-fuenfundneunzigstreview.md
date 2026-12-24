# Review 95 – Nachprüfung der Routinen

**Stand:** `feat/routines` · `03f8a49` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **844/844 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

**K190 behoben:** `vacate()` bestätigt die beibehaltene Automation nach dem Aufräumen erneut. Der Regressionstest prüft den Chatwechsel, den dauerhaft gespeicherten Fremdvermerk und den Schutz vor späterer Löschung. Die weiteren Schreibstellen von `known` sind unauffällig.

### Folgepunkte

**H161 – Ungenaue Fehlermeldung** (`src/routines.ts:332`)
Auch eine verschwundene Automation wird als fremd gemeldet. Die Fälle bei Gelegenheit sprachlich unterscheiden.

Keine Dateien geändert.

**Merge-Freigabe für `03f8a49`: Ja.**
