// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// What a photo's edit holds: whether its edges are filled, which variation,
// and whether the blank borders it was saved with are filled too.

export const EXT_ID = "fill-edges";
export const PANEL_ID = "fill-edges.panel";

export const PLACE_STAGE = "fill-edges.place";
export const TONE_STAGE = "fill-edges.tone";
export const LIGHT_STAGE = "fill-edges.light";
export const PROBE_STAGE = "fill-edges.probe";

/** The per-photo textures, by the stage that reads each. */
export const MAP_TEXTURE = "copyMap";
export const GAIN_TEXTURE = "gainMap";
export const LIGHT_TEXTURE = "lightMap";

export const PARAM = {
  /** Three switches, one a stage, always written together. */
  on: `${PLACE_STAGE}.on`,
  toneOn: `${TONE_STAGE}.on`,
  lightOn: `${LIGHT_STAGE}.on`,
  variation: `${PLACE_STAGE}.variation`,
  borders: `${PLACE_STAGE}.borders`,
  /** For measuring frames only, never in an edit. */
  plain: `${PLACE_STAGE}.plain`,
  flat: `${TONE_STAGE}.flat`,
  places: `${LIGHT_STAGE}.places`,
  allPlaces: `${PLACE_STAGE}.allPlaces`,
} as const;

export type Bag = Readonly<Record<string, unknown>>;

export interface Settings {
  on: boolean;
  variation: number;
  borders: boolean;
}

/** Try another goes through this many fills and back to the first. */
export const VARIATIONS = 8;

const number = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function readSettings(bag: Bag): Settings {
  return {
    on: number(bag[PARAM.on]) > 0.5,
    variation: Math.min(VARIATIONS - 1, Math.max(0, Math.round(number(bag[PARAM.variation])))),
    borders: number(bag[PARAM.borders]) > 0.5,
  };
}

export const onPatch = (on: boolean): Record<string, unknown> => ({
  [PARAM.on]: on ? 1 : 0,
  [PARAM.toneOn]: on ? 1 : 0,
  [PARAM.lightOn]: on ? 1 : 0,
});

/** Every key at rest, as the panel's reset leaves them. */
export const clearedPatch = (): Record<string, unknown> => ({
  ...onPatch(false),
  [PARAM.variation]: undefined,
  [PARAM.borders]: undefined,
});

/** A texture variant no photo has. A measuring frame names it, so it never
 *  waits for the fill it is measured for. */
const NO_VARIANT = "none";

/** What a measuring frame shows at the probe: where each pixel of the frame
 *  lies in the photo; the photo as it was recorded, whatever moves the frame;
 *  the same with every pixel one grey, so all that is left is what depends on
 *  the place it was recorded at; or a ramp of greys, for what the tone tools make of each. */
export type Measure = "places" | "photo" | "light" | "ramp";

const SWITCHES: Readonly<Record<Measure, Record<string, number>>> = {
  places: { [PARAM.places]: 1, [PARAM.allPlaces]: 1 },
  photo: { [PARAM.plain]: 1 },
  light: { [PARAM.plain]: 2, [PARAM.flat]: 1 },
  ramp: { [PARAM.plain]: 1, [PARAM.flat]: 2 },
};

/** `bag` for a measuring frame: with the fill off and `measure`'s switches on. */
export function measuringBag(bag: Bag, measure: Measure): Record<string, unknown> {
  return {
    ...bag,
    ...onPatch(false),
    ...SWITCHES[measure],
    [`${PLACE_STAGE}.${MAP_TEXTURE}`]: NO_VARIANT,
    [`${TONE_STAGE}.${GAIN_TEXTURE}`]: NO_VARIANT,
    [`${LIGHT_STAGE}.${LIGHT_TEXTURE}`]: NO_VARIANT,
  };
}

/** The stages that even out how the photo was recorded, ahead of everything a
 *  fill is made from: the Flat Field and Dark Frame extension's. */
const RECORDING_STAGES = ["flat-field-dark-frame."];

/** `bag`'s values that change the photo as recorded. */
export function recordingBag(bag: Bag): Record<string, unknown> {
  return Object.fromEntries(Object.entries(bag).filter(([k]) => RECORDING_STAGES.some((id) => k.startsWith(id))));
}

/** `bag` without this extension's keys. */
export function othersBag(bag: Bag): Record<string, unknown> {
  return Object.fromEntries(Object.entries(bag).filter(([k]) => !k.startsWith(`${EXT_ID}.`)));
}
