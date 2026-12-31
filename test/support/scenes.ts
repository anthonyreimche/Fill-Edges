// Pictures to fill, drawn from formulas so a test knows what lies past the edge.

import type { Picture } from "../../src/fill/levels";

/** A picture of `w` × `h`, its colour at each pixel from `at`. */
export function drawn(w: number, h: number, at: (x: number, y: number) => readonly [number, number, number]): Picture {
  const rgb = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgb.set(at(x, y), (y * w + x) * 3);
  return { w, h, rgb };
}

const hash = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const HORIZON = 60;

/** A smooth sky, lighter towards the horizon and to the right, over rough ground. */
export const landscape = (w: number, h: number): Picture =>
  drawn(w, h, (x, y) => {
    if (y < HORIZON) {
      const v = 0.25 + 0.2 * (y / HORIZON) + 0.1 * (x / w);
      return [v * 0.7, v * 0.85, v];
    }
    const v = 0.05 + 0.06 * hash(x, y);
    return [v, v * 0.9, v * 0.4];
  });
