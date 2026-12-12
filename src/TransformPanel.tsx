// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Develop "Transform" panel: Upright (Off, Level, Vertical, Auto, Full,
// Guided), the Vertical, Horizontal and Aspect sliders, and Constrain to image.
// Until Safelight 3.2.0 it was core's built-in.

import { React, api } from "./rt";
import type { TransformParams, UprightMode } from "./safelight";
import { applyCorrection, applyGuided, correctionDetail, detectUpright, fitCrop } from "./apply";
import { setCropOptions, setGuidedEditing, useCropOptions, useGuidedEditing } from "./state";

const UPRIGHT_MODES: { mode: UprightMode; label: string; title: string }[] = [
  { mode: "off", label: "Off", title: "Clear the Upright correction" },
  { mode: "level", label: "Level", title: "Straighten the horizon" },
  { mode: "vertical", label: "Vert", title: "Straighten vertical lines" },
  { mode: "auto", label: "Auto", title: "Balance level and vertical lines" },
  { mode: "full", label: "Full", title: "Correct both keystones and the stretch" },
  { mode: "guided", label: "Guided", title: "Draw lines along edges that should be straight" },
];

/** Where each row starts when the modes wrap to two rows of three. */
const UPRIGHT_ROWS = [0, 3];

const SLIDERS: { key: "perspectiveV" | "perspectiveH" | "aspect"; label: string }[] = [
  { key: "perspectiveV", label: "Vertical" },
  { key: "perspectiveH", label: "Horizontal" },
  { key: "aspect", label: "Aspect" },
];

/** A slider's value as history stores it: on the ±100 track, at its
 *  whole-number step. Core's Slider lets a typed value past the track. */
const onTrack = (v: number): number => Math.round(Math.min(100, Math.max(-100, v)));

/** Whether the control inside `probe` lays all its options on one row: false
 *  once the dock is too narrow for them, or Larger text makes them too wide.
 *  Core's control then wraps the last options onto a row of their own. */
function useFitsOneRow(probe: React.RefObject<HTMLDivElement | null>, labels: string): boolean {
  const [fits, setFits] = React.useState(true);
  React.useLayoutEffect(() => {
    const row = probe.current?.firstElementChild;
    if (!(row instanceof HTMLElement)) return;
    const check = () => {
      const first = row.firstElementChild;
      const last = row.lastElementChild;
      setFits(!(first instanceof HTMLElement && last instanceof HTMLElement) || last.offsetTop === first.offsetTop);
    };
    check();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(check);
    observer.observe(row);
    return () => observer.disconnect();
  }, [probe, labels]);
  return fits;
}

