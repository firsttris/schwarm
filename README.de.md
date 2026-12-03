<div align="center">

<h1>Eine ruhige Weboberfläche für qBittorrent.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-list-dark.png">
  <img src="docs/screenshots/desktop-list-light.png" alt="Schwarm, eine moderne Weboberfläche für qBittorrent: Torrent-Liste mit Filtern, Fortschritt, Tempo und Ratio" width="900">
</picture>

**Eine moderne Alternative zur Weboberfläche von qBittorrent, für Computer und Handy.**

Torrents in einer klaren Liste verwalten, mit Filtern, Details, Kontextmenü und Drag & Drop, und jede Funktion
der qBittorrent-Weboberfläche bleibt erreichbar. Statische Dateien, die qBittorrent selbst ausliefert: kein
Server, kein Container, nichts extra.

[![CI](https://github.com/firsttris/schwarm/actions/workflows/ci.yml/badge.svg)](https://github.com/firsttris/schwarm/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/firsttris/schwarm?logo=github&label=release)](https://github.com/firsttris/schwarm/releases/latest)
[![Lizenz: AGPL-3.0](https://img.shields.io/badge/Lizenz-AGPL--3.0-blue)](LICENSE)
[![Doku](https://img.shields.io/badge/Doku-firsttris.github.io%2Fschwarm-4f46e5?logo=zensical&logoColor=white)](https://firsttris.github.io/schwarm/)
[![qBittorrent 5.x](https://img.shields.io/badge/qBittorrent-5.x-2f67ba)](https://www.qbittorrent.org)

[Warum?](#warum-schwarm) •
[Funktionen](#funktionen) •
[Schnellstart](#schnellstart) •
[FAQ](#faq) •
[Dokumentation](https://firsttris.github.io/schwarm/) •
[Entwicklung](#entwicklung)

🖼️ **[Rundgang in Bildern](https://firsttris.github.io/schwarm/screenshots.html)**: Liste, Details, Hinzufügen, Suche, RSS und Einstellungen, auf Computer und Handy

<sub>English: a calm, modern web UI for qBittorrent, for the desktop and the phone, in German and English. **[English version](README.md)**</sub>

</div>

> [!NOTE]
> **qBittorrent 5.x:** Gebaut ist Schwarm für qBittorrent 5.3 (WebUI-API 2.16); ab 5.0 sollte es gehen.
> qBittorrent 4.x nutzt ältere API-Namen für Starten und Stoppen und wird nicht unterstützt.

## Warum Schwarm?

**Alles, was qBittorrent kann, das Häufige zuerst.** 🐝

Die eingebaute Weboberfläche von qBittorrent zeigt alles auf einmal, VueTorrent ist bunt und dicht.
Schwarm lässt jede Funktion erreichbar, stellt aber das Häufige nach vorn und das Seltene eine Ebene
tiefer.

**Für wen?** Alle, die qBittorrent auf einem Server, einem NAS oder in Docker betreiben und im Browser
bedienen, am Rechner oder am Handy. Läuft überall, wo qBittorrent läuft: Linux, Windows, macOS, NAS,
Docker (`linuxserver/qbittorrent`), auch hinter einem VPN-Container wie gluetun.

- **Ruhig**: neutrale Farben, verständliche Wörter statt Fachjargon („Der Reihe nach laden“ statt
  „Sequential download“), Farbe nur, wo sie etwas bedeutet (Fehler, Verbindung)
- **Schnell auch mit Tausenden Torrents**: virtualisierte Liste, nur Änderungen von qBittorrent werden
  geladen
- **Auch fürs Handy**: Liste, Details im Vollbild, langer Druck für Aktionen, Leiste unten
- **Nichts zu betreiben**: ein Ordner mit statischen Dateien, den qBittorrent als alternative
  Weboberfläche ausliefert

## Funktionen

Kurz je Bereich; die Details stehen auf der verlinkten Seite der [Dokumentation](https://firsttris.github.io/schwarm/) (englisch).

| Bereich | Was Schwarm kann |
|---|---|
| 📋 [Torrent-Liste](https://firsttris.github.io/schwarm/guide.html#torrent-list) | Tabelle mit 25 Spalten zur Wahl; Filter für Status, Kategorien, Tags und Tracker, ein Filterfeld für Name, Speicherort oder Hash (auch als regulärer Ausdruck); jede Aktion im Kontextmenü, Zeilenmenü und in der Werkzeugleiste; Warteschlange per Ziehen; Tastaturkürzel |
| 🔎 [Details](https://firsttris.github.io/schwarm/guide.html#details) | Tempo-Diagramm, Kennzahlen und Stückchen; Dateibaum mit Prioritäten, viele Dateien auf einmal umbenennen mit Vorschau, fertige Dateien im Browser herunterladen; Peers und Tracker |
| ➕ [Torrents hinzufügen](https://firsttris.github.io/schwarm/guide.html#adding-torrents) | Magnet-Links, URLs und .torrent-Dateien, auch mehrere oder einfach auf die Seite gezogen; Größe und Dateiliste vor dem Start; Ordner auf dem Server als Vorschläge mit freiem Platz |
| ⚙️ [Ordnen und Tempo](https://firsttris.github.io/schwarm/guide.html#organising-and-speed) | Kategorien und Tags in einem Dialog; langsamer Modus mit einem Klick, Limits und Zeitplan; alle starten, alle stoppen |
| 🔍 [Suche](https://firsttris.github.io/schwarm/guide.html#search) | Über die Such-Plugins von qBittorrent, mit Filtern für Quelle, Seeds und Größe; Plugins auswählen, einschalten, aktualisieren, hinzufügen und entfernen |
| 📰 [RSS](https://firsttris.github.io/schwarm/guide.html#rss) | Feeds und Artikel in drei Spalten; [Auto-Downloader](#rss-regeln-mit-live-vorschau) mit Live-Vorschau; „Regel daraus machen“ an jedem Artikel |
| 🛠️ [Einstellungen](https://firsttris.github.io/schwarm/guide.html#settings) | Das Übliche in einfachen Worten; alle 240 Optionen von qBittorrent in einer durchsuchbaren Liste; API-Schlüssel für Programme wie Sonarr; Änderungen gesammelt speichern; Netzwerk und Port hinter einem VPN gesperrt |
| 📱 [Überall](https://firsttris.github.io/schwarm/guide.html#everywhere) | Handy-Ansicht, hell, dunkel oder wie das System, Deutsch und Englisch, [als App installierbar](https://firsttris.github.io/schwarm/install.html#as-an-app) |
| 🧰 [Alles andere](https://firsttris.github.io/schwarm/guide.html#everything-else) | Statistik, Protokoll von qBittorrent und gesperrte Peers, Torrents aus Dateien auf dem Server erstellen, Cookies, Über, Abmelden und qBittorrent beenden |

Außerdem: Anmeldung nur, wenn qBittorrent danach fragt (nicht in freigegebenen Netzen), im Browser
gespeichert nur Anzeige-Einstellungen (Design, Sprache, Spalten), nichts wird von anderen Adressen
geladen (Schriften und Icons sind dabei); jede Funktion von qBittorrent und ihr Platz in Schwarm in der
[Funktionsübersicht](https://firsttris.github.io/schwarm/features.html).

### RSS-Regeln mit Live-Vorschau

Der Auto-Downloader zeigt schon beim Tippen für jeden aktuellen Artikel, ob die Regel ihn nimmt und
warum nicht („fehlt: desktop“, „ausgeschlossen: arm64“). Folgenfilter, jede Folge nur einmal,
Kategorie, Ordner, Tags, Pause danach; klonen, importieren und exportieren. „Regel daraus machen“ an
jedem Artikel schlägt eine Regel aus dem Titel vor ([RSS](https://firsttris.github.io/schwarm/guide.html#rss)).

## Bilder

<table>
  <tr>
    <td colspan="2"><a href="docs/screenshots/desktop-details-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-details-dark.png"><img src="docs/screenshots/desktop-details-light.png" alt="Torrent-Details mit Tempo-Diagramm, Kennzahlen und Stückchen"></picture></a><br><sub><b>Details</b>: Tempo-Diagramm, Kennzahlen und Stückchen, der Rest aufklappbar</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/desktop-menu-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-menu-dark.png"><img src="docs/screenshots/desktop-menu-light.png" alt="Kontextmenü für zwei ausgewählte Torrents mit den erweiterten Optionen"></picture></a><br><sub><b>Kontextmenü</b>: jede Aktion für die ausgewählten Torrents</sub></td>
    <td width="50%"><a href="docs/screenshots/desktop-add-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-add-dark.png"><img src="docs/screenshots/desktop-add-light.png" alt="Dialog „Torrent hinzufügen“ mit Magnet-Link, Kategorie und Ordner"></picture></a><br><sub><b>Torrent hinzufügen</b>: Magnet-Link, Kategorie und Ordner</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/desktop-rules-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-rules-dark.png"><img src="docs/screenshots/desktop-rules-light.png" alt="RSS-Regel des Auto-Downloaders mit Live-Vorschau, welche Artikel sie nimmt"></picture></a><br><sub><b>RSS-Regeln</b>: welche Artikel eine Regel nimmt, und warum nicht</sub></td>
    <td width="50%"><a href="docs/screenshots/desktop-settings-all-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-settings-all-dark.png"><img src="docs/screenshots/desktop-settings-all-light.png" alt="Alle Optionen von qBittorrent, gesucht nach Port"></picture></a><br><sub><b>Alle Optionen</b>: jede Einstellung von qBittorrent, durchsuchbar</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/phone-list-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-list-dark.png"><img src="docs/screenshots/phone-list-light.png" alt="Torrent-Liste auf dem Handy mit Status-Reitern und Leiste unten" width="320"></picture></a><br><sub><b>Am Handy</b>: Liste mit Status-Reitern und Leiste unten</sub></td>
    <td width="50%"><a href="docs/screenshots/phone-details-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-details-dark.png"><img src="docs/screenshots/phone-details-light.png" alt="Torrent-Details auf dem Handy" width="320"></picture></a><br><sub><b>Details am Handy</b>: im Vollbild</sub></td>
  </tr>
</table>

## Schwarm und die Alternativen

Schwarm ist für alle, die eine aufgeräumte, moderne Oberfläche für qBittorrent wollen, auch am Handy.

| | Was es ist | Was Schwarm anders macht |
|---|---|---|
| [qBittorrent WebUI](https://github.com/qbittorrent/qBittorrent) | Die eingebaute Weboberfläche, wie das Desktop-Programm | Weniger auf einmal, Handy-Ansicht, verständliche Wörter |
| [VueTorrent](https://github.com/VueTorrent/VueTorrent) | Beliebte Alternative mit vielen Optionen | Ruhiger, neutraler Look im Stil von shadcn/ui, Tabelle mit Tastatur |

## Schnellstart

Schwarm ist ein Ordner mit statischen Dateien (`schwarm/` mit `public/` darin), den qBittorrent als
alternative Weboberfläche ausliefert. Du brauchst qBittorrent 5.x mit eingeschalteter Web UI.

Such dir den Weg aus, der zu deinem qBittorrent passt:

- **Docker (`linuxserver/qbittorrent`):** `DOCKER_MODS=tristanteu/schwarm:latest` in die Umgebung des
  Containers schreiben und ihn neu erstellen; die [Docker-Mod](docker/README.md) richtet Schwarm bei
  jedem Start ein und aktualisiert es. Das Image gibt es auch unter `ghcr.io/firsttris/schwarm`.
- **Von Hand:** `schwarm-vX.Y.Z.zip` aus dem [neuesten Release](https://github.com/firsttris/schwarm/releases/latest)
  laden, dort entpacken, wo qBittorrent es lesen kann, dann **Optionen → Web UI → Alternative Web UI
  verwenden** mit dem Pfad zum Ordner `schwarm`. Siehe [By hand](https://firsttris.github.io/schwarm/install.html#by-hand).
- **Andere Docker-Images** (z. B. `hotio/qbittorrent`): ins Config-Volume entpacken, z. B. nach
  `/config/schwarm`, und diesen Pfad als alternative Weboberfläche eintragen:

  ```bash
  cd /pfad/zur/qbittorrent/config && curl -L -o schwarm.zip \
    "$(curl -s https://api.github.com/repos/firsttris/schwarm/releases/latest | grep -o 'https://[^"]*schwarm-v[^"]*\.zip')" \
    && unzip -o schwarm.zip && rm schwarm.zip
  ```

Danach die Weboberfläche neu laden und wie gewohnt anmelden: Schwarm nutzt die Anmeldung von
qBittorrent. Zurück geht es, indem du die Zeile der Docker-Mod wieder herausnimmst oder den Haken bei
„Alternative Web UI verwenden“ entfernst. Am Handy kannst du es zum Startbildschirm hinzufügen
([As an app](https://firsttris.github.io/schwarm/install.html#as-an-app)).

> [!IMPORTANT]
> Der Pfad der alternativen Weboberfläche ist der Ordner `schwarm`, der `public/` **enthält**, nicht
> `public/` selbst. Über HTTPS (z. B. hinter einem Reverse-Proxy) startet Schwarm als App auch, wenn
> qBittorrent nicht erreichbar ist.

## FAQ

<details>
<summary><b>Was kostet Schwarm?</b></summary>

Nichts: Es ist Open Source (AGPL) und braucht nichts außer qBittorrent.
</details>

<details>
<summary><b>Gibt es eine moderne Weboberfläche für qBittorrent?</b></summary>

Ja: Schwarm ersetzt die eingebaute Oberfläche als „alternative Web UI“ von qBittorrent. Es nutzt
dieselbe WebUI-API, es muss nichts weiter installiert werden.
</details>

<details>
<summary><b>Läuft Schwarm mit qBittorrent in Docker?</b></summary>

Ja. Bei `linuxserver/qbittorrent` `DOCKER_MODS=tristanteu/schwarm:latest` in die Umgebung schreiben
([Docker-Mod](docker/README.md)). Bei anderen Images den entpackten Ordner ins Config-Volume legen
(`/config/schwarm`) und diesen Pfad als alternative Web UI eintragen.
</details>

<details>
<summary><b>Welche qBittorrent-Version brauche ich?</b></summary>

Gebaut ist es für qBittorrent 5.3 (WebUI-API 2.16). qBittorrent ab 5.0 sollte gehen; 4.x nutzt ältere
API-Namen für Starten und Stoppen.
</details>

<details>
<summary><b>Braucht es einen eigenen Server oder eine eigene Anmeldung?</b></summary>

Nein. qBittorrent liefert die Dateien aus und übernimmt die Anmeldung. Schwarm fragt nur dann nach
einer Anmeldung, wenn qBittorrent es tut (nicht in freigegebenen Netzen).
</details>

<details>
<summary><b>Geht es hinter einem VPN-Container wie gluetun?</b></summary>

Ja. Ist qBittorrent an ein VPN-Netzwerk gebunden (z. B. `tun0`), sperrt Schwarm Netzwerk und Port in
den Einstellungen, damit man sie nicht aus Versehen ändert.
</details>

## Dokumentation

Alles im Detail, mit Suche (englisch): **https://firsttris.github.io/schwarm/**. Zum Einstieg
[Install](https://firsttris.github.io/schwarm/install.html) und die
[Features](https://firsttris.github.io/schwarm/guide.html); alle Bilder unter
[Screenshots](https://firsttris.github.io/schwarm/screenshots.html), Fragen in der
[FAQ](https://firsttris.github.io/schwarm/faq.html).

## Entwicklung

[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)](https://bun.sh)
[![React](https://img.shields.io/badge/React-149eca?logo=react&logoColor=white)](https://react.dev)
[![TanStack](https://img.shields.io/badge/TanStack-Router%20%7C%20Query%20%7C%20Table-ff4154?logo=reactquery&logoColor=white)](https://tanstack.com)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-shadcn%2Fui-06b6d4?logo=tailwindcss&logoColor=white)](https://ui.shadcn.com)

Voraussetzungen: [Bun](https://bun.sh) 1.4.

```bash
git clone https://github.com/firsttris/schwarm && cd schwarm
bun install
bun run dev   # Vite auf http://localhost:5173 mit einem Schein-qBittorrent (dev/mock-server.ts)
```

`MOCK_AUTH=1 bun run dev` fragt nach einer Anmeldung (admin / adminadmin). Die Prüfungen sind
`bun run typecheck && bun run lint && bun run test && bun run build && bun run e2e`; Stack, Releases und
die Doku-Seite stehen unter [Development](https://firsttris.github.io/schwarm/development.html), die
Vorgaben von qBittorrent in der [Spezifikation](https://firsttris.github.io/schwarm/spec.html).

| Ordner | Inhalt |
|---|---|
| `src/api` | Typisierter Client für die WebUI-API von qBittorrent, Zod-Schemas, Maindata-Abgleich, Queries |
| `src/lib` | Filter, Formatierung, Dateibaum, Umbenennen, Limits, Stores, die Tabelle aller qBittorrent-Einstellungen |
| `src/components/ui` | shadcn/ui-Komponenten (Radix) |
| `src/routes` | Die Seiten, dateibasierte Routen mit Hash-History |
| `dev` | Schein-qBittorrent mit den Beispieldaten aus dem Design-Mockup |
| `e2e` | Playwright-Tests, Computer und Handy, gegen den Schein-qBittorrent |
| `docker` | Die Docker-Mod für `linuxserver/qbittorrent` |

## Mitwirken

Issues und Pull Requests sind willkommen. Bei Fehlern bitte die qBittorrent-Version, den Browser und
die Schritte nennen. Vor einem Pull Request bitte die Prüfungen oben laufen lassen.

---

<div align="center">

⭐ **Gefällt dir Schwarm?** Ein [Stern auf GitHub](https://github.com/firsttris/schwarm) hilft anderen, es zu finden.

[Fehler melden](https://github.com/firsttris/schwarm/issues/new) &nbsp;·&nbsp; [Idee vorschlagen](https://github.com/firsttris/schwarm/issues/new) &nbsp;·&nbsp; [Dokumentation](https://firsttris.github.io/schwarm/) &nbsp;·&nbsp; [English](README.md)

Weitere Open-Source-Apps für deinen eigenen Server: **[Spielstand](https://github.com/firsttris/spielstand)** (Spielstände synchronisieren), **[Windfenster](https://github.com/firsttris/windfenster)** (Windvorhersage), **[Haben](https://github.com/Speicherstadt/haben)** (Buchhaltung)

<sub>Lizenz: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel und Mitwirkende · <a href="README.md">English version</a><br>
Wer eine veränderte Version weitergibt oder für andere betreibt, muss ihren Quellcode unter der AGPL anbieten; eine kommerzielle Lizenz ohne diese Pflichten gibt es über <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Schwarm steht in keiner Verbindung zum qBittorrent-Projekt.</sub>

</div>
