// What activate() registers, the Upright modes (the detected ones read the
// developed frame through core), guided Upright's canvas tool and lines, the
// sliders and Constrain to image, which refit the crop to the transform, and the
// flip shortcuts.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PANEL_ID, activate, deactivate } from "../src/index";
import { React, initRuntime } from "../src/rt";
import type { DevelopParams, TransformParams } from "../src/safelight";
import { TransformPanel } from "../src/TransformPanel";
import { GUIDED_TOOL, GuidedCanvas } from "../src/GuidedCanvas";
import { computeGuidedCorrection } from "../src/upright";
import { DEFAULT_TRANSFORM } from "../src/defaults";
import { OPTIONS, guidedEditing, registerOptions, setCropOptions, setGuidedEditing } from "../src/state";
import { FITTED_CROP, fakeApi, fakeInverse, type Rig } from "./support/fake-api";

HTMLElement.prototype.setPointerCapture ??= () => {};
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};

let rig: Rig;
const params = () => rig.develop.getState().params;
const setParams = (over: Partial<DevelopParams>) => rig.develop.setState({ params: { ...params(), ...over } });
/** The crop was refit through core: the geometry of `straighten` and
 *  `transform`, fitted at `lock`, on the 3:2 photo. */
function expectFitted(straighten: number, transform: TransformParams, lock = 1.5) {
  expect(rig.fits.at(-1)).toEqual({ inverse: fakeInverse(straighten, transform, 1.5), cropAspect: lock, imageAspect: 1.5 });
  expect(params().crop).toEqual(FITTED_CROP);
}

function start(opts?: Parameters<typeof fakeApi>[0]) {
  rig = fakeApi(opts);
  initRuntime(rig.api);
  setGuidedEditing(false);
  registerOptions();
  activate(rig.api);
}

beforeEach(() => start());

afterEach(() => {
  deactivate();
  cleanup();
});

describe("activate", () => {
  it("registers the Transform panel, as core's core.transform did", () => {
    expect(PANEL_ID).toBe("core.transform");
    expect(rig.panels).toEqual([
      {
        id: "core.transform",
        title: "Transform",
        component: TransformPanel,
        defaultDock: { module: "develop", direction: "right", order: 2, width: 280, height: 320 },
        modules: ["develop"],
        onReset: expect.any(Function),
      },
    ]);
    expect(rig.stylesheets).toEqual([]);
  });

  it("resets the transform, straighten and Upright as one step, closing the guided lines", () => {
    act(() => setGuidedEditing(true));
    rig.panels[0].onReset?.();
    expect(guidedEditing()).toBe(false);
    expect(rig.calls.filter((c) => !("setParam" in c))).toEqual([
      { resetParams: ["transform", "straighten", "uprightMode", "guidedLines"], label: "Reset Transform" },
    ]);
  });

  it("refits the crop a keystone shrank back to the untransformed frame, in the reset's step", () => {
    const shrunk = { x: 0.3, y: 0.3, width: 0.4, height: 0.4 };
    setParams({ straighten: 2, crop: shrunk, transform: { ...DEFAULT_TRANSFORM, perspectiveV: 90, perspectiveH: -90 } });
    rig.panels[0].onReset?.();
    expect(params().transform).toEqual(DEFAULT_TRANSFORM);
    expectFitted(0, DEFAULT_TRANSFORM);
    expect(rig.calls.map((c) => Object.keys(c)[0])).toEqual(["setParam", "resetParams"]);
  });

  it("leaves an unconstrained crop alone on reset", () => {
    const free = { x: 0.3, y: 0.3, width: 0.4, height: 0.4 };
    act(() => setCropOptions({ constrain: false }));
    setParams({ crop: free, transform: { ...DEFAULT_TRANSFORM, perspectiveV: 90 } });
    rig.panels[0].onReset?.();
    expect(params().crop).toEqual(free);
  });

  it("flips with the flip shortcuts, unbound until the person binds them", () => {
    expect(rig.keys.map((k) => [k.id, k.defaultCombo])).toEqual([
      ["photo.flipH", ""],
      ["photo.flipV", ""],
    ]);
    rig.keys[0].handler();
    rig.keys[1].handler();
    rig.keys[1].handler();
    expect(params().transform).toMatchObject({ flipH: true, flipV: false });
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([
      { commitEdit: "Flip horizontal" },
      { commitEdit: "Flip vertical" },
      { commitEdit: "Flip vertical" },
    ]);
  });
});

/** The Upright buttons on show, not the hidden copy that measures one row. */
const shown = (root: ParentNode) =>
  [...root.querySelectorAll("[data-segmented] button")].filter((b) => !b.closest("[aria-hidden=true]"));

