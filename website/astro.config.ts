// docs/ as a website at https://firsttris.github.io/schwarm/; most of it comes from @speicherstadt/docs
// (Speicherstadt/bausteine). .github/workflows/docs.yml publishes it.
import { docsConfig } from "@speicherstadt/docs";
import { defineConfig } from "astro/config";
import { footer } from "./src/footer.ts";
import { nav } from "./src/nav.ts";
import { DESCRIPTION, LANGUAGES, REPO, SITE, structuredData } from "./src/site.ts";
import { symbols } from "./src/symbols.ts";

// The preview picture of a shared link: the torrent list (docs/screenshots, e2e/screenshots.spec.ts)
const preview = [
  ["og:image:width", "2880"],
  ["og:image:height", "1800"],
  ["og:image:alt", "Schwarm: torrent list with sidebar filters, progress, speed and ratio"],
] as const;

export default defineConfig(
  docsConfig({
    site: SITE,
    title: "Schwarm",
    description: DESCRIPTION,
    languages: LANGUAGES,
    // The neutral greys of the app (src/styles.css, shadcn/ui "neutral")
    accent: { light: "#525252", dark: "#d4d4d4" },
    repo: REPO,
    nav,
    footer,
    symbols,
    // What the old site served from docs/. The mockup's screens (mockup/*.dc.html) come in docs.yml, after the check
    files: ["screenshots/*.png", "assets/icon.svg"],
    previewImage: "screenshots/desktop-list-light.png",
    structuredData,
    starlight: {
      logo: { src: "../docs/assets/icon.svg" },
      head: preview.map(([property, content]) => ({ tag: "meta", attrs: { property, content } })),
      customCss: ["./src/styles/start.css"],
    },
  }),
);
