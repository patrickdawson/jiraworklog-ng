import { Link } from "react-router";
import type { ReactNode } from "react";
import { Card, PageHeader } from "@/components/ui";

// Hand-written user guide, ported from src/app/hilfe/page.tsx. Keep it in sync
// with the "Features" part of README.md (see CLAUDE.md → User Docs). The
// in-page links scroll instead of setting `#id`: the hash holds the route.

const SECTIONS = [
  { id: "start", title: "Erste Schritte" },
  { id: "format", title: "Beschreibungsformat" },
  { id: "erfassen", title: "Zeit erfassen" },
  { id: "befehlspalette", title: "Befehlspalette" },
  { id: "allgemeines", title: "Allgemeines" },
  { id: "axapta", title: "Axapta-Projekte" },
  { id: "jira", title: "Nach Jira buchen" },
  { id: "farben", title: "Ticket-Farben" },
  { id: "kalender", title: "Kalender" },
  { id: "auswertung", title: "KPIs und Auswertung" },
  { id: "abwesenheiten", title: "Abwesenheiten" },
  { id: "pausen", title: "Pausen und Abwesenheit" },
  { id: "desktop", title: "Desktop-App" },
  { id: "einstellungen", title: "Einstellungen" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

export function HilfePage() {
  return (
    <main className="px-4 py-5 sm:px-8 sm:py-7 max-w-[920px]">
      <PageHeader
        title="Hilfe"
        subtitle="Anleitung zu den wichtigsten Funktionen"
        actions={
          <Link
            to="/hilfe/neu"
            className="px-3 py-1.5 rounded-lg text-[13px] font-medium border"
            style={{ borderColor: "var(--border)", color: "var(--text-2)" }}
          >
            Was ist neu
          </Link>
        }
      />

      <Card className="mb-5">
        <div
          className="text-[12px] font-medium mb-2"
          style={{ color: "var(--text-2)" }}
        >
          Inhalt
        </div>
        <ol className="grid grid-cols-2 gap-x-6 gap-y-1 text-[13.5px] list-decimal pl-5">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <SectionLink id={s.id}>{s.title}</SectionLink>
            </li>
          ))}
        </ol>
      </Card>

      <div className="flex flex-col gap-5">
        <Section id="start">
          <P>
            JiraWorklog erfasst deine Arbeitszeit lokal auf deinem Rechner. Du
            buchst sie danach als Worklogs nach Jira. Es gibt keine Cloud und
            kein Konto.
          </P>
          <Steps>
            <li>
              Öffne <Ui>Einstellungen</Ui> → <Ui>Jira-Anbindung</Ui>.
            </li>
            <li>
              Trage die Jira-URL ein, z. B.{" "}
              <Code>https://firma.atlassian.net</Code>. Schreibe keinen Pfad ans
              Ende.
            </li>
            <li>Trage die E-Mail deines Atlassian-Kontos ein.</li>
            <li>
              Lege einen{" "}
              <ExternalLink href="https://id.atlassian.com/manage-profile/security/api-tokens">
                API-Token
              </ExternalLink>{" "}
              an und trage ihn ein. Das Kontopasswort funktioniert nicht.
            </li>
            <li>
              Trage die Projekt-Keys ein, z. B. <Code>TX4B</Code>. Nur Issues
              dieser Projekte werden erkannt.
            </li>
            <li>
              Klicke auf <Ui>Verbindung testen</Ui> und dann auf{" "}
              <Ui>Speichern</Ui>.
            </li>
          </Steps>
          <P>
            Stelle unter <Ui>Arbeitszeit</Ui> auch deine Regelarbeitszeit und
            dein Tagesziel ein. Saldo und KPIs rechnen damit.
          </P>
        </Section>

        <Section id="format">
          <P>Die Beschreibung eines Eintrags hat drei Teile:</P>
          <pre
            className="my-3 px-4 py-3 rounded-lg text-[13px] overflow-x-auto"
            style={{ background: "var(--surface-2)" }}
          >
            Merksatz  ISSUE-123  Worklog-Kommentar für Jira
          </pre>
          <List>
            <li>
              <b>Merksatz</b> — freier Text für dich. Er bleibt lokal und geht
              nicht nach Jira.
            </li>
            <li>
              <b>ISSUE-123</b> — der Jira-Issue-Key. Er muss zu einem deiner
              Projekt-Keys passen. In der App ist der Key ein Link: Ein Klick
              öffnet das Issue im Browser.
            </li>
            <li>
              <b>Worklog-Kommentar</b> — erscheint als Kommentar im Jira-Worklog.
              Er ist optional.
            </li>
          </List>
          <P>
            Ohne Issue-Key zeigt der Eintrag <Ui>kein Issue-Key</Ui>. Beim
            Buchen wird er übersprungen.
          </P>
        </Section>

        <Section id="erfassen">
          <List>
            <li>
              <b>Timer</b> — Gib oben in <Ui>Buchen</Ui> eine Beschreibung ein
              und starte den Timer. Die Zeit läuft live mit.
            </li>
            <li>
              <b>Vorschläge</b> — Klicke in das Feld. Du siehst die zuletzt genutzten
              Einträge der letzten 30 Tage, standardmäßig 15. Wie viele, legst
              du unter <Ui>Einstellungen</Ui> → <Ui>Darstellung</Ui> fest
              (höchstens 50). Tippe zum Filtern. Wähle
              mit den Pfeiltasten. <Kbd>Enter</Kbd> startet den Timer.
            </li>
            <li>
              <b>Startzeit korrigieren</b> — Zu spät gestartet? Setze die
              Startzeit des laufenden Timers einfach früher. Klicke auf die
              Zeit neben <Ui>Gestartet</Ui>. Du tippst sofort die Uhrzeit, das
              Datum steht daneben.
            </li>
            <li>
              <b>Manuell anlegen</b> — Mit <Ui>Eintrag manuell anlegen</Ui> gibst
              du Beginn und Ende selbst ein.
            </li>
            <li>
              <b>Bearbeiten und löschen</b> — Klicke auf den Stift an einem
              Eintrag. Das Feld <Ui>Beschreibung</Ui> zeigt dieselben Vorschläge
              wie das Timer-Feld. Ein Vorschlag übernimmt Beschreibung,
              Allgemein-Haken, Kategorie und Projekt. Gespeichert wird erst mit{" "}
              <Ui>Speichern</Ui>.
            </li>
            <li>
              <b>Gruppe bearbeiten</b> — Einträge mit gleicher Beschreibung am
              selben Tag bilden eine Gruppe. Der Stift an der Gruppe öffnet{" "}
              <Ui>Gruppe bearbeiten</Ui>. Dort änderst du die Beschreibung aller
              Einträge auf einmal. Die Zeiten bleiben gleich. Passt die neue
              Beschreibung zu einer anderen Gruppe des Tages, werden beide eine
              Gruppe.
            </li>
            <li>
              <b>Wiederholen</b> — Der Play-Knopf an einem Eintrag startet einen
              neuen Timer mit derselben Beschreibung.
            </li>
            <li>
              <b>Verlauf</b> — Die Liste zeigt die letzten 30 Tage. Unten lädst
              du weitere 90 Tage oder alles. Saldo und Zähler gelten immer für
              alle Tage.
            </li>
          </List>
          <Hint>
            Ein Timer unter 1 Minute wird verworfen. Er ist zu kurz für Jira.
          </Hint>
        </Section>

        <Section id="befehlspalette">
          <P>
            <Kbd>Strg</Kbd>+<Kbd>P</Kbd> öffnet auf jeder Seite die
            Befehlspalette. Tippen filtert, die Pfeiltasten wählen,{" "}
            <Kbd>Enter</Kbd> führt aus, <Kbd>Esc</Kbd> schließt sie wieder.
          </P>
          <List>
            <li>
              <b>Timer</b> — <Ui>Timer stoppen</Ui> und{" "}
              <Ui>Letzten Eintrag fortsetzen</Ui>. Sobald du Text tippst,
              startet <Ui>Timer starten: „…“</Ui> einen neuen Timer mit diesem
              Text als Beschreibung.
            </li>
            <li>
              <b>Zuletzt verwendet</b> — Die Vorschläge aus dem Timer-Feld,
              durchsuchbar nach Beschreibung und Issue-Key. <Kbd>Enter</Kbd>{" "}
              startet den Eintrag neu, mit Kategorie und Projekt.
            </li>
            <li>
              <b>Laufender Eintrag</b> — Beschreibung, Allgemein, Kategorie
              und Projekt ändern. Die Änderung öffnet einen zweiten Schritt in
              der Palette; <Kbd>Esc</Kbd> führt zurück zur Liste.
            </li>
            <li>
              <b>Buchen</b> — <Ui>Eintrag anlegen</Ui> und{" "}
              <Ui>Nach Jira buchen</Ui> wechseln zur Seite <Ui>Buchen</Ui> und
              öffnen dort den Dialog.
            </li>
          </List>
        </Section>

        <Section id="allgemeines">
          <P>
            Manche Arbeit gehört zu keinem Jira-Issue. Dafür gibt es
            „Allgemeines“.
          </P>
          <List>
            <li>
              Setze den Haken <Ui>Als Allgemein speichern (nicht nach Jira
              buchen)</Ui>. Das geht im Timer, beim manuellen Anlegen und im
              Bearbeiten-Dialog.
            </li>
            <li>
              Wähle eine Kategorie: <Code>Projektorganisation</Code>,{" "}
              <Code>Implementierung</Code>, <Code>QA</Code> oder{" "}
              <Code>Release</Code>.
            </li>
            <li>
              Der Eintrag bleibt lokal. Er geht nie nach Jira und zählt nicht
              als offen.
            </li>
            <li>
              Die Zeit buchst du von Hand in Axapta. Den passenden Bericht
              findest du unter <SectionLink id="auswertung">Auswertung</SectionLink>.
            </li>
          </List>
        </Section>

        <Section id="axapta">
          <P>
            Buchst du in Axapta auf mehrere Projekte? Dann lege sie in den{" "}
            <SectionLink id="einstellungen">Einstellungen</SectionLink> unter{" "}
            <Ui>Axapta-Projekte</Ui> an.
          </P>
          <List>
            <li>
              Gib jedem Projekt einen Namen, z. B. „tXp IV“. Die
              Axapta-Nummer brauchst du nicht.
            </li>
            <li>
              Ordne einem Projekt Jira-Keys zu, z. B. <Code>TXR</Code>. Ein
              Eintrag mit einem Issue dieses Keys gehört dann dazu. Alles
              andere gehört zum ersten Projekt, dem Standard.
            </li>
            <li>
              Gibt es mehr als ein Projekt, hat jeder Eintrag das Feld{" "}
              <Ui>Projekt</Ui>. <Ui>Automatisch</Ui> nennt das zugeordnete
              Projekt. Wählst du ein anderes, gilt dieses.
            </li>
            <li>
              Der Axapta-Bericht zeigt die Zeiten je Projekt und darunter je
              Kategorie.
            </li>
          </List>
        </Section>

        <Section id="jira">
          <Steps>
            <li>
              Öffne <Ui>Buchen</Ui>. Offene Einträge haben das Badge{" "}
              <Ui>offen</Ui>, gebuchte das Badge <Ui>gebucht</Ui>.
            </li>
            <li>
              Buche einen einzelnen Tag oder alle offenen Einträge auf einmal.
            </li>
            <li>
              Prüfe die Vorschau. Sie zeigt jeden Worklog, der nach Jira geht.
            </li>
            <li>
              Klicke auf <Ui>Jetzt buchen</Ui>.
            </li>
          </Steps>
          <P>
            Unter <Ui>Einstellungen</Ui> → <Ui>Buchung</Ui> wählst du den Modus:
          </P>
          <List>
            <li>
              <b>Gebündelt</b> — Einträge mit gleicher Beschreibung werden ein
              Worklog.
            </li>
            <li>
              <b>Einzeln</b> — Jeder Eintrag wird ein eigener Worklog.
            </li>
          </List>
          <Hint>
            <b>Force-Buchung</b> (Einstellungen → Gefahrenzone) sendet auch
            gebuchte Einträge noch einmal. Sie gilt nur bis zum nächsten
            Neustart. Solange sie an ist, zeigt <Ui>Buchen</Ui> eine Warnung.
          </Hint>
          <P>
            Die App prüft das Zertifikat des Jira-Servers. Ein Jira mit
            firmeneigenem Zertifikat funktioniert nur, wenn Windows diesem
            Zertifikat vertraut. Sonst nennt die Fehlermeldung das Zertifikat.
            Erreicht die App den Server gar nicht, steht dort{" "}
            <Ui>Keine Verbindung zum Server. Bitte Jira-URL prüfen.</Ui> Eine
            Anfrage an Jira bricht nach 60 Sekunden ab.
          </P>
        </Section>

        <Section id="farben">
          <List>
            <li>
              Klicke auf den Punkt neben einem Ticket. Das geht in{" "}
              <Ui>Buchen</Ui> und im Bearbeiten-Dialog.
            </li>
            <li>
              Wähle eine von 8 Farben. Alle Einträge mit demselben Issue-Key
              bekommen sie. Allgemeines-Einträge bekommen eine Farbe pro
              Kategorie.
            </li>
            <li>
              <Ui>Standard</Ui> setzt die Farbe zurück.
            </li>
            <li>
              Die Farbe erscheint in der Liste, im Kalender und in der
              Auswertung.
            </li>
          </List>
        </Section>

        <Section id="kalender">
          <P>
            Der Kalender zeigt eine Woche als Zeitstrahl. Jeder Tag ist eine
            Spalte.
          </P>
          <List>
            <li>
              <b>Zoomen</b> — Halte <Ui>Strg</Ui> und drehe das Mausrad über dem
              Kalender. Auf dem Touchpad geht auch Zusammenziehen mit zwei
              Fingern. Hinein zeigt weniger Stunden, heraus mehr bis zum ganzen
              Tag. Die Zeit unter dem Mauszeiger bleibt stehen. Das Mausrad allein
              scrollt. <Ui>Zoom zurücksetzen</Ui> stellt die Startansicht wieder
              her.
            </li>
            <li>
              <b>Arbeitszeit</b> — Der Tageskopf zeigt unter dem Datum die
              Arbeitszeit des Tages. Pausen sind abgezogen. Ein laufender Timer
              zählt live mit.
            </li>
            <li>
              <b>Überschneidungen</b> — Einträge, die sich überlappen, stehen
              nebeneinander. Die gemeinsame Zeit ist schraffiert. Unter 1
              Minute zählt nicht. Der Tageskopf zeigt die Anzahl rot.
            </li>
            <li>
              <b>Lücken</b> — Zeit ohne Eintrag zwischen dem ersten und letzten
              Eintrag eines Tages ist grau gestrichelt umrandet. Ein Klick auf
              eine Lücke legt einen Eintrag an. Beginn und Ende sind schon
              gefüllt. Der Tageskopf zeigt die Anzahl gelb.
            </li>
            <li>
              <b>Pausen</b> — Deine Pausenfenster sind grau. Sie zählen nicht als
              Lücke.
            </li>
            <li>
              <b>Korrigieren</b> — Ein Klick auf einen Eintrag öffnet den
              Bearbeiten-Dialog. Den laufenden Timer bearbeitest du in{" "}
              <Ui>Buchen</Ui>.
            </li>
            <li>
              <b>Wochensaldo</b> — zeigt die Über- oder Minusstunden der Woche.
            </li>
            <li>
              <b>Abwesenheiten</b> — Ein Klick auf einen Tageskopf trägt Urlaub,
              Krankheit oder einen Feiertag ein (siehe{" "}
              <SectionLink id="abwesenheiten">Abwesenheiten</SectionLink>). Ein
              abwesender Tag ist grün hinterlegt, die Art steht im Tageskopf.
            </li>
          </List>
        </Section>

        <Section id="auswertung">
          <P>
            Oben in <Ui>Buchen</Ui> siehst du die KPIs für heute:
          </P>
          <List>
            <li>
              <b>Heute erfasst</b> und <b>Verbleibend bis Ziel</b> — mit dem
              Tagesziel aus den Einstellungen.
            </li>
            <li>
              <b>Überstundensaldo</b> — Plus oder Minus über alle Tage. Zeit aus
              der Zeit vor der App trägst du als Startwert ein.
            </li>
          </List>
          <P>
            In <Ui>Auswertung</Ui> wählst du einen Zeitraum: Woche, Sprint,
            Monat, YTD oder alles. Mit den Pfeilen blätterst du.
          </P>
          <List>
            <li>Arbeitszeit pro Tag als Balkendiagramm.</li>
            <li>
              <b>Saldo-Verlauf</b> — dein Überstundensaldo am Ende jedes Tages
              als Linie. Der letzte Punkt ist der aktuelle Saldo. Fährst du mit
              der Maus über die Linie, siehst du Datum und Wert. Ein Tag ohne
              Buchung ändert den Saldo nicht. Das grüne Band ist der erlaubte
              Korridor, z. B. 100 ± 40 Stunden. Die Achse zeigt nur dieses Band.
              Verlässt dein Saldo das Band, wird die Achse größer und die Linie
              rot. Mitte und Spanne stellst du unter <Ui>Sprint &amp; KPI</Ui>{" "}
              ein.
            </li>
            <li>
              <b>Ø Arbeitszeit / Woche</b> — Zeit im Zeitraum geteilt durch die
              Wochen. Eine Woche sind 5 Arbeitstage. Es zählen nur Montag bis
              Freitag bis heute und ab deinem ersten Eintrag. Abwesenheiten
              zählen nicht (siehe{" "}
              <SectionLink id="abwesenheiten">Abwesenheiten</SectionLink>). Arbeit
              am Wochenende erhöht den Wert.
            </li>
            <li>Durchschnitt pro Arbeitstag.</li>
            <li>
              <b>Diese Woche</b> — deine Zeit in dieser Woche und was bis zum
              Wochensoll fehlt. Jeder abwesende Arbeitstag senkt das Soll um
              deine Regelarbeitszeit.
            </li>
            <li>
              <b>Quote konkrete Issues</b> — Anteil der Zeit auf echten
              Jira-Issues. Das Ziel stellst du unter <Ui>Sprint &amp; KPI</Ui>{" "}
              ein. Dort legst du auch Sprint-Start und Sprint-Länge fest.
            </li>
            <li>
              <b>Zeit pro Ticket</b> — Balken pro Ticket und Kategorie, mit
              Anteil an der Gesamtzeit. Tickets und Allgemeines stehen in
              getrennten Abschnitten. Gibt es mehr als ein Axapta-Projekt, steht
              je Projekt ein Block mit seiner Summe, darin Tickets und
              Allgemeines. Ein Ticket mit Einträgen in zwei Projekten hat in
              jedem einen Balken. Jeder Abschnitt zeigt bis zu 12 Balken,
              den Rest fasst <Ui>Rest</Ui> zusammen. Ein Klick auf <Ui>Rest</Ui>{" "}
              zeigt alle Balken. Ein Klick auf einen Balken zeigt seine
              Einträge, je 20 auf einmal. <Ui>Weitere laden</Ui> zeigt die
              nächsten 20.
            </li>
            <li>
              <b>Stundenzettel</b> — alle Einträge des Zeitraums als PDF.
            </li>
            <li>
              <b>Axapta-Bericht</b> — Zeit pro{" "}
              <SectionLink id="axapta">Axapta-Projekt</SectionLink> und Kategorie
              für einen Monat, als PDF. Die Zeit ist in Blöcke von max. 24 h
              geteilt. Zeit auf konkreten Issues zählt als{" "}
              <Code>Implementierung</Code>.
            </li>
          </List>
        </Section>

        <Section id="abwesenheiten">
          <P>
            Urlaub, Krankheit und Feiertage trägst du im Kalender ein, auch über
            mehrere Tage.
          </P>
          <Steps>
            <li>
              Klicke im <Ui>Kalender</Ui> auf den Kopf des ersten Tages, z. B.{" "}
              <Ui>Mo 14.09.</Ui>. <Ui>Von</Ui> und <Ui>Bis</Ui> sind schon auf
              diesen Tag gesetzt.
            </li>
            <li>
              Für mehrere Tage stellst du <Ui>Bis</Ui> auf den letzten Tag, auch
              in einer späteren Woche.
            </li>
            <li>
              Wähle die <Ui>Art</Ui>: Urlaub, Krank oder Feiertag. Eine Notiz ist
              optional. Klicke <Ui>Speichern</Ui>.
            </li>
          </Steps>
          <List>
            <li>
              Ein Klick auf den Kopf eines abwesenden Tages öffnet die
              Abwesenheit. Dort änderst oder löschst du sie.
            </li>
            <li>
              Die Seite <Ui>Abwesenheiten</Ui> zeigt alle Abwesenheiten mit
              ihren Arbeitstagen. Mit dem Stift bearbeitest du eine, mit dem
              Kreuz löschst du sie. <Ui>Neue Abwesenheit</Ui> trägt eine ein,
              ohne dass du im Kalender blättern musst.
            </li>
            <li>
              Zwei Abwesenheiten dürfen sich nicht überschneiden.
            </li>
            <li>
              Abwesende Tage zählen nicht in <Ui>Ø Arbeitszeit / Woche</Ui> und
              senken das Wochensoll unter <Ui>Diese Woche</Ui>.
            </li>
            <li>
              Den Überstundensaldo ändert eine Abwesenheit nicht. Ein Tag ohne
              Buchung zählt dort ohnehin nicht.
            </li>
          </List>
        </Section>

        <Section id="pausen">
          <List>
            <li>
              <b>Pausenfenster</b> — z. B. 12:00–13:00. Die App zieht diese Zeit
              automatisch ab. Du kannst mehrere Fenster anlegen.
            </li>
            <li>
              <b>Auto-Pause</b> — schaltet den Abzug ganz ein oder aus.
            </li>
            <li>
              <b>Abwesenheit</b> — Nach Bildschirmsperre oder
              Standby ab 5 Minuten fragt die App, was mit der Zeit passiert. Die
              Zeit bleibt. Oder sie wird abgezogen und der Timer stoppt. Oder
              sie wird abgezogen und der Timer läuft als neuer Eintrag weiter.
            </li>
          </List>
          <P>
            Alles das stellst du unter <Ui>Einstellungen</Ui> →{" "}
            <Ui>Pausen</Ui> ein.
          </P>
        </Section>

        <Section id="desktop">
          <List>
            <li>
              <b>Tray</b> — Das Symbol unten rechts zeigt den laufenden Timer.
              Rechtsklick: Timer stoppen, Fenster zeigen, Beenden. Unter{" "}
              <Ui>Zuletzt verwendet</Ui> stehen die letzten zehn Einträge; ein
              Klick startet einen davon neu und stoppt den laufenden Timer.
              Verwirft das einen Eintrag unter einer Minute, meldet das
              Fenster es unten rechts.
            </li>
            <li>
              <b>Schließen</b> — Das Fenster geht nur in den Tray. Der Timer
              läuft weiter. Ganz beenden: Tray → <Ui>Beenden</Ui> oder Menü{" "}
              <Ui>Datei</Ui> → <Ui>Beenden</Ui>.
            </li>
            <li>
              <b>Autostart</b> — Startet die App beim Anmelden in Windows
              und öffnet ihr Fenster. Einschalten unter <Ui>Einstellungen</Ui> →{" "}
              <Ui>Desktop</Ui>.
            </li>
            <li>
              <b>Eine Instanz</b> — Ein zweiter Start holt das offene Fenster
              nach vorne.
            </li>
            <li>
              <b>Kompaktansicht</b> — <Kbd>Strg</Kbd>+<Kbd>Umschalt</Kbd>+
              <Kbd>K</Kbd> verkleinert das Fenster auf den Timer und die
              letzten fünf Einträge. Unter der Uhr steht, wie viel du heute
              erfasst hast und wie hoch dein Tagesziel ist; der Balken darunter
              zeigt den Fortschritt. Das Fenster bleibt über anderen Fenstern.
              Ein Klick auf einen Eintrag startet ihn neu. Dasselbe Kürzel,{" "}
              <Ui>Ansicht</Ui> → <Ui>Kompaktansicht</Ui>, die{" "}
              <SectionLink id="befehlspalette">Befehlspalette</SectionLink>{" "}
              oder das Symbol <Ui>Volle Ansicht</Ui> oben rechts holen das
              große Fenster zurück. Die
              App merkt sich Modus, Größe und Position auch über einen
              Neustart. Das kleine Fenster lässt sich nicht maximieren und
              nicht auf Vollbild stellen. War das große Fenster maximiert
              oder im Vollbild, kommt es so zurück.
            </li>
            <li>
              <b>Installieren und aktualisieren</b> — Eine neue Version
              installierst du einfach über die alte. Eine ältere
              Electron-Version (bis 0.8.0) beendet und entfernt der Installer
              selbst. Daten und Einstellungen bleiben, die Datenbank wird
              vorher gesichert. War Autostart an, bleibt er an.
            </li>
            <li>
              <b>Menü Hilfe</b> — öffnet diese Seite (<Kbd>F1</Kbd>), „Was ist
              neu“ und den Datenordner mit Datenbank und Logs.
            </li>
            <li>
              <b>Tastenkürzel</b> — <Kbd>Strg</Kbd>+<Kbd>P</Kbd> öffnet die{" "}
              <SectionLink id="befehlspalette">Befehlspalette</SectionLink>,{" "}
              <Kbd>Strg</Kbd>+<Kbd>Umschalt</Kbd>+<Kbd>K</Kbd> schaltet die
              Kompaktansicht, <Kbd>Strg</Kbd>+<Kbd>W</Kbd> schließt das
              Fenster in den Tray, <Kbd>Strg</Kbd>+<Kbd>Q</Kbd> beendet die App.{" "}
              <Kbd>Strg</Kbd>+<Kbd>+</Kbd>/<Kbd>-</Kbd>/<Kbd>0</Kbd> zoomt,{" "}
              <Kbd>F11</Kbd> schaltet Vollbild.
            </li>
          </List>
        </Section>

        <Section id="einstellungen">
          <List>
            <li>
              <b>Arbeitszeit</b> — Regelarbeitszeit, Tagesziel,
              Überstunden-Startwert.
            </li>
            <li>
              <b>Pausen</b> — Pausenfenster, Auto-Pause, Abwesenheit.
            </li>
            <li>
              <b>Jira-Anbindung</b> — URL, E-Mail, API-Token, Projekt-Keys.
            </li>
            <li>
              <b>Axapta-Projekte</b> — Name, zugeordnete Jira-Keys,
              Standardprojekt.
            </li>
            <li>
              <b>Buchung</b> — gebündelt oder einzeln.
            </li>
            <li>
              <b>Sprint &amp; KPI</b> — Sprint-Start, Sprint-Länge, Ziel der
              Quote und der Saldo-Korridor (Mitte und Spanne in Stunden).
            </li>
            <li>
              <b>Darstellung</b> — System, Hell oder Dunkel. Dazu die Anzahl
              der Vorschläge im Beschreibungsfeld (1 bis 50).
            </li>
            <li>
              <b>Datenpflege</b> — alte Einträge löschen. Der Saldo bleibt
              erhalten.
            </li>
          </List>
          <P>
            Nach einer Änderung erscheint unten eine Leiste mit{" "}
            <Ui>Verwerfen</Ui> und <Ui>Speichern</Ui>. Verlässt du die Seite
            ohne Speichern, fragt die App vorher.
          </P>
        </Section>
      </div>

      <div
        className="mt-6 text-[12px] flex gap-3"
        style={{ color: "var(--text-3)" }}
      >
        <span>JiraWorklog v{__APP_VERSION__}</span>
        <Link to="/hilfe/neu" style={{ color: "var(--accent)" }}>
          Was ist neu
        </Link>
      </div>
    </main>
  );
}

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const index = SECTIONS.findIndex((s) => s.id === id);
  return (
    <section id={id} className="scroll-mt-6">
      <Card>
        <h2 className="text-[16px] font-semibold mb-3">
          {index + 1}. {SECTIONS[index].title}
        </h2>
        <div className="text-[13.5px] leading-relaxed">{children}</div>
      </Card>
    </section>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p className="my-2">{children}</p>;
}

