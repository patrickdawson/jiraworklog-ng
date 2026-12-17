# JiraWorklog Tracker

Eine lokale App zum Erfassen von Arbeitszeiten und direkten Buchen als Worklogs in Jira — ohne Cloud, ohne Account, ohne Abo. Läuft als Windows-Desktop-App mit Tray-Icon.

![JiraWorklog Tracker Screenshot](docs/readme-booking.png)

Änderungen pro Version stehen im [CHANGELOG](CHANGELOG.md).

---

## Features

### Zeiterfassung
- **Timer starten/stoppen** — Ein-Klick-Timer mit Live-Anzeige der laufenden Zeit
- **Beschreibungsformat** `Merksatz  ISSUE-123  Worklogtext` — Jira-Issue-Key wird automatisch aus der Beschreibung extrahiert
- **Vorschläge im Timer-Feld** — Beim Fokus zeigt das Feld die zuletzt genutzten Einträge der letzten 30 Tage, standardmäßig 15 (in den Einstellungen 1 bis 50) (mit Issue-Key bzw. Kategorie, Anzahl und Gesamtzeit). Tippen filtert, Pfeiltasten wählen, Enter startet den Timer.
- **Startzeit des laufenden Timers korrigieren** — Zu spät auf Start gedrückt? Die Startzeit lässt sich direkt nachträglich vorverlegen. Ein Klick auf „Gestartet“ zeigt zuerst die Uhrzeit, daneben das Datum.
- **Manuelle Einträge** — Zeiteinträge mit Start- und Endzeit manuell anlegen oder nachträglich bearbeiten. Das Feld „Beschreibung“ im Dialog zeigt dieselben Vorschläge wie das Timer-Feld. Ein Vorschlag übernimmt Beschreibung, Allgemein-Haken, Kategorie und Projekt; gespeichert wird erst mit „Speichern“.
- **Gruppen bearbeiten** — Einträge mit gleicher Beschreibung am selben Tag bilden eine Gruppe. „Gruppe bearbeiten“ ändert Beschreibung, Allgemein-Haken, Kategorie und Projekt aller Einträge der Gruppe auf einmal (auch mit Vorschlägen). Die Zeiten bleiben gleich. Passt die neue Beschreibung zu einer anderen Gruppe des Tages, werden beide zu einer Gruppe.
- **Einträge wiederholen** — Laufenden Timer mit gleicher Beschreibung eines bestehenden Eintrags neu starten
- **Verlauf im Zeitfenster** — Die Liste zeigt standardmäßig die letzten 30 Tage. „Weitere 90 Tage laden“ (`?days=120`) oder „Alles anzeigen“ (`?days=all`) erweitern das Fenster. Saldo und Buchungszähler gelten trotzdem immer für alle Tage.

### Kalender (Wochenansicht)

![Kalender-Wochenansicht](docs/readme-calendar.png)

- **Zeitstrahl pro Woche** — Eine Spalte pro Tag, Stunden auf der senkrechten Achse
- **Zeitachse zoomen** — Strg + Mausrad (oder Pinch auf dem Touchpad) zoomt um den Mauszeiger: hinein zeigt weniger Stunden mit Halb- und Viertelstundenlinien, heraus bis zum ganzen Tag. Das Mausrad allein scrollt. „Zoom zurücksetzen“ stellt die Startansicht wieder her.
- **Arbeitszeit pro Tag** — Der Tageskopf zeigt die erfasste Zeit des Tages ohne Pausen, inkl. laufendem Timer
- **Überschneidungen** — Überlappende Einträge stehen nebeneinander, die gemeinsame Zeit ist schraffiert
- **Lücken** — Nicht erfasste Zeit zwischen erstem und letztem Eintrag eines Tages erscheint grau gestrichelt umrandet
- **Pausen** — Konfigurierte Pausenfenster sind grau und zählen nicht als Lücke
- **Direkt korrigieren** — Klick auf einen Eintrag öffnet denselben Bearbeiten-Dialog wie in „Buchen“. Der laufende Timer wächst live mit, ist hier aber nicht bearbeitbar.
- **Abwesenheiten** — Klick auf einen Tageskopf trägt Urlaub, Krankheit oder einen Feiertag ein, oder öffnet die vorhandene Abwesenheit. Abwesende Tage sind grün hinterlegt, die Art steht im Tageskopf.

