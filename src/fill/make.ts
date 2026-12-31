// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// A photo's fill, start to finish: the layout on a small canvas, carried to the
// full one, then the gains that hide its seams. The same photo, margins and
// variation give the same fill.

import { blankBorders } from "./borders";
import { gainsOf } from "./gains";
import { layOut, type Field } from "./layout";
import { canvasOf, halve, seeded, type Canvas, type Margins, type Picture } from "./levels";
import { finer, nudge, settle } from "./refine";
import { shiftsOf } from "./shifts";

/** Flags on a coarse grid over the photo, 1 a cell. */
export interface Grid {
  w: number;
  h: number;
  cells: Uint8Array;
}

export interface FillRequest {
  picture: Picture;
  margins: Margins;
  /** Parts of the photo to fill as if it ended before them (measure.ts Hidden). */
  hidden: Grid | null;
  /** Fill the blank borders the photo was saved with too. */
  borders: boolean;
  /** Another number, another fill. */
  variation: number;
}

/** A fill on its canvas: per pixel, the shift its copy comes by, and the log
 *  gain it takes. `known` is 1 where the photo shows. */
export interface Fill {
  w: number;
  h: number;
  photo: Canvas["photo"];
  known: Uint8Array;
  field: Field;
  gains: Float32Array;
}

/** The canvas halves this many times, so it is a multiple of 2^HALVINGS. */
export const HALVINGS = 2;
const GAIN_ROUNDS = [50, 80, 240];

/** `hidden`, at `picture`'s size, and `blank` together; null for neither. */
function joined({ w, h }: Picture, hidden: Grid | null, blank: Uint8Array | null): Uint8Array | null {
  if (!hidden) return blank;
  const out = blank ?? new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = Math.floor((y * hidden.h) / h) * hidden.w;
    for (let x = 0; x < w; x++) if (hidden.cells[row + Math.floor((x * hidden.w) / w)]) out[y * w + x] = 1;
  }
  return out;
}

/** `request`'s fill, or null when there is nothing to fill. */
export function makeFill({ picture, margins, hidden, borders, variation }: FillRequest): Fill | null {
  const blank = joined(picture, hidden, borders ? blankBorders(picture) : null);
  if (!blank && margins.l + margins.t + margins.r + margins.b === 0) return null;
  const canvases = [canvasOf(picture, margins, blank, 2 ** HALVINGS)];
  for (let i = 0; i < HALVINGS; i++) canvases.push(halve(canvases[i]));

  const coarsest = canvases[HALVINGS];
  const random = seeded(variation + 1);
  const shifts = shiftsOf(coarsest, random);
  let field = layOut(coarsest, shifts, variation > 0 ? random : null);
  nudge(coarsest, field);
  settle(coarsest, field);
  let gains = gainsOf(coarsest, field, null, GAIN_ROUNDS[HALVINGS]);
  for (let i = HALVINGS - 1; i >= 0; i--) {
    const c = canvases[i];
    field = finer(field, canvases[i + 1], c);
    nudge(c, field);
    settle(c, field);
    nudge(c, field);
    gains = gainsOf(c, field, { canvas: canvases[i + 1], gains }, GAIN_ROUNDS[i]);
  }
  const { w, h, photo, known } = canvases[0];
  return { w, h, photo, known, field, gains };
}