export function TransformPanel() {
  const { Panel, Slider } = api.components;
  const { SegmentedControl, Toggle, Stack } = api.ui;
  const useDevelopStore = api.stores.useDevelopStore;
  const transform = useDevelopStore((s) => s.params.transform);
  const uprightMode = useDevelopStore((s) => s.params.uprightMode);
  const setParam = useDevelopStore((s) => s.setParam);
  const commitEdit = useDevelopStore((s) => s.commitEdit);
  const guidedEditing = useGuidedEditing();
  const held = api.develop.useCanvasToolHeld();
  const t = api.i18n.useT();

  // Another tool or a picker took the canvas: the guided lines are closed.
  React.useEffect(() => {
    if (guidedEditing && !held) setGuidedEditing(false);
  }, [guidedEditing, held]);
  const { constrain } = useCropOptions();
  const reading = React.useRef(false);

  const onChange = (key: keyof TransformParams, v: number) => {
    const { params } = useDevelopStore.getState();
    const next: TransformParams = { ...params.transform, [key]: onTrack(v) };
    setParam("transform", next);
    fitCrop(params.straighten, next);
  };

  const applyUpright = async (mode: UprightMode) => {
    if (reading.current) return;
    if (mode === "off") {
      setGuidedEditing(false);
      setParam("uprightMode", "off");
      applyCorrection({ straighten: 0, perspectiveV: 0, perspectiveH: 0, aspect: 0 });
      void commitEdit("Upright off", { detail: "Correction cleared" });
      return;
    }
    if (mode === "guided") {
      // Guided stays the selected mode. The button toggles the drawing overlay:
      // open it on entry, close it on "Done" (which releases the canvas without
      // dropping the mode). Either way, recompute from the lines drawn so far.
      const closing = uprightMode === "guided" && guidedEditing;
      setParam("uprightMode", "guided");
      setGuidedEditing(!closing);
      applyGuided();
      void commitEdit("Guided Upright", { detail: correctionDetail() });
      return;
    }
    const prevMode = uprightMode;
    setGuidedEditing(false);
    setParam("uprightMode", mode);
    reading.current = true;
    try {
      applyCorrection(await detectUpright(mode));
      void commitEdit(`Upright ${mode}`, { detail: correctionDetail() });
    } catch (err) {
      // Analysis failed: drop back to the mode that was selected so the button
      // doesn't claim a correction that was never applied.
      setParam("uprightMode", prevMode);
      api.ui.notify({ message: t("Upright couldn't read lines from this photo"), tone: "error" });
      console.error("[upright]", err);
    } finally {
      reading.current = false;
    }
  };

  // While the guided overlay is open the Guided button finishes editing.
  const finishing = uprightMode === "guided" && guidedEditing;
  const options = UPRIGHT_MODES.map((u) => {
    const finishes = u.mode === "guided" && finishing;
    return {
      value: u.mode,
      label: t(finishes ? "Done" : u.label),
      title: t(finishes ? "Close the guide lines and keep the correction" : u.title),
    };
  });
  const pickUpright = (mode: string) => {
    const picked = UPRIGHT_MODES.find((u) => u.mode === mode);
    if (picked) void applyUpright(picked.mode);
  };
  const probe = React.useRef<HTMLDivElement>(null);
  const oneRow = useFitsOneRow(probe, options.map((o) => o.label).join("|"));

  return (
    <Panel id="Transform" title={t("Transform")} defaultOpen={false}>
      <Stack gap={8}>
        <div>
          {/* The one-row control, laid out at the panel's width but never
              shown, so the visible one can wrap when its labels don't fit. */}
          <div ref={probe} aria-hidden="true" inert style={{ height: 0, overflow: "hidden" }}>
            <SegmentedControl size="sm" value={uprightMode} onChange={pickUpright} options={options} />
          </div>
          {oneRow ? (
            <SegmentedControl size="sm" value={uprightMode} onChange={pickUpright} options={options} />
          ) : (
            <Stack gap={2}>
              {UPRIGHT_ROWS.map((row) => (
                <SegmentedControl key={row} size="sm" value={uprightMode} onChange={pickUpright} options={options.slice(row, row + 3)} />
              ))}
            </Stack>
          )}
        </div>

        <Stack gap={2}>
          {SLIDERS.map((s) => (
            <Slider
              key={s.key}
              label={t(s.label)}
              value={Math.round(transform[s.key])}
              min={-100}
              max={100}
              step={1}
              onChange={(v) => onChange(s.key, v)}
              onCommit={() => void commitEdit("Transform")}
            />
          ))}
        </Stack>

        <Toggle
          label={t("Constrain to image")}
          checked={constrain}
          onChange={(on) => {
            setCropOptions({ constrain: on });
            if (on) {
              // Re-enabling constrain must pull the crop back inside the
              // image: while it was off the crop could be rotated or dragged
              // into the margins, leaving handles out of bounds, and the
              // next drag would collapse it to a sliver.
              const { params } = useDevelopStore.getState();
              fitCrop(params.straighten, params.transform);
              void commitEdit("Constrain to image");
            }
          }}
        />
      </Stack>
    </Panel>
  );
}
