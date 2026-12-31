// Fill Edges in the interface's language. Its text is keyed by the English,
// and every locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { activate, deactivate } from "../src/index";
import { FillPanel } from "../src/Panel";
import { PARAM, onPatch } from "../src/params";
import { React } from "../src/rt";
import manifest from "../safelight.json";
import { fakeApi, type Rig } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> => JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));

afterEach(() => {
  cleanup();
  deactivate();
  vi.restoreAllMocks();
});

async function shownKeys(): Promise<Set<string>> {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const keys = new Set<string>([manifest.name]);
  const run = async (options: Parameters<typeof fakeApi>[0]): Promise<Rig> => {
    deactivate();
    const rig = fakeApi(options);
    activate(rig.api);
    render(<FillPanel />);
    const develop = rig.api.stores.useDevelopStore.getState();
    await act(() => develop.commitEdit("test"));
    await act(() => rig.settle());
    cleanup();
    for (const p of rig.panels) keys.add(p.title);
    for (const k of rig.asked) keys.add(k);
    return rig;
  };
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((f: () => void) => {
    queueMicrotask(f);
    return 0;
  }) as unknown as typeof setTimeout);
  await run({ bag: onPatch(true) });
  await run({ bag: onPatch(true), reach: 0 });
  await run({ bag: { ...onPatch(true), [PARAM.borders]: 1 }, reach: 0 });
  await run({ bag: onPatch(true), reach: null });
  return keys;
}

describe("Fill Edges in other languages", () => {
  it("declares the languages it ships", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
  });

  it("translates every key it shows, in every language", async () => {
    const keys = [...(await shownKeys())].sort();
    expect(keys.length).toBeGreaterThan(9);
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
    }
  });

  it("shows the panel in the language in use, and keeps Undo's step names in English", async () => {
    const fr = locale("fr");
    const rig = fakeApi({ messages: fr });
    activate(rig.api);
    const view = render(<FillPanel />);
    act(() => view.getByRole("switch", { name: fr["Fill empty edges"] }).click());
    await act(() => rig.settle());
    expect(rig.commits).toEqual(["Fill Edges"]);
  });
});
