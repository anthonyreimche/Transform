// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Guided Upright's lines on the photo, drawn in core's handles: a press on the
// photo draws a line, an end drags, the cross over a line's middle removes it.

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GuidedLines } from "../src/GuidedLines";
import { React, initRuntime } from "../src/rt";
import type { GuidedLine } from "../src/safelight";
import { fakeApi } from "./support/fake-api";

const RECT = { x: 0, y: 0, w: 600, h: 400 };
const toScreen = (u: number, v: number) => ({ x: u * RECT.w, y: v * RECT.h });
const toImage = (x: number, y: number) => ({ x: x / RECT.w, y: y / RECT.h });

// jsdom has no pointer capture.
Object.assign(Element.prototype, {
  setPointerCapture: () => {},
  releasePointerCapture: () => {},
  hasPointerCapture: () => false,
});

let committed = 0;
let latest: GuidedLine[] = [];

function Harness({ initial }: { initial: GuidedLine[] }) {
  const [lines, setLines] = React.useState(initial);
  latest = lines;
  return (
    <GuidedLines
      rect={RECT}
      toScreen={toScreen}
      toImage={toImage}
      lines={lines}
      onChange={(next) => {
        latest = next;
        setLines(next);
      }}
      onCommit={() => void (committed += 1)}
    />
  );
}

const LINE: GuidedLine = { x1: 0.1, y1: 0.2, x2: 0.1, y2: 0.8 };

function draw(lines: GuidedLine[] = [LINE]) {
  const view = render(<Harness initial={lines} />);
  const q = (sel: string) => [...view.container.querySelectorAll(sel)];
  return { view, q };
}

const at = (el: Element, x: number, y: number, type: "pointerDown" | "pointerMove" | "pointerUp") =>
  fireEvent[type](el, { clientX: x, clientY: y, pointerId: 1, button: 0 });

beforeEach(() => {
  initRuntime(fakeApi().api);
  committed = 0;
});
afterEach(cleanup);

describe("GuidedLines", () => {
  it("draws each line as core's line between its ends, a mark the pointer passes through", () => {
    const { q } = draw();
    const [line] = q('[data-handle="line"]');
    expect([line.getAttribute("x1"), line.getAttribute("y1"), line.getAttribute("x2"), line.getAttribute("y2")]).toEqual(["60", "80", "60", "320"]);
    expect(line.getAttribute("pointer-events")).toBe("none");
  });

  it("marks each end with core's dot under the pan cursor", () => {
    const { q } = draw();
    const ends = q("[data-guided-end]");
    expect(ends.map((e) => [e.getAttribute("cx"), e.getAttribute("cy")])).toEqual([
      ["60", "80"],
      ["60", "320"],
    ]);
    for (const end of ends) {
      expect(end.getAttribute("data-handle")).toBe("dot");
      expect(end.getAttribute("data-cursor")).toBe("pan");
    }
  });

  it("drags an end from its dot, committing once on release", () => {
    const { q } = draw();
    const [, bottom] = q("[data-guided-end]");
    at(bottom, 62, 318, "pointerDown");
    at(bottom, 300, 200, "pointerMove");
    expect(latest).toEqual([{ ...LINE, x2: 0.5, y2: 0.5 }]);
    at(bottom, 300, 200, "pointerUp");
    expect(committed).toBe(1);
  });

  it("puts core's remove cross over each line's middle: a click takes the line away, and the press draws no line", () => {
    const { q } = draw();
    const [cross] = q("[data-guided-remove]");
    expect(cross.getAttribute("data-handle")).toBe("dot");
    expect(cross.getAttribute("data-glyph")).toBe("remove");
    expect([cross.getAttribute("cx"), cross.getAttribute("cy")]).toEqual(["60", `${200 - 14}`]);
    expect(cross.getAttribute("data-cursor")).toBe("pointer");
    expect(cross.querySelector("title")?.textContent).toBe("Remove this line");
    at(cross, 60, 186, "pointerDown");
    expect(latest).toHaveLength(1);
    fireEvent.click(cross);
    expect(latest).toEqual([]);
    expect(committed).toBe(1);
  });

  it("draws a new line from a press on the photo", () => {
    const { view } = draw([]);
    const svg = view.container.querySelector("svg")!;
    at(svg, 300, 40, "pointerDown");
    at(svg, 300, 360, "pointerMove");
    at(svg, 300, 360, "pointerUp");
    expect(latest).toEqual([{ x1: 0.5, y1: 0.1, x2: 0.5, y2: 0.9 }]);
    expect(committed).toBe(1);
  });

  it("says what a press does with core's label while there are no lines", () => {
    const { q } = draw([]);
    const [label] = q('[data-handle="label"]');
    expect(label.textContent).toBe("Click and drag to draw guide lines");
    expect([label.getAttribute("x"), label.getAttribute("y")]).toEqual(["300", "200"]);
    expect(draw().q('[data-handle="label"]')).toHaveLength(0);
  });

  it("draws no colour of its own, only core's handles", () => {
    const { view } = draw();
    expect(view.container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\bwhite\b/i);
    expect(view.container.querySelectorAll("svg > :not([data-handle]):not(g)")).toHaveLength(0);
  });
});
