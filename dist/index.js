//#region src/rt.ts
var e, t;
function n(n) {
	t = n, e = n.react;
}
//#endregion
//#region src/upright.ts
function r(e, t, n) {
	let r = new Float32Array(t * n);
	for (let i = 0; i < t * n; i++) {
		let t = e[i * 4], n = e[i * 4 + 1], a = e[i * 4 + 2];
		r[i] = .2126 * t + .7152 * n + .0722 * a;
	}
	return r;
}
function i(e, t, n) {
	let r = new Float32Array(t * n), i = [
		1,
		2,
		1,
		2,
		4,
		2,
		1,
		2,
		1
	];
	for (let a = 1; a < n - 1; a++) for (let n = 1; n < t - 1; n++) {
		let o = 0;
		for (let r = -1; r <= 1; r++) for (let s = -1; s <= 1; s++) o += e[(a + r) * t + (n + s)] * i[(r + 1) * 3 + (s + 1)];
		r[a * t + n] = o / 16;
	}
	return r;
}
function a(e, t, n) {
	let r = new Float32Array(t * n), i = new Float32Array(t * n);
	for (let a = 1; a < n - 1; a++) for (let n = 1; n < t - 1; n++) {
		let o = e[(a - 1) * t + (n - 1)], s = e[(a - 1) * t + n], c = e[(a - 1) * t + (n + 1)], l = e[a * t + (n - 1)], u = e[a * t + (n + 1)], d = e[(a + 1) * t + (n - 1)], f = e[(a + 1) * t + n], p = e[(a + 1) * t + (n + 1)], m = -o + c - 2 * l + 2 * u - d + p, h = -o - 2 * s - c + d + 2 * f + p;
		r[a * t + n] = Math.sqrt(m * m + h * h), i[a * t + n] = Math.atan2(h, m);
	}
	return {
		magnitude: r,
		angle: i,
		w: t,
		h: n
	};
}
function o(e) {
	let { magnitude: t, angle: n, w: r, h: i } = e, a = new Float32Array(r * i);
	for (let e = 1; e < i - 1; e++) for (let i = 1; i < r - 1; i++) {
		let o = e * r + i, s = t[o];
		if (s === 0) continue;
		let c = n[o];
		c < 0 && (c += Math.PI);
		let l, u;
		c < Math.PI / 8 || c >= 7 * Math.PI / 8 ? (l = t[e * r + (i - 1)], u = t[e * r + (i + 1)]) : c < 3 * Math.PI / 8 ? (l = t[(e - 1) * r + (i + 1)], u = t[(e + 1) * r + (i - 1)]) : c < 5 * Math.PI / 8 ? (l = t[(e - 1) * r + i], u = t[(e + 1) * r + i]) : (l = t[(e - 1) * r + (i - 1)], u = t[(e + 1) * r + (i + 1)]), a[o] = s >= l && s >= u ? s : 0;
	}
	return a;
}
function s(e, t, n) {
	let r = 0;
	for (let t = 0; t < e.length; t++) e[t] > r && (r = e[t]);
	let i = r * .1, a = i * .3, o = new Uint8Array(t * n);
	for (let t = 0; t < e.length; t++) o[t] = e[t] >= i ? 2 : +(e[t] >= a);
	let s = !0;
	for (; s;) {
		s = !1;
		for (let e = 1; e < n - 1; e++) for (let n = 1; n < t - 1; n++) {
			let r = e * t + n;
			if (o[r] === 1) for (let i = -1; i <= 1; i++) {
				for (let a = -1; a <= 1; a++) if (o[(e + i) * t + (n + a)] === 2) {
					o[r] = 2, s = !0;
					break;
				}
				if (o[r] === 2) break;
			}
		}
	}
	for (let e = 0; e < o.length; e++) o[e] = +(o[e] === 2);
	return o;
}
var c = Math.PI / 180 * .5, l = Math.ceil(Math.PI / c);
function u(e, t, n, r) {
	let i = Math.sqrt(t * t + n * n), a = Math.ceil(i), o = 2 * a + 1, s = new Float32Array(l), u = new Float32Array(l);
	for (let e = 0; e < l; e++) {
		let t = e * c;
		s[e] = Math.sin(t), u[e] = Math.cos(t);
	}
	let d = new Int32Array(o * l);
	for (let r = 0; r < n; r++) for (let n = 0; n < t; n++) if (e[r * t + n]) for (let e = 0; e < l; e++) {
		let t = Math.round(n * u[e] + r * s[e]) + a;
		d[t * l + e]++;
	}
	let f = [];
	for (let e = 0; e < r; e++) {
		let e = 0, r = 0, i = 0;
		for (let t = 0; t < o; t++) for (let n = 0; n < l; n++) d[t * l + n] > e && (e = d[t * l + n], r = t, i = n);
		let s = Math.max(10, Math.round(Math.sqrt(t * n) * .03));
		if (e < s) break;
		let u = (e, t, n) => {
			let r = e - 2 * t + n;
			return r === 0 ? 0 : Math.max(-.5, Math.min(.5, .5 * (e - n) / r));
		}, p = 0;
		i > 0 && i < l - 1 && (p = u(d[r * l + i - 1], e, d[r * l + i + 1]));
		let m = 0;
		r > 0 && r < o - 1 && (m = u(d[(r - 1) * l + i], e, d[(r + 1) * l + i])), f.push({
			rho: r + m - a,
			theta: (i + p) * c,
			votes: e
		});
		for (let e = Math.max(0, r - 10); e <= Math.min(o - 1, r + 10); e++) for (let t = Math.max(0, i - 10); t <= Math.min(l - 1, i + 10); t++) d[e * l + t] = 0;
	}
	return f;
}
function d(e, t, n) {
	return u(s(o(a(i(r(e, t, n), t, n), t, n)), t, n), t, n, 40);
}
function f(e, t, n) {
	if (e.length === 0) return {
		horizontal: [],
		vertical: []
	};
	let r = Math.max(...e.map((e) => e.votes)) * .15, i = e.filter((e) => e.votes >= r), a = Math.PI / 180 * 30, o = Math.PI / 180 * 30, s = Math.max(3, t * .02), c = Math.max(3, n * .02), l = [], u = [];
	for (let e of i) {
		let r = e.theta, i = Math.sin(r), d = Math.cos(r);
		if (Math.abs(r - Math.PI / 2) < a) {
			let r = (e.rho - t / 2 * d) / i;
			if (r < c || r > n - c) continue;
			l.push(e);
		} else if (r < o || r > Math.PI - o) {
			let r = (e.rho - n / 2 * i) / d;
			if (r < s || r > t - s) continue;
			u.push(e);
		}
	}
	return {
		horizontal: l,
		vertical: u
	};
}
function p(e, t, n) {
	let r = Math.cos(e.theta), i = Math.sin(e.theta), a = e.rho * r, o = e.rho * i, s = -i, c = r, l = Math.hypot(t, n);
	return {
		x1: (a - l * s) / t,
		y1: (o - l * c) / n,
		x2: (a + l * s) / t,
		y2: (o + l * c) / n
	};
}
function m(e) {
	let t = [];
	for (let n = 0; n < e.length; n++) for (let r = n + 1; r < e.length; r++) {
		let i = e[r].x - e[n].x;
		Math.abs(i) < 1e-6 || t.push((e[r].y - e[n].y) / i);
	}
	if (t.length === 0) return null;
	t.sort((e, t) => e - t);
	let n = Math.floor(t.length / 2);
	return t.length % 2 ? t[n] : (t[n - 1] + t[n]) / 2;
}
function h(e, t) {
	let n = [];
	for (let r of e) {
		let e = r.x2 - r.x1, i = r.y2 - r.y1;
		if (t === "x") {
			if (Math.abs(e) < 1e-9) continue;
			n.push({
				x: r.y1 + i * (.5 - r.x1) / e,
				y: i / e
			});
		} else {
			if (Math.abs(i) < 1e-9) continue;
			n.push({
				x: r.x1 + e * (.5 - r.y1) / i,
				y: e / i
			});
		}
	}
	return n.length === 0 ? null : m(n);
}
function g(e, t, n) {
	let r = (e) => Math.max(-100, Math.min(100, e)), i = 0, a = 0, o = null, s = null;
	if (e.length >= 1) {
		let t = 0;
		for (let r of e) {
			let e = (r.x2 - r.x1) * n, i = r.y2 - r.y1;
			e < 0 && (e = -e, i = -i), t += Math.atan2(i, e);
		}
		o = t / e.length * 180 / Math.PI;
	}
	if (t.length >= 1) {
		let e = 0;
		for (let r of t) {
			let t = (r.x2 - r.x1) * n, i = r.y2 - r.y1;
			i > 0 && (t = -t, i = -i), e += Math.atan2(t, -i);
		}
		s = e / t.length * 180 / Math.PI;
	}
	let c = 0;
	if (o !== null && s !== null ? c = (o + s) / 2 : o === null ? s !== null && (c = s) : c = o, t.length >= 2) {
		let e = h(t, "y");
		e !== null && (i = r(e / .6 * 100));
	}
	if (e.length >= 2) {
		let t = h(e, "x");
		t !== null && (a = r(t / n / .6 * 100));
	}
	return {
		straighten: Math.max(-45, Math.min(45, c)),
		perspectiveV: i,
		perspectiveH: a
	};
}
function _(e, t, n, r) {
	let { horizontal: i, vertical: a } = f(e, n, r), o = n / r, s = (e) => [...e].sort((e, t) => t.votes - e.votes).slice(0, 8), c = s(i).map((e) => p(e, n, r)), l = s(a).map((e) => p(e, n, r)), u = (e) => Math.max(-20, Math.min(20, e)), d = (e) => Math.max(-100, Math.min(100, e));
	switch (t) {
		case "level": return {
			straighten: u(g(c, [], o).straighten),
			perspectiveV: 0,
			perspectiveH: 0
		};
		case "vertical": {
			let e = g([], l, o);
			return {
				straighten: u(e.straighten),
				perspectiveV: d(e.perspectiveV),
				perspectiveH: 0
			};
		}
		case "auto": {
			let e = g(c, l, o);
			return {
				straighten: u(e.straighten),
				perspectiveV: d(e.perspectiveV),
				perspectiveH: d(e.perspectiveH)
			};
		}
		case "full": {
			let e = g(c, l, o), t = d(e.perspectiveV), n = d(e.perspectiveH), r = t / 100 * .6, i = n / 100 * .6, a = 1 / (1 - .25 * r * r) / (1 / (1 - .25 * i * i)), s = 100 * Math.log(1 / a) / Math.log(1.5);
			return {
				straighten: u(e.straighten),
				perspectiveV: t,
				perspectiveH: n,
				aspect: d(s)
			};
		}
		default: return {
			straighten: 0,
			perspectiveV: 0,
			perspectiveH: 0
		};
	}
}
function v(e, t) {
	if (e.length === 0) return {
		straighten: 0,
		perspectiveV: 0,
		perspectiveH: 0
	};
	let n = Math.PI / 4, r = [], i = [];
	for (let a of e) {
		let e = (a.x2 - a.x1) * t, o = a.y2 - a.y1, s = Math.abs(Math.atan2(o, e));
		s < n || s > Math.PI - n ? r.push(a) : i.push(a);
	}
	return g(r, i, t);
}
//#endregion
//#region src/state.ts
var y = !1, b = /* @__PURE__ */ new Set(), x = () => y;
function S(e) {
	if (e !== y) {
		y = e;
		for (let e of b) e();
	}
}
var C = (e) => (b.add(e), () => void b.delete(e)), w = () => e.useSyncExternalStore(C, x), T = "safelight.crop.options", E = {
	constrain: !0,
	aspect: -1
};
function D() {
	t.variables.register(T, {
		initial: E,
		description: "Crop & Straighten: whether a crop keeps inside the image, and its aspect lock."
	});
}
var O = () => t.variables.get("safelight.crop.options")?.value ?? E, k = (e) => void t.variables.update(T, (t) => ({
	...t,
	...e
}));
function A() {
	let [n, r] = e.useState(O);
	return e.useEffect(() => t.variables.subscribe(T, (e) => r(e.value)), []), n;
}
function j() {
	let { sourceSize: e } = t.stores.useDevelopStore.getState();
	if (e.width > 0 && e.height > 0) return e.width / e.height;
	let { photos: n, activePhotoId: r } = t.stores.useCatalogStore.getState(), i = n.find((e) => e.id === r);
	return i && i.width > 0 && i.height > 0 ? i.width / i.height : 1;
}
//#endregion
//#region src/apply.ts
function M(e, n) {
	let { constrain: r, aspect: i } = O();
	if (!r) return;
	let a = j(), { params: o, setParam: s } = t.stores.useDevelopStore.getState(), { inverse: c } = t.develop.geometry({
		...o,
		straighten: e,
		transform: n
	}, a);
	s("crop", t.develop.maxCropForTransform(c, i === -1 ? a : i, a));
}
function N(e) {
	let { params: n, setParam: r } = t.stores.useDevelopStore.getState(), i = {
		...n.transform,
		perspectiveV: Math.round(e.perspectiveV),
		perspectiveH: Math.round(e.perspectiveH),
		...e.aspect == null ? {} : { aspect: Math.round(e.aspect) }
	};
	r("straighten", e.straighten), r("transform", i), M(e.straighten, i);
}
function P() {
	let { guidedLines: e } = t.stores.useDevelopStore.getState().params, { straighten: n, perspectiveV: r, perspectiveH: i } = v(e, j());
	N({
		straighten: n,
		perspectiveV: r,
		perspectiveH: i
	});
}
async function F(e) {
	let n = await t.develop.readDevelopedPixels(256);
	return n ? _(d(n.data, n.width, n.height), e, n.width, n.height) : {
		straighten: 0,
		perspectiveV: 0,
		perspectiveH: 0
	};
}
//#endregion
//#region src/defaults.ts
var I = {
	perspectiveV: 0,
	perspectiveH: 0,
	aspect: 0,
	scale: 100,
	offsetX: 0,
	offsetY: 0,
	flipH: !1,
	flipV: !1
}, L = (e) => t.cursors.resolve(e), R = 14, z = "rgba(255,255,255,0.85)", B = "#ffffff", V = (e) => Math.max(0, Math.min(1, e));
function H({ rect: n, toScreen: r, toImage: i, lines: a, onChange: o, onCommit: s }) {
	let c = e.useCallback((e, t) => {
		let n = i(e, t);
		return {
			nx: V(n.x),
			ny: V(n.y)
		};
	}, [i]), l = e.useRef(null), u = e.useRef(null), d = e.useCallback((e) => {
		let n = l.current;
		if (!n) return {
			sx: 0,
			sy: 0
		};
		let r = t.develop.framePoint(n, e.clientX, e.clientY);
		return {
			sx: r.x,
			sy: r.y
		};
	}, []), f = e.useCallback((e, t) => {
		for (let n = 0; n < a.length; n++) {
			let i = a[n], o = r(i.x1, i.y1), s = r(i.x2, i.y2);
			if (Math.hypot(e - o.x, t - o.y) < R) return {
				lineIdx: n,
				endpoint: "p1"
			};
			if (Math.hypot(e - s.x, t - s.y) < R) return {
				lineIdx: n,
				endpoint: "p2"
			};
		}
		return null;
	}, [a, r]), p = e.useCallback((e) => {
		e.preventDefault(), e.stopPropagation(), e.target.setPointerCapture(e.pointerId);
		let n = l.current;
		if (!n) return;
		let { x: r, y: i } = t.develop.framePoint(n, e.clientX, e.clientY), s = f(r, i);
		if (s) {
			let e = a[s.lineIdx];
			u.current = {
				lineIdx: s.lineIdx,
				endpoint: s.endpoint,
				origLine: { ...e }
			};
		} else {
			let e = c(r, i), t = {
				x1: e.nx,
				y1: e.ny,
				x2: e.nx,
				y2: e.ny
			}, n = [...a, t];
			o(n), u.current = {
				lineIdx: n.length - 1,
				endpoint: "p2",
				origLine: t
			};
		}
	}, [
		a,
		c,
		f,
		o
	]), m = e.useCallback((e) => {
		if (!u.current) return;
		e.preventDefault();
		let { lineIdx: t, endpoint: n } = u.current, { sx: r, sy: i } = d(e), s = c(r, i), l = [...a], f = { ...l[t] };
		n === "p1" ? (f.x1 = s.nx, f.y1 = s.ny) : (f.x2 = s.nx, f.y2 = s.ny), l[t] = f, o(l);
	}, [
		a,
		c,
		o,
		d
	]), h = e.useCallback((e) => {
		if (!u.current) return;
		e.target.releasePointerCapture(e.pointerId);
		let { lineIdx: t } = u.current, n = a[t];
		if (n) {
			let e = r(n.x1, n.y1), i = r(n.x2, n.y2);
			Math.hypot(i.x - e.x, i.y - e.y) < 10 && o(a.filter((e, n) => n !== t));
		}
		u.current = null, s();
	}, [
		a,
		r,
		o,
		s
	]), g = e.useCallback((e) => {
		o(a.filter((t, n) => n !== e)), s();
	}, [
		a,
		o,
		s
	]);
	return /* @__PURE__ */ e.createElement("svg", {
		ref: l,
		style: {
			position: "absolute",
			left: 0,
			top: 0,
			width: "100%",
			height: "100%",
			pointerEvents: "all",
			cursor: L("crosshair")
		},
		onPointerDown: p,
		onPointerMove: m,
		onPointerUp: h
	}, a.map((t, n) => {
		let i = r(t.x1, t.y1), a = r(t.x2, t.y2), o = (i.x + a.x) / 2, s = (i.y + a.y) / 2;
		return /* @__PURE__ */ e.createElement("g", { key: n }, /* @__PURE__ */ e.createElement("line", {
			x1: i.x,
			y1: i.y,
			x2: a.x,
			y2: a.y,
			stroke: z,
			strokeWidth: 2,
			strokeLinecap: "round",
			style: { pointerEvents: "none" }
		}), /* @__PURE__ */ e.createElement("circle", {
			cx: i.x,
			cy: i.y,
			r: 6,
			fill: B,
			stroke: "rgba(0,0,0,0.4)",
			strokeWidth: 1.5,
			style: {
				cursor: L("pan"),
				pointerEvents: "all"
			}
		}), /* @__PURE__ */ e.createElement("circle", {
			cx: a.x,
			cy: a.y,
			r: 6,
			fill: B,
			stroke: "rgba(0,0,0,0.4)",
			strokeWidth: 1.5,
			style: {
				cursor: L("pan"),
				pointerEvents: "all"
			}
		}), /* @__PURE__ */ e.createElement("g", {
			style: { cursor: L("pointer") },
			onClick: (e) => {
				e.stopPropagation(), g(n);
			},
			onPointerDown: (e) => e.stopPropagation()
		}, /* @__PURE__ */ e.createElement("circle", {
			cx: o,
			cy: s - 14,
			r: 7,
			fill: "rgba(0,0,0,0.6)",
			stroke: "white",
			strokeWidth: .5
		}), /* @__PURE__ */ e.createElement("text", {
			x: o,
			y: s - 10.5,
			textAnchor: "middle",
			fill: "white",
			fontSize: 10,
			fontWeight: 500,
			style: {
				pointerEvents: "none",
				userSelect: "none"
			}
		}, "×")));
	}), a.length === 0 && /* @__PURE__ */ e.createElement("text", {
		x: n.x + n.w / 2,
		y: n.y + n.h / 2,
		textAnchor: "middle",
		fill: "rgba(255,255,255,0.6)",
		fontSize: 12,
		style: {
			pointerEvents: "none",
			userSelect: "none"
		}
	}, "Click and drag to draw guide lines"));
}
//#endregion
//#region src/GuidedCanvas.tsx
function U({ rect: n }) {
	let r = t.stores.useDevelopStore, i = r((e) => e.params.guidedLines), a = r((e) => e.setParam), o = r((e) => e.commitEdit), s = r((e) => !!e.bypassedPanels["core.transform"]), { toScreen: c, toImage: l } = t.develop.useDevelopOverlay();
	return s || !c || !l ? null : /* @__PURE__ */ e.createElement(H, {
		rect: n,
		toScreen: c,
		toImage: l,
		lines: i,
		onChange: (e) => a("guidedLines", e),
		onCommit: () => {
			P(), o("Guided Upright");
		}
	});
}
var W = {
	overlay: U,
	zoomable: !1,
	onEscape: () => S(!1)
}, G = [
	{
		mode: "off",
		label: "Off",
		title: "Clear the Upright correction"
	},
	{
		mode: "level",
		label: "Level",
		title: "Straighten the horizon"
	},
	{
		mode: "vertical",
		label: "Vert",
		title: "Straighten vertical lines"
	},
	{
		mode: "auto",
		label: "Auto",
		title: "Balance level and vertical lines"
	},
	{
		mode: "full",
		label: "Full",
		title: "Correct both keystones and the stretch"
	},
	{
		mode: "guided",
		label: "Guided",
		title: "Draw lines along edges that should be straight"
	}
], K = [0, 3], q = [
	{
		key: "perspectiveV",
		label: "Vertical"
	},
	{
		key: "perspectiveH",
		label: "Horizontal"
	},
	{
		key: "aspect",
		label: "Aspect"
	}
], J = (e) => Math.round(Math.min(100, Math.max(-100, e)));
function Y(t, n) {
	let [r, i] = e.useState(!0);
	return e.useLayoutEffect(() => {
		let e = t.current?.firstElementChild;
		if (!(e instanceof HTMLElement)) return;
		let n = () => {
			let t = e.firstElementChild, n = e.lastElementChild;
			i(!(t instanceof HTMLElement && n instanceof HTMLElement) || n.offsetTop === t.offsetTop);
		};
		if (n(), typeof ResizeObserver > "u") return;
		let r = new ResizeObserver(n);
		return r.observe(e), () => r.disconnect();
	}, [t, n]), r;
}
function X() {
	let { Panel: n, Slider: r } = t.components, { SegmentedControl: i, Toggle: a, Stack: o } = t.ui, s = t.stores.useDevelopStore, c = s((e) => e.params.transform), l = s((e) => e.params.uprightMode), u = s((e) => e.setParam), d = s((e) => e.commitEdit), f = w(), p = t.develop.useCanvasToolHeld();
	e.useEffect(() => {
		f && !p && S(!1);
	}, [f, p]);
	let { constrain: m } = A(), h = e.useRef(!1), g = (e, t) => {
		let { params: n } = s.getState(), r = {
			...n.transform,
			[e]: J(t)
		};
		u("transform", r), M(n.straighten, r);
	}, _ = async (e) => {
		if (h.current) return;
		if (e === "off") {
			S(!1), u("uprightMode", "off"), N({
				straighten: 0,
				perspectiveV: 0,
				perspectiveH: 0,
				aspect: 0
			}), d("Upright off");
			return;
		}
		if (e === "guided") {
			let e = l === "guided" && f;
			u("uprightMode", "guided"), S(!e), P(), d("Guided Upright");
			return;
		}
		let n = l;
		S(!1), u("uprightMode", e), h.current = !0;
		try {
			N(await F(e)), d(`Upright ${e}`);
		} catch (e) {
			u("uprightMode", n), t.ui.notify({
				message: "Upright couldn't read lines from this photo",
				tone: "error"
			}), console.error("[upright]", e);
		} finally {
			h.current = !1;
		}
	}, v = l === "guided" && f, y = G.map((e) => {
		let t = e.mode === "guided" && v;
		return {
			value: e.mode,
			label: t ? "Done" : e.label,
			title: t ? "Close the guide lines and keep the correction" : e.title
		};
	}), b = (e) => {
		let t = G.find((t) => t.mode === e);
		t && _(t.mode);
	}, x = e.useRef(null), C = Y(x, v ? "done" : "guided");
	return /* @__PURE__ */ e.createElement(n, {
		title: "Transform",
		defaultOpen: !1
	}, /* @__PURE__ */ e.createElement(o, { gap: 8 }, /* @__PURE__ */ e.createElement("div", null, /* @__PURE__ */ e.createElement("div", {
		ref: x,
		"aria-hidden": "true",
		inert: !0,
		style: {
			height: 0,
			overflow: "hidden"
		}
	}, /* @__PURE__ */ e.createElement(i, {
		size: "sm",
		value: l,
		onChange: b,
		options: y
	})), C ? /* @__PURE__ */ e.createElement(i, {
		size: "sm",
		value: l,
		onChange: b,
		options: y
	}) : /* @__PURE__ */ e.createElement(o, { gap: 2 }, K.map((t) => /* @__PURE__ */ e.createElement(i, {
		key: t,
		size: "sm",
		value: l,
		onChange: b,
		options: y.slice(t, t + 3)
	})))), /* @__PURE__ */ e.createElement(o, { gap: 2 }, q.map((t) => /* @__PURE__ */ e.createElement(r, {
		key: t.key,
		label: t.label,
		value: Math.round(c[t.key]),
		min: -100,
		max: 100,
		step: 1,
		onChange: (e) => g(t.key, e),
		onCommit: () => void d("Transform")
	}))), /* @__PURE__ */ e.createElement(a, {
		label: "Constrain to image",
		checked: m,
		onChange: (e) => {
			if (k({ constrain: e }), e) {
				let { params: e } = s.getState();
				M(e.straighten, e.transform), d("Constrain to image");
			}
		}
	})));
}
//#endregion
//#region src/index.tsx
var Z = "core.transform", Q = [];
function $(e) {
	n(e), S(!1), D(), e.registerPanel({
		id: Z,
		title: "Transform",
		component: X,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 2,
			width: 280,
			height: 320
		},
		modules: ["develop"],
		onReset: () => {
			S(!1), M(0, I), e.stores.useDevelopStore.getState().resetParams([
				"transform",
				"straighten",
				"uprightMode",
				"guidedLines"
			], "Reset Transform");
		}
	});
	for (let e of Q) e();
	Q = [C(() => e.develop.setCanvasTool(x() ? W : null)), e.stores.useDevelopStore.subscribe((e) => {
		x() && e.params.uprightMode !== "guided" && S(!1);
	})];
	let t = (t, n) => () => {
		let { params: r, setParam: i, commitEdit: a } = e.stores.useDevelopStore.getState();
		i("transform", {
			...r.transform,
			[t]: !r.transform[t]
		}), a(n);
	};
	e.registerKeybinding({
		id: "photo.flipH",
		label: "Flip horizontal",
		category: "Develop",
		defaultCombo: "",
		handler: t("flipH", "Flip horizontal")
	}), e.registerKeybinding({
		id: "photo.flipV",
		label: "Flip vertical",
		category: "Develop",
		defaultCombo: "",
		handler: t("flipV", "Flip vertical")
	});
}
function ee() {
	for (let e of Q) e();
	Q = [], S(!1);
}
//#endregion
export { Z as PANEL_ID, $ as activate, ee as deactivate };

//# sourceMappingURL=index.js.map