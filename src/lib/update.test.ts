import { describe, expect, it } from "vitest";
import { isLoadError, LoadError, mainScript } from "./update";

describe("updates", () => {
  it("finds the main file in the built page", () => {
    const html = `<script>x</script><script type="module" crossorigin src="./assets/index-Ab_1.js"></script>`;
    expect(mainScript(html)).toBe("./assets/index-Ab_1.js");
    expect(mainScript("<title>Bad Gateway</title>")).toBeUndefined();
  });

  it("tells a file that could not be loaded from an error in the app", () => {
    expect(isLoadError(new LoadError("gone", () => undefined))).toBe(true);
    expect(isLoadError(new TypeError("Failed to fetch dynamically imported module: x.js"))).toBe(true);
    expect(isLoadError(new TypeError("x is undefined"))).toBe(false);
  });
});