### Abwesenheiten
- **Urlaub, Krank, Feiertag** — Ein Eintrag hat Von, Bis, Art und eine optionale Notiz, für einen oder mehrere Tage. Eintragen per Klick auf einen Tag im Kalender (Von und Bis sind dann schon gesetzt) oder mit „Neue Abwesenheit“.
- **Übersicht** — Die Seite „Abwesenheiten“ in der Seitenleiste zeigt jede Abwesenheit mit ihren Arbeitstagen (Montag bis Freitag). Bearbeiten und Löschen direkt in der Liste. Zwei Abwesenheiten dürfen sich nicht überschneiden.
- **Wirkung** — Abwesende Tage zählen nicht in „Ø Arbeitszeit / Woche“ und senken das Wochensoll unter „Diese Woche“. Den Überstundensaldo ändern sie nicht, denn ein Tag ohne Buchung zählt dort ohnehin nicht.

### KPI-Dashboard
- **Heute erfasst** — Gesamte erfasste Zeit des aktuellen Tages (inkl. laufendem Timer) mit Fortschrittsbalken
- **Tagesziel** — Konfigurierbare Sollarbeitszeit pro Tag
- **Verbleibend bis Ziel** — Echtzeit-Countdown bis das Tagesziel erreicht ist
- **Überstundensaldo** — Kumuliertes Plus/Minus über alle erfassten Tage. Läuft live mit, solange ein Timer läuft.
- **Überstunden-Startwert** — Ein Saldo (±hh:mm) aus der Zeit vor der App lässt sich als Startwert eintragen

