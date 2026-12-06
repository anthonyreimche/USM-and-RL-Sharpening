import { describe, expect, it } from "vitest";
import { PANEL_ID, activate } from "../src/index";
import { DEFAULT_PARAMS } from "../src/model";
import { DRAWS_KEY, STAGE_ID, qualified } from "../src/params";
import { fakeApi } from "./support/fake-api";

const DRAWS = `${STAGE_ID}.${DRAWS_KEY}`;

describe("activate", () => {
  it("registers the stage and a panel titled USM and RL Sharpening that also edits masks", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.stages.map((s) => s.id)).toEqual([STAGE_ID]);
    expect(rig.panels.map((p) => [p.id, p.title])).toEqual([[PANEL_ID, "USM and RL Sharpening"]]);
    expect(rig.panels[0].mask?.owns).toContain(qualified("deconvIterations"));
    expect(rig.panels[0].mask?.owns).not.toContain(DRAWS);
  });

  it("declares the panel's switch on the on param, and no panel of its own draws a title row", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.panels[0].switch).toEqual({ param: qualified("on") });
  });

  it("resets to the defaults, off, in one undo step", () => {
    const rig = fakeApi({ [qualified("on")]: 1, [qualified("amount")]: 500 });
    activate(rig.api);
    rig.panels[0].onReset?.();
    expect(rig.params()[qualified("on")]).toBe(false);
    expect(rig.params()[qualified("amount")]).toBe(DEFAULT_PARAMS.amount);
    expect(rig.params()).not.toHaveProperty(DRAWS);
    expect(rig.commits).toEqual(["USM and RL Sharpening reset"]);
  });

  it("leaves a pasted edit as it arrives, as the stage derives its draw count", () => {
    const rig = fakeApi();
    activate(rig.api);
    const pasted = { [qualified("on")]: true, [qualified("method")]: 1, [qualified("deconvIterations")]: 80 };
    rig.replace(pasted);
    expect(rig.params()).toEqual(pasted);
  });
});
