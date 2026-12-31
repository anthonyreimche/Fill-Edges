// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// A coarse layout carried to finer canvases: each stretch is nudged a pixel at
// a time until it lines up with what it meets, so a horizon or a wall's edge
// carries straight on, and each seam moves to where its two sides agree.

import type { Field } from "./layout";
import { NO_MATCH, unlike, type Canvas } from "./levels";

const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const NUDGES = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
] as const;
/** What meeting the photo badly costs against meeting another stretch badly. */
const EDGE_WEIGHT = 3;
const SEAM = 0.008;
/** What a copy from outside the photo costs. */
const OUTSIDE = 0.8;
const SWEEPS = 6;

/** `coarse`, laid out on half of canvas `c`, at `c`'s size. */
export function finer(coarse: Field, half: Canvas, c: Canvas): Field {
  const field: Field = new Int16Array(c.w * c.h * 2);
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      const o = y * c.w + x;
      if (c.known[o]) continue;
      const i = Math.min(half.h - 1, y >> 1) * half.w + Math.min(half.w - 1, x >> 1);
      field[2 * o] = 2 * coarse[2 * i];
      field[2 * o + 1] = 2 * coarse[2 * i + 1];
    }
  }
  return field;
}

const at = (c: Canvas, x: number, y: number): number =>
  x >= 0 && y >= 0 && x < c.w && y < c.h && c.known[y * c.w + x] ? y * c.w + x : -1;

const apart = (c: Canvas, a: number, b: number): number => (a < 0 || b < 0 ? NO_MATCH : unlike(c.rgb, a, b));

/** Moves each stretch copied by one shift up to a pixel, to where it meets the
 *  photo and its neighbours best. */
export function nudge(c: Canvas, field: Field): void {
  const { w, h, known } = c;
  const part = new Int32Array(w * h).fill(-1);
  const parts: number[][] = [];
  for (let start = 0; start < w * h; start++) {
    if (known[start] || part[start] >= 0) continue;
    const list = [start];
    part[start] = parts.length;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      const x = o % w;
      const y = Math.floor(o / w);
      for (const [dx, dy] of NEIGHBOURS) {
        const q = o + dy * w + dx;
        if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h || known[q] || part[q] >= 0) continue;
        if (field[2 * q] !== field[2 * o] || field[2 * q + 1] !== field[2 * o + 1]) continue;
        part[q] = parts.length;
        list.push(q);
      }
    }
    parts.push(list);
  }
  parts.forEach((list, me) => nudgePart(c, field, part, list, me));
  keepInside(c, field);
}

function nudgePart(c: Canvas, field: Field, part: Int32Array, list: readonly number[], me: number): void {
  const { w, h, known } = c;
  // Every place the stretch meets something: where, what lies there, its weight.
  const meets: { x: number; y: number; sx: number; sy: number; weight: number }[] = [];
  for (const o of list) {
    const x = o % w;
    const y = Math.floor(o / w);
    for (const [dx, dy] of NEIGHBOURS) {
      for (let d = 1; d <= 2; d++) {
        const nx = x + dx * d;
        const ny = y + dy * d;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
        const q = ny * w + nx;
        if (known[q]) {
          meets.push({ x: nx, y: ny, sx: 0, sy: 0, weight: EDGE_WEIGHT });
        } else if (part[q] !== me) {
          if (d === 1) {
            meets.push({ x: nx, y: ny, sx: field[2 * q], sy: field[2 * q + 1], weight: 1 });
            meets.push({ x, y, sx: field[2 * q], sy: field[2 * q + 1], weight: 1 });
          }
          break;
        }
      }
    }
  }
  if (meets.length === 0) return;
  const sx = field[2 * list[0]];
  const sy = field[2 * list[0] + 1];
  let best: readonly [number, number] = NUDGES[0];
  let least = Infinity;
  for (const move of NUDGES) {
    let cost = 0;
    for (const m of meets) cost += m.weight * apart(c, at(c, m.x + sx + move[0], m.y + sy + move[1]), at(c, m.x + m.sx, m.y + m.sy));
    if (cost < least && (move[0] !== 0 || move[1] !== 0)) {
      for (const o of list) if (at(c, (o % w) + sx + move[0], Math.floor(o / w) + sy + move[1]) < 0) cost += OUTSIDE;
    }
    if (cost < least - 1e-6) {
      least = cost;
      best = move;
    }
  }
  if (best[0] === 0 && best[1] === 0) return;
  for (const o of list) {
    field[2 * o] += best[0];
    field[2 * o + 1] += best[1];
  }
}

