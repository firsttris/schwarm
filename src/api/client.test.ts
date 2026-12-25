import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockApi } from "../../dev/mock-api";
import { api } from "./client";
import { mergePeers, nextPeersRid, type PeersState } from "./maindata";

// The mock decodes parameters like qBittorrent (requestparser.cpp, torrentscontroller.cpp)
let requests: { url: string; body: URLSearchParams | undefined }[];
beforeEach(() => {
  const mock = createMockApi({ frozen: true });
  requests = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    requests.push({ url, body: init?.body instanceof URLSearchParams ? init.body : undefined });
    return mock.handle(new Request(`http://qbt/${url}`, { method: init?.method, body: init?.body }));
  });
});
afterEach(() => vi.unstubAllGlobals());

const torrents = async () => {
  const { torrents = {} } = await api.maindata(0);
  return (name: string) => Object.entries(torrents).find(([, t]) => t.name?.startsWith(name))![0];
};
const seeds = async (hash: string) => (await api.webseeds(hash)).map((s) => s.url);

describe("web seeds", () => {
  it("adds, changes and removes addresses with escaped signs", async () => {
    const hash = (await torrents())("Sintel");
    const before = await seeds(hash);
    await api.addWebSeeds(hash, ["https://host/My%20File%23%2B1.iso", "https://host/ä.iso"]);
    const [spaced, umlaut] = (await seeds(hash)).slice(before.length);
    expect(spaced).toBe("https://host/My File%23%2B1.iso");
    await api.editWebSeed(hash, umlaut!, "https://host/50%25.iso");
    expect((await seeds(hash)).at(-1)).toBe("https://host/50%25.iso");
    await api.removeWebSeeds(hash, [spaced!, "https://host/50%25.iso"]);
    expect(await seeds(hash)).toEqual(before);
  });

  it("reports what is no web address", async () => {
    const hash = (await torrents())("Sintel");
    await expect(api.addWebSeeds(hash, ["udp://host/x"])).rejects.toMatchObject({ status: 400 });
  });
});

describe("metadata of a magnet link", () => {
  it("keeps the parameters of a tracker in it", async () => {
    const tracker = "https://t.example/announce?a=1&passkey=2+3";
    const magnet = `magnet:?xt=urn:btih:${"a".repeat(40)}&dn=A%26B&tr=${encodeURIComponent(tracker)}`;
    await api.fetchMetadata(magnet);
    expect((await api.fetchMetadata(magnet)).info.info?.name).toBe("A&B");
    expect(decodeURIComponent(requests[0]!.body!.get("source")!)).toBe(magnet);
    const saved = new URL(api.saveMetadataUrl(magnet), "http://qbt/").searchParams.get("source")!;
    expect(decodeURIComponent(saved.replaceAll("+", " "))).toBe(magnet);
    expect((await fetch(api.saveMetadataUrl(magnet))).status).toBe(200);
  });
});

it("asks for a folder and a rule with a plus in the name", async () => {
  await api.createCategory("C++", { savePath: "/downloads/C++" });
  expect(await api.directoryContent("/downloads")).toContain("/downloads/C++");
  await api.rssSetRule("Folge 1+2", {});
  await expect(api.rssMatchingArticles("Folge 1+2")).resolves.toBeDefined();
  await api.directoryContent("/downloads/C++").catch(() => undefined);
  await api.freeSpaceAt("/downloads/C++");
  expect(requests.slice(-2).map((r) => r.body?.get("dirPath") ?? r.body?.get("path"))).toEqual([
    "/downloads/C++",
    "/downloads/C++",
  ]);
});

describe("peers", () => {
  const poll = async (hash: string, prev?: PeersState) =>
    mergePeers(prev, await api.torrentPeers(hash, nextPeersRid(hash, prev)));

  it("are right again after looking at another torrent", async () => {
    const find = await torrents();
    const [a, b] = [find("Sintel"), find("Fedora")];
    let peersA: PeersState | undefined;
    let peersB: PeersState | undefined;
    for (let i = 0; i < 4; i++) peersA = await poll(a, peersA);
    for (let i = 0; i < 4; i++) peersB = await poll(b, peersB);
    await api.banPeers(["192.0.2.88:50321"]);
    const again = await poll(a, peersA);
    expect(Object.keys(peersA!.peers)).toContain("192.0.2.88:50321");
    expect(Object.keys(again.peers)).not.toContain("192.0.2.88:50321");
    expect(Object.keys(again.peers)).toHaveLength(Object.keys(peersA!.peers).length - 1);
  });

  it("come without countries when qBittorrent does not look them up", async () => {
    const hash = (await torrents())("Sintel");
    await api.setPreferences({ resolve_peer_countries: false });
    const { peers, showFlags } = await poll(hash);
    expect(showFlags).toBe(false);
    expect(Object.values(peers).map((p) => p.country_code)).toEqual(Object.keys(peers).map(() => null));
  });
});
