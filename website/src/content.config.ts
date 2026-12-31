import { defineCollection } from "astro:content";
import { titles } from "@speicherstadt/docs";
import { docsLoader, pageSchema } from "@speicherstadt/docs/content";
import { nav } from "./nav.ts";
import { LANGUAGES } from "./site.ts";

export const collections = {
  docs: defineCollection({
    // mockup/README.md is a page too: the specification links to it
    loader: docsLoader({
      titles: titles(nav, Object.keys(LANGUAGES)),
      pattern: ["*.md", "de/*.md", "mockup/README.md"],
    }),
    schema: pageSchema,
  }),
};
