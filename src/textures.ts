// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// A fill as the stages read it (glsl.ts) and as it is kept with its photo.
//
// The copy and gain maps have the canvas's width and one row more than its
// height. Row 0 starts with a marker, which the opaque black core draws for a
// texture that isn't there doesn't have, and the canvas's measures. A pixel of
// the copy map holds its shift and 1 in the hole; one of the gain map, the log
// gain and a number its stretch shares, so the two maps blend the same pixels.

import { RIM } from "./fill/levels";
import type { Fill } from "./fill/make";
import type { StageTextureData } from "./safelight";

export const MARKER = 1234;
/** Texels row 0 holds. */
const HEAD = 3;

export interface FillTextures {
  map: StageTextureData;
  gain: StageTextureData;
}

export function fillTextures(fill: Fill, version = 1): FillTextures {
  const { w, h, photo, known, field, gains } = fill;
  const width = Math.max(w, HEAD);
  const head = [MARKER, w, h, inner(fill) ? 1 : 0, photo.x, photo.y, photo.w, photo.h, 0, 0, 0, 0];
  const map = new Float32Array(width * (h + 1) * 4);
  const gain = new Float32Array(width * (h + 1) * 4);
  map.set(head);
  gain.set(head);
  const stretches = new Map<number, number>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      if (known[o]) continue;
      const t = ((y + 1) * width + x) * 4;
      const sx = field[2 * o];
      const sy = field[2 * o + 1];
      const shift = (sy + 4096) * 8192 + sx + 4096;
      let stretch = stretches.get(shift);
      if (stretch === undefined) stretches.set(shift, (stretch = 1 + (stretches.size % 2047)));
      map[t] = sx;
      map[t + 1] = sy;
      map[t + 2] = 1;
      for (let c = 0; c < 3; c++) gain[t + c] = gains[o * 3 + c];
      gain[t + 3] = stretch;
    }
  }
  const texture = (data: Float32Array): StageTextureData => ({ data, width, height: h + 1, format: "rgba16f", version });
  return { map: texture(map), gain: texture(gain) };
}

/** Whether the hole reaches further into the photo than its rim, as a blank
 *  border does: elsewhere the stages needn't look it up. */
function inner({ w, photo, known }: Fill): boolean {
  for (let y = photo.y + RIM; y < photo.y + photo.h - RIM; y++) {
    for (let x = photo.x + RIM; x < photo.x + photo.w - RIM; x++) if (!known[y * w + x]) return true;
  }
  return false;
}

/** How much each part of the photo is brightened or darkened ahead of the tone
 *  tools, by a lens's vignetting correction, say: log gains on a coarse grid. */
export interface Light {
  w: number;
  h: number;
  log: Float32Array;
}

/** The grid with a cell more on every side, carried on in a straight line, so
 *  the photo's very edge reads its own light and not its first cell's mean. */
export function lightTexture({ w, h, log }: Light, version = 1): StageTextureData {
  const width = w + 2;
  const height = h + 2;
  const data = new Float32Array(width * height * 4);
  const held = (i: number, n: number) => Math.min(n - 1, Math.max(0, i));
  for (let y = 0; y < height; y++) {
    const gy = held(y - 1, h);
    for (let x = 0; x < width; x++) {
      const gx = held(x - 1, w);
      const t = (y * width + x) * 4;
      const at = (cx: number, cy: number, c: number) => log[(cy * w + cx) * 3 + c];
      // A border cell is as far past the edge cell as the one mirrored in it is inside.
      const mx = x === 0 ? 1 : x === width - 1 ? w - 2 : -1;
      const my = y === 0 ? 1 : y === height - 1 ? h - 2 : -1;
      for (let c = 0; c < 3; c++) {
        const here = at(gx, gy, c);
        data[t + c] = here + (mx < 0 ? 0 : here - at(held(mx, w), gy, c)) + (my < 0 ? 0 : here - at(gx, held(my, h), c));
      }
      data[t + 3] = MARKER;
    }
  }
  return { data, width, height, format: "rgba16f", version };
}

// ---- Kept with the photo ----------------------------------------------------

const FORMAT = 1;
/** Gains are kept in steps of 1/GAIN_STEPS, a fortieth of a percent. */
const GAIN_STEPS = 4096;

async function through(bytes: Uint8Array, stream: { readable: ReadableStream; writable: WritableStream }): Promise<Uint8Array> {
  const source = new Response(new Uint8Array(bytes)).body;
  if (!source) throw new Error("nothing to pack");
  return new Uint8Array(await new Response(source.pipeThrough(stream)).arrayBuffer());
}

/** `fill`, made for `sig`, as bytes: a JSON head on a line of its own, then the
 *  hole's map, shifts and gains, deflated. */
export async function packFill(fill: Fill, sig: string): Promise<Uint8Array> {
  const { w, h, photo, known, field, gains } = fill;
  const holes: number[] = [];
  for (let o = 0; o < w * h; o++) if (!known[o]) holes.push(o);
  const n = holes.length;
  const values = new Int16Array(n * 5);
  for (let c = 0; c < 5; c++) {
    let last = 0;
    for (let i = 0; i < n; i++) {
      const o = holes[i];
      const v = c < 2 ? field[2 * o + c] : Math.round(gains[o * 3 + c - 2] * GAIN_STEPS);
      values[c * n + i] = v - last;
      last = v;
    }
  }
  const body = new Uint8Array(w * h + values.byteLength);
  body.set(known);
  body.set(new Uint8Array(values.buffer), w * h);
  const packed = await through(body, new CompressionStream("deflate-raw"));
  const head = new TextEncoder().encode(`${JSON.stringify({ v: FORMAT, sig, w, h, photo })}\n`);
  const out = new Uint8Array(head.length + packed.length);
  out.set(head);
  out.set(packed, head.length);
  return out;
}

/** The fill `bytes` hold when it was made for `sig`; null for anything else. */
export async function unpackFill(bytes: Uint8Array | null, sig: string): Promise<Fill | null> {
  if (!bytes) return null;
  try {
    const end = bytes.indexOf(10);
    const head = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end))) as { v: number; sig: string } & Pick<Fill, "w" | "h" | "photo">;
    if (head.v !== FORMAT || head.sig !== sig) return null;
    const { w, h, photo } = head;
    const body = await through(bytes.subarray(end + 1), new DecompressionStream("deflate-raw"));
    const known = body.slice(0, w * h);
    const values = new Int16Array(body.slice(w * h).buffer);
    const n = values.length / 5;
    const field = new Int16Array(w * h * 2);
    const gains = new Float32Array(w * h * 3);
    for (let c = 0; c < 5; c++) {
      let v = 0;
      for (let o = 0, i = 0; o < w * h; o++) {
        if (known[o]) continue;
        // Differences wrap as the 16-bit values they were taken from do.
        v = ((v + values[c * n + i++]) << 16) >> 16;
        if (c < 2) field[2 * o + c] = v;
        else gains[o * 3 + c - 2] = v / GAIN_STEPS;
      }
    }
    return { w, h, photo, known, field, gains };
  } catch {
    return null;
  }
}
