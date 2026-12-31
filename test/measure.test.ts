// What a fill is made from, read off frames of numbers.

import { describe, expect, it } from "vitest";
import { RAMP, hiddenEdges, lightOf, pastEdges, pictureOf, planFor, toneCurveOf, type Numbers } from "../src/measure";

const frame = (width: number, height: number, at: (u: number, v: number) => readonly [number, number, number]): Numbers => {
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...at((x + 0.5) / width, (y + 0.5) / height), 1], (y * width + x) * 4);
  return { data, width, height };
};
const WHOLE = { x: 0, y: 0, width: 1, height: 1 };
const NONE = { l: 0, t: 0, r: 0, b: 0 };

describe("pastEdges", () => {
  it("finds nothing past an unturned frame", () => {
    expect(pastEdges(frame(60, 40, (u, v) => [u, v, 0]), WHOLE)).toEqual({ ...NONE, shown: false });
  });

  it("gives how far the frame reaches past each edge", () => {
    const past = pastEdges(frame(60, 40, (u, v) => [u * 1.2 - 0.1, v, 0]), WHOLE);
    expect(past.shown).toBe(true);
    expect(past.l).toBeCloseTo(0.09, 2);
    expect(past.r).toBeCloseTo(0.09, 2);
    expect([past.t, past.b]).toEqual([0, 0]);
  });

  it("says nothing is shown while the crop leaves it all out", () => {
    const f = frame(60, 40, (u, v) => [u * 1.2 - 0.1, v, 0]);
    expect(pastEdges(f, { x: 0.2, y: 0, width: 0.6, height: 1 }).shown).toBe(false);
    expect(pastEdges(f, { x: 0, y: 0, width: 0.6, height: 1 }).shown).toBe(true);
  });

  it("counts what a lens correction hides as past the edge", () => {
    const hidden = { w: 10, h: 10, cells: new Uint8Array(100) };
    for (let y = 0; y < 10; y++) hidden.cells[y * 10] = 1;
    expect(pastEdges(frame(60, 40, (u, v) => [u, v, 0]), WHOLE, hidden).shown).toBe(true);
  });
});

describe("planFor", () => {
  it("keeps the same margins through a small change of angle", () => {
    const at = (t: number) => planFor({ ...NONE, t, shown: true }, 1.5);
    expect(at(0.05)).toEqual(at(0.06));
    expect(at(0.05).margins.t).toBeGreaterThanOrEqual(0.05 * (1024 / 1.5));
    expect(at(0.2).margins.t).toBeGreaterThan(at(0.05).margins.t);
  });

  it("leaves a side nothing reaches past without a margin", () => {
    expect(planFor({ l: 0.05, t: 0, r: 0, b: 0, shown: true }, 1.5).margins).toMatchObject({ t: 0, r: 0, b: 0 });
  });

  it("works large corners out smaller, never past half a side, in whole coarsest pixels", () => {
    const { edge, margins } = planFor({ l: 0.9, t: 0.9, r: 0.9, b: 0.9, shown: true }, 1.5);
    expect(edge).toBe(512);
    expect(margins.l).toBeLessThanOrEqual(256);
    expect(margins.t).toBeLessThanOrEqual(171);
    for (const m of Object.values(margins)) expect(m % 4).toBe(0);
  });
});

describe("hiddenEdges", () => {
  it("is null without a warp, or for one that hides nothing", () => {
    expect(hiddenEdges(frame(80, 60, (u, v) => [u, v, 0]))).toBeNull();
    expect(hiddenEdges(frame(80, 60, (u, v) => [u * 1.02 - 0.01, v * 1.02 - 0.01, 0]))).toBeNull();
  });

  it("marks the edges a correction that zooms in leaves out", () => {
    const hidden = hiddenEdges(frame(80, 60, (u, v) => [0.1 + u * 0.8, 0.1 + v * 0.8, 0]));
    if (!hidden) throw new Error("nothing hidden");
    const { w, h, cells } = hidden;
    expect([cells[0], cells[(h >> 1) * w], cells[(h >> 1) * w + (w >> 1)]]).toEqual([1, 1, 0]);
  });
});

describe("light and tone", () => {
  const falloff = (u: number) => 1 - 0.4 * Math.abs(u - 0.5);

  it("finds no light where the grey comes out as it went in", () => {
    expect(lightOf(frame(64, 48, () => [0.18, 0.18, 0.18]))).toBeNull();
  });

  it("gives the photo back as the tone tools were handed it", () => {
    // Tools that lift the shadows, then light the photo from its middle.
    const tone = (v: number) => v ** 0.9;
    const light = lightOf(frame(320, 200, (u) => [0.2, 0.2, 0.2].map((v) => v * falloff(u)) as [number, number, number]));
    const curve = toneCurveOf(frame(640, 40, (u) => {
      const v = tone(2 ** (RAMP.from + (RAMP.to - RAMP.from) * u)) * falloff(u);
      return [v, v, v];
    }), light);
    const had = (u: number) => 0.02 + 0.5 * u;
    const picture = pictureOf(frame(320, 200, (u) => {
      const v = tone(had(u)) * falloff(u);
      return [v, v, v];
    }), light, curve);
    const scale = picture.rgb[(100 * 320 + 160) * 3] / had(160.5 / 320);
    for (const x of [4, 60, 160, 250, 315]) expect(picture.rgb[(100 * 320 + x) * 3] / scale / had((x + 0.5) / 320)).toBeCloseTo(1, 2);
  });
});
