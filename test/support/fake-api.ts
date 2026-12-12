// A stand-in Safelight API over real React and zustand. It has only what this
// extension uses: reading any other member throws, naming it. The develop store
// holds the crop, straighten, transform, Upright mode and guided lines the way
// core's does and records every write; the catalogue store holds the open
// photo's stored size; the canvas tool and the shared variables are kept as
// core would keep them. Core's Panel draws its children, and core's Slider is a
// stub that keeps the props it was last rendered with, so a test can drive it
// the way the real one would. The extension's own settings are kept in a map,
// as core persists them. The UI kit's controls draw the elements core's do (a
// Toggle is a switch), a segmented control marks the option it holds, and a
// Stack marks its gap. Notices are recorded. The canvas mapping is null until
// a test lays the frame out. Core's geometry writes the params it was handed
// into its inverse, and core's crop fit records what it was asked and answers
// FITTED_CROP.

import * as React from "react";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import type {
  CanvasTool,
  CatalogPhoto,
  CatalogState,
  CropRect,
  DevelopOverlayState,
  DevelopParams,
  DevelopState,
  DevelopedPixels,
  HandleDotProps,
  HandleLabelProps,
  HandleLineProps,
  KeyActionContribution,
  NoticeHandle,
  NoticeOptions,
  OverlayPoint,
  OverlayRect,
  PanelContribution,
  PanelProps,
  PhotoGeometry,
  SafelightAPI,
  SegmentedControlProps,
  SettingsContribution,
  SliderProps,
  StackProps,
  StylesheetContribution,
  ToggleProps,
  TransformParams,
  VariableSnapshot,
} from "../../src/safelight";
import { DEFAULT_CROP, DEFAULT_TRANSFORM } from "../../src/defaults";

/** The develop params this extension reads and writes. */
export type HeldParams = Pick<DevelopParams, "crop" | "straighten" | "transform" | "uprightMode" | "guidedLines">;

interface FakeDevelop {
  /** Holds only HeldParams, behind paramsOf. */
  params: DevelopParams;
  /** Holds only width and height, behind sourceSizeOf. */
  sourceSize: DevelopState["sourceSize"];
  bypassedPanels: DevelopState["bypassedPanels"];
  setParam: DevelopState["setParam"];
  commitEdit: DevelopState["commitEdit"];
  resetParams: DevelopState["resetParams"];
}

interface FakeCatalog {
  /** Each holds only id, width and height, behind photoOf. */
  photos: CatalogPhoto[];
  activePhotoId: string | null;
}

type FakeOverlay = Pick<DevelopOverlayState, "region" | "imageAspect" | "toScreen" | "toImage">;

type FakeStore<T> = UseBoundStore<StoreApi<T>>;

/** A fake of `T` from the members a test needs: reading any other member
 *  throws, naming it. `T` is assignable to `Partial<T>`, so the assertion
 *  narrows rather than converts. */
export function fake<T extends object>(members: Partial<T>, path: string): T {
  return new Proxy(members, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON" || key === "$$typeof") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      return Reflect.get(obj, key, receiver);
    },
  }) as T;
}

function sourceSizeOf(width: number, height: number): DevelopState["sourceSize"] {
  return fake<DevelopState["sourceSize"]>({ width, height }, "develop sourceSize");
}

function photoOf(id: string, width: number, height: number): CatalogPhoto {
  return fake<CatalogPhoto>({ id, width, height }, "catalog photo");
}

function paramsOf(held: HeldParams): DevelopParams {
  return fake<DevelopParams>(held, "develop params");
}

/** A store as the extension sees it: the fake's state behind the strict proxy,
 *  so reading a member the fake lacks throws. */
function storeOf<Full extends object, Held extends Partial<Full>>(store: FakeStore<Held>, path: string): FakeStore<Full> {
  const view = (s: Held) => fake<Full>(s, path);
  return fake<FakeStore<Full>>(
    Object.assign(<U>(selector: (s: Full) => U): U => store((s) => selector(view(s))), {
      getState: () => view(store.getState()),
      subscribe: (listener: (state: Full, prev: Full) => void) => store.subscribe((s, prev) => listener(view(s), view(prev))),
    }),
    `${path} store`,
  );
}

/** The inverse the fake's geometry hands out for `straighten` and `transform`
 *  on an image of `imageAspect`: the values themselves, so a test can tell
 *  which params core was asked about. */
