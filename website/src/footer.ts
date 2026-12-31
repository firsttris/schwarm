import type { Footer } from "@speicherstadt/docs";
import { DOCKER_HUB, REPO } from "./site.ts";

export const footer: Footer = {
  claim: {
    en: "A calm, modern web UI for qBittorrent.",
    de: "Eine ruhige, moderne Weboberfläche für qBittorrent.",
  },
  columns: [
    {
      title: { en: "Project", de: "Projekt" },
      links: [
        { label: { en: "Source code on GitHub", de: "Quellcode auf GitHub" }, href: REPO },
        { label: { en: "Docker mod on Docker Hub", de: "Docker-Mod auf Docker Hub" }, href: DOCKER_HUB },
      ],
    },
  ],
  legal: {
    text: { en: "License AGPL-3.0", de: "Lizenz AGPL-3.0" },
    links: [],
    note: {
      en: "Schwarm is not affiliated with the qBittorrent project.",
      de: "Schwarm ist kein Teil des qBittorrent-Projekts und nicht mit ihm verbunden.",
    },
  },
};
