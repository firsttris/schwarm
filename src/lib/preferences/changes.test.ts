import { describe, expect, it } from "vitest";
import { accessWarning, changeField, problemOf, withoutSent, withPartners } from "./changes";

const page = new URL("http://nas:8080/#/settings");

describe("changes to the settings", () => {
  it("sends the fields qBittorrent reads together", () => {
    const server = { schedule_from_hour: 8, schedule_from_min: 30, schedule_to_hour: 20, schedule_to_min: 0 };
    expect(withPartners({ schedule_from_hour: 3 }, server)).toEqual({ schedule_from_hour: 3, schedule_from_min: 30 });
    expect(withPartners({ schedule_to_min: 5 }, server)).toEqual({ schedule_to_hour: 20, schedule_to_min: 5 });
    expect(withPartners({ save_path: "/a" }, server)).toEqual({ save_path: "/a" });
  });

  it("gives a share limit a value when it is switched on, and none when off", () => {
    const off = { max_ratio_enabled: false, max_ratio: -1 };
    const on = changeField({}, off, "max_ratio_enabled", true);
    expect(on).toEqual({ max_ratio_enabled: true, max_ratio: 1 });
    expect(changeField(on, off, "max_ratio_enabled", false)).toEqual({});
  });

  it("a typed port ends the random one", () => {
    const server = { random_port: true, listen_port: 0 };
    expect(withPartners(changeField({}, server, "listen_port", 6881), server)).toEqual({ listen_port: 6881 });
    expect(changeField({}, server, "random_port", false)).toEqual({ random_port: false, listen_port: 6881 });
  });

  it("keeps the port and its random switch in step", () => {
    const server = { random_port: true, listen_port: 0 };
    const off = changeField({}, server, "random_port", false);
    expect(changeField(off, server, "random_port", true)).toEqual({});
    expect(changeField({}, server, "listen_port", 7000)).toEqual({ random_port: false, listen_port: 7000 });
    expect(changeField(off, server, "listen_port", 0)).toEqual({});
    const fixed = { random_port: false, listen_port: 6881 };
    const typed = changeField({}, fixed, "listen_port", 7000);
    expect(changeField(typed, fixed, "random_port", true)).toEqual({ random_port: true });
  });

  it("drops a change that is back at the value, and an emptied password", () => {
    expect(changeField({ save_path: "/a" }, { save_path: "/" }, "save_path", "/")).toEqual({});
    expect(changeField({ web_ui_password: "x" }, {}, "web_ui_password", "")).toEqual({});
  });

  it("keeps what was changed while saving", () => {
    expect(withoutSent({ a: 1, b: 3, c: 4 }, { a: 1, b: 2 })).toEqual({ b: 3, c: 4 });
  });

  it("finds values that can't be saved", () => {
    for (const value of ["", "8x", 0, 65536, 80.5]) expect(problemOf("web_ui_port", value), `${value}`).toBeTruthy();
    expect(problemOf("web_ui_port", 8080)).toBeUndefined();
    expect(problemOf("listen_port", 0)).toBeUndefined();
    expect(problemOf("schedule_from_hour", 24)).toBeTruthy();
    expect(problemOf("max_connec", -1)).toBeUndefined();
    expect(problemOf("max_ratio", 1.5)).toBeUndefined();
    expect(problemOf("web_ui_password", "12345")).toBeTruthy();
    expect(problemOf("web_ui_username", "a:bc")).toBeTruthy();
  });

  it("warns before the access to this page changes, with the new address", () => {
    const server = { web_ui_port: 8080, use_https: false, alternative_webui_enabled: true };
    expect(accessWarning({ save_path: "/a" }, server, page)).toBeUndefined();
    const text = accessWarning({ web_ui_port: 9090 }, server, page);
    expect(text).toContain("8080 → 9090");
    expect(text).toContain("http://nas:9090");
    // behind a proxy the page keeps its own address
    expect(accessWarning({ web_ui_port: 9090 }, server, new URL("https://qbt.example/"))).not.toContain("://");
    expect(accessWarning({ alternative_webui_enabled: false }, server, page)).toContain("Schwarm");
  });
});
