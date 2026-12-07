// USM and RL Sharpening, a Safelight extension (GPL-3.0-or-later).
//
// A port of RawTherapee's Sharpening tool (rtengine/ipsharpen.cc and the
// rt_algo.cc, gauss.cc, bilateral2.h and params/threshold.h it uses;
// Copyright (c) 2004-2010 Gabor Horvath <hgabor@rawtherapee.com>, Copyright
// (c) 2017-2018 Ingo Weyrich <heckflosse67@gmx.de>, Copyright (c) 2025
// Daniel Gao <daniel.gao.work@gmail.com> (params/threshold.h)): an unsharp mask with its
// threshold, edges-only bilateral and halo control, or Richardson-Lucy
// deconvolution with damping, on the L of Lab, mixed in by a contrast mask
// and optionally blurred where the contrast is low. Registers the display
// stage (stage.ts) and the Develop panel (Panel.tsx), which also edits a
// mask's in the Masking panel.

import { SharpeningPanel, TITLE } from "./Panel";
import { EDIT_KEYS, EXT_ID, qualified, resetPatch } from "./params";
import { api, initRuntime } from "./rt";
import type { SafelightAPI } from "./safelight";
import { sharpeningStage } from "./stage";

export const PANEL_ID = `${EXT_ID}.panel`;

function reset(): void {
  const dev = api.stores.useDevelopStore.getState();
  dev.setDynParams(resetPatch());
  void dev.commitEdit(`${TITLE} reset`, { detail: "All settings" });
}

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  host.registerProcessingStage(sharpeningStage());
  host.registerPanel({
    id: PANEL_ID,
    title: TITLE,
    component: SharpeningPanel,
    defaultDock: { module: "develop", direction: "right", width: 280 },
    modules: ["develop"],
    onReset: reset,
    switch: { param: qualified("on") },
    mask: { component: SharpeningPanel, owns: EDIT_KEYS.map(qualified) },
  });
}
