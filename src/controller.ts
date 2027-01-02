// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// Each photo's fill, from its edit to the textures the stages draw it with.
//
// The textures are per photo: every frame of a photo, in Develop, thumbnails,
// exports and headless renders, draws the variants named by its own id. The
// open photo's are set as its edit moves (syncOpen); core asks provide() for
// any other photo's, and for an export's own copy. Either way they are made
// from that photo's own pixels and its own edit, so settings pasted onto
// another photo fill it from itself.
//
// A fill reaches a little further than the frame shows, in steps (measure.ts
// planFor), so it stays as it is while the angle or the crop changes within a
// step. It is kept with the photo, and used again wherever its signature fits.

import type { Fill } from "./fill/make";
import { hiddenEdges, lightOf, pastEdges, pictureOf, planFor, toneCurveOf, type Hidden, type Numbers, type Plan } from "./measure";
import { measuringBag, othersBag, readSettings, recordingBag, type Bag, type Settings } from "./params";
import { Dropped, type FillRunner } from "./runner";
import type { CatalogPhoto, DevelopParams, StageTextureData } from "./safelight";
import { fillTextures, lightTexture, packFill, unpackFill, type Light } from "./textures";

export type PhotoRecord = Pick<CatalogPhoto, "id" | "copyOf" | "fileSize" | "rotation" | "exif">;

export interface Look {
  params: DevelopParams;
  paramBag: Bag;
}

/** What the controller needs of Safelight (index.tsx wires the real API). */
export interface FillHost {
  photo(id: string): PhotoRecord | undefined;
  openPhotoId(): string | null;
  openLook(): Look;
  /** A photo's stored look; rejects for one the catalogue doesn't hold. */
  storedLook(photoId: string): Promise<Look>;
  /** Complete params from a few. */
  normalize(params: Partial<DevelopParams>): DevelopParams;
  /** What the probe stage receives, at `edge` px on the long side. Every
   *  measurement reads this one point: another would build another GPU
   *  program, which takes seconds the first time. */
  probe(photoId: string, params: DevelopParams, bag: Record<string, unknown>, edge: number): Promise<Numbers | null>;
  photoData(photoId: string): Promise<Uint8Array | null>;
  putPhotoData(photoId: string, data: Uint8Array): void;
  /** Sets the open photo's textures, or clears them. */
  setTextures(photoId: string, textures: Textures | null): void;
  /** Has core let go of what provide() gave it for a photo, and ask again. */
  forget(photoId: string): void;
}

export interface Textures {
  map: StageTextureData | null;
  gain: StageTextureData | null;
  light: StageTextureData | null;
}

/** The open photo's fill, for the panel. */
export type Status = "off" | "working" | "filled" | "nothing" | "failed";

const NONE: Textures = { map: null, gain: null, light: null };
const KEPT_IN_MEMORY = 4;
const WHOLE = { x: 0, y: 0, width: 1, height: 1 };
/** The long edge the places and the light are measured at. */
const SMALL = 640;
/** And the one what a lens correction hides is. */
const FINE = 1024;
/** Stops the photo is darkened by while its colours are read, clear of where
 *  its brightest tones begin to roll off. */
const DARKER = -2;

/** A frame of a photo still being decoded comes back empty, or drawn from the
 *  camera's preview, whose light and colours are its own: how long to wait
 *  before asking again, each time. */
const RETRIES_MS = [300, 700, 1500, 3000, 5000];

const FAILED = "Fill Edges couldn't read this photo to fill it.";

// FNV-1a over bytes.
function hashOf(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  return h >>> 0;
}

/** Work several callers want at once, done once and let go of only when none
 *  of them wants it any more. */
class Shared<T> {
  private readonly running = new Map<string, { result: Promise<T>; askers: (() => boolean)[] }>();

  join(key: string, wanted: () => boolean, work: (anyone: () => boolean) => Promise<T>): Promise<T> {
    const held = this.running.get(key);
    if (held) {
      held.askers.push(wanted);
      return held.result;
    }
    const askers = [wanted];
    const result = work(() => askers.some((w) => w())).finally(() => this.running.delete(key));
    this.running.set(key, { result, askers });
    return result;
  }
}

export class FillController {
  private readonly fills = new Map<string, Fill | null>();
  private readonly making = new Shared<Fill | null>();
  private readonly resolving = new Shared<Textures>();
  private readonly listeners = new Set<() => void>();
  /** The open photo's textures as last set, what they were made from and how
   *  that went. */
  private shown: { photoId: string; key: string; textures: Textures; status: Status } | null = null;
  private state: Status = "off";
  private version = 0;
  private last: Promise<unknown> = Promise.resolve();
  private syncing: Promise<void> | null = null;
  private syncAgain = false;

  constructor(
    private readonly host: FillHost,
    private readonly runner: FillRunner,
    private readonly wait: (ms: number) => Promise<void> = (ms) => new Promise((done) => setTimeout(done, ms)),
  ) {}

