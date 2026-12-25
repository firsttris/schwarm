import { describe, expect, it } from "vitest";
import {
  applyRenameSteps,
  computeRenames,
  defaultRenameOptions,
  type Rename,
  type RenameOptions,
  renameProblems,
  renameSteps,
} from "./rename";

const targets = [
  { path: "Show", isDir: true },
  { path: "Show/show.s01e01.mkv", isDir: false },
  { path: "Show/show.s01e02.mkv", isDir: false },
  { path: "Show/notes.TXT", isDir: false },
];
const run = (o: Partial<RenameOptions>) => computeRenames(targets, { ...defaultRenameOptions, ...o });

describe("computeRenames", () => {
  it("replaces plain text, case-insensitively, files only by default", () => {
    const r = run({ search: "SHOW", replace: "Serie" });
    expect(r.ok && r.renames.map((x) => x.newPath)).toEqual(["Show/Serie.s01e01.mkv", "Show/Serie.s01e02.mkv"]);
  });

  it("first occurrence or all occurrences", () => {
    const one = computeRenames([{ path: "a.a.a", isDir: false }], {
      ...defaultRenameOptions,
      search: "a",
      replace: "b",
    });
    const all = computeRenames([{ path: "a.a.a", isDir: false }], {
      ...defaultRenameOptions,
      search: "a",
      replace: "b",
      matchAll: true,
    });
    expect(one.ok && one.renames[0]?.to).toBe("b.a.a");
    expect(all.ok && all.renames[0]?.to).toBe("b.b.b");
  });

  it("regex groups and a running number", () => {
    const r = run({ search: "s(\\d+)e(?<ep>\\d+)", replace: "S$1E$ep-$dd", regex: true, enumerateFrom: 1 });
    expect(r.ok && r.renames.map((x) => x.to)).toEqual(["show.S01E01-01.mkv", "show.S01E02-02.mkv"]);
  });

  it("only the extension, only the name, and folders", () => {
    const ext = run({ search: "txt", replace: "md", appliesTo: "extension" });
    expect(ext.ok && ext.renames.map((x) => x.to)).toEqual(["notes.md"]);
    const name = run({ search: "mkv", replace: "x", appliesTo: "name" });
    expect(name.ok && name.renames).toEqual([]);
    const folders = run({ search: "Show", replace: "Serie", includeFiles: false, includeFolders: true });
    expect(folders.ok && folders.renames.map((x) => x.newPath)).toEqual(["Serie"]);
  });

  it("reports a broken regex", () => {
    expect(run({ search: "(", regex: true }).ok).toBe(false);
  });

  it("finds duplicates and slashes", () => {
    const r = run({ search: "e0\\d", replace: "x", regex: true });
    if (!r.ok) throw new Error();
    const problems = renameProblems(
      r.renames,
      targets.map((t) => t.path),
    );
    expect([...problems.values()]).toEqual(["duplicate"]);
    const slash = run({ search: "notes", replace: "a/b" });
    if (!slash.ok) throw new Error();
    expect([...renameProblems(slash.renames, []).values()]).toEqual(["slash"]);
  });
});

describe("renaming in qBittorrent", () => {
  /** torrentcontenthandler.cpp and torrentimpl.cpp: refuses taken names, and shows the new ones later. */
  function server(files: string[]) {
    const names = [...files];
    let disk: (() => void)[] = [];
    const flush = () => {
      for (const job of disk) job();
      disk = [];
    };
    return {
      names: () => {
        flush();
        return names;
      },
      io: {
        rename: async ({ path, newPath, isDir }: { path: string; newPath: string; isDir: boolean }) => {
          if (names.some((n, i) => (isDir ? n.startsWith(`${newPath}/`) : n === newPath && names.indexOf(path) !== i)))
            throw new Error(`${newPath} already exists`);
          const hit = names.flatMap((n, i) => ((isDir ? n.startsWith(`${path}/`) : n === path) ? [i] : []));
          if (!hit.length) throw new Error(`no ${path}`);
          for (const i of hit) {
            const to = isDir ? newPath + names[i]!.slice(path.length) : newPath;
            disk.push(() => {
              names[i] = to;
            });
          }
        },
        fileNames: async () => [...names],
        pause: async () => flush(),
      },
    };
  }
  const to = (path: string, name: string, isDir = false): Rename => {
    const parent = path.slice(0, path.lastIndexOf("/") + 1);
    return { path, isDir, from: path.slice(parent.length), to: name, newPath: parent + name };
  };
  const apply = async (files: string[], renames: Rename[]) => {
    const folders = files.flatMap((f) => f.split("/").map((_, i, parts) => parts.slice(0, i + 1).join("/")));
    const qbt = server(files);
    await applyRenameSteps(renameSteps(renames, [...new Set(folders)]), qbt.io);
    return qbt.names();
  };

  it("numbers files down and up", async () => {
    const files = ["E2.mkv", "E3.mkv", "E4.mkv"];
    const numbered = (enumerateFrom: number) => {
      const r = computeRenames(
        files.map((path) => ({ path, isDir: false })),
        { ...defaultRenameOptions, search: "\\d", regex: true, replace: "$d", enumerateFrom },
      );
      if (!r.ok) throw new Error(r.error);
      return r.renames;
    };
    expect(await apply(files, numbered(1))).toEqual(["E1.mkv", "E2.mkv", "E3.mkv"]);
    expect(await apply(files, numbered(3))).toEqual(["E3.mkv", "E4.mkv", "E5.mkv"]);
  });

  it("swaps names, also in a larger circle and next to a taken temporary name", async () => {
    expect(await apply(["a", "b"], [to("a", "b"), to("b", "a")])).toEqual(["b", "a"]);
    expect(await apply(["d/a", "d/b", "d/c", "d/a.1.tmp"], [to("d/a", "b"), to("d/b", "c"), to("d/c", "a")])).toEqual([
      "d/b",
      "d/c",
      "d/a",
      "d/a.1.tmp",
    ]);
    expect(await apply(["x/1", "y/2"], [to("x", "y", true), to("y", "x", true)])).toEqual(["y/1", "x/2"]);
  });

  it("changes only the case of a name", async () => {
    expect(await apply(["Show.mkv"], [to("Show.mkv", "show.mkv")])).toEqual(["show.mkv"]);
    expect(await apply(["a", "A"], [to("a", "b"), to("A", "c")])).toEqual(["b", "c"]);
  });

  it("renames the contents before their folder and waits until they have their names", async () => {
    const files = ["Show/Subs/de.srt", "Show/e1.mkv"];
    const renames = [
      to("Show", "Serie", true),
      to("Show/Subs", "Untertitel", true),
      to("Show/Subs/de.srt", "deutsch.srt"),
      to("Show/e1.mkv", "Folge 1.mkv"),
    ];
    expect(await apply(files, renames)).toEqual(["Serie/Untertitel/deutsch.srt", "Serie/Folge 1.mkv"]);
  });
});
