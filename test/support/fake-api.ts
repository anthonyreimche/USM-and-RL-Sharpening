// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it,
// so a test shows what to add here when the extension starts using more.
//
// The photo's edit is a param bag in a zustand store, so a panel re-renders
// when it changes. Reads fall back to the defaults of the registered stages'
// uniforms, as Safelight's do. Core's Slider is a stub that keeps the props it
// was last drawn with, so a test can drive a drag and its release; the
// Section, Toggle and SegmentedControl are plain DOM. The develop store holds
// the bag, for the reset. `getParams` reads the bag as it is now, as the
// host's does, which a drag faster than React's renders relies on.

import * as React from "react";
import { create } from "zustand";
import type {
  PanelContribution,
  ParamScope,
  ProcessingStageContribution,
  SafelightAPI,
  SectionProps,
  SegmentedControlProps,
  SliderProps,
  StackProps,
  ToggleProps,
} from "../../src/safelight";
import { EXT_ID as EXTENSION_ID } from "../../src/params";

/** The members of SafelightAPI this fake implements, typed against the real thing. */
type FakeMembers = Pick<
  SafelightAPI,
  "version" | "extensionId" | "react" | "registerPanel" | "registerProcessingStage" | "unregisterProcessingStage"
> & {
  components: Pick<SafelightAPI["components"], "Slider">;
  develop: Pick<SafelightAPI["develop"], "useParamScope">;
  ui: Pick<SafelightAPI["ui"], "Section" | "SegmentedControl" | "Stack" | "Toggle">;
  stores: Pick<SafelightAPI["stores"], "create" | "useDevelopStore">;
  i18n: SafelightAPI["i18n"];
};

/** The develop store's members this extension touches. */
interface FakeDevelop {
  paramBag: Record<string, unknown>;
  setDynParams(patch: Record<string, unknown>): void;
  commitEdit(label: string): Promise<void>;
}

export interface Rig {
  api: SafelightAPI;
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  /** The photo's param bag, by qualified key, without defaults. */
  params(): Readonly<Record<string, unknown>>;
  /** The labels of the undo steps the extension made, in order. */
  commits: string[];
  /** The latest props of each slider drawn in `root`, in document order. */
  sliders(root: ParentNode): SliderProps[];
  /** The stage ids unregistered, in order. */
  unregistered: string[];
  /** Replaces the photo's bag from outside the panel, as an undo or a paste would. */
  replace(params: Record<string, unknown>): void;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

/** `maskId` is the scope useParamScope hands the panel: null for the dock. */
export function fakeApi(
  initial: Record<string, unknown> = {},
  maskId: string | null = null,
  { language = "en", messages = {} as Record<string, string> } = {},
): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const commits: string[] = [];
  const defaults = new Map<string, unknown>();
  const develop = create<FakeDevelop>()((set) => ({
    paramBag: { ...initial },
    setDynParams: (patch) =>
      set((s) => {
        const next = { ...s.paramBag, ...patch };
        for (const [key, value] of Object.entries(patch)) if (value === undefined) delete next[key];
        return { paramBag: next };
      }),
    commitEdit: async (label) => void commits.push(label),
  }));
  const sliderProps = new Map<number, SliderProps>();
  const unregistered: string[] = [];
  let nextSlider = 0;

  function useParamScope(): ParamScope {
    const params = develop((s) => s.paramBag);
    return {
      maskId,
      getParam: (key) => (key in params ? params[key] : defaults.get(key)),
      getParams: () => develop.getState().paramBag,
      setParams: (patch) => develop.getState().setDynParams(patch),
      commit: (label) => void commits.push(label),
    };
  }

  function Slider(props: SliderProps) {
    const id = React.useRef(nextSlider++).current;
    sliderProps.set(id, props);
    return React.createElement("div", { "data-slider": id }, `${props.label} ${props.value}`);
  }

  const members: FakeMembers = {
    version: 1,
    extensionId: EXTENSION_ID,
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerProcessingStage: (c) => {
      stages.push(c);
      for (const u of c.uniforms) defaults.set(`${c.id}.${u.key}`, u.default);
    },
    unregisterProcessingStage: (id) => void unregistered.push(id),
    components: { Slider },
    develop: { useParamScope },
    ui: ui as unknown as FakeMembers["ui"],
    stores: { create, useDevelopStore: develop as unknown as SafelightAPI["stores"]["useDevelopStore"] },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
  };

  return {
    api: strict(members, "api") as unknown as SafelightAPI,
    panels,
    stages,
    params: () => develop.getState().paramBag,
    commits,
    unregistered,
    replace: (params) => develop.setState({ paramBag: { ...params } }),
    asked,
    sliders: (root) =>
      [...root.querySelectorAll("[data-slider]")].map((el) => {
        const props = sliderProps.get(Number(el.getAttribute("data-slider")));
        if (!props) throw new Error("a slider without props");
        return props;
      }),
  };
}

const e = React.createElement;

const ui = {
  Stack: (props: StackProps) => e("div", { "data-stack": "", "data-gap": props.gap, style: props.style }, props.children),
  Section: (props: SectionProps) => e("section", { "aria-label": String(props.title) }, e("h3", null, props.title), props.children),
  Toggle: (props: ToggleProps) =>
    e(
      "label",
      null,
      e("input", { type: "checkbox", checked: props.checked, onChange: (ev: { target: { checked: boolean } }) => props.onChange(ev.target.checked) }),
      props.label,
    ),
  SegmentedControl: (props: SegmentedControlProps) =>
    e(
      "div",
      { role: "radiogroup" },
      props.options.map((o) =>
        e("button", { key: o.value, role: "radio", "aria-checked": o.value === props.value, onClick: () => props.onChange(o.value) }, o.label),
      ),
    ),
};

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
