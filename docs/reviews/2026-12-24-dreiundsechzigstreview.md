# Review 63 – Nachprüfung

**Stand:** `feat/approvals` · `eb53a0b` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **651/651**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🔴 K176 – Unsichtbare Zielangaben weiterhin möglich**

`src/open-requests.ts:46, 102, 128`

`DECEPTIVE` überspringt unter anderem `U+200D` (Zero Width Joiner) und `U+061C` (Arabic Letter Mark). Auch `trim()` entfernt diese Zeichen nicht.

Damit kann beispielsweise `resources: ["\u200D"]` weiterhin als genehmigungsfähig gelten, obwohl kein sichtbares Ziel vorliegt.

**Fix:** Unicode-Eigenschaften wie `\p{Default_Ignorable_Code_Point}` berücksichtigen und beide Fälle als Regressionstests ergänzen.

### Erfolgreich korrigiert

- Leere und ausschließlich aus Leerzeichen bestehende Ressourcen und Regeln werden abgewiesen.
- H137: Bei mehreren Treffern erreicht der konkrete Hinweis auf den Chat den Nutzer.
- Keine weiteren Regressionen im geprüften Umfang festgestellt.

**Merge-Freigabe für `eb53a0b`: Nein. Ausschließlich die verbleibende Unicode-Lücke blockiert den Merge.**
