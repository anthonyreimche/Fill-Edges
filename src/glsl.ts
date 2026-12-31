// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The stages' GLSL. `textures.ts` says how the maps are laid out.

import { RIM } from "./fill/levels";
import { GAIN_TEXTURE, LIGHT_TEXTURE, MAP_TEXTURE } from "./params";
import { FLAT, NOWHERE, RAMP } from "./measure";
import { MARKER } from "./textures";

// The four canvas pixels round a place, and the stretch most of it lies in: a
// seam between stretches is a cut along that, smooth at any size, never a mix
// of two copies.
const lookUp = (map: string, alike: string): string => `
// The map's first three values at a place in the photo, and 1 where it fills.
vec4 feLookUp(vec2 uv) {
  vec4 none = vec4(0.0);
  vec4 head = texelFetch(${map}, ivec2(0, 0), 0);
  if (head.x != ${MARKER.toFixed(1)}) return none;
  vec4 photo = texelFetch(${map}, ivec2(1, 0), 0);
  bool past = any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)));
  vec2 rim = ${(RIM + 1).toFixed(1)} / photo.zw;
  if (head.w < 0.5 && all(greaterThan(uv, rim)) && all(lessThan(uv, 1.0 - rim))) return none;
  highp vec2 at = uv * photo.zw + photo.xy - 0.5;
  if (any(lessThan(at, vec2(-1.0))) || any(greaterThan(at, head.yz))) return none;
  highp ivec2 last = ivec2(head.yz) - 1;
  highp ivec2 base = ivec2(floor(at));
  vec2 f = at - floor(at);
  vec4 near[4];
  float weight[4];
  float held = 0.0;
  for (int k = 0; k < 4; k++) {
    ivec2 step = ivec2(k % 2, k / 2);
    near[k] = texelFetch(${map}, clamp(base + step, ivec2(0), last) + ivec2(0, 1), 0);
    vec2 w = mix(1.0 - f, f, vec2(step));
    weight[k] = near[k].${map === MAP_TEXTURE ? "z" : "w"} > 0.5 ? w.x * w.y + 1e-4 : 0.0;
    held += weight[k];
  }
  if (held < (past ? 1e-5 : 0.5)) return none;
  int best = 0;
  float most = -1.0;
  for (int k = 0; k < 4; k++) {
    if (weight[k] <= 0.0) continue;
    float sum = 0.0;
    for (int j = 0; j < 4; j++) if (near[j].${alike} == near[k].${alike}) sum += weight[j];
    if (sum > most) { most = sum; best = k; }
  }
  vec3 value = vec3(0.0);
  for (int j = 0; j < 4; j++) if (near[j].${alike} == near[best].${alike}) value += near[j].xyz * weight[j];
  return vec4(value / most, 1.0);
}`;

export const PLACE_HELPERS = lookUp(MAP_TEXTURE, "xyz");

export const PLACE_GLSL = `
if (plain > 0.5) {
  // A measuring frame: the whole photo as it was recorded.
  slFilled = true;
  srcUv = vUv;
  // For the light, no pixel lies anywhere in the photo: a tool that draws by
  // place already carries on past the edge, so it mustn't be measured and
  // given to the copies a second time.
  if (plain > 1.5) slPlaceUv = vec2(${NOWHERE.toFixed(1)});
} else if (allPlaces > 0.5) {
  // A measuring frame: every place drawn, so the light stage can say where it is.
  slFilled = true;
  srcUv = clamp(srcUv, vec2(0.0), vec2(1.0));
} else if (on > 0.5 && texelFetch(${MAP_TEXTURE}, ivec2(0, 0), 0).x == ${MARKER.toFixed(1)}) {
  slFilled = true;
  vec4 spot = feLookUp(srcUv);
  if (spot.a > 0.5) {
    vec2 size = texelFetch(${MAP_TEXTURE}, ivec2(1, 0), 0).zw;
    srcUv = clamp(srcUv + spot.xy / size, vec2(0.0), vec2(1.0));
  }
}`;

export const TONE_HELPERS = lookUp(GAIN_TEXTURE, "w");

export const TONE_GLSL = `
if (flat > 1.5) {
  // A measuring frame: greys doubling across it, for what the tone tools make of each.
  lin = vec3(exp2(mix(${RAMP.from.toFixed(1)}, ${RAMP.to.toFixed(1)}, vUv.x)));
} else if (flat > 0.5) {
  // A measuring frame: one grey, for what later stages make of each place.
  lin = vec3(${FLAT.toFixed(2)});
} else if (on > 0.5) {
  vec4 spot = feLookUp(slPlaceUv);
  if (spot.a > 0.5) {
    // Also for a later stage that puts a colour of its own passes in place of
    // lin, a blur's, which was made from the photo without this.
    slFillGain = exp(spot.rgb);
    lin *= slFillGain;
  }
}`;

// The light's grid has a cell past each edge (textures.ts lightTexture).
export const LIGHT_HELPERS = `
vec3 feLight(vec2 uv) {
  vec2 size = vec2(textureSize(${LIGHT_TEXTURE}, 0));
  return textureLod(${LIGHT_TEXTURE}, (clamp(uv, 0.0, 1.0) * (size - 2.0) + 1.0) / size, 0.0).rgb;
}`;

export const LIGHT_GLSL = `
if (places > 0.5) {
  // A measuring frame: where each pixel lies in the photo, as a colour.
  lin = vec3(slPlaceUv, 0.0);
} else if (on > 0.5 && slPlaceUv != srcUv && texelFetch(${LIGHT_TEXTURE}, ivec2(0, 0), 0).a > 0.5 && textureSize(${LIGHT_TEXTURE}, 0).x > 1) {
  lin *= exp(feLight(slPlaceUv) - feLight(srcUv));
}`;