describe("Upright", () => {
  const press = async (name: string) => {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name }));
    });
  };

  // A 64×32 frame with a single tilted dark line on white.
  const tilted = () => {
    const [w, h] = [64, 32];
    const data = new Uint8Array(w * h * 4).fill(255);
    for (let x = 4; x < 60; x++) {
      const y = Math.round(16 + (x - 32) * 0.1);
      for (const c of [0, 1, 2]) data[(y * w + x) * 4 + c] = 0;
    }
    return { data, width: w, height: h };
  };

  it("is the kit's segmented control, holding the photo's mode", () => {
    setParams({ uprightMode: "vertical" });
    const view = render(<TransformPanel />);
    const options = shown(view.container);
    expect(options.map((b) => b.textContent)).toEqual(["Off", "Level", "Vert", "Auto", "Full", "Guided"]);
    expect(options.filter((b) => b.getAttribute("data-active") === "true").map((b) => b.textContent)).toEqual(["Vert"]);
  });

  it("explains each mode in its tooltip, and Done while the guided lines are open", async () => {
    const view = render(<TransformPanel />);
    const titles = () => shown(view.container).map((b) => b.getAttribute("title"));
    expect(titles()).toEqual([
      "Clear the Upright correction",
      "Straighten the horizon",
      "Straighten vertical lines",
      "Balance level and vertical lines",
      "Correct both keystones and the stretch",
      "Draw lines along edges that should be straight",
    ]);
    await press("Guided");
    expect(titles().at(-1)).toBe("Close the guide lines and keep the correction");
  });

  it("spaces its controls 8 px apart and its sliders 2 px apart, as Crop & Straighten and White Balance do", () => {
    const view = render(<TransformPanel />);
    const outer = view.container.querySelector("[data-stack]");
    expect(outer?.getAttribute("data-gap")).toBe("8");
    const sliders = [...(outer?.querySelectorAll("[data-stack]") ?? [])].find((s) => s.querySelector("[data-slider]"));
    expect(sliders?.getAttribute("data-gap")).toBe("2");
    expect(sliders?.querySelectorAll("[data-slider]")).toHaveLength(3);
    expect(sliders?.querySelector("[data-segmented]")).toBeNull();
    expect(outer?.querySelector("[data-segmented]")).not.toBeNull();
    expect(outer?.querySelector("[role=switch]")).not.toBeNull();
  });

  describe("when the six modes don't fit one row", () => {
    // jsdom lays nothing out. Core's control wraps rather than overflowing,
    // so a one-row control holding all six modes never scrolls; when they
    // don't fit, the options from `wrapsAt` on sit on a second row.
    function lay(wrapsAt: number | null) {
      const inSixRow = (el: HTMLElement) =>
        el.parentElement?.hasAttribute("data-segmented") === true && el.parentElement.childElementCount === 6;
      const top = vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
        if (wrapsAt === null || !inSixRow(this)) return 0;
        return [...(this.parentElement?.children ?? [])].indexOf(this) >= wrapsAt ? 20 : 0;
      });
      return () => top.mockRestore();
    }

    it("keeps one row while they fit", () => {
      const restore = lay(null);
      const view = render(<TransformPanel />);
      const rows = [...view.container.querySelectorAll("[data-segmented]")].filter((r) => !r.closest("[aria-hidden=true]"));
      expect(rows.map((r) => r.childElementCount)).toEqual([6]);
      restore();
    });

    it("splits them into two rows of three, not core's five and one, the selected mode still marked", () => {
      setParams({ uprightMode: "guided" });
      const restore = lay(5);
      const view = render(<TransformPanel />);
      const rows = [...view.container.querySelectorAll("[data-segmented]")].filter((r) => !r.closest("[aria-hidden=true]"));
      expect(rows.map((r) => [...r.children].map((b) => b.textContent))).toEqual([
        ["Off", "Level", "Vert"],
        ["Auto", "Full", "Guided"],
      ]);
      expect(shown(view.container).filter((b) => b.getAttribute("data-active") === "true").map((b) => b.textContent)).toEqual(["Guided"]);
      restore();
    });

    it("still applies a mode pressed in the second row", async () => {
      const restore = lay(5);
      render(<TransformPanel />);
      await press("Off");
      await press("Guided");
      expect(params().uprightMode).toBe("guided");
      restore();
    });
  });

  it("reads the frame once for presses made while it reads", async () => {
    deactivate();
    cleanup();
    start({ developed: tilted() });
    render(<TransformPanel />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Auto" }));
      fireEvent.click(screen.getByRole("button", { name: "Full" }));
    });
    expect(rig.reads).toEqual([256]);
    expect(params().uprightMode).toBe("auto");
  });

  it("reads the developed frame at 256 px and applies the correction it detects", async () => {
    deactivate();
    cleanup();
    start({ developed: tilted() });
    render(<TransformPanel />);
    await press("Auto");
    expect(rig.reads).toEqual([256]);
    expect(params().uprightMode).toBe("auto");
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Upright auto", detail: expect.stringMatching(/^Straighten -?[\d.]+° · Vertical -?\d+ · Horizontal -?\d+$/) });
  });

  it("makes no correction without a frame to read", async () => {
    setParams({ straighten: 3 });
    render(<TransformPanel />);
    await press("Level");
    expect(params().straighten).toBe(0);
    expect(params().transform).toMatchObject({ perspectiveV: 0, perspectiveH: 0 });
  });

  it("drops back to the mode before when the read fails", async () => {
    deactivate();
    cleanup();
    start({ developed: new Error("context lost") });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setParams({ uprightMode: "level" });
    render(<TransformPanel />);
    await press("Full");
    expect(params().uprightMode).toBe("level");
    expect(rig.notices).toEqual([{ message: "Upright couldn't read lines from this photo", tone: "error" }]);
    error.mockRestore();
  });

  it("clears the correction with Off and refits the crop", async () => {
    setParams({ uprightMode: "auto", straighten: 4, transform: { ...DEFAULT_TRANSFORM, perspectiveV: 20, aspect: 10, scale: 120 } });
    render(<TransformPanel />);
    await press("Off");
    expect(params()).toMatchObject({ uprightMode: "off", straighten: 0 });
    expect(params().transform).toEqual({ ...DEFAULT_TRANSFORM, scale: 120 });
    expectFitted(0, { ...DEFAULT_TRANSFORM, scale: 120 });
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Upright off", detail: "Correction cleared" });
  });

  it("opens guided lines on the canvas, then finishes with Done, applying them each time", async () => {
    const lines = [{ x1: 0.1, y1: 0.2, x2: 0.12, y2: 0.8 }];
    setParams({ guidedLines: lines });
    render(<TransformPanel />);
    await press("Guided");
    expect(rig.held()).toBe(GUIDED_TOOL);
    expect(params().uprightMode).toBe("guided");
    const want = computeGuidedCorrection(lines, 1.5);
    expect(params().straighten).toBe(want.straighten);
    expect(params().transform.perspectiveV).toBe(Math.round(want.perspectiveV));
    await press("Done");
    expect(rig.held()).toBeNull();
    expect(params().uprightMode).toBe("guided");
  });

  it("closes the guided lines when another tool or a picker takes the canvas, keeping guided", async () => {
    render(<TransformPanel />);
    await press("Guided");
    act(() => rig.takeCanvas());
    expect(guidedEditing()).toBe(false);
    expect(params().uprightMode).toBe("guided");
  });

  it("closes the guided lines on Escape, keeping guided", async () => {
    render(<TransformPanel />);
    await press("Guided");
    act(() => GUIDED_TOOL.onEscape?.());
    expect(guidedEditing()).toBe(false);
    expect(params().uprightMode).toBe("guided");
  });

  it("closes the guided lines once the photo's mode leaves guided", async () => {
    render(<TransformPanel />);
    await press("Guided");
    act(() => setParams({ uprightMode: "off" }));
    expect(guidedEditing()).toBe(false);
    expect(rig.held()).toBeNull();
  });
});

