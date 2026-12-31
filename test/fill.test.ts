// A photo's fill, start to finish: every blank pixel is copied from inside the
// photo, structures carry on past the edge, and no step in brightness shows
// where photo and fill meet.

import { describe, expect, it } from "vitest";
import { blankBorders } from "../src/fill/borders";
import { Flow } from "../src/fill/flow";
import { makeFill, type Fill, type FillRequest } from "../src/fill/make";
import type { Picture } from "../src/fill/levels";
import { HORIZON, drawn, landscape } from "./support/scenes";

const W = 192;
const H = 128;
const MARGINS = { l: 16, t: 16, r: 16, b: 16 };

const ask = (over: Partial<FillRequest> = {}): FillRequest => ({
  picture: landscape(W, H),
  margins: MARGINS,
  hidden: null,
  borders: false,
  variation: 0,
  ...over,
});

function made(over: Partial<FillRequest> = {}): Fill {
  const fill = makeFill(ask(over));
  if (!fill) throw new Error("nothing filled");
  return fill;
}

/** The green a canvas pixel ends up with. */
function shown(fill: Fill, picture: Picture, x: number, y: number): number {
  const o = y * fill.w + x;
  const px = x + fill.field[2 * o] - fill.photo.x;
  const py = y + fill.field[2 * o + 1] - fill.photo.y;
  return picture.rgb[(py * picture.w + px) * 3 + 1] * Math.exp(fill.gains[o * 3 + 1]);
}

const meanOver = (fill: Fill, picture: Picture, xs: number[], ys: number[]): number => {
  let sum = 0;
  for (const y of ys) for (const x of xs) sum += shown(fill, picture, x, y);
  return sum / (xs.length * ys.length);
};
const span = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

describe("a fill", () => {
  const fill = made();
  const picture = landscape(W, H);

  it("copies every blank pixel from a known one inside the photo", () => {
    const { w, h, photo, known, field } = fill;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = y * w + x;
        if (known[o]) {
          expect(field[2 * o] || field[2 * o + 1]).toBe(0);
          continue;
        }
        const sx = x + field[2 * o];
        const sy = y + field[2 * o + 1];
        expect(sx >= photo.x && sx < photo.x + photo.w && sy >= photo.y && sy < photo.y + photo.h).toBe(true);
        expect(known[sy * w + sx]).toBe(1);
      }
    }
  });

  it("carries the horizon straight on past both sides", () => {
    for (const xs of [span(2, 12), span(W + 20, W + 30)]) {
      const sky = meanOver(fill, picture, xs, span(16 + HORIZON - 8, 16 + HORIZON - 2));
      const ground = meanOver(fill, picture, xs, span(16 + HORIZON + 2, 16 + HORIZON + 8));
      expect(sky).toBeGreaterThan(0.25);
      expect(ground).toBeLessThan(0.15);
    }
  });

  it("meets the photo's own brightness at its edge", () => {
    for (const x of [40, 90, 150]) {
      const xs = span(x, x + 12);
      // The sky itself changes by about 1 % a row here.
      const inside = meanOver(fill, picture, xs, [18]);
      const outside = meanOver(fill, picture, xs, [17]);
      expect(Math.abs(outside / inside - 1)).toBeLessThan(0.015);
    }
  });

  it("is the same every time, and another for another variation", () => {
    expect(made().field).toEqual(fill.field);
    expect(made().gains).toEqual(fill.gains);
    expect(made({ variation: 1 }).field).not.toEqual(fill.field);
  });

  it("is nothing when nothing is blank", () => {
    expect(makeFill(ask({ margins: { l: 0, t: 0, r: 0, b: 0 } }))).toBeNull();
    expect(makeFill(ask({ margins: { l: 0, t: 0, r: 0, b: 0 }, borders: true }))).toBeNull();
  });

  it("leaves a side it doesn't reach past as it is", () => {
    const { w, photo, known } = made({ margins: { ...MARGINS, l: 0 } });
    expect(photo.x).toBe(0);
    expect(known[40 * w]).toBe(1);
  });

  it("neither shows nor copies the parts of the photo a lens correction hides", () => {
    const cells = new Uint8Array(24 * 16);
    for (let y = 0; y < 16; y++) cells[y * 24] = 1;
    const { w, h, photo, known, field } = made({ hidden: { w: 24, h: 16, cells } });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = y * w + x;
        if (x >= photo.x && x < photo.x + 8) expect(known[o]).toBe(0);
        if (!known[o]) expect(x + field[2 * o]).toBeGreaterThanOrEqual(photo.x + 8);
      }
    }
  });
});

describe("blank borders saved in a photo", () => {
  const withCorner = (value: number): Picture => {
    const p = landscape(W, H);
    for (let y = 0; y < 30; y++) for (let x = 0; x < 40 - y; x++) p.rgb.fill(value, (y * W + x) * 3, (y * W + x) * 3 + 3);
    return p;
  };

  it("are found where one flat black or white reaches the edge, a little beyond included", () => {
    for (const value of [0, 1]) {
      const blank = blankBorders(withCorner(value));
      expect(blank?.[0]).toBe(1);
      expect(blank?.[41]).toBe(1);
      expect(blank?.[60 * W + 100]).toBe(0);
    }
  });

  it("are not a dark photo, a speck, or black away from the edge", () => {
    expect(blankBorders(landscape(W, H))).toBeNull();
    const speck = landscape(W, H);
    speck.rgb.fill(0, 0, 9);
    expect(blankBorders(speck)).toBeNull();
    const middle = landscape(W, H);
    for (let y = 40; y < 60; y++) middle.rgb.fill(0, (y * W + 50) * 3, (y * W + 90) * 3);
    expect(blankBorders(middle)).toBeNull();
    expect(blankBorders(drawn(32, 32, () => [0, 0, 0]))).toBeNull();
  });

  it("are filled when asked, with nothing else changed", () => {
    const picture = withCorner(0);
    const margins = { l: 0, t: 0, r: 0, b: 0 };
    expect(makeFill(ask({ picture, margins }))).toBeNull();
    const { w, known } = made({ picture, margins, borders: true });
    expect(known[0]).toBe(0);
    expect(known[60 * w + 100]).toBe(1);
  });
});

describe("the minimum cut", () => {
  it("cuts the cheapest edges that part source from sink", () => {
    const flow = new Flow(6, 8);
    flow.reset(6);
    // 4 -> 0 -> 1 -> 5 and 4 -> 2 -> 3 -> 5, the narrow places 0 -> 1 and 3 -> 5.
    flow.edge(4, 0, 9, 0);
    flow.edge(0, 1, 1, 0);
    flow.edge(1, 5, 9, 0);
    flow.edge(4, 2, 9, 0);
    flow.edge(2, 3, 5, 0);
    flow.edge(3, 5, 2, 0);
    const side = flow.cut(4, 5);
    expect([0, 1, 2, 3].map(side)).toEqual([true, false, true, true]);
  });
});
