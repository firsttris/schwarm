import type { Nav } from "@speicherstadt/docs";

/**
 * The sidebar: file without .md, then its English and German name, also the title of a page without its own `title:`.
 * A new page in docs/ is added here.
 */
export const nav: Nav = [
  ["index", "Home", "Start"],
  ["overview", "Overview", "Übersicht"],
  ["install", "Install", "Installieren"],
  ["guide", "Features", "Funktionen"],
  ["screenshots", "Screenshots", "Bilder"],
  ["faq", "FAQ", "FAQ"],
  {
    label: ["For developers", "Für Entwickler"],
    items: [
      ["development", "Development", "Entwicklung"],
      ["spec", "Specification", "Spezifikation"],
      ["features", "Feature map", "Funktionsliste"],
    ],
  },
];