  dispose(): void {
    this.runner.dispose();
    this.listeners.clear();
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  status(): Status {
    return this.state;
  }

  private setStatus(state: Status): void {
    if (this.state === state) return;
    this.state = state;
    for (const l of this.listeners) l();
  }

  /** The textures of photo `photoId`'s frames, for core's providers. */
  readonly provide = async (photoId: string, signal: AbortSignal, bag: Bag, use: { export: boolean }): Promise<Textures> => {
    if (!this.host.photo(photoId) || !readSettings(bag).on) return NONE;
    try {
      if (photoId === this.host.openPhotoId()) {
        const look = this.host.openLook();
        if (this.shown?.photoId === photoId && this.shown.key === this.keyOf(look)) return this.shown.textures;
        return await this.texturesFor(photoId, look, () => !signal.aborted);
      }
      const { params } = await this.host.storedLook(photoId);
      if (signal.aborted) return NONE;
      return await this.texturesFor(photoId, { params, paramBag: bag }, () => !signal.aborted);
    } catch (e) {
      // An export that would come out with blank corners fails instead.
      if (use.export && !(e instanceof Dropped)) throw e;
      return NONE;
    }
  };

  /** What decides a photo's fill, as one string: its shape in the frame, and
   *  everything another tool may do ahead of this one. */
  private keyOf({ params, paramBag }: Look): string {
    const { straighten, crop, transform, retouch, processVersion, displayTransform } = params;
    return JSON.stringify([readSettings(paramBag), straighten, crop, transform, retouch, processVersion, displayTransform, othersBag(paramBag)]);
  }

  private texturesFor(photoId: string, look: Look, wanted: () => boolean): Promise<Textures> {
    return this.resolving.join(`${photoId}|${this.keyOf(look)}`, wanted, (anyone) => this.makeTextures(photoId, look, anyone));
  }

  private async makeTextures(photoId: string, look: Look, wanted: () => boolean): Promise<Textures> {
    const settings = readSettings(look.paramBag);
    const photo = this.host.photo(photoId);
    if (!photo || !settings.on) return NONE;
    const plan = await this.plan(photoId, look, settings, wanted);
    if (!plan) return NONE;
    const [fill, light] = await Promise.all([this.fillFor(photo, look, settings, plan, wanted), this.light(photo, look, plan.hidden, wanted)]);
    if (!fill) return NONE;
    // Core keeps a texture whose version it has seen, whoever set it.
    const version = ++this.version;
    return { ...fillTextures(fill, version), light: light && lightTexture(light, version) };
  }

  /** Runs one measurement after another. Core works out a photo's computed
   *  values (its lens's correction, say) once a render, and takes a second
   *  render of the photo begun meanwhile for one of theirs, drawn without. */
  private inTurn<T>(read: () => Promise<T>): Promise<T> {
    const next = this.last.then(read);
    this.last = next.catch(() => undefined);
    return next;
  }

  /** The frame `read` gives, asked for again while the photo isn't ready. */
  private async frame(read: () => Promise<Numbers | null>, wanted: () => boolean): Promise<Numbers> {
    for (let i = 0; ; i++) {
      const frame = await this.inTurn(read);
      if (frame && frame.finalSource !== false) return frame;
      if (i === RETRIES_MS.length) throw new Error(FAILED);
      await this.wait(RETRIES_MS[i]);
      if (!wanted()) throw new Dropped();
    }
  }

  /** How far the fill has to reach, or null where the photo shows nothing blank. */
  private async plan(photoId: string, { params, paramBag }: Look, settings: Settings, wanted: () => boolean): Promise<(Plan & { hidden: Hidden | null }) | null> {
    const bag = measuringBag(paramBag, "places");
    const whole: DevelopParams = { ...params, crop: { ...params.crop, ...WHOLE }, masks: [] };
    const frame = await this.frame(() => this.host.probe(photoId, whole, bag, SMALL), wanted);
    const upright = this.host.normalize({ processVersion: params.processVersion });
    const hidden = hiddenEdges(await this.frame(() => this.host.probe(photoId, upright, bag, FINE), wanted));
    const past = pastEdges(frame, params.crop, hidden);
    if (!past.shown && !settings.borders) return null;
    const { edge, margins } = planFor(past.shown ? past : { l: 0, t: 0, r: 0, b: 0, shown: false }, frame.width / frame.height);
    return { edge, margins, hidden: past.shown ? hidden : null };
  }

  /** `params` with no look of their own: the photo and its healed spots. */
  private plainParams(photo: PhotoRecord, params: DevelopParams): DevelopParams {
    const { processVersion, displayTransform, retouch } = params;
    const temperature = photo.exif.colorTemperature;
    return this.host.normalize({
      processVersion,
      displayTransform,
      retouch,
      exposure: DARKER,
      colorNR: 0,
      luminanceNR: 0,
      ...(temperature ? { temperature } : {}),
    });
  }

  /** What the photo's other tools do to its light by place. */
  private async light(photo: PhotoRecord, { params, paramBag }: Look, hidden: Hidden | null, wanted: () => boolean): Promise<Light | null> {
    const plain = this.plainParams(photo, params);
    return lightOf(await this.frame(() => this.host.probe(photo.id, plain, measuringBag(paramBag, "light"), SMALL), wanted), hidden);
  }

  private async fillFor(photo: PhotoRecord, { params, paramBag }: Look, settings: Settings, plan: Plan & { hidden: Hidden | null }, wanted: () => boolean): Promise<Fill | null> {
    const { l, t, r, b } = plan.margins;
    // A virtual copy shows its original's file, so it shares its fill.
    const recorded = recordingBag(paramBag);
    const sig = JSON.stringify([
      photo.copyOf ?? photo.id,
      photo.fileSize,
      photo.rotation,
      plan.edge,
      [l, t, r, b],
      plan.hidden && hashOf(plan.hidden.cells),
      settings.variation,
      settings.borders,
      params.retouch,
      params.processVersion,
      params.displayTransform,
      recorded,
    ]);
    const held = this.fills.get(sig);
    if (held !== undefined) {
      this.remember(sig, held);
      return held;
    }
    return this.making.join(sig, wanted, (anyone) => this.makeFill(photo, params, recorded, settings, plan, sig, anyone));
  }

  private async makeFill(
    photo: PhotoRecord,
    params: DevelopParams,
    recorded: Record<string, unknown>,
    settings: Settings,
    plan: Plan & { hidden: Hidden | null },
    sig: string,
    wanted: () => boolean,
  ): Promise<Fill | null> {
    for (const id of photo.copyOf ? [photo.id, photo.copyOf] : [photo.id]) {
      const kept = await unpackFill(await this.host.photoData(id).catch(() => null), sig);
      if (!kept) continue;
      this.remember(sig, kept);
      return kept;
    }
    const plain = this.plainParams(photo, params);
    const frame = await this.frame(() => this.host.probe(photo.id, plain, measuringBag(recorded, "photo"), plan.edge), wanted);
    // A tool may light even an unedited photo by its place (a lens's profile
    // applied by default). light() measures what the photo's edit makes of
    // that, so the fill is worked out without it.
    const lit = lightOf(await this.frame(() => this.host.probe(photo.id, plain, measuringBag(recorded, "light"), SMALL), wanted));
    // The gains go in ahead of the tone tools, whose curve isn't straight even
    // at rest (a camera's own shadows lift).
    const curve = toneCurveOf(await this.frame(() => this.host.probe(photo.id, plain, measuringBag(recorded, "ramp"), SMALL), wanted), lit);
    const fill = await this.runner.make(
      { picture: pictureOf(frame, lit, curve), margins: plan.margins, hidden: plan.hidden, borders: settings.borders, variation: settings.variation },
      wanted,
    );
    this.remember(sig, fill);
    if (fill) this.host.putPhotoData(photo.id, await packFill(fill, sig));
    return fill;
  }

  private remember(sig: string, fill: Fill | null): void {
    this.fills.delete(sig);
    this.fills.set(sig, fill);
    while (this.fills.size > KEPT_IN_MEMORY) this.fills.delete(this.fills.keys().next().value as string);
  }

  /** Sets the open photo's textures from its edit, when what decides them
   *  changed. One sync runs at a time; a change meanwhile runs one more. */
  syncOpen(): Promise<void> {
    this.syncAgain = true;
    this.syncing ??= (async () => {
      while (this.syncAgain) {
        this.syncAgain = false;
        await this.syncOnce();
      }
      // No await between the last check and this: a call meanwhile can't be lost.
      this.syncing = null;
    })();
    return this.syncing;
  }

  private async syncOnce(): Promise<void> {
    const id = this.host.openPhotoId();
    if (this.shown && this.shown.photoId !== id) {
      this.host.setTextures(this.shown.photoId, null);
      this.shown = null;
    }
    const look = this.host.openLook();
    if (!id || !readSettings(look.paramBag).on) {
      this.setStatus("off");
      return;
    }
    const key = this.keyOf(look);
    if (this.shown?.key === key) {
      this.setStatus(this.shown.status);
      return;
    }
    // Core doesn't ask again for a photo that had nothing to fill.
    if (!this.shown?.textures.map) this.host.forget(id);
    this.setStatus("working");
    const still = () => this.host.openPhotoId() === id;
    try {
      const made = await this.texturesFor(id, look, still);
      if (!still()) return;
      this.show(id, key, made, made.map ? "filled" : "nothing");
    } catch (e) {
      if (!still()) return;
      this.show(id, key, null, "failed");
      console.warn("[Fill Edges]", e);
    }
  }

  private show(photoId: string, key: string, textures: Textures | null, status: Status): void {
    this.shown = { photoId, key, textures: textures ?? NONE, status };
    this.host.setTextures(photoId, textures);
    this.setStatus(status);
  }
}
