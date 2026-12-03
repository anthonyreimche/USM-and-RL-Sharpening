import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, type Params } from "../src/model";
import { DRAWS_KEY, EDIT_KEYS, STAGE_ID, bagPatch, qualified, readParams, readUniforms, resetPatch } from "../src/params";

const on = (p: Partial<Params> = {}): Params => ({ ...DEFAULT_PARAMS, on: true, ...p });

describe("the param bag", () => {
  it("keys every edit under the stage", () => {
    expect(qualified("amount")).toBe(`${STAGE_ID}.amount`);
    expect(EDIT_KEYS).toHaveLength(Object.keys(DEFAULT_PARAMS).length);
  });

  it("reads an empty bag as the defaults, off", () => {
    expect(readParams({})).toEqual(DEFAULT_PARAMS);
  });

  it("round-trips an edit, with the switches and the method as numbers", () => {
    const p = on({ method: "rld", edgesOnly: true, haloControl: true, deconvIterations: 77, radius: 1.37 });
    const bag = bagPatch(p);
    expect(bag[qualified("on")]).toBe(true);
    expect(bag[qualified("method")]).toBe(1);
    expect(bag[qualified("edgesOnly")]).toBe(true);
    expect(bag).not.toHaveProperty(`${STAGE_ID}.${DRAWS_KEY}`);
    expect(readParams(bag)).toEqual(p);
  });

  it("clamps to the controls' ranges and rounds RawTherapee's whole-number params", () => {
    const p = readParams({
      [qualified("radius")]: 9,
      [qualified("amount")]: 0,
      [qualified("deconvIterations")]: 33.6,
      [qualified("edgesTolerance")]: 1234.4,
      [qualified("contrast")]: Number.NaN,
      [qualified("method")]: "rld",
    });
    expect(p.radius).toBe(3);
    expect(p.amount).toBe(1);
    expect(p.deconvIterations).toBe(34);
    expect(p.edgesTolerance).toBe(1234);
    expect(p.contrast).toBe(DEFAULT_PARAMS.contrast);
    expect(p.method).toBe("usm");
  });

  it("reads the stage's uniform values, unqualified, as it reads the bag", () => {
    const p = on({ method: "rld", deconvRadius: 2, haloControl: true });
    const values = Object.fromEntries(EDIT_KEYS.map((key) => [key, bagPatch(p)[qualified(key)]]));
    expect(readUniforms(values)).toEqual(p);
    expect(readUniforms({})).toEqual(DEFAULT_PARAMS);
    expect(readUniforms({ radius: 9 }).radius).toBe(3);
  });

  it("resets to the defaults, off and idle", () => {
    const bag = resetPatch();
    expect(readParams(bag)).toEqual(DEFAULT_PARAMS);
    expect(Object.keys(bag).sort()).toEqual(EDIT_KEYS.map(qualified).sort());
  });
});
