// The panel: each press one undo step, the line while a fill is worked out,
// and Try another only once there is a fill.

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { FillPanel } from "../src/Panel";
import { PARAM, VARIATIONS, onPatch, readSettings } from "../src/params";
import { React } from "../src/rt";
import { fakeApi } from "./support/fake-api";

afterEach(() => {
  cleanup();
  deactivate();
});

function shown(options: Parameters<typeof fakeApi>[0] = {}) {
  const rig = fakeApi(options);
  activate(rig.api);
  const view = render(<FillPanel />);
  const press = async (name: string, role = "switch") => {
    act(() => view.getByRole(role, { name }).click());
    await act(() => rig.settle());
  };
  return { rig, view, press };
}

it("turns the fill on and off, a step each", async () => {
  const { rig, press } = shown();
  await press("Fill empty edges");
  expect(readSettings(rig.bag()).on).toBe(true);
  await press("Fill empty edges");
  expect(rig.bag()).toEqual(onPatch(false));
  expect(rig.commits).toEqual(["Fill Edges", "Fill Edges"]);
  expect(rig.details).toEqual(["On", "Off"]);
});

it("offers the blank borders only while the fill is on", async () => {
  const { rig, view, press } = shown();
  expect((view.getByRole("switch", { name: "Fill blank borders too" }) as HTMLInputElement).disabled).toBe(true);
  await press("Fill empty edges");
  await press("Fill blank borders too");
  expect(readSettings(rig.bag()).borders).toBe(true);
});

it("shows a line while the fill is worked out, then lets another be tried, round to the first", async () => {
  const { rig, view, press } = shown();
  act(() => view.getByRole("switch", { name: "Fill empty edges" }).click());
  await act(async () => {});
  expect(view.queryByRole("progressbar")).toBeTruthy();
  await act(() => rig.settle());
  expect(view.queryByRole("progressbar")).toBeNull();
  await press("Try another", "button");
  expect(rig.bag()[PARAM.variation]).toBe(1);
  await act(async () => rig.api.stores.useDevelopStore.getState().setDynParams({ [PARAM.variation]: VARIATIONS - 1 }));
  await press("Try another", "button");
  expect(rig.bag()[PARAM.variation]).toBe(0);
});

it("can't try another without a photo or a fill", () => {
  const { rig, view } = shown();
  expect((view.getByRole("button", { name: "Try another" }) as HTMLButtonElement).disabled).toBe(true);
  act(() => rig.openPhoto(null));
  expect((view.getByRole("switch", { name: "Fill empty edges" }) as HTMLInputElement).disabled).toBe(true);
});
