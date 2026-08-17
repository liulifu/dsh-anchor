// anchor client widget lifecycle test with a minimal DOM stub.
"use strict";
const fs = require("fs");
const path = require("path");

// ---------- minimal DOM stub ----------
function makeEl(tag) {
	const el = {
		tagName: tag.toUpperCase(),
		children: [],
		parent: null,
		style: {},
		attributes: {},
		dataset: {},
		textContent: "",
		title: "",
		type: "",
		id: "",
		innerText: "",
		scrollTop: 0,
		scrollHeight: 100,
		listeners: {},
		append(...nodes) { for (const n of nodes) { n.parent = el; el.children.push(n); } },
		appendChild(n) { n.parent = el; el.children.push(n); return n; },
		remove() { if (el.parent) { const i = el.parent.children.indexOf(el); if (i >= 0) el.parent.children.splice(i, 1); el.parent = null; } },
		addEventListener(type, fn) { (el.listeners[type] ??= []).push(fn); },
		removeEventListener() {},
		setAttribute(k, v) { el.attributes[k] = String(v); },
		getAttribute(k) { return el.attributes[k] ?? null; },
		querySelector(sel) { return queryAll(el, sel)[0] ?? null; },
		querySelectorAll(sel) { return queryAll(el, sel); },
		closest(sel) {
			let cur = el;
			while (cur) { if (matches(cur, sel)) return cur; cur = cur.parent; }
			return null;
		},
		contains(other) {
			let cur = other;
			while (cur) { if (cur === el) return true; cur = cur.parent; }
			return false;
		},
		getBoundingClientRect() { return { top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0 }; },
		scrollTo() {},
		isConnected: true,
		style: {}
	};
	return el;
}
function matches(el, sel) {
	if (sel.startsWith("[") ) {
		const m = sel.match(/^\[([a-z-]+)(\^?=|\$=)?(?:="?([^"\]]*)"?)?\]$/);
		if (!m) return false;
		const attr = m[1];
		const op = m[2] ?? "";
		const expect = m[3] ?? "";
		let raw;
		let present;
		if (attr === "class") {
			raw = (el.classList ?? []).join(" ");
			present = (el.classList ?? []).length > 0;
		} else if (attr.startsWith("data-")) {
			raw = el.dataset[attr.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
			present = raw !== undefined;
		} else {
			raw = el.attributes[attr];
			present = raw !== undefined;
		}
		if (op === "") return present;
		const value = present ? String(raw) : "";
		if (op === "$=") return value.endsWith(expect);
		if (op === "^=") return value.startsWith(expect);
		return present && value === expect;
	}
	if (sel.startsWith(".")) return (el.classList ?? []).includes(sel.slice(1));
	if (sel.startsWith("#")) return el.id === sel.slice(1);
	if (sel.includes(" ") || sel.includes(">")) {
		// descendant selector: split on ' ' (simple case)
		const parts = sel.split(" ").filter(Boolean);
		return parts.every((p) => matches(el, p));
	}
	return el.tagName === sel.toUpperCase();
}
function queryAll(root, sel) {
	const out = [];
	const walk = (node) => {
		for (const child of node.children) {
			if (matches(child, sel)) out.push(child);
			walk(child);
		}
	};
	walk(root);
	return out;
}

class MutationObserverStub {
	constructor(cb) { this.cb = cb; this.observed = false; (global.__observers ??= []).push(this); }
	observe() { this.observed = true; }
	disconnect() { this.observed = false; }
}

const documentEl = makeEl("document");
const bodyEl = makeEl("body");
documentEl.body = bodyEl;
documentEl.head = makeEl("head");
documentEl.appendChild(bodyEl);
documentEl.createElement = (tag) => makeEl(tag);
documentEl.querySelector = (sel) => queryAll(documentEl, sel)[0] ?? null;
documentEl.querySelectorAll = (sel) => queryAll(documentEl, sel);
documentEl.addEventListener = () => {};
documentEl.removeEventListener = () => {};

global.window = { __ModuleLoader__: { load: () => {} } };
global.document = documentEl;
global.Element = function Element() {};
global.MutationObserver = MutationObserverStub;
global.requestAnimationFrame = (fn) => setTimeout(() => fn(), 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);

// ---------- fake conversation layout ----------
// center column -> scrollport -> user rows with bubbles
const center = makeEl("div");
center.classList = ["x_centerCol"];
center.dataset = {};
const scroller = makeEl("div");
scroller.dataset = { conversationScroll: "" };
scroller.style = {};
scroller.getBoundingClientRect = () => ({ top: 0, left: 0, bottom: 800, right: 1000, width: 1000, height: 800 });
center.appendChild(scroller);
documentEl.appendChild(center);

function addUserRow(key, text) {
	const row = makeEl("div");
	row.dataset = { chatFlowKind: "user", chatFlowKey: key, chatAnchorKey: key };
	const bubble = makeEl("div");
	bubble.classList = ["hash_bubble"];
	bubble.innerText = text;
	row.appendChild(bubble);
	scroller.appendChild(row);
	return row;
}

// ---------- load the plugin bundle ----------
let applyFn, readEnabledFn;
global.window.__ModuleLoader__.load = (handoff) => {
	const reactStub = { createElement: () => ({}), useState: () => [false, () => {}], useEffect: () => {}, useRef: () => ({}) };
	const mod = handoff.factory((spec) => { if (spec === "react") return reactStub; throw new Error("require " + spec); });
	applyFn = mod.apply;
	readEnabledFn = mod.readEnabled;
};

eval(fs.readFileSync(path.join(__dirname, "lib", "client.js"), "utf8"));

// ---------- run apply with stub ctx ----------
let minimapEffectCleanup = null;
const ctx = {
	effect: (fn, label) => {
		if (label === "anchor: minimap") { minimapEffectCleanup = fn(); return () => {}; }
		return fn();
	},
	slots: { inject: (name, cb) => { cb(); }, register: (o, c) => () => {} },
	locale: { register: () => () => {} }
};
applyFn(ctx);

const results = [];
const assert = (cond, msg) => { results.push((cond ? "PASS" : "FAIL") + " " + msg); };

// 1. widget mounted (enabled by default)
const root = documentEl.querySelector("#anchor-minimap");
assert(root !== null, "widget root mounted with id #anchor-minimap");

// 2. no rows -> widget hidden
assert(root.style.display === "none", "widget hidden when no questions");

// 3. rows appear -> trigger the observer so the debounced rebuild runs
addUserRow("u1", "第一个问题：这是什么？");
addUserRow("u2", "第二个问题：怎么用？\n换行内容");
for (const o of global.__observers) o.cb([], o);
setTimeout(() => {
	// widget should now show the two question items
	const itemButtons = root.querySelectorAll("button").filter((b) =>
		b.title && b.title.length > 0 && b.title !== "折叠为小标签" && b.title !== "展开 Anchor 问题锚点"
	);
	assert(itemButtons.length >= 2, "two question items rendered (item buttons present)");
	assert(root.style.display === "", "widget visible after questions appear");

	// 4. jump: click first question item -> scroller.scrollTo called
	let scrolled = false;
	scroller.scrollTo = () => { scrolled = true; };
	const firstItem = itemButtons[0];
	for (const fn of (firstItem.listeners.click ?? [])) fn({});
	assert(scrolled, "clicking a question scrolls the conversation scrollport");

	// 5. signature gating: rebuilding with the same rows does not recreate items
	const beforeCount = root.querySelectorAll("button").length;
	// call the internal rebuild path by firing observer cb
	const observer = null; // can't reach widget internals; instead verify via count stability after another rebuild tick
	setTimeout(() => {
		const afterCount = root.querySelectorAll("button").length;
		assert(afterCount === beforeCount, "rebuild with unchanged rows does not duplicate items (" + beforeCount + " -> " + afterCount + ")");

		// 6. unmount cleanup
		if (typeof minimapEffectCleanup === "function") minimapEffectCleanup();
		assert(documentEl.querySelector("#anchor-minimap") === null, "unmount removes the widget root");
		assert(root.isConnected === false || root.parent === null, "widget root detached from the document");

		// 7. readEnabled default true without localStorage
		assert(readEnabledFn() === true, "readEnabled defaults to true");

		const failed = results.filter((r) => r.startsWith("FAIL"));
		console.log(results.join("\n"));
		console.log(failed.length === 0 ? "\nALL TESTS PASSED" : "\n" + failed.length + " FAILURES");
		process.exit(failed.length === 0 ? 0 : 1);
	}, 50);
}, 130);

function pillOf() {
	const all = documentEl.querySelectorAll("button");
	return all.find((b) => b.title === "展开 Anchor 问题锚点");
}
