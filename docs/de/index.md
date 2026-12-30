---
title: Eine moderne Weboberfläche für qBittorrent
description: Schwarm ist eine ruhige, moderne alternative WebUI für qBittorrent, für Computer und Handy. Statische Dateien, die qBittorrent ausliefert, sonst läuft nichts.
hide:
  - navigation
  - toc
---

<div class="showcase-hero" markdown>

# Schwarm

<p class="showcase-claim">Eine ruhige, moderne Weboberfläche für qBittorrent, für Computer und Handy.
Statische Dateien, die qBittorrent selbst ausliefert: kein Server, kein Container, sonst läuft nichts.</p>

[Installieren :material-download:](../install.md){ .md-button .md-button--primary }
[Funktionen ansehen](../guide.md){ .md-button }
[GitHub :fontawesome-brands-github:](https://github.com/firsttris/schwarm){ .md-button }

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![Schwarm: Torrent-Liste mit Filtern in der Seitenleiste, Fortschritt, Tempo und Ratio](../screenshots/desktop-list-light.png#only-light){ width="2880" height="1800" }
![Schwarm: Torrent-Liste mit Filtern in der Seitenleiste, Fortschritt, Tempo und Ratio](../screenshots/desktop-list-dark.png#only-dark){ width="2880" height="1800" }

</div>

## Warum Schwarm? { #why-schwarm }

Die eigene Weboberfläche von qBittorrent zeigt alles auf einmal, VueTorrent ist bunt und dicht.
Schwarm hat jede Funktion der qBittorrent-WebUI in Reichweite, stellt aber die häufigen nach vorn und
die seltenen eine Ebene tiefer.

<div class="grid cards" markdown>

-   :material-leaf: **Bewusst ruhig**

    ---

    Neutrale Farben, klare Worte statt Fachjargon („Der Reihe nach laden“ statt „Sequentieller
    Download“), Farbe nur, wo sie etwas bedeutet.

-   :material-lightning-bolt: **Schnell mit tausenden Torrents**

    ---

    Eine virtualisierte Liste und schrittweise Updates von qBittorrent: Was sich nicht geändert hat,
    wird nicht neu geladen.

-   :material-cellphone: **Auch fürs Handy gemacht**

    ---

    Liste, Details im Vollbild, langes Drücken für die Aktionen, eine Leiste unten. Als App installierbar.

-   :material-package-variant-closed: **Nichts zusätzlich zu betreiben**

    ---

    Ein Ordner mit statischen Dateien, den qBittorrent als alternative WebUI ausliefert, oder eine Zeile
    als Docker-Mod für `linuxserver/qbittorrent`.

</div>

## Alles, was qBittorrent kann { #everything-qbittorrent-can-do }

<div class="grid cards" markdown>

-   :material-format-list-bulleted: **Torrent-Liste**

    ---

    Filter nach Status, Kategorie, Tag und Tracker, 38 Spalten, Kontextmenü, Ziehen und Ablegen für
    die Warteschlange, Tastenkürzel.

-   :material-file-tree: **Details**

    ---

    Tempo-Diagramm, Balken der Teile, Dateibaum mit Prioritäten und Umbenennen vieler Dateien, Peers,
    Tracker und Web-Seeds.

-   :material-plus-box: **Torrents hinzufügen**

    ---

    Magnet-Links, URLs und Dateien, überall auf der Seite ablegbar. Sieh dir die Dateien an und wähle
    sie aus, bevor der Download startet.

-   :material-magnify: **Suche**

    ---

    Die Such-Plugins von qBittorrent in einem Feld, mit Filtern für Quelle, Seeds und Größe.

-   :material-rss: **RSS**

    ---

    Feeds und Artikel und ein Auto-Downloader mit Live-Vorschau: was jede Regel nimmt, und warum
    nicht.

-   :material-cog: **Einstellungen**

    ---

    Die häufigen Optionen in klaren Worten, alle 242 Optionen in einer durchsuchbaren Liste, mit VPN-Erkennung.

</div>

[Alle Funktionen :material-arrow-right:](../guide.md)

## Installation in einer Zeile { #install-in-one-line }

Bei `linuxserver/qbittorrent` trägst du den Docker-Mod in die Umgebung des Containers ein und erstellst den Container neu:

```yaml
environment:
  - DOCKER_MODS=tristanteu/schwarm:latest
```

Jedes andere Setup: Entpacke das ZIP aus dem Release und stelle die *alternative WebUI* von
qBittorrent darauf. Oder gib Claude Code oder einem anderen Coding-Agenten SSH-Zugriff auf den Server,
auf dem qBittorrent läuft, und lass ihn der Installationsanleitung folgen.
[Installieren :material-arrow-right:](../install.md)

## Hell, dunkel, Deutsch, Englisch { #light-dark-german-english }

<div class="shots" markdown>

![Torrent-Details im dunklen Design mit Tempo-Diagramm, Kennzahlen und Balken der Teile](../screenshots/desktop-details-dark.png)
![Regeln des Auto-Downloaders mit der Live-Vorschau](../screenshots/desktop-rules-light.png)

</div>

<div class="shots phone" markdown>

![Torrent-Liste auf dem Handy](../screenshots/phone-list-dark.png)
![Torrent-Details auf dem Handy](../screenshots/phone-details-light.png)
![Suche auf dem Handy](../screenshots/phone-search-dark.png)

</div>

[Mehr Bilder :material-arrow-right:](../screenshots.md)
