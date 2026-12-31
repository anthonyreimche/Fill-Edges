// What activate() puts in place, and how it follows the open photo and the
// catalogue.

import { afterEach, describe, expect, it, vi } from "vitest";
import { activate, deactivate } from "../src/index";
import { GAIN_TEXTURE, LIGHT_TEXTURE, MAP_TEXTURE, PANEL_ID, PARAM, onPatch } from "../src/params";
import { STAGES } from "../src/stage";
import { fakeApi } from "./support/fake-api";

afterEach(() => {
  deactivate();
  vi.restoreAllMocks();
});

const started = (options: Parameters<typeof fakeApi>[0] = {}) => {
  const rig = fakeApi(options);
  activate(rig.api);
  return rig;
};
const on = async (rig: ReturnType<typeof fakeApi>, patch: Record<string, unknown> = onPatch(true)) => {
  const develop = rig.api.stores.useDevelopStore.getState();
  develop.setDynParams(patch);
  await develop.commitEdit("test");
  await rig.settle();
};

describe("activate", () => {
  it("registers the stages, a provider for each of their textures, and the panel", () => {
    const rig = started();
    expect(rig.stages.map((s) => s.id)).toEqual(STAGES.map((s) => s.id));
    expect([...rig.providers.keys()].sort()).toEqual([MAP_TEXTURE, GAIN_TEXTURE, LIGHT_TEXTURE].sort());
    expect(rig.panels[0]).toMatchObject({ id: PANEL_ID, title: "Fill Edges", modules: ["develop"] });
  });

  it("fills nothing until it is asked to, then follows each finished step", async () => {
    const rig = started();
    await rig.settle();
    expect(rig.textures.size).toBe(0);
    await on(rig);
    expect(rig.textures.get(`${MAP_TEXTURE}/a`)?.format).toBe("rgba16f");
    expect(rig.textures.get(`${GAIN_TEXTURE}/a`)?.format).toBe("rgba16f");
  });

  it("lets go of what it made for a photo whose edit changed elsewhere, but not the open one's", () => {
    const rig = started();
    rig.broadcast({ type: "edit-update", payload: { photoId: "a" } });
    expect(rig.dropped).toEqual([]);
    rig.broadcast({ type: "edit-update", payload: { photoId: "b" } });
    expect(rig.dropped).toEqual([`${MAP_TEXTURE}/b`, `${GAIN_TEXTURE}/b`, `${LIGHT_TEXTURE}/b`]);
  });

  it("says once that there is nothing to fill, and again when it is next turned on", async () => {
    const rig = started({ reach: 0 });
    await on(rig);
    await on(rig, { "other.key": 1 });
    expect(rig.notices.map((n) => n.message)).toEqual([expect.stringContaining("Constrain to image")]);
    await on(rig, onPatch(false));
    await on(rig, { ...onPatch(true), [PARAM.borders]: 1 });
    expect(rig.notices.at(-1)?.message).toContain("blank borders");
  });

  it("resets to off as one step", () => {
    const rig = started({ bag: { ...onPatch(true), [PARAM.variation]: 2, [PARAM.borders]: 1 } });
    rig.panels[0].onReset?.();
    expect(rig.bag()).toEqual(onPatch(false));
    expect(rig.commits).toEqual(["Fill Edges reset"]);
  });

  it("follows nothing once it is off", async () => {
    const rig = started();
    deactivate();
    await on(rig);
    expect(rig.textures.size).toBe(0);
  });
});

describe("the stages", () => {
  it("are out of the program at rest, and only the first reaches past the edge", () => {
    for (const s of STAGES) {
      const rest = Object.fromEntries(s.uniforms.map((u) => [u.key, u.default]));
      expect(s.dormantWhen).toEqual(rest);
    }
    expect(STAGES.map((s) => s.fillsFrame === true)).toEqual([true, false, false, false]);
  });
});