export function fakeInverse(straighten: number, transform: TransformParams, imageAspect: number): number[] {
  const { perspectiveV, perspectiveH, aspect, scale, offsetX, offsetY } = transform;
  return [straighten, perspectiveV, perspectiveH, aspect, scale, offsetX, offsetY, imageAspect, 1];
}

/** What the fake's crop fit answers. */
export const FITTED_CROP: CropRect = { x: 0.11, y: 0.07, width: 0.78, height: 0.86 };

/** One call to core's maxCropForTransform. */
export interface CropFit {
  inverse: readonly number[];
  cropAspect: number;
  imageAspect: number;
}

export type DevelopCall =
  | { setParam: keyof DevelopParams; value: unknown }
  | { commitEdit: string; detail?: string }
  | { resetParams: (keyof DevelopParams)[]; label: string };

/** Core's default cursor tokens the crop box uses, as CSS. */
const CURSORS: Record<string, string> = {
  "crop-move": "move",
  "crop-resize-nwse": "nwse-resize",
  "crop-resize-nesw": "nesw-resize",
  "crop-resize-ns": "ns-resize",
  "crop-resize-ew": "ew-resize",
  crosshair: "crosshair",
};

export const PARAMS: HeldParams = {
  crop: { ...DEFAULT_CROP },
  straighten: 0,
  transform: { ...DEFAULT_TRANSFORM },
  uprightMode: "off",
  guidedLines: [],
};

const isHeld = (key: keyof DevelopParams): key is keyof HeldParams => key in PARAMS;

export interface Rig {
  api: SafelightAPI;
  develop: FakeStore<FakeDevelop>;
  catalog: FakeStore<FakeCatalog>;
  overlay: FakeStore<FakeOverlay>;
  calls: DevelopCall[];
  panels: PanelContribution[];
  /** Each readDevelopedPixels edge asked for. */
  reads: number[];
  stylesheets: StylesheetContribution[];
  keys: KeyActionContribution[];
  settingsSections: SettingsContribution[];
  /** Set one of the extension's settings, as Preferences would. */
  setSetting(key: string, value: unknown): void;
  /** The canvas tool this extension holds, or null. */
  held(): CanvasTool | null;
  /** Another extension's on-image tool (or picker) takes the canvas. */
  takeCanvas(): void;
  /** The latest props of each slider drawn in `root`, in document order. */
  sliders(root: ParentNode): SliderProps[];
  /** Interface scale as framePoint applies it. */
  setFrameZoom(zoom: number): void;
  /** Every notice raised, as an options object. */
  notices: NoticeOptions[];
  /** Each crop fit asked of core, in order. */
  fits: CropFit[];
  /** Lay the frame out: source UV maps straight onto `rect`, unless `map`
   *  gives another mapping (and its inverse). */
  layOut(rect: OverlayRect, map?: { toScreen(u: number, v: number): OverlayPoint; toImage(x: number, y: number): OverlayPoint }): void;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

function SegmentedControl({ value, onChange, options }: SegmentedControlProps) {
  return React.createElement(
    "div",
    { "data-segmented": "" },
    options.map((o) =>
      React.createElement(
        "button",
        { key: o.value, type: "button", title: o.title, "data-active": value === o.value ? "true" : undefined, onClick: () => onChange(o.value) },
        o.label,
      ),
    ),
  );
}

// Core's handles, drawn as plain marks that keep what they were given, with
// core's default cursor.
function grab(kind: string, { hot, selected, cursor, title, label: _label, ...rest }: Omit<HandleDotProps, "at">) {
  const grabs = rest.onPointerDown !== undefined;
  const data = Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith("data-")));
  return {
    props: {
      "data-handle": kind,
      "data-hot": String(hot === true),
      "data-selected": String(selected === true),
      "data-cursor": cursor ?? "crop-move",
      "pointer-events": grabs ? "all" : "none",
      ...(grabs ? rest : data),
    },
    title: title ? React.createElement("title", null, title) : null,
  };
}

function HandleDot({ at, swatch, glyph, ...props }: HandleDotProps) {
  const g = grab("dot", props);
  return React.createElement("circle", { cx: at.x, cy: at.y, "data-swatch": swatch, "data-glyph": glyph, ...g.props }, g.title);
}

