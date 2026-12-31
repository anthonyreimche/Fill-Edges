// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The stages. The first sends each place past the photo's edge to where its
// copy is; the photo then develops there as it does anywhere. The second lifts
// or lowers the copy, ahead of the tone tools, so its seams don't show. The
// third makes up for tools that light the photo by place, such as a lens's
// vignetting correction. The last does nothing: a frame of what it receives is
// how the others' measuring frames are read. Each sits out of the program at rest.

import { LIGHT_GLSL, LIGHT_HELPERS, PLACE_GLSL, PLACE_HELPERS, TONE_GLSL, TONE_HELPERS } from "./glsl";
import { GAIN_TEXTURE, LIGHT_STAGE, LIGHT_TEXTURE, MAP_TEXTURE, PLACE_STAGE, PROBE_STAGE, TONE_STAGE, VARIATIONS } from "./params";
import type { ProcessingStageContribution, TextureRequirement } from "./safelight";

const map = (key: string): TextureRequirement => ({ key, kind: "dynamic", format: "rgba16f", perPhoto: true });
const flag = (key: string, label?: string) => ({ key, glslType: "float" as const, default: 0, range: { min: 0, max: 1, step: 1 }, ...(label ? { label } : {}) });

export const placeStage: ProcessingStageContribution = {
  id: PLACE_STAGE,
  name: "Fill Edges",
  phase: "geometry",
  fillsFrame: true,
  uniforms: [flag("on", "Fill empty edges"), { ...flag("plain"), range: { min: 0, max: 2, step: 1 } }, flag("allPlaces")],
  dataKeys: [
    { key: "variation", glslType: "int", default: 0, range: { min: 0, max: VARIATIONS - 1, step: 1 }, label: "Variation" },
    { key: "borders", glslType: "int", default: 0, range: { min: 0, max: 1, step: 1 }, label: "Fill blank borders too" },
  ],
  textures: [map(MAP_TEXTURE)],
  dormantWhen: { on: 0, plain: 0, allPlaces: 0 },
  helpers: PLACE_HELPERS,
  glsl: PLACE_GLSL,
};

export const toneStage: ProcessingStageContribution = {
  id: TONE_STAGE,
  name: "Fill Edges tone",
  phase: "scene-linear",
  anchor: "tone",
  priority: 1,
  uniforms: [flag("on"), { ...flag("flat"), range: { min: 0, max: 2, step: 1 } }],
  textures: [map(GAIN_TEXTURE)],
  dormantWhen: { on: 0, flat: 0 },
  helpers: TONE_HELPERS,
  glsl: TONE_GLSL,
};

/** Just after the stages at the default priority, a lens's vignetting correction
 *  among them, which acts on where the light fell on the sensor: a copy was lit
 *  where it was copied from. The probe follows with nothing between. */
const AFTER_MOST = 100.1;

export const lightStage: ProcessingStageContribution = {
  id: LIGHT_STAGE,
  name: "Fill Edges light",
  phase: "scene-linear",
  priority: AFTER_MOST,
  uniforms: [flag("on"), flag("places")],
  textures: [map(LIGHT_TEXTURE)],
  dormantWhen: { on: 0, places: 0 },
  helpers: LIGHT_HELPERS,
  glsl: LIGHT_GLSL,
};

export const probeStage: ProcessingStageContribution = {
  id: PROBE_STAGE,
  name: "Fill Edges probe",
  phase: "scene-linear",
  priority: AFTER_MOST + 0.01,
  uniforms: [flag("on")],
  dormantWhen: { on: 0 },
  glsl: "",
};

export const STAGES: readonly ProcessingStageContribution[] = [placeStage, toneStage, lightStage, probeStage];
