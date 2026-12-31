// A fill as the stages read it, and as it is kept with its photo.

import { describe, expect, it } from "vitest";
import { makeFill, type Fill } from "../src/fill/make";
import { MARKER, fillTextures, lightTexture, packFill, unpackFill } from "../src/textures";
import { landscape } from "./support/scenes";

const made = (): Fill => {
  const fill = makeFill({ picture: landscape(96, 64), margins: { l: 8, t: 8, r: 0, b: 0 }, hidden: null, borders: false, variation: 0 });
  if (!fill) throw new Error("nothing filled");
  return fill;
};

describe("a fill's textures", () => {
  const fill = made();
  const { map, gain } = fillTextures(fill, 7);
  const texel = (t: { data: ArrayLike<number>; width: number }, x: number, y: number) => Array.from({ length: 4 }, (_, c) => t.data[(y * t.width + x) * 4 + c]);

  it("start with the marker and the canvas's measures", () => {
    for (const t of [map, gain]) {
      expect(texel(t, 0, 0)).toEqual([MARKER, fill.w, fill.h, 0]);
      expect(texel(t, 1, 0)).toEqual([8, 8, 96, 64]);
      expect([t.width, t.height, t.version]).toEqual([fill.w, fill.h + 1, 7]);
    }
  });

  it("hold each blank pixel's shift, gain and stretch, and nothing for the photo's", () => {
    const o = 3 * fill.w + 2;
    expect(texel(map, 2, 4)).toEqual([fill.field[2 * o], fill.field[2 * o + 1], 1, 0]);
    expect(texel(gain, 2, 4)[1]).toBeCloseTo(fill.gains[o * 3 + 1], 6);
    expect(texel(gain, 2, 4)[3]).toBeGreaterThan(0);
    expect(texel(map, 60, 41)).toEqual([0, 0, 0, 0]);
  });

  it("say when the hole reaches into the photo past its rim", () => {
    const holed = { ...fill, known: fill.known.slice() };
    holed.known[40 * fill.w + 60] = 0;
    expect(texel(fillTextures(holed).map, 0, 0)[3]).toBe(1);
  });
});

it("carries the light's grid on past the photo's edges in a straight line", () => {
  const log = new Float32Array(4 * 3 * 3);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) log.fill(x, (y * 4 + x) * 3, (y * 4 + x) * 3 + 3);
  const t = lightTexture({ w: 4, h: 3, log });
  const row = Array.from({ length: t.width }, (_, x) => t.data[(2 * t.width + x) * 4]);
  expect(row).toEqual([-1, 0, 1, 2, 3, 4]);
});

describe("a kept fill", () => {
  it("comes back as it was, for what it was made for", async () => {
    const fill = made();
    const bytes = await packFill(fill, "sig");
    const back = await unpackFill(bytes, "sig");
    expect(back?.field).toEqual(fill.field);
    expect(back?.known).toEqual(fill.known);
    expect(back?.photo).toEqual(fill.photo);
    for (let i = 0; i < fill.gains.length; i += 11) expect(back?.gains[i]).toBeCloseTo(fill.gains[i], 3);
    expect(bytes.length).toBeLessThan(fill.w * fill.h * 4);
  });

  it("is nothing for another photo or edit, or bytes that aren't one", async () => {
    const bytes = await packFill(made(), "sig");
    expect(await unpackFill(bytes, "other")).toBeNull();
    expect(await unpackFill(null, "sig")).toBeNull();
    expect(await unpackFill(bytes.slice(0, 200), "sig")).toBeNull();
    expect(await unpackFill(new Uint8Array([1, 2, 3]), "sig")).toBeNull();
  });
});
