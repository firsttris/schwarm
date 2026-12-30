// The previous site served docs/mockup/README.md as /mockup/; it is now /mockup/README.html.
import { redirect } from "@speicherstadt/docs/redirect";
import { SITE } from "../../site.ts";

export const GET = () => redirect({ site: SITE, title: "Mockup", target: "/schwarm/mockup/README.html" });
