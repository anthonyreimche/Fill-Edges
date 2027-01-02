// Each photo's fill, from its edit to its textures, against a host that draws
// measuring frames from formulas.

import { describe, expect, it, vi } from "vitest";
import { FillController, type FillHost, type Look, type PhotoRecord, type Textures } from "../src/controller";
import { makeFill } from "../src/fill/make";
import type { Numbers } from "../src/measure";
import { PARAM, onPatch, type Bag } from "../src/params";
import type { FillRunner } from "../src/runner";
import type { DevelopParams } from "../src/safelight";
import { landscape } from "./support/scenes";

const W = 96;
const H = 64;
const params = (over: Partial<DevelopParams> = {}): DevelopParams =>
  ({
    straighten: 0,
    crop: { x: 0, y: 0, width: 1, height: 1 },
    transform: {},
    retouch: [],
    masks: [],
    processVersion: 2,
    displayTransform: null,
    exposure: 0,
    ...over,
  }) as unknown as DevelopParams;
const ON = onPatch(true);
const photo = (id: string, over: Partial<PhotoRecord> = {}): PhotoRecord => ({ id, fileSize: 100, rotation: 0, exif: {}, ...over }) as PhotoRecord;

function numbers(at: (u: number, v: number, i: number) => readonly number[]): Numbers {
  const data = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.set([...at((x + 0.5) / W, (y + 0.5) / H, y * W + x), 1], (y * W + x) * 4);
  return { data, width: W, height: H };
}

const scene = landscape(W, H);

/** What the probe would read: `straighten` stands for a zoom out of a tenth a degree. */
function probed(p: DevelopParams, bag: Bag): Numbers {
  if (bag[PARAM.places]) return numbers((u, v) => [0.5 + (u - 0.5) * (1 + p.straighten / 10), 0.5 + (v - 0.5) * (1 + p.straighten / 10), 0]);
  if (bag[PARAM.flat] === 2) return numbers((u) => [0, 1, 2].map(() => 2 ** (-10 + 14 * u)));
  if (bag[PARAM.flat] === 1) return numbers(() => [0.18, 0.18, 0.18]);
  return numbers((_u, _v, i) => [...scene.rgb.subarray(i * 3, i * 3 + 3)]);
}

function rig(open: { id: string; look: Look }) {
  const state = { ...open, stored: new Map<string, Look>(), photos: [photo("a"), photo("b"), photo("copy", { copyOf: "a" })] };
  const kept = new Map<string, Uint8Array>();
  const set: [string, Textures | null][] = [];
  const make = vi.fn<FillRunner["make"]>(async (request) => makeFill(request));
  const probe = vi.fn<FillHost["probe"]>(async (_id, p, bag) => probed(p, bag));
  const forget = vi.fn();
  const host: FillHost = {
    photo: (id) => state.photos.find((p) => p.id === id),
    openPhotoId: () => state.id,
    openLook: () => state.look,
    storedLook: async (id) => state.stored.get(id) ?? Promise.reject(new Error("no such photo")),
    normalize: (p) => params(p),
    probe,
    photoData: async (id) => kept.get(id) ?? null,
    putPhotoData: (id, data) => void kept.set(id, data),
    setTextures: (id, t) => void set.push([id, t]),
    forget,
  };
  const controller = new FillController(host, { make, dispose: () => undefined }, async () => undefined);
  return { state, kept, set, make, probe, forget, host, controller };
}

const look = (over: Partial<DevelopParams> = {}, bag: Bag = ON): Look => ({ params: params(over), paramBag: bag });
const never = new AbortController().signal;