### Jira-Integration
- **Worklog-Vorschau** — Vor dem Buchen wird eine Vorschau aller zu buchenden Worklogs angezeigt
- **Tagesweise oder alles auf einmal buchen** — Pro Tag oder alle offenen Einträge in einem Schritt nach Jira übertragen
- **Buchungsmodi** — Einträge gleicher Beschreibung bündeln (gruppiert) oder jeden Eintrag einzeln buchen
- **Jira Cloud (Basic Auth)** — Atlassian-Konto-E-Mail und [API-Token](https://id.atlassian.com/manage-profile/security/api-tokens) (kein Bearer-PAT, kein Kontopasswort)
- **Zertifikatsprüfung** — Die App prüft das TLS-Zertifikat des Jira-Servers gegen den Windows-Zertifikatspeicher. Ein firmeneigenes Zertifikat muss dort als vertrauenswürdig hinterlegt sein. Fehlermeldungen unterscheiden zwischen Zertifikatsproblem und fehlender Verbindung. Eine Anfrage bricht nach 60 Sekunden ab.
- **Issue-Keys als Link** — Ein Klick auf einen Issue-Key öffnet das Issue in Jira im Browser
- **Status-Badges** — Jeder Eintrag zeigt deutlich ob er bereits gebucht (`gebucht`) oder noch offen (`offen`) ist
- **Force-Buchung** — Schalter in den Einstellungen, um bereits gebuchte Einträge erneut nach Jira zu senden. Er gilt nur bis zum nächsten App-Neustart. Solange er aktiv ist, zeigt „Buchen“ ein Warnbanner.

### „Allgemeines“ — lokal mit Kategorie
- **Checkbox „Als Allgemein speichern (nicht nach Jira buchen)“** — Im Timer, in der manuellen Anlage und im Bearbeiten-Dialog. Solche Einträge gehen **nicht** nach Jira.
- **Vier Kategorien** — `Projektorganisation`, `Implementierung`, `QA`, `Release`. Die Kategorie wird beim Eintrag gewählt und in der Liste als Badge gezeigt.
- **Flag wird beim Neustarten übernommen** — Der Play-Button eines Eintrags startet einen neuen Timer mit demselben Allgemeines-Status
- **Zählt nicht als offen** — Allgemeines-Einträge erscheinen nicht als ungebuchte Einträge
- **Axapta-Bericht als PDF** — Siehe [Auswertung](#auswertung). Damit wird die Zeit von Hand in einem externen Tool gebucht.

### Axapta-Projekte
- **Eigene Projektliste** — In den Einstellungen legst du die Projekte an, auf die du in Axapta buchst, unter einem Namen deiner Wahl (z. B. „tXp IV“). Die Axapta-Nummern stehen nicht im Tool. Das erste Projekt ist das Standardprojekt; anfangs gibt es nur „Standard“.
- **Zuordnung per Jira-Key** — Jedem Projekt lassen sich Jira-Projekt-Keys zuordnen (z. B. `TXR`). Ein Eintrag mit einem Issue dieses Keys gehört dann zu diesem Projekt, auch ein Allgemein-Eintrag. Alles andere gehört zum Standardprojekt.
- **Von Hand wählen** — Gibt es mehr als ein Projekt, zeigen Timer, manuelle Anlage, Bearbeiten- und Gruppen-Dialog ein Feld „Projekt“. „Automatisch“ nennt das zugeordnete Projekt; eine Auswahl übersteuert es. Die Liste in „Buchen“ zeigt das Projekt neben Issue-Key bzw. Kategorie.
- **Im Axapta-Bericht** — Die Zeiten stehen je Projekt, darunter je Kategorie.

### Auswertung
- **Zeit pro Ticket** — Balken pro Ticket und pro Allgemeines-Kategorie, in getrennten Abschnitten. Mit mehr als einem Axapta-Projekt steht oben je Projekt ein Block mit eigener Summe, darin Tickets und Allgemeines; ein Ticket mit Einträgen in zwei Projekten hat in jedem einen Balken. Je Abschnitt bis zu 12 Balken, der Rest lässt sich aufklappen. Ein Klick auf einen Balken zeigt seine Einträge, je 20 auf einmal mit „Weitere laden“.
- **Tagesbalkendiagramm** — Gearbeitete Zeit pro Tag der letzten 14 Tage als SVG-Balkendiagramm
- **Saldo-Verlauf** — Überstundensaldo am Ende jedes Tages im Zeitraum als Liniendiagramm. Die Werte sind absolut, der letzte Punkt entspricht der KPI. Ein grünes Band zeigt den erlaubten Saldo-Korridor (Standard 100 ± 40 h, in den Einstellungen änderbar). Die y-Achse zeigt diesen Korridor und wird nur größer, wenn der Saldo ihn verlässt. Außerhalb ist die Linie rot. Ein Tag ohne Buchung lässt den Saldo unverändert.
- **Zeitraum-Filter** — Woche, Sprint, Monat, YTD oder alle Daten, mit Vor/Zurück-Navigation
- **Sprints** — Sprint-Ankerdatum und Sprint-Länge (Tage) in den Einstellungen festlegen
- **Statistische KPIs** — Durchschnittliche Arbeitszeit pro Woche und pro Arbeitstag. Eine Woche sind 5 Arbeitstage; es zählen Montag bis Freitag bis heute und ab dem ersten Eintrag, ohne Abwesenheiten.
- **Quote konkrete Issues** — Anteil der Zeit auf echten Jira-Issues (statt Allgemeines), mit Zielwert in % und Diagramm pro Tag
- **Wochenstatus** — Verbleibende Zeit bis das Wochensoll erreicht ist. Abwesende Tage senken das Wochensoll.
- **Stundenzettel als PDF** — Alle Einträge des gewählten Zeitraums als PDF herunterladen
- **Axapta-Bericht als PDF** — Zeit pro [Axapta-Projekt](#axapta-projekte) und Kategorie für einen Monat, aufgeteilt in Blöcke von max. 24 h, mit Prüftabelle pro Tag und Projekt. Zeit auf konkreten Issues zählt als `Implementierung`.

### Pausen & Automatik
- **Automatische Pausenabzüge** — Konfigurierbare Pausenfenster (z. B. 12:00–13:00) werden automatisch von der Zeitberechnung abgezogen
- **Auto-Pause ein/aus** — Pausenabzug kann global deaktiviert werden
- **Befehlspalette (Strg+P)** — Öffnet auf jeder Seite eine durchsuchbare Liste der täglichen Aktionen: Timer stoppen, letzten Eintrag fortsetzen, einen zuletzt verwendeten Eintrag (auch per Issue-Key) neu starten oder mit dem getippten Text einen neuen Timer starten. Beim laufenden Eintrag ändert sie Beschreibung, Allgemein, Kategorie und Projekt. „Eintrag anlegen“ und „Nach Jira buchen“ öffnen den Dialog auf der Seite Buchen.
- **Kurze Einträge verwerfen** — Timer-Einträge kürzer als 1 Minute werden automatisch verworfen (zu kurz für Jira)

### Desktop-App (Windows)
- **Installer** — Installiert die App pro Benutzer nach `%LOCALAPPDATA%\JiraWorklog` (NSIS, kein Admin nötig). Eine neue Version installierst du einfach über die alte.
- **Umstieg von der Electron-Version** — Der Installer beendet und deinstalliert die alte Version (bis 0.8.0) selbst. Daten und Einstellungen bleiben, die Datenbank wird vorher gesichert (`jiraworklog.db.backup-electron-…`). War Autostart an, bleibt er an. Startmenü- und Desktop-Verknüpfung heißen wie vorher.
- **System-Tray** — Tray-Icon mit laufendem Timer. Timer stoppen, einen der letzten zehn Einträge unter „Zuletzt verwendet“ neu starten, Fenster zeigen oder beenden direkt aus dem Tray. Verwirft der Tray dabei einen Eintrag unter einer Minute, meldet das Fenster es.
- **Kompaktansicht (Strg+Umschalt+K)** — Verkleinert das Fenster auf den Timer, die heute erfasste Zeit gegen das Tagesziel und die letzten fünf Einträge, immer im Vordergrund. Ein Klick auf einen Eintrag startet ihn neu. Umschalten auch über „Ansicht → Kompaktansicht“, die Befehlspalette oder das Symbol „Volle Ansicht“ oben rechts. Modus, Größe und Position bleiben über einen Neustart erhalten. Das kleine Fenster lässt sich nicht maximieren und nicht auf Vollbild stellen; ein maximiertes oder Vollbild-Fenster kommt so zurück.
- **Schließen = Minimieren** — Das Fenster geht in den Tray, der Timer läuft weiter
- **Autostart** — Optional beim Windows-Anmelden starten, mit geöffnetem Fenster
- **Nur eine Instanz** — Ein zweiter Start holt das vorhandene Fenster nach vorne
- **Deutsches Menü** — Datei, Bearbeiten, Ansicht, Hilfe. Unter „Hilfe“: Anleitung (F1), Was ist neu, Datenordner öffnen, Über JiraWorklog. Tastenkürzel: Strg+P Befehlspalette, Strg+Umschalt+K Kompaktansicht, Strg+W Fenster schließen, Strg+Q Beenden, Strg+Plus/Minus/0 Zoom, F11 Vollbild

### Hilfe in der App
- **Anleitung** — Seite „Hilfe“ in der Seitenleiste mit Schritt-für-Schritt-Erklärungen
- **Was ist neu** — Zeigt dieses [CHANGELOG](CHANGELOG.md) in der App

### Einstellungen
- Regelarbeitszeit (für Überstundensaldo und Wochenstatus) und Überstunden-Startwert
- Tagesziel (für den KPI-Countdown)
- Mehrere Pausenfenster konfigurierbar
- Jira-URL, Atlassian-E-Mail, API-Token, Projekt-Keys, Buchungsmodus, „Verbindung testen“
- Axapta-Projekte: Name, zugeordnete Jira-Keys, Standardprojekt
- Sprint-Ankerdatum, Sprint-Länge und Ziel für die Quote konkreter Issues
- Saldo-Korridor für den Saldo-Verlauf: Mitte und Spanne ± in ganzen Stunden (Standard 100 ± 40)
- Darstellung: Farbschema (System, Hell oder Dunkel) und Anzahl der Vorschläge im Beschreibungsfeld (Standard 15, höchstens 50)
- Desktop: Autostart
- Datenpflege: alte Einträge löschen (Aufbewahrungsdauer in Tagen). Der Überstundensaldo bleibt dabei erhalten, weil die gelöschten Tage in den Startwert wandern.
- Gefahrenzone: Force-Buchung (gilt nur bis zum Neustart)

---

## Tech Stack

| Schicht     | Technologie                                 |
|-------------|---------------------------------------------|
| Desktop     | [Tauri 2](https://tauri.app) mit WebView2, NSIS-Installer pro Benutzer |
| Backend     | Rust (`crates/core`): Datenbank, Fachlogik, Jira-Client, PDF |
| Datenbank   | SQLite via [rusqlite](https://github.com/rusqlite/rusqlite) (gebündelt), Migrationen aus `drizzle/` |
| Jira        | [ureq](https://github.com/algesten/ureq) mit native-tls (Windows-Zertifikatspeicher) |
| PDF         | [pdf-writer](https://github.com/typst/pdf-writer) mit eingebetteter Schrift (Arimo) |
| Oberfläche  | [Vite](https://vite.dev) + [React 19](https://react.dev) + [Tailwind CSS 4](https://tailwindcss.com), TypeScript (`ui/`) |
| Typen       | [tauri-specta](https://github.com/specta-rs/tauri-specta) erzeugt `ui/src/bindings.ts` aus den Rust-Befehlen |
| Tests       | Rust-Unit-Tests, E2E mit [WebdriverIO](https://webdriver.io) + [tauri-driver](https://v2.tauri.app/develop/tests/webdriver/) (`e2e/`) |

Alles läuft **lokal** — kein Server, keine Cloud, keine externen Dienste außer deiner Jira-Instanz. Die App öffnet keinen Port und läuft nur als Desktop-App, nicht im Browser.

Daten: `%APPDATA%\jiraworklog-ng\jiraworklog.db` (derselbe Ordner wie bei der Electron-Version bis 0.8.0), Log `tauri-main.log` daneben.

---

## Schnellstart

Voraussetzungen (Windows):

- [Rust](https://rustup.rs) über rustup. Die Version ist in `rust-toolchain.toml` festgelegt (1.94.0), rustup lädt sie beim ersten Build selbst. Dazu die MSVC-Build-Tools („Desktop development with C++“).
- Node.js 24 (siehe `.node-version`)
- WebView2-Runtime (bei Windows 10/11 vorinstalliert)

```bash
# Abhängigkeiten installieren
npm install
npm --prefix ui install

# App im Entwicklungsmodus starten (Vite auf :1420 + App)
npm run tauri:dev
```

Ohne `JWL_DB_PATH` arbeitet die Dev-App auf der echten Datenbank in `%APPDATA%\jiraworklog-ng`. Zum Ausprobieren eine Kopie nehmen:

```bash
# Schreibgeschützter Schnappschuss der echten DB nach data/real-copy/ (Jira-Zugangsdaten geleert)
npm run db:realcopy

JWL_DB_PATH="$PWD/data/real-copy/jiraworklog.db" npm run tauri:dev
```

### Befehle

| Befehl | Zweck |
|---|---|
| `npm run tauri:dev` | Entwicklungsmodus (Vite + App, lädt bei Änderungen neu) |
| `npm run tauri:build` | Release-Build und Installer in `target/release/bundle/nsis/JiraWorklog_<version>_x64-setup.exe` |
| `npm run tauri:check` | Clippy (`-D warnings`), Rust-Tests, Lint und Typprüfung von UI und E2E |
| `npm run tauri:e2e` | E2E-Suite (vorher einmal `npm --prefix e2e install`); `JWL_E2E_RELEASE=1` testet einen Release-Build |
| `npm run tauri:bindings` | `ui/src/bindings.ts` nach Änderungen an Befehlen oder Typen neu erzeugen |
| `npm run db:realcopy` | Kopie der echten DB nach `data/real-copy/` |
| `npm run db:seed` / `db:unseed` | Beispieleinträge in `JWL_DB_PATH` (Standard `data/jiraworklog.db`) anlegen / entfernen |
| `npm run icons` | Tray-Icons (`assets/tray-*.png`) und `assets/icon.png` neu erzeugen |

### E2E-Tests

```bash
npm --prefix e2e install
npm run tauri:e2e
```

Die Suite baut eine eigene App-Variante (`target/e2e`, Cargo-Feature `e2e`), lädt `tauri-driver` und den passenden `msedgedriver` nach `target/tools` und startet die App pro Spec-Datei mit einer frischen Datenbank. Die Fenster erscheinen dabei kurz auf dem Bildschirm. Jira wird lokal gemockt.

Mehr zum Aufbau: [docs/tauri-migration.md](docs/tauri-migration.md).

### Jira Cloud

In den Einstellungen die Cloud-URL eintragen (z. B. `https://yourorg.atlassian.net`, ohne Pfad am Ende), Atlassian-E-Mail und API-Token hinterlegen, dann „Verbindung testen“.

### TLS

Jira Cloud nutzt öffentliche Zertifikate. Die App prüft das Zertifikat immer gegen den Windows-Zertifikatspeicher. Für ein On-Prem-Jira mit firmeneigener CA muss diese CA in Windows als vertrauenswürdig installiert sein (bei Firmenrechnern meist schon über die IT verteilt). `JIRA_TLS_STRICT` gibt es nicht mehr. Ein Proxy wird aus den üblichen Umgebungsvariablen übernommen.

---

## Beschreibungsformat

Standardmäßig wird die Beschreibung in drei Teile geparst:

```
Merksatz  ISSUE-123  Worklog-Kommentar für Jira
```

- **Merksatz** — freier Text zur eigenen Orientierung (wird lokal gespeichert, nicht nach Jira gesendet)
- **ISSUE-123** — Jira Issue-Key (muss einem der konfigurierten Projekt-Keys entsprechen)
- **Worklog-Kommentar** — Text der als Kommentar im Jira-Worklog erscheint (optional)

Fehlende Issue-Keys werden mit „kein Issue-Key" markiert und beim Buchen übersprungen.

### Allgemeines

Wenn die Checkbox **„Als Allgemein speichern“** am Eintrag (Timer, manuelle Anlage oder Bearbeiten-Dialog) gesetzt ist:

- wird der Issue-Key nicht aus der Beschreibung geparst,
- wird eine der vier Kategorien gewählt,
- bleibt der Eintrag **lokal** und wird nie nach Jira gebucht.

In der Eintragsliste erscheint statt „kein Issue-Key" die Kategorie als Badge. Die Zeit landet im Axapta-Bericht unter „Auswertung“.
