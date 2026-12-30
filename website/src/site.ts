/** What the website says about itself, for astro.config.ts, the content collection and the check. */
export const SITE = "https://firsttris.github.io/schwarm";
export const REPO = "https://github.com/firsttris/schwarm";
export const DOCKER_HUB = "https://hub.docker.com/r/tristanteu/schwarm";

export const LANGUAGES = { en: "English", de: "Deutsch" };

export const DESCRIPTION =
  "A calm, modern web UI for qBittorrent, for the desktop and the phone. Static files that qBittorrent serves itself as its alternative WebUI.";

/** https://schema.org/SoftwareApplication on the start page: Schwarm as a free application */
const application = (lang: string, description: string) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Schwarm",
  url: `${SITE}/${lang === "en" ? "" : `${lang}/`}`,
  description,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "qBittorrent 5.x (Web UI) on Linux, Windows, macOS, NAS, Docker",
  inLanguage: ["en", "de"],
  isAccessibleForFree: true,
  license: "https://www.gnu.org/licenses/agpl-3.0.html",
  downloadUrl: `${REPO}/releases/latest`,
  installUrl: `${SITE}/install.html`,
  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  sameAs: [REPO],
});

export const structuredData = {
  en: application("en", DESCRIPTION),
  de: application(
    "de",
    "Eine ruhige, moderne Weboberfläche für qBittorrent, für Computer und Handy. Statische Dateien, die qBittorrent selbst als alternative WebUI ausliefert.",
  ),
};
