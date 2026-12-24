import { expect, it } from "vitest";
import { linkFromHash } from "./magnet-links";

it("reads the link the browser hands over", () => {
  const magnet = "magnet:?xt=urn:btih:abc&dn=100% Free";
  expect(linkFromHash(`#download=${encodeURIComponent(magnet)}`)).toBe(magnet);
  // not encoded, as some browsers do
  expect(linkFromHash("#download=magnet:?dn=100% Free")).toBe("magnet:?dn=100% Free");
  expect(linkFromHash("#download=")).toBeUndefined();
  expect(linkFromHash("#/torrents")).toBeUndefined();
});
