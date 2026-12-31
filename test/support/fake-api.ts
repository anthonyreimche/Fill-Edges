// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it,
// so a test shows what to add here when the extension starts using more.
//
// The develop and catalogue stores are real zustand stores, so the panel
// re-renders when they change. The kit's controls are plain HTML. The probe
// reads a landscape the frame shows `reach` past the edges of.

import * as React from "react";
import { create } from "zustand";
import { PARAM, type Bag } from "../../src/params";
import type {
  BroadcastMessage,
  ButtonProps,
  DevelopParams,
  FloatFrame,
  NoticeOptions,
  PanelContribution,
  ProcessingStageContribution,
  ProgressBarProps,
  SafelightAPI,
  StackProps,
  StageTextureData,
  TextProps,
  ToggleProps,
} from "../../src/safelight";
import { landscape } from "./scenes";

const W = 96;
const H = 64;
const SCENE = landscape(W, H);

type Provider = Parameters<SafelightAPI["setStageTextureProvider"]>[2];

export interface Rig {
  api: SafelightAPI;
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  /** Textures set, by "{key}/{photo}". */
  textures: Map<string, StageTextureData | null>;
  providers: Map<string, Provider>;
  dropped: string[];
  notices: NoticeOptions[];
  commits: string[];
  details: (string | undefined)[];
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
  bag(): Bag;
  openPhoto(id: string | null, bag?: Record<string, unknown>): void;
  /** How far the frame reaches past the photo, or null for a photo that can't be read. */
  setReach(reach: number | null): void;
  broadcast(message: BroadcastMessage): void;
  /** Lets everything under way finish. */
  settle(): Promise<void>;
}

const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export function fakeApi({ bag = {} as Record<string, unknown>, reach = 0.05 as number | null, messages = {} as Record<string, string> } = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const textures = new Map<string, StageTextureData | null>();
  const providers = new Map<string, Provider>();
  const dropped: string[] = [];
  const notices: NoticeOptions[] = [];
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const broadcasts = new Set<(m: BroadcastMessage) => void>();
  let past = reach;

  const plainParams = { straighten: 0, crop: { x: 0, y: 0, width: 1, height: 1 }, transform: {}, retouch: [], processVersion: 2, displayTransform: null } as unknown as DevelopParams;
  const develop = create<{
    photoId: string | null;
    paramBag: Record<string, unknown>;
    params: DevelopParams;
    history: number[];
    historyIndex: number;
    setDynParams(patch: Record<string, unknown>): void;
    commitEdit(label: string, options?: { detail?: string }): Promise<void>;
  }>()((set) => ({
    photoId: "a",
    paramBag: { ...bag },
    params: plainParams,
    history: [0],
    historyIndex: 0,
    setDynParams: (patch) =>
      set((s) => {
        const paramBag = { ...s.paramBag, ...patch };
        for (const [k, v] of Object.entries(patch)) if (v === undefined) delete paramBag[k];
        return { paramBag };
      }),
    commitEdit: async (label, options) => {
      commits.push(label);
      details.push(options?.detail);
      set((s) => ({ history: [...s.history, s.history.length], historyIndex: s.history.length }));
    },
  }));
  const catalog = create(() => ({ photos: ["a", "b"].map((id) => ({ id, fileSize: 1, rotation: 0, exif: {} })) }));

  const probe = async (_id: string, params: DevelopParams, options?: { paramBag?: Record<string, unknown> }): Promise<FloatFrame | null> => {
    if (past === null) return null;
    const measured = options?.paramBag ?? {};
    // A frame of the photo with no edit reaches nowhere past it.
    const zoom = params === plainParams || params.masks ? 1 + 2 * past : 1;
    const data = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const u = (x + 0.5) / W;
        const v = (y + 0.5) / H;
        const at = measured[PARAM.places]
          ? [0.5 + (u - 0.5) * zoom, 0.5 + (v - 0.5) * zoom, 0]
          : measured[PARAM.flat] === 2
            ? [0, 0, 0].map(() => 2 ** (-10 + 14 * u))
            : measured[PARAM.flat] === 1
              ? [0.18, 0.18, 0.18]
              : [...SCENE.rgb.subarray(i * 3, i * 3 + 3)];
        data.set([...at, 1], i * 4);
      }
    }
    return { data, width: W, height: H, space: { encoding: "linear" }, point: "stage-input" };
  };

  const e = React.createElement;
  const ui = {
    Stack: ({ children, gap, style }: StackProps) => e("div", { "data-stack-gap": gap, style }, children),
    Button: ({ active: _active, variant: _variant, size: _size, full: _full, ...rest }: ButtonProps) => e("button", { type: "button", ...rest }),
    Text: ({ children, tone }: TextProps) => e("span", { "data-tone": tone }, children),
    ProgressBar: ({ label }: ProgressBarProps) => e("div", { role: "progressbar", "aria-label": label }),
    Toggle: ({ checked, onChange, label, title, disabled }: ToggleProps) =>
      e("label", { title }, e("input", { type: "checkbox", role: "switch", checked, disabled, onChange: () => onChange(!checked) }), label),
    notify: (n: string | NoticeOptions) => {
      notices.push(typeof n === "string" ? { message: n } : n);
      return { update: () => {}, close: () => {} };
    },
  };

  const members = {
    react: React,
    registerPanel: (c: PanelContribution) => void panels.push(c),
    registerProcessingStage: (c: ProcessingStageContribution) => void stages.push(c),
    setStageTexture: (_stage: string, key: string, tex: StageTextureData | null, photo?: string) => void textures.set(`${key}/${photo}`, tex),
    setStageTextureProvider: (_stage: string, key: string, provide: Provider) => void providers.set(key, provide),
    dropStageTextureVariants: (_stage: string, key: string, photo?: string) => void dropped.push(`${key}/${photo}`),
    i18n: { t, useT: () => t },
    develop: {
      normalizeParams: (p: Partial<DevelopParams>) => ({ ...plainParams, ...p }),
      renderPhotoFloatFrame: probe,
      getPhotoData: async () => null,
      putPhotoData: () => {},
    },
    catalog: { getLook: async () => ({ params: plainParams, paramBag: {} }) },
    events: {
      onBroadcast: (handler: (m: BroadcastMessage) => void) => {
        broadcasts.add(handler);
        return () => broadcasts.delete(handler);
      },
    },
    ui,
    stores: { useDevelopStore: develop, useCatalogStore: catalog },
  };

  return {
    // The fake implements only what the extension reads; the strict proxy
    // throws, naming the member, on anything else.
    api: strict(members, "api") as unknown as SafelightAPI,
    panels,
    stages,
    textures,
    providers,
    dropped,
    notices,
    commits,
    details,
    asked,
    bag: () => develop.getState().paramBag,
    openPhoto: (id, next = {}) => develop.setState({ photoId: id, paramBag: { ...next } }),
    setReach: (r) => (past = r),
    broadcast: (m) => {
      for (const h of broadcasts) h(m);
    },
    settle: async () => {
      for (let i = 0; i < 40; i++) await new Promise((done) => setTimeout(done, 0));
    },
  };
}

/** Wraps a plain object so reading a member it lacks throws, naming the member. */
function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
