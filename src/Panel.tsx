// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The panel: the switch, Try another, and the switch for borders the photo
// was saved with. Each press is one undo step. A line shows while the fill is
// worked out.

import type { FillController, Status } from "./controller";
import { PARAM, VARIATIONS, onPatch, readSettings } from "./params";
import { React, api } from "./rt";

const TIPS = {
  on: "Fill the corners and edges that straightening, Transform or a lens correction leaves empty, with matching texture copied from the rest of the photo. The fill follows when you change the angle or the crop",
  another: "Fill the edges a different way, copying from other parts of the photo",
  borders: "Also fill pure black or white borders saved in the photo itself, such as the uneven edges of a panorama",
};

let controller: FillController | null = null;
export const usePanelController = (c: FillController | null): void => {
  controller = c;
};

const noChange = (): (() => void) => () => undefined;

function useStatus(): Status {
  const c = controller;
  return React.useSyncExternalStore(c ? (l) => c.onChange(l) : noChange, () => c?.status() ?? "off");
}

function change(patch: Record<string, unknown>, label: string, detail: string): void {
  const develop = api.stores.useDevelopStore.getState();
  develop.setDynParams(patch);
  void develop.commitEdit(label, { detail });
}

export function FillPanel() {
  const { Button, ProgressBar, Stack, Text, Toggle } = api.ui;
  const t = api.i18n.useT();
  const photoId = api.stores.useDevelopStore((s) => s.photoId);
  const bag = api.stores.useDevelopStore((s) => s.paramBag);
  const status = useStatus();
  const { on, variation, borders } = readSettings(bag);
  const busy = t("Filling the edges");
  return (
    <Stack gap={6} style={{ padding: 12 }}>
      <Toggle
        label={t("Fill empty edges")}
        title={t(TIPS.on)}
        checked={on}
        disabled={!photoId}
        onChange={(v) => change(onPatch(v), "Fill Edges", v ? "On" : "Off")}
      />
      <Toggle
        label={t("Fill blank borders too")}
        title={t(TIPS.borders)}
        checked={borders}
        disabled={!on}
        onChange={(v) => change({ [PARAM.borders]: v ? 1 : 0 }, "Fill Edges", v ? "Blank borders filled" : "Blank borders left")}
      />
      <Button
        size="sm"
        title={t(TIPS.another)}
        disabled={status !== "filled"}
        onClick={() => change({ [PARAM.variation]: (variation + 1) % VARIATIONS }, "Fill Edges", "Another fill")}
      >
        {t("Try another")}
      </Button>
      {status === "working" && (
        <Stack gap={4}>
          <Text tone="secondary">{busy}</Text>
          <ProgressBar indeterminate label={busy} />
        </Stack>
      )}
    </Stack>
  );
}