function List({ children }: { children: ReactNode }) {
  return <ul className="my-2 pl-5 list-disc flex flex-col gap-1">{children}</ul>;
}

function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="my-2 pl-5 list-decimal flex flex-col gap-1">{children}</ol>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <div
      className="mt-3 px-3 py-2 rounded-lg text-[13px]"
      style={{ background: "var(--warn-soft)", color: "var(--text)" }}
    >
      {children}
    </div>
  );
}

/** Name of a button, field or page as it appears in the app. */
function Ui({ children }: { children: ReactNode }) {
  return <span className="font-medium">„{children}“</span>;
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code
      className="px-1 py-0.5 rounded text-[12.5px]"
      style={{ background: "var(--surface-2)" }}
    >
      {children}
    </code>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd
      className="px-1.5 py-0.5 rounded border text-[12px]"
      style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}
    >
      {children}
    </kbd>
  );
}

/** Jumps to a section of this page. */
function SectionLink({ id, children }: { id: SectionId; children: ReactNode }) {
  return (
    <a
      href={`#${id}`}
      onClick={(e) => {
        e.preventDefault();
        document.getElementById(id)?.scrollIntoView();
      }}
      style={{ color: "var(--accent)" }}
    >
      {children}
    </a>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      style={{ color: "var(--accent)" }}
    >
      {children}
    </a>
  );
}
