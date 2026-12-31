// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The stages on the real renderer (run via `npm run test:gpu`): a blank edge
// shows the copy the map names, at the gain it names; the photo's own pixels
// stay as they were; the light another stage puts on the photo ahead of the
// tone tools is matched where the copy sits; and the measuring frames read
// what measure.ts takes them for.

import { describe, expect, it } from "vitest";
import type { Fill } from "@fill-edges/fill/make";
import { lightOf, pastEdges } from "@fill-edges/measure";
import { LIGHT_STAGE, PROBE_STAGE, PLACE_STAGE, TONE_STAGE, MAP_TEXTURE, GAIN_TEXTURE, LIGHT_TEXTURE, measuringBag, onPatch } from "@fill-edges/params";
import { STAGES } from "@fill-edges/stage";
import { fillTextures, lightTexture } from "@fill-edges/textures";
import { CURRENT_PROCESS_VERSION, LEGACY_PROCESS_VERSION, type DevelopParams } from "@/catalog/types";
import type { ProcessingStageContribution, StageTextureData } from "@/extensions/types";
import { OPEN_PROBE, builtinStages, floatImage, identityParams, pixelAt, withRenderer, type Frame } from "@/rendering/webgl/webgl.test-support";

const W = 96;
const H = 64;
const value = (x: number, y: number) => 0.05 + (0.3 * x) / W + (0.1 * y) / H;
const SOURCE = floatImage(W, H, (x, y) => [value(x, y), value(x, y) * 0.8, 0.2]);

/** The frame reads the photo 16 px to its left: its first 16 columns are blank. */
const SHIFT: ProcessingStageContribution = {
  id: "test.shift",
  name: "Shift",
  phase: "geometry",
  glsl: `srcUv.x -= ${(16 / W).toFixed(8)};`,
  uniforms: [],
};
/** A stage that lights the photo from left to right, by where it was recorded. */
const LENS: ProcessingStageContribution = {
  id: "test.lens",
  name: "Lens",
  phase: "scene-linear",
  glsl: "if (lensOn > 0.5) lin *= 2.0 - srcUv.x;",
  uniforms: [{ key: "lensOn", glslType: "float", default: 0 }],
};

/** A margin of 16 px on the left, each pixel copied from 32 px to its right,
 *  twice as bright above the middle. */
function fill(): Fill {
  const w = W + 16;
  const known = new Uint8Array(w * H).fill(1);
  const field = new Int16Array(w * H * 2);
  const gains = new Float32Array(w * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < 16; x++) {
      const o = y * w + x;
      known[o] = 0;
      field[2 * o] = 32;
      gains.fill(y < H / 2 ? Math.log(2) : 0, o * 3, o * 3 + 3);
    }
  }
  return { w, h: H, photo: { x: 16, y: 0, w: W, h: H }, known, field, gains };
}

interface Read {
  point: "stage-input";
  stage: string;
}
const LINEAR = { encoding: "linear" } as const;

function draw(over: {
  bag?: Record<string, unknown>;
  params?: Partial<DevelopParams>;
  light?: StageTextureData;
  stages?: ProcessingStageContribution[];
  read?: Read;
}): Frame {
  return withRenderer(
    { stages: [...builtinStages(), ...(over.stages ?? [SHIFT]), ...STAGES], pipeline: OPEN_PROBE, processVersionCap: 3 },
    (renderer) => {
      renderer.setImage(SOURCE);
      const { map, gain } = fillTextures(fill());
      renderer.setStageTextures({
        [`${PLACE_STAGE}.${MAP_TEXTURE}`]: map,
        [`${TONE_STAGE}.${GAIN_TEXTURE}`]: gain,
        ...(over.light ? { [`${LIGHT_STAGE}.${LIGHT_TEXTURE}`]: over.light } : {}),
      });
      renderer.setContributedParams(over.bag ?? {});
      renderer.setParams(identityParams({ processVersion: CURRENT_PROCESS_VERSION, ...over.params }));
      const frame = over.read ? renderer.readFloatFrame(over.read.point, Infinity, LINEAR, over.read.stage) : renderer.captureFloatFrame();
      if (!frame) throw new Error("captureFloatFrame returned null");
      return frame;
    },
  );
}

const green = (f: Frame, x: number, y: number) => pixelAt(f, x, y)[1];

