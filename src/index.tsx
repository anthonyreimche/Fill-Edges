// Fill Edges, a Safelight extension (GPL-3.0-or-later).
//
// Fills the corners and edges a straighten, a perspective or lens correction
// or a panorama leaves blank, by copying matching parts of the photo there.
// Registers the stages (stage.ts), their per-photo textures' providers
// (controller.ts) and the panel, and follows the open photo's edit.

import { FillController, type FillHost, type Textures } from "./controller";
import { FillPanel, usePanelController } from "./Panel";
import { GAIN_TEXTURE, LIGHT_STAGE, LIGHT_TEXTURE, MAP_TEXTURE, PANEL_ID, PLACE_STAGE, PROBE_STAGE, TONE_STAGE, clearedPatch, readSettings } from "./params";
import { initRuntime } from "./rt";
import { localRunner, workerRunner } from "./runner";
import type { SafelightAPI } from "./safelight";
import { STAGES } from "./stage";

const PHOTO_DATA = "fill";
/** Each texture's stage and key, by its name in Textures. */
const TEXTURES = [
  ["map", PLACE_STAGE, MAP_TEXTURE],
  ["gain", TONE_STAGE, GAIN_TEXTURE],
  ["light", LIGHT_STAGE, LIGHT_TEXTURE],
] as const satisfies readonly (readonly [keyof Textures, string, string])[];

let stop: (() => void) | null = null;

export function hostFor(api: SafelightAPI): FillHost {
  const develop = () => api.stores.useDevelopStore.getState();
  return {
    photo: (id) => api.stores.useCatalogStore.getState().photos.find((p) => p.id === id),
    openPhotoId: () => develop().photoId,
    openLook: () => ({ params: develop().params, paramBag: develop().paramBag }),
    storedLook: (id) => api.catalog.getLook(id),
    normalize: (params) => api.develop.normalizeParams(params),
    probe: (id, params, paramBag, maxEdge) =>
      api.develop.renderPhotoFloatFrame(id, params, { point: "stage-input", stage: PROBE_STAGE, paramBag, maxEdge }),
    photoData: (id) => api.develop.getPhotoData(PHOTO_DATA, id),
    putPhotoData: (id, data) => api.develop.putPhotoData(PHOTO_DATA, data, id),
    setTextures: (id, textures) => {
      for (const [name, stage, key] of TEXTURES) api.setStageTexture(stage, key, textures?.[name] ?? null, id);
    },
    forget: (id) => {
      for (const [, stage, key] of TEXTURES) api.dropStageTextureVariants(stage, key, id);
    },
  };
}

export function activate(api: SafelightAPI): void {
  initRuntime(api);
  stop?.();
  const host = hostFor(api);
  const controller = new FillController(host, typeof Worker === "function" ? workerRunner() : localRunner());
  usePanelController(controller);
  for (const stage of STAGES) api.registerProcessingStage(stage);
  for (const [name, stage, key] of TEXTURES) {
    const provide: Parameters<SafelightAPI["setStageTextureProvider"]>[2] = async (photoId, signal, bag, use) => (await controller.provide(photoId, signal, bag, use))[name];
    api.setStageTextureProvider(stage, key, provide, { exportCopies: true });
  }
  api.registerPanel({
    id: PANEL_ID,
    title: "Fill Edges",
    component: FillPanel,
    defaultDock: { module: "develop", direction: "left", width: 240 },
    modules: ["develop"],
    onReset: () => {
      const develop = api.stores.useDevelopStore.getState();
      develop.setDynParams(clearedPatch());
      void develop.commitEdit("Fill Edges reset");
    },
  });

  // Told once that a photo has nothing to fill, each time it is switched on.
  let told: string | null = null;
  const stops = [
    // The fill follows finished steps, not every move of a slider.
    api.stores.useDevelopStore.subscribe((s, prev) => {
      if (s.photoId !== prev.photoId || s.history !== prev.history || s.historyIndex !== prev.historyIndex) void controller.syncOpen();
    }),
    // Core holds what it was given for a photo until let go of: one whose edit
    // changed outside Develop (Paste Settings, a preset, Sync) is asked for again.
    api.events.onBroadcast((m) => {
      const id = m.type === "edit-update" ? m.payload.photoId : null;
      if (!id || id === api.stores.useDevelopStore.getState().photoId) return;
      host.forget(id);
    }),
    controller.onChange(() => {
      const { photoId, paramBag } = api.stores.useDevelopStore.getState();
      const status = controller.status();
      const { borders } = readSettings(paramBag);
      const now = `${photoId}|${borders}`;
      if (status === "off") told = null;
      if ((status !== "nothing" && status !== "failed") || told === now) return;
      told = now;
      api.ui.notify(
        status === "failed"
          ? { message: api.i18n.t("Fill Edges couldn't read this photo to fill it."), tone: "warning" }
          : {
              message: api.i18n.t(
                borders
                  ? "This photo has no empty edges or blank borders to fill."
                  : "This photo has no empty edges to fill. Turn off Constrain to image in Crop & Straighten to keep the corners a straighten leaves.",
              ),
              tone: "info",
            },
      );
    }),
  ];
  stop = () => {
    for (const s of stops) s();
    usePanelController(null);
    controller.dispose();
    stop = null;
  };
  void controller.syncOpen();
}

/** The host sweeps the stages, their providers and the panel after every deactivate. */
export function deactivate(): void {
  stop?.();
}