function HandleLine({ from, to, dashed, ...props }: HandleLineProps) {
  const g = grab("line", props);
  return React.createElement("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y, "data-dashed": String(dashed === true), ...g.props }, g.title);
}

function HandleLabel({ at, text, anchor }: HandleLabelProps) {
  return React.createElement("text", { "data-handle": "label", x: at.x, y: at.y, "data-anchor": anchor ?? "middle" }, text);
}

function Stack({ children, gap }: StackProps) {
  return React.createElement("div", { "data-stack": "", "data-gap": gap }, children);
}

function Toggle({ checked, onChange, label, ariaLabel }: ToggleProps) {
  return React.createElement(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": ariaLabel ?? (typeof label === "string" ? label : undefined),
      onClick: () => onChange(!checked),
    },
    label,
  );
}

export function fakeApi({
  params = {} as Partial<HeldParams>,
  source = { width: 0, height: 0 },
  photo = { width: 6000, height: 4000 },
  developed = null as DevelopedPixels | null | Error,
  language = "en",
  messages = {} as Record<string, string>,
} = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const calls: DevelopCall[] = [];
  const panels: PanelContribution[] = [];
  const reads: number[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const keys: KeyActionContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const notices: NoticeOptions[] = [];
  const fits: CropFit[] = [];
  const stored = new Map<string, unknown>();
  const settingListeners = new Set<(key: string, value: unknown) => void>();
  const setSetting = (key: string, value: unknown) => {
    stored.set(key, value);
    for (const l of settingListeners) l(key, value);
  };
  const tool = create<{ tool: CanvasTool | null; mine: boolean }>(() => ({ tool: null, mine: false }));
  const variables = new Map<string, unknown>();
  const listeners = new Map<string, Set<(s: VariableSnapshot<unknown>) => void>>();
  const sliderProps = new Map<number, SliderProps>();
  let nextSlider = 0;
  let frameZoom = 1;

  const develop: FakeStore<FakeDevelop> = create<FakeDevelop>()((set) => ({
    params: paramsOf({ ...PARAMS, ...params }),
    sourceSize: sourceSizeOf(source.width, source.height),
    bypassedPanels: {},
    setParam: (key, value) => {
      calls.push({ setParam: key, value });
      set((s) => ({ params: paramsOf({ ...s.params, [key]: value }) }));
    },
    commitEdit: async (label, options) => {
      calls.push({ commitEdit: label, ...(options?.detail ? { detail: options.detail } : {}) });
    },
    resetParams: async (keys, label) => {
      calls.push({ resetParams: keys, label });
      set((s) => {
        const reset = Object.fromEntries(keys.filter(isHeld).map((k) => [k, structuredClone(PARAMS[k])]));
        return { params: paramsOf({ ...s.params, ...reset }) };
      });
    },
  }));
  const catalog: FakeStore<FakeCatalog> = create<FakeCatalog>()(() => ({
    photos: [photoOf("p", photo.width, photo.height)],
    activePhotoId: "p",
  }));
  const overlay: FakeStore<FakeOverlay> = create<FakeOverlay>()(() => ({
    region: null,
    imageAspect: 1.5,
    toScreen: null,
    toImage: null,
  }));

  function Panel({ children, title }: PanelProps) {
    return React.createElement("section", { "aria-label": title }, children);
  }

  function Slider(props: SliderProps) {
    const id = React.useRef(nextSlider++).current;
    sliderProps.set(id, props);
    return React.createElement("div", { "data-slider": id }, `${props.label} ${props.value}`);
  }

  const writer = { extension: "safelight.transform", window: "main" };
  let revision = 0;
  const snapshot = <T>(name: string): VariableSnapshot<T> => ({
    name,
    value: variables.get(name) as T,
    revision: { n: revision, window: writer.window },
    writer,
    registeredBy: writer,
  });

  const geometry = (p: DevelopParams, imageAspect: number): PhotoGeometry => {
    const inverse = fakeInverse(p.straighten, p.transform, imageAspect);
    return { region: { x: 0, y: 0, width: 1, height: 1 }, inverse, forward: [...inverse] };
  };
  const maxCropForTransform = (inverse: readonly number[], cropAspect: number, imageAspect: number): CropRect => {
    fits.push({ inverse: [...inverse], cropAspect, imageAspect });
    return { ...FITTED_CROP };
  };

  const api = fake<SafelightAPI>(
    {
      version: 1,
      extensionId: "safelight.transform",
      react: React,
      registerPanel: (c) => void panels.push(c),
      registerStylesheet: (c) => void stylesheets.push(c),
      registerKeybinding: (c) => void keys.push(c),
      registerSettings: (c) => void settingsSections.push(c),
      settings: fake<SafelightAPI["settings"]>(
        {
          get: <T>(key: string, fallback: T) => (stored.has(key) ? (stored.get(key) as T) : fallback),
          set: setSetting,
          onChange: (cb) => {
            settingListeners.add(cb);
            return () => void settingListeners.delete(cb);
          },
        },
        "api.settings",
      ),
      i18n: fake<SafelightAPI["i18n"]>(
        {
          t,
          useT: () => t,
          language: () => language,
          useLanguage: () => language,
          onChange: () => () => {},
        },
        "api.i18n",
      ),
      components: fake<SafelightAPI["components"]>({ Panel, Slider }, "api.components"),
      stores: fake<SafelightAPI["stores"]>(
        {
          useDevelopStore: storeOf<DevelopState, FakeDevelop>(develop, "develop state"),
          useCatalogStore: storeOf<CatalogState, FakeCatalog>(catalog, "catalog state"),
        },
        "api.stores",
      ),
      develop: fake<SafelightAPI["develop"]>(
        {
          useDevelopOverlay: () => fake<DevelopOverlayState>(overlay(), "develop overlay"),
          setCanvasTool: (t) => {
            if (t) tool.setState({ tool: t, mine: true });
            else if (tool.getState().mine) tool.setState({ tool: null, mine: false });
          },
          useCanvasToolHeld: () => tool((s) => s.mine),
          readDevelopedPixels: async (edge) => {
            reads.push(edge);
            if (developed instanceof Error) throw developed;
            return developed;
          },
          framePoint: (el, clientX, clientY) => {
            const r = el.getBoundingClientRect();
            return { x: (clientX - r.left) / frameZoom, y: (clientY - r.top) / frameZoom };
          },
          geometry,
          maxCropForTransform,
          HandleDot,
          HandleLine,
          HandleLabel,
        },
        "api.develop",
      ),
      cursors: fake<SafelightAPI["cursors"]>({ resolve: (token) => CURSORS[token] ?? "default" }, "api.cursors"),
      variables: fake<SafelightAPI["variables"]>(
        {
          register: (name, init) => {
            if (!variables.has(name)) variables.set(name, init.initial);
            return snapshot(name);
          },
          get: (name) => (variables.has(name) ? snapshot(name) : undefined),
          subscribe: (name, listener) => {
            const set = listeners.get(name) ?? new Set();
            listeners.set(name, set);
            set.add(listener as (s: VariableSnapshot<unknown>) => void);
            if (variables.has(name)) listener(snapshot(name));
            return () => void set.delete(listener as (s: VariableSnapshot<unknown>) => void);
          },
          update: (name, fn) => {
            variables.set(name, fn(variables.get(name) as never));
            revision += 1;
            for (const l of listeners.get(name) ?? []) l(snapshot(name));
            return { ok: true, revision: { n: revision, window: writer.window } };
          },
        },
        "api.variables",
      ),
      ui: fake<SafelightAPI["ui"]>(
        {
          SegmentedControl,
          Toggle,
          Stack,
          notify: (notice): NoticeHandle => {
            notices.push(typeof notice === "string" ? { message: notice } : notice);
            return { update: () => {}, close: () => {} };
          },
        },
        "api.ui",
      ),
    },
    "api",
  );

  return {
    api,
    develop,
    catalog,
    overlay,
    calls,
    panels,
    reads,
    stylesheets,
    keys,
    settingsSections,
    setSetting,
    held: () => (tool.getState().mine ? tool.getState().tool : null),
    takeCanvas: () => tool.setState({ tool: null, mine: false }),
    setFrameZoom: (zoom) => {
      frameZoom = zoom;
    },
    notices,
    fits,
    asked,
    layOut: (rect, map) =>
      overlay.setState({
        region: { x: 0, y: 0, width: 1, height: 1 },
        toScreen: map?.toScreen ?? ((u, v) => ({ x: rect.x + u * rect.w, y: rect.y + v * rect.h })),
        toImage: map?.toImage ?? ((x, y) => ({ x: (x - rect.x) / rect.w, y: (y - rect.y) / rect.h })),
      }),
    sliders: (root) =>
      [...root.querySelectorAll("[data-slider]")].map((el) => {
        const props = sliderProps.get(Number(el.getAttribute("data-slider")));
        if (!props) throw new Error("a slider without props");
        return props;
      }),
  };
}