describe("the open photo's fill", () => {
  it("is set when it is on and the frame reaches past the photo", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }) });
    await r.controller.syncOpen();
    expect(r.controller.status()).toBe("filled");
    expect(r.set.at(-1)?.[1]?.map?.format).toBe("rgba16f");
    expect(r.kept.has("a")).toBe(true);
  });

  it("does nothing while it is off", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }, {}) });
    await r.controller.syncOpen();
    expect(r.controller.status()).toBe("off");
    expect(r.probe).not.toHaveBeenCalled();
  });

  it("says there is nothing to fill for a frame inside the photo, and has core ask again after the next change", async () => {
    const r = rig({ id: "a", look: look() });
    await r.controller.syncOpen();
    expect(r.controller.status()).toBe("nothing");
    r.forget.mockClear();
    r.state.look = look({ straighten: 1 });
    await r.controller.syncOpen();
    expect(r.forget).toHaveBeenCalledWith("a");
    expect(r.controller.status()).toBe("filled");
  });

  it("isn't worked out again for a tone edit, a smaller crop or a small turn", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1.1 }) });
    await r.controller.syncOpen();
    r.state.look = look({ straighten: 1.1, exposure: 2 });
    r.probe.mockClear();
    await r.controller.syncOpen();
    expect(r.probe).not.toHaveBeenCalled();
    r.state.look = look({ straighten: 1.2 });
    await r.controller.syncOpen();
    r.state.look = look({ straighten: 1.1, crop: { x: 0, y: 0, width: 0.7, height: 1 } as DevelopParams["crop"] });
    await r.controller.syncOpen();
    expect(r.make).toHaveBeenCalledTimes(1);
  });

  it("is worked out again for a larger turn, another variation and healed spots", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }) });
    await r.controller.syncOpen();
    for (const next of [
      look({ straighten: 3 }),
      look({ straighten: 1 }, { ...ON, [PARAM.variation]: 1 }),
      look({ straighten: 1, retouch: [{ id: "s" }] as unknown as DevelopParams["retouch"] }),
    ]) {
      r.state.look = next;
      await r.controller.syncOpen();
    }
    expect(r.make).toHaveBeenCalledTimes(4);
  });

  it("uses the fill kept with the photo in a later session, and the original's for a virtual copy", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }) });
    await r.controller.syncOpen();
    for (const id of ["a", "copy"]) {
      const later = rig({ id, look: look({ straighten: 1 }) });
      later.kept.set("a", r.kept.get("a") as Uint8Array);
      await later.controller.syncOpen();
      expect(later.controller.status()).toBe("filled");
      expect(later.make).not.toHaveBeenCalled();
    }
  });

  it("waits for the photo's own decode, and says so when it can't be read", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }) });
    r.probe.mockResolvedValueOnce(null);
    r.probe.mockImplementationOnce(async (_id, p, bag) => ({ ...probed(p, bag), finalSource: false }));
    await r.controller.syncOpen();
    expect(r.controller.status()).toBe("filled");

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const lost = rig({ id: "a", look: look({ straighten: 1 }) });
    lost.probe.mockResolvedValue(null);
    await lost.controller.syncOpen();
    expect(lost.controller.status()).toBe("failed");
    warn.mockRestore();
  });

  it("is as it was when it is switched off and on again with nothing changed", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const filled = rig({ id: "a", look: look({ straighten: 1 }) });
    const nothing = rig({ id: "a", look: look() });
    const failed = rig({ id: "a", look: look({ straighten: 1 }) });
    failed.probe.mockResolvedValue(null);
    for (const [r, status] of [[filled, "filled"], [nothing, "nothing"], [failed, "failed"]] as const) {
      const on = r.state.look;
      await r.controller.syncOpen();
      r.state.look = { ...on, paramBag: {} };
      await r.controller.syncOpen();
      expect(r.controller.status()).toBe("off");
      r.state.look = on;
      await r.controller.syncOpen();
      expect(r.controller.status()).toBe(status);
    }
    expect(filled.make).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("lets go of a photo's textures once another opens", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }) });
    await r.controller.syncOpen();
    Object.assign(r.state, { id: "b", look: look({}, {}) });
    await r.controller.syncOpen();
    expect(r.set.at(-1)).toEqual(["a", null]);
    expect(r.controller.status()).toBe("off");
  });

  // Core draws a second render of a photo begun during the first without the
  // values its extensions work out for it, such as a lens's correction.
  it("measures one frame at a time", async () => {
    const r = rig({ id: "a", look: look({ straighten: 1 }, { ...ON, "lens.k1": 1 }) });
    let running = 0;
    let most = 0;
    r.probe.mockImplementation(async (_id, p, bag) => {
      most = Math.max(most, ++running);
      await new Promise((done) => setTimeout(done, 0));
      running--;
      return probed(p, bag);
    });
    await r.controller.syncOpen();
    expect(most).toBe(1);
  });
});

describe("another photo's fill", () => {
  it("is made from its own edit and pixels when core asks", async () => {
    const r = rig({ id: "a", look: look() });
    r.state.stored.set("b", look({ straighten: 1 }));
    const t = await r.controller.provide("b", never, ON, { export: false });
    expect(t.map).not.toBeNull();
    expect(r.probe.mock.calls.every(([id]) => id === "b")).toBe(true);
  });

  it("is none where it is off, nothing is blank or the photo has gone", async () => {
    const r = rig({ id: "a", look: look() });
    r.state.stored.set("b", look());
    for (const [id, bag] of [["b", {}], ["b", ON], ["gone", ON]] as const) {
      expect((await r.controller.provide(id, never, bag, { export: false })).map).toBeNull();
    }
  });

  it("fails an export it can't be made for, and leaves a thumbnail unfilled", async () => {
    const r = rig({ id: "a", look: look() });
    r.state.stored.set("b", look({ straighten: 1 }));
    r.probe.mockResolvedValue(null);
    await expect(r.controller.provide("b", never, ON, { export: true })).rejects.toThrow(/couldn't read/);
    expect((await r.controller.provide("b", never, ON, { export: false })).map).toBeNull();
  });

  it("is made once for every texture asked for at once, while any of them is still wanted", async () => {
    const r = rig({ id: "a", look: look() });
    r.state.stored.set("b", look({ straighten: 1 }));
    const dropped = new AbortController();
    const first = r.controller.provide("b", dropped.signal, ON, { export: false });
    const second = r.controller.provide("b", never, ON, { export: false });
    dropped.abort();
    expect((await second).map).not.toBeNull();
    await first;
    expect(r.make).toHaveBeenCalledTimes(1);
  });
});