for (const processVersion of [LEGACY_PROCESS_VERSION, CURRENT_PROCESS_VERSION]) {
  describe(`on process version ${processVersion}`, () => {
    const params = { processVersion };
    it("draws the copy the map names, at the gain it names", () => {
      const f = draw({ bag: onPatch(true), params });
      // Frame column 4 is 12 px past the edge; its copy sits 32 px on, column 20.
      expect(green(f, 4, 48)).toBeCloseTo(green(f, 36, 48), 3);
      expect(green(f, 4, 10)).toBeCloseTo(green(f, 36, 10) * 2, 2);
    });

    it("leaves the photo's own pixels alone, and everything while it is off", () => {
      const plain = draw({ params, stages: [SHIFT] });
      const on = draw({ bag: onPatch(true), params });
      const off = draw({ bag: onPatch(false), params });
      for (const y of [3, 30, 60]) {
        for (let x = 16; x < W; x += 5) expect(green(on, x, y)).toBeCloseTo(green(plain, x, y), 4);
        expect(green(off, 4, y)).toBeCloseTo(green(plain, 4, y), 5);
      }
    });
  });
}

it("reads where each place lies, past the edges too", () => {
  const f = draw({ bag: measuringBag({}, "places"), read: { point: "stage-input", stage: PROBE_STAGE } });
  const past = pastEdges(f, { x: 0, y: 0, width: 1, height: 1 });
  expect(past.shown).toBe(true);
  expect(past.l).toBeCloseTo(15.5 / W, 2);
  expect([past.t, past.r, past.b]).toEqual([0, 0, 0]);
  expect(pastEdges(f, { x: 0.25, y: 0, width: 0.75, height: 1 }).shown).toBe(false);
});

it("reads the photo as it was recorded, whatever moves the frame", () => {
  const read = { point: "stage-input", stage: PROBE_STAGE } as const;
  const params = { straighten: 7 };
  const f = draw({ bag: measuringBag({}, "photo"), read, params });
  for (const [x, y] of [[4, 4], [80, 10], [50, 60]]) expect(pixelAt(f, x, y)[2]).toBeCloseTo(pixelAt(f, 48, 32)[2], 3);
  expect(green(f, 90, 5)).toBeGreaterThan(green(f, 5, 5));
  expect(green(f, 5, 60)).toBeGreaterThan(green(f, 5, 3));
});

it("matches a copy to the light its new place has", () => {
  const stages = [SHIFT, LENS];
  const lens = { "test.lens.lensOn": 1 };
  const read = { point: "stage-input", stage: PROBE_STAGE } as const;
  const light = lightOf(draw({ stages, bag: measuringBag(lens, "light"), read }));
  if (!light) throw new Error("no light measured");
  const f = draw({ stages, bag: { ...lens, ...onPatch(true) }, light: lightTexture(light) });
  const without = draw({ stages, bag: { ...lens, ...onPatch(true) } });
  // The copy comes from column 20, lit 2 − 20/96; its place, at the photo's
  // left edge, is lit 2.
  const wanted = 2 / (2 - 20.5 / W);
  // The light is measured on a grid of 48 cells.
  expect(Math.abs(green(f, 4, 48) / green(without, 4, 48) - wanted)).toBeLessThan(0.004);
});

it("leaves a tool that draws by place out of the light it measures", () => {
  const place: ProcessingStageContribution = { ...LENS, glsl: "if (lensOn > 0.5) lin *= 2.0 - clamp(slPlaceUv.x, 0.0, 1.0);" };
  const read = { point: "stage-input", stage: PROBE_STAGE } as const;
  const lens = { "test.lens.lensOn": 1 };
  expect(lightOf(draw({ stages: [SHIFT, LENS], bag: measuringBag(lens, "light"), read }))).not.toBeNull();
  expect(lightOf(draw({ stages: [SHIFT, place], bag: measuringBag(lens, "light"), read }))).toBeNull();
});

it("gives a blur's colour the gain the copy got ahead of it", () => {
  const blur: ProcessingStageContribution = {
    id: "test.blur",
    name: "Blur",
    phase: "scene-linear",
    reads: "current",
    glsl: "lin = stageResult;",
    uniforms: [],
    passes: [{ glsl: "c = c;" }],
    edgeResult: { as: "colour", fade: 0 },
  };
  const plain = draw({ bag: onPatch(true) });
  const blurred = draw({ bag: onPatch(true), stages: [SHIFT, blur] });
  for (const y of [10, 48]) expect(green(blurred, 4, y)).toBeCloseTo(green(plain, 4, y), 2);
});