describe("the sliders", () => {
  it("show the stored value at their whole-number step", () => {
    setParams({ transform: { ...DEFAULT_TRANSFORM, perspectiveV: 12.6, perspectiveH: -3.2, aspect: 0.4 } });
    const view = render(<TransformPanel />);
    expect(rig.sliders(view.container).map((s) => s.value)).toEqual([13, -3, 0]);
  });

  it("write the transform and refit the crop to it, at the crop's aspect lock", () => {
    act(() => setCropOptions({ aspect: 1 }));
    const view = render(<TransformPanel />);
    const [vertical] = rig.sliders(view.container);
    act(() => vertical.onChange(30));
    const next = { ...DEFAULT_TRANSFORM, perspectiveV: 30 };
    expect(params().transform).toEqual(next);
    expectFitted(0, next, 1);
    act(() => vertical.onCommit?.());
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Transform" });
  });

  it("hold a typed value to the track's ±100 at its whole-number step, as history stores it", () => {
    const view = render(<TransformPanel />);
    const [vertical, horizontal, aspect] = rig.sliders(view.container);
    act(() => vertical.onChange(-500));
    act(() => horizontal.onChange(500));
    act(() => aspect.onChange(37.6));
    expect(params().transform).toMatchObject({ perspectiveV: -100, perspectiveH: 100, aspect: 38 });
    expectFitted(0, { ...DEFAULT_TRANSFORM, perspectiveV: -100, perspectiveH: 100, aspect: 38 });
  });

  it("leave the crop alone unconstrained", () => {
    act(() => setCropOptions({ constrain: false }));
    const view = render(<TransformPanel />);
    const [, horizontal] = rig.sliders(view.container);
    act(() => horizontal.onChange(-25));
    expect(params().transform.perspectiveH).toBe(-25);
    expect(rig.calls.some((c) => "setParam" in c && c.setParam === "crop")).toBe(false);
  });

  it("refit the crop when Constrain to image comes back on, sharing it with Crop & Straighten", () => {
    act(() => setCropOptions({ constrain: false }));
    setParams({ straighten: 5 });
    render(<TransformPanel />);
    fireEvent.click(screen.getByRole("switch", { name: "Constrain to image" }));
    expect(rig.api.variables.get(OPTIONS)?.value).toEqual({ constrain: true, aspect: -1 });
    expectFitted(5, DEFAULT_TRANSFORM);
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Constrain to image" });
  });
});

