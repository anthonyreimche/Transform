// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Transform in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel and the guided lines read it through
// api.i18n, and what it registers (the panel's title, the flip shortcuts)
// Safelight translates under the same keys. Every locale file translates every
// key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { activate, deactivate } from "../src/index";
import { GuidedLines } from "../src/GuidedLines";
import { TransformPanel } from "../src/TransformPanel";
import { React, initRuntime } from "../src/rt";
import { setGuidedEditing } from "../src/state";
import manifest from "../safelight.json";
import { fakeApi, type Rig } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const RECT = { x: 0, y: 0, w: 600, h: 400 };
const LINE = { x1: 0.1, y1: 0.2, x2: 0.1, y2: 0.8 };

function start(opts?: Parameters<typeof fakeApi>[0]): Rig {
  const rig = fakeApi(opts);
  initRuntime(rig.api);
  setGuidedEditing(false);
  activate(rig.api);
  return rig;
}

function drawLines(lines: (typeof LINE)[]) {
  return render(
    <GuidedLines
      rect={RECT}
      toScreen={(u, v) => ({ x: u * RECT.w, y: v * RECT.h })}
      toImage={(x, y) => ({ x: x / RECT.w, y: y / RECT.h })}
      lines={lines}
      onChange={() => {}}
      onCommit={() => {}}
    />,
  );
}

afterEach(() => {
  deactivate();
  cleanup();
});

/** Every key Transform shows: what it registers, and what the panel and the
 *  guided lines ask for in every state they have. */
async function shownKeys(): Promise<Set<string>> {
  const keys = new Set<string>();
  const rig = start();
  for (const p of rig.panels) keys.add(p.title);
  for (const k of rig.keys) keys.add(k.label);
  keys.add(manifest.name);
  render(<TransformPanel />);
  cleanup();
  rig.develop.setState({ params: { ...rig.develop.getState().params, uprightMode: "guided" } });
  act(() => setGuidedEditing(true));
  render(<TransformPanel />);
  cleanup();
  drawLines([]);
  cleanup();
  drawLines([LINE]);
  cleanup();
  for (const k of rig.asked) keys.add(k);
  deactivate();

  const failing = start({ developed: new Error("context lost") });
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  render(<TransformPanel />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Full" }));
  });
  error.mockRestore();
  for (const k of failing.asked) keys.add(k);
  return keys;
}

describe("Transform in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", async () => {
    const keys = [...(await shownKeys())].sort();
    expect(keys).toContain("Upright couldn't read lines from this photo");
    expect(keys).toContain("Remove this line");
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels the Upright modes, sliders and Constrain to image in the language in use", () => {
    const fr = locale("fr");
    const rig = start({ language: "fr", messages: fr });
    const { container } = render(<TransformPanel />);
    expect(screen.getAllByRole("button", { name: fr.Guided }).length).toBeGreaterThan(0);
    expect(screen.getAllByTitle(fr["Straighten the horizon"]).length).toBeGreaterThan(0);
    expect(rig.sliders(container).map((s) => s.label)).toEqual([fr.Vertical, fr.Horizontal, fr.Aspect]);
    expect(screen.getByRole("switch").getAttribute("aria-label")).toBe(fr["Constrain to image"]);
  });

  it("says a failed read in the language in use, and keeps Undo's step names in English", async () => {
    const de = locale("de");
    const rig = start({ language: "de", messages: de, developed: new Error("context lost") });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<TransformPanel />);
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: de.Off })[0]);
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: de.Full })[0]);
    });
    error.mockRestore();
    expect(rig.notices).toEqual([{ message: de["Upright couldn't read lines from this photo"], tone: "error" }]);
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Upright off", detail: "Correction cleared" }]);
  });

  it("draws the guided lines' hint and remove button in the language in use", () => {
    const zh = locale("zh-Hant");
    start({ language: "zh-Hant", messages: zh });
    drawLines([]);
    expect(screen.getByText(zh["Click and drag to draw guide lines"])).toBeTruthy();
    cleanup();
    const { container } = drawLines([LINE]);
    expect(container.querySelector("[data-guided-remove] title")?.textContent).toBe(zh["Remove this line"]);
  });
});