/** A copy that points past the photo takes the photo's pixel nearest there. */
function keepInside(c: Canvas, field: Field): void {
  const { w, h, known, photo } = c;
  for (let o = 0; o < w * h; o++) {
    if (known[o]) continue;
    const x = o % w;
    const y = Math.floor(o / w);
    if (at(c, x + field[2 * o], y + field[2 * o + 1]) >= 0) continue;
    const cx = Math.min(photo.x + photo.w - 1, Math.max(photo.x, x + field[2 * o]));
    const cy = Math.min(photo.y + photo.h - 1, Math.max(photo.y, y + field[2 * o + 1]));
    const near = nearestKnown(c, cx, cy);
    field[2 * o] = near.x - x;
    field[2 * o + 1] = near.y - y;
  }
}

/** The known pixel nearest (x, y), looked for along the line to the photo's
 *  middle: a blank border lies along its edges. */
function nearestKnown(c: Canvas, x: number, y: number): { x: number; y: number } {
  const mx = c.photo.x + c.photo.w / 2;
  const my = c.photo.y + c.photo.h / 2;
  const steps = Math.ceil(Math.max(Math.abs(mx - x), Math.abs(my - y)));
  for (let i = 0; i <= steps; i++) {
    const p = { x: Math.round(x + ((mx - x) * i) / Math.max(1, steps)), y: Math.round(y + ((my - y) * i) / Math.max(1, steps)) };
    if (at(c, p.x, p.y) >= 0) return p;
  }
  return { x, y };
}

/** Moves the seams a pixel at a time to where the copies on either side agree. */
export function settle(c: Canvas, field: Field): void {
  const { w, h, known } = c;
  const cost = (x: number, y: number, sx: number, sy: number): number => {
    const mine = at(c, x + sx, y + sy);
    if (mine < 0) return Infinity;
    let sum = 0;
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      if (known[q]) {
        sum += 2 * apart(c, q, at(c, nx + sx, ny + sy));
        continue;
      }
      const tx = field[2 * q];
      const ty = field[2 * q + 1];
      if (tx === sx && ty === sy) continue;
      sum += SEAM + apart(c, mine, at(c, x + tx, y + ty)) + apart(c, at(c, nx + sx, ny + sy), at(c, nx + tx, ny + ty));
    }
    return sum;
  };
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    const back = sweep % 2 === 1;
    let moved = false;
    for (let i = 0; i < w * h; i++) {
      const o = back ? w * h - 1 - i : i;
      if (known[o]) continue;
      const x = o % w;
      const y = Math.floor(o / w);
      let mine = -1;
      for (const [dx, dy] of NEIGHBOURS) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
        const q = o + dy * w + dx;
        if (known[q] || (field[2 * q] === field[2 * o] && field[2 * q + 1] === field[2 * o + 1])) continue;
        if (mine < 0) mine = cost(x, y, field[2 * o], field[2 * o + 1]);
        const theirs = cost(x, y, field[2 * q], field[2 * q + 1]);
        if (theirs >= mine - 1e-6) continue;
        mine = theirs;
        field[2 * o] = field[2 * q];
        field[2 * o + 1] = field[2 * q + 1];
        moved = true;
      }
    }
    if (!moved) return;
  }
}
