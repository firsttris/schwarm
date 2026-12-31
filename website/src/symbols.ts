// The Markdown names icons as `:material-…:`, the way the previous site generator did; these are the same icons.
// An unknown name breaks the build.
import * as mdi from "@mdi/js";

const icons = {
  "material-arrow-right": mdi.mdiArrowRight,
  "material-cellphone": mdi.mdiCellphone,
  "material-cog": mdi.mdiCog,
  "material-download": mdi.mdiDownload,
  "material-file-tree": mdi.mdiFileTree,
  "material-format-list-bulleted": mdi.mdiFormatListBulleted,
  "material-leaf": mdi.mdiLeaf,
  "material-lightning-bolt": mdi.mdiLightningBolt,
  "material-magnify": mdi.mdiMagnify,
  "material-package-variant-closed": mdi.mdiPackageVariantClosed,
  "material-plus-box": mdi.mdiPlusBox,
  "material-rss": mdi.mdiRss,
  "fontawesome-brands-github": mdi.mdiGithub,
};

export const symbols: Record<string, string> = Object.fromEntries(
  Object.entries(icons).map(([name, path]) => [
    name,
    `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="${path}"/></svg>`,
  ]),
);