describe("the guided lines on the canvas", () => {
  const RECT = { x: 0, y: 0, w: 600, h: 400 };

  it("draws a line, then applies the correction it makes", () => {
    rig.layOut(RECT);
    setParams({ uprightMode: "guided" });
    const view = render(<GuidedCanvas rect={RECT} />);
    const svg = view.container.querySelector("svg")!;
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 60, clientY: 40 });
    fireEvent.pointerMove(svg, { pointerId: 1, buttons: 1, clientX: 80, clientY: 360 });
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 80, clientY: 360 });
    expect(params().guidedLines).toHaveLength(1);
    const want = computeGuidedCorrection(params().guidedLines, 1.5);
    expect(params().straighten).toBe(want.straighten);
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Guided Upright", detail: expect.stringMatching(/^Straighten -?[\d.]+° · Vertical -?\d+ · Horizontal -?\d+$/) });
  });

  it("reads the pointer in the frame's layout px under Interface scale", () => {
    rig.layOut(RECT);
    setParams({ uprightMode: "guided" });
    rig.setFrameZoom(2);
    const view = render(<GuidedCanvas rect={RECT} />);
    const svg = view.container.querySelector("svg")!;
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 120, clientY: 80 });
    fireEvent.pointerMove(svg, { pointerId: 1, buttons: 1, clientX: 160, clientY: 720 });
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 160, clientY: 720 });
    const [line] = params().guidedLines;
    expect(line.x1).toBeCloseTo(60 / 600);
    expect(line.y1).toBeCloseTo(40 / 400);
    expect(line.x2).toBeCloseTo(80 / 600);
    expect(line.y2).toBeCloseTo(360 / 400);
  });

  it("draws and reads lines through core's canvas mapping", () => {
    const toScreen = (u: number, v: number) => ({ x: 50 + u * 500, y: 20 + v * 300 });
    const toImage = (x: number, y: number) => ({ x: (x - 50) / 500, y: (y - 20) / 300 });
    rig.layOut(RECT, { toScreen, toImage });
    setParams({ uprightMode: "guided", guidedLines: [{ x1: 0.25, y1: 0.125, x2: 0.5, y2: 0.75 }] });
    const view = render(<GuidedCanvas rect={RECT} />);
    const svg = view.container.querySelector("svg")!;
    const line = view.container.querySelector("line")!;
    expect([line.getAttribute("x1"), line.getAttribute("y1"), line.getAttribute("x2"), line.getAttribute("y2")]).toEqual(["175", "57.5", "300", "245"]);
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 300, clientY: 80 });
    fireEvent.pointerMove(svg, { pointerId: 1, buttons: 1, clientX: 900, clientY: 0 });
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 900, clientY: 0 });
    const drawn = params().guidedLines[1];
    expect(drawn.x1).toBeCloseTo(0.5);
    expect(drawn.y1).toBeCloseTo(0.2);
    expect(drawn).toMatchObject({ x2: 1, y2: 0 });
  });

  it("draws nothing before the canvas is laid out", () => {
    setParams({ uprightMode: "guided", guidedLines: [{ x1: 0.2, y1: 0.1, x2: 0.4, y2: 0.9 }] });
    const view = render(<GuidedCanvas rect={RECT} />);
    expect(view.container.innerHTML).toBe("");
  });

  it("hides while the Transform panel's preview-off eye is held", () => {
    rig.layOut(RECT);
    rig.develop.setState({ bypassedPanels: { "core.transform": true } });
    const view = render(<GuidedCanvas rect={RECT} />);
    expect(view.container.innerHTML).toBe("");
  });
});


