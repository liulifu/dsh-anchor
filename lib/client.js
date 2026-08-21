window.__ModuleLoader__.load({
	id: "anchor",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");

		//#region config
		/** localStorage key holding the Anchor enable flag ("1" = on, default on). */
		const CONFIG_KEY = "anchor:enabled";
		/** Read the enable flag; any failure falls back to enabled. */
		function readEnabled() {
			try {
				return localStorage.getItem(CONFIG_KEY) !== "0";
			} catch (error) {
				return true;
			}
		}
		/** Persist the enable flag. */
		function writeEnabled(value) {
			try {
				localStorage.setItem(CONFIG_KEY, value ? "1" : "0");
			} catch (error) {
				/* storage unavailable — keep the in-page state only */
			}
		}
		//#endregion

		//#region dom selectors
		/**
		* The conversation chat rows carry stable data-* attributes (see
		* ChatNodeSeat in ui-conversation): every rendered node row has
		* `data-chat-flow-kind` naming the node kind, and user messages are kind
		* "user". The layout classes are CSS-Module hashes, so surface classes are
		* matched by their stable LOCAL-name suffix (`_centerCol`, `_bubble`) like
		* dsh-bg does — the hash prefix changes between builds, the suffix does not.
		*/
		const ROW_SEL = '[data-chat-flow-kind="user"]';
		const SCROLL_SEL = "[data-conversation-scroll]";
		const CENTER_COL_SEL = '[class$="_centerCol"]';
		const BUBBLE_SEL = '[class$="_bubble"]';
		//#endregion

		//#region widget styles
		const WIDGET_STYLE = {
			position: "fixed",
			right: "10px",
			top: "50%",
			transform: "translateY(-50%)",
			width: "228px",
			maxHeight: "min(72vh, 560px)",
			display: "flex",
			flexDirection: "column",
			background: "var(--dsw-alias-bg-layer-2)",
			border: "1px solid var(--dsw-alias-border-l2)",
			borderRadius: "12px",
			boxShadow: "var(--dsw-shadow-lv2)",
			zIndex: "2147483000",
			opacity: "0.88",
			transition: "opacity .16s ease",
			overflow: "hidden"
		};
		const HEADER_STYLE = {
			display: "flex",
			alignItems: "center",
			justifyContent: "space-between",
			gap: "8px",
			padding: "8px 10px",
			borderBottom: "1px solid var(--dsw-alias-border-l2)",
			flex: "none",
			userSelect: "none"
		};
		const HEADER_TITLE_STYLE = {
			display: "flex",
			alignItems: "center",
			gap: "6px",
			minWidth: "0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: "12px",
			lineHeight: "16px",
			fontWeight: 600,
			whiteSpace: "nowrap"
		};
		const HEADER_COUNT_STYLE = {
			flex: "none",
			minWidth: "18px",
			height: "16px",
			borderRadius: "999px",
			background: "var(--dsw-alias-bg-module-platform)",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: "10px",
			lineHeight: "16px",
			textAlign: "center",
			padding: "0 5px",
			fontVariantNumeric: "tabular-nums"
		};
		const GHOST_BTN_STYLE = {
			flex: "none",
			width: "18px",
			height: "18px",
			border: "none",
			background: "transparent",
			color: "var(--dsw-alias-label-tertiary)",
			cursor: "pointer",
			borderRadius: "6px",
			fontSize: "12px",
			lineHeight: "1",
			padding: "0",
			display: "grid",
			placeItems: "center"
		};
		const LIST_STYLE = {
			flex: "auto",
			minHeight: "0",
			overflowY: "auto",
			overscrollBehavior: "contain",
			padding: "8px",
			display: "flex",
			flexDirection: "column",
			gap: "3px",
			scrollbarWidth: "thin",
			scrollbarColor: "var(--dsw-alias-scrollbar-bg-l2) transparent"
		};
		const ITEM_STYLE = {
			display: "flex",
			alignItems: "flex-start",
			gap: "7px",
			width: "100%",
			boxSizing: "border-box",
			padding: "6px 8px",
			border: "none",
			borderRadius: "8px",
			background: "transparent",
			color: "var(--dsw-alias-label-primary)",
			textAlign: "left",
			cursor: "pointer",
			fontFamily: "inherit",
			fontSize: "12px",
			lineHeight: "17px"
		};
		const ITEM_NUM_STYLE = {
			flex: "none",
			minWidth: "15px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: "10px",
			lineHeight: "17px",
			fontVariantNumeric: "tabular-nums",
			textAlign: "right"
		};
		const ITEM_TEXT_STYLE = {
			flex: "1",
			minWidth: "0",
			display: "-webkit-box",
			WebkitBoxOrient: "vertical",
			WebkitLineClamp: "2",
			overflow: "hidden",
			wordBreak: "break-word"
		};
		const EMPTY_STYLE = {
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: "12px",
			lineHeight: "17px",
			textAlign: "center",
			padding: "14px 8px"
		};
		const PILL_STYLE = {
			position: "fixed",
			right: "10px",
			top: "50%",
			transform: "translateY(-50%)",
			zIndex: "2147483000",
			width: "34px",
			height: "88px",
			display: "none",
			alignItems: "center",
			justifyContent: "center",
			background: "var(--dsw-alias-bg-layer-2)",
			border: "1px solid var(--dsw-alias-border-l2)",
			borderRadius: "17px",
			boxShadow: "var(--dsw-shadow-lv2)",
			color: "var(--dsw-alias-label-secondary)",
			cursor: "pointer",
			fontFamily: "inherit",
			fontSize: "11px",
			fontWeight: 600,
			letterSpacing: "1px",
			writingMode: "vertical-rl",
			padding: "0",
			opacity: "0.88",
			transition: "opacity .16s ease"
		};
		//#endregion

		//#region minimap widget
		/** Live widget handle; null while unmounted. */
		let widget = null;
		/** Debounce timers for rebuild and active tracking. */
		let rebuildTimer = null;
		let activeRaf = null;

		/** The center column's conversation scrollport (the main session chat). */
		function centerScroller() {
			const center = document.querySelector(CENTER_COL_SEL) ?? document;
			return center.querySelector(SCROLL_SEL);
		}
		/** All rendered user-question rows of the active session, in DOM order. */
		function collectUserRows() {
			const scroller = centerScroller();
			if (scroller === null) return [];
			return [...scroller.querySelectorAll(ROW_SEL)];
		}
		/** Stable identity of one row (the chat node key). */
		function rowKey(row) {
			return row.getAttribute("data-chat-flow-key") ?? row.getAttribute("data-chat-anchor-key") ?? "";
		}
		/** The question text of a user row (the bubble text; images-only rows stay empty). */
		function rowText(row) {
			const bubble = row.querySelector(BUBBLE_SEL);
			const source = bubble ?? row;
			const text = source.innerText ?? "";
			return text.replace(/\s+/g, " ").trim();
		}
		/** Highlight a just-jumped-to row briefly so the user sees where they landed. */
		function flashRow(row) {
			const previous = row.style.outline;
			row.style.outline = "2px solid var(--dsw-alias-brand-primary)";
			row.style.outlineOffset = "-2px";
			row.style.borderRadius = "10px";
			setTimeout(() => {
				row.style.outline = previous;
			}, 1400);
		}
		/** Scroll the conversation so `row` sits near the top of the scrollport. */
		function jumpTo(row) {
			const scroller = row.closest(SCROLL_SEL);
			if (scroller !== null) {
				const top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 12;
				scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
			} else {
				row.scrollIntoView({ behavior: "smooth", block: "start" });
			}
			flashRow(row);
		}
		/** Mark the question item whose row is currently at the top of the viewport. */
		function updateActive() {
			if (widget === null) return;
			const scroller = centerScroller();
			if (scroller === null) return;
			const viewportTop = scroller.getBoundingClientRect().top;
			let currentKey = null;
			for (const row of collectUserRows()) {
				const rect = row.getBoundingClientRect();
				if (rect.top <= viewportTop + 8) currentKey = rowKey(row);
				else break;
			}
			for (const [key, item] of widget.items) {
				const active = key === currentKey;
				item.el.setAttribute("data-anchor-active", active ? "1" : "0");
				item.el.style.background = active ? "var(--dsw-alias-interactive-bg-hover-accent)" : "";
				item.el.style.boxShadow = active ? "inset 2px 0 0 var(--dsw-alias-brand-primary)" : "";
			}
		}
		/** rAF-throttled active tracking (scroll listener calls this). */
		function scheduleActive() {
			if (widget === null || activeRaf !== null) return;
			activeRaf = requestAnimationFrame(() => {
				activeRaf = null;
				updateActive();
			});
		}
		/** Rebuild the question list from the current DOM (idempotent, signature-gated). */
		function rebuild() {
			if (widget === null) return;
			const rows = collectUserRows();
			const signature = rows.map(rowKey).join("|");
			if (signature === widget.signature) return;
			widget.signature = signature;
			for (const [, item] of widget.items) item.el.remove();
			widget.items.clear();
			rows.forEach((row, index) => {
				const text = rowText(row) || "(图片消息)";
				const el = document.createElement("button");
				el.type = "button";
				Object.assign(el.style, ITEM_STYLE);
				el.title = text;
				const num = document.createElement("span");
				num.textContent = String(index + 1);
				Object.assign(num.style, ITEM_NUM_STYLE);
				const label = document.createElement("span");
				label.textContent = text;
				Object.assign(label.style, ITEM_TEXT_STYLE);
				el.append(num, label);
				el.addEventListener("click", () => jumpTo(row));
				el.addEventListener("mouseenter", () => {
					el.style.background = "var(--dsw-alias-interactive-bg-hover)";
				});
				el.addEventListener("mouseleave", () => {
					const active = el.getAttribute("data-anchor-active") === "1";
					el.style.background = active ? "var(--dsw-alias-interactive-bg-hover-accent)" : "";
				});
				widget.list.appendChild(el);
				widget.items.set(rowKey(row), { el, row });
			});
			const empty = rows.length === 0;
			widget.empty.style.display = empty ? "" : "none";
			widget.count.textContent = empty ? "" : String(rows.length);
			widget.root.style.display = empty ? "none" : "";
			updateActive();
		}
		/** Debounced rebuild (mutation observer callback). */
		function scheduleRebuild() {
			if (widget === null || rebuildTimer !== null) return;
			rebuildTimer = setTimeout(() => {
				rebuildTimer = null;
				rebuild();
			}, 120);
		}
		/** Scroll handler attached in the capture phase (scroll does not bubble). */
		function onScrollCapture(event) {
			if (widget === null) return;
			const target = event.target;
			if (target instanceof Element) {
				const scroller = centerScroller();
				if (scroller === null || (target !== scroller && !scroller.contains(target))) return;
			}
			scheduleActive();
		}
		/** Collapse the widget to a slim vertical pill. */
		function collapseWidget() {
			if (widget === null || widget.collapsed) return;
			widget.collapsed = true;
			widget.root.style.display = "none";
			widget.pill.style.display = "flex";
		}
		/** Expand the pill back into the full widget. */
		function expandWidget() {
			if (widget === null || !widget.collapsed) return;
			widget.collapsed = false;
			widget.pill.style.display = "none";
			if (widget.signature !== "") widget.root.style.display = "";
		}
		/** Create and mount the floating minimap (idempotent). */
		function mountWidget() {
			if (widget !== null) return;
			const root = document.createElement("div");
			root.id = "anchor-minimap";
			Object.assign(root.style, WIDGET_STYLE);
			root.addEventListener("mouseenter", () => {
				root.style.opacity = "1";
			});
			root.addEventListener("mouseleave", () => {
				root.style.opacity = "0.88";
			});
			const header = document.createElement("div");
			Object.assign(header.style, HEADER_STYLE);
			const title = document.createElement("span");
			Object.assign(title.style, HEADER_TITLE_STYLE);
			title.textContent = "Anchor";
			const count = document.createElement("span");
			Object.assign(count.style, HEADER_COUNT_STYLE);
			const collapse = document.createElement("button");
			collapse.type = "button";
			Object.assign(collapse.style, GHOST_BTN_STYLE);
			collapse.textContent = "—";
			collapse.title = "折叠为小标签";
			collapse.addEventListener("click", collapseWidget);
			header.append(title, count, collapse);
			const list = document.createElement("div");
			Object.assign(list.style, LIST_STYLE);
			const empty = document.createElement("div");
			Object.assign(empty.style, EMPTY_STYLE);
			empty.textContent = "当前会话还没有提问";
			list.appendChild(empty);
			const pill = document.createElement("button");
			pill.type = "button";
			Object.assign(pill.style, PILL_STYLE);
			pill.textContent = "Anchor";
			pill.title = "展开 Anchor 问题锚点";
			pill.addEventListener("click", expandWidget);
			pill.addEventListener("mouseenter", () => {
				pill.style.opacity = "1";
			});
			pill.addEventListener("mouseleave", () => {
				pill.style.opacity = "0.88";
			});
			root.append(header, list);
			document.body.appendChild(root);
			document.body.appendChild(pill);
			widget = {
				root,
				list,
				empty,
				count,
				pill,
				items: new Map(),
				signature: null,
				collapsed: false,
				observer: new MutationObserver(scheduleRebuild)
			};
			widget.observer.observe(document.body, { childList: true, subtree: true });
			document.addEventListener("scroll", onScrollCapture, { capture: true, passive: true });
			rebuild();
		}
		/** Remove the floating minimap and all its observers/listeners. */
		function unmountWidget() {
			if (widget === null) return;
			if (rebuildTimer !== null) {
				clearTimeout(rebuildTimer);
				rebuildTimer = null;
			}
			if (activeRaf !== null) {
				cancelAnimationFrame(activeRaf);
				activeRaf = null;
			}
			widget.observer.disconnect();
			document.removeEventListener("scroll", onScrollCapture, { capture: true });
			widget.root.remove();
			widget.pill.remove();
			widget = null;
		}
		/** Apply the persisted enable flag: mount or unmount the widget. */
		function applyEnabled() {
			if (readEnabled()) mountWidget();
			else unmountWidget();
		}
		//#endregion

		//#region settings card
		/** Dictionary namespace owned by this plugin. */
		const NS = "anchor";
		/** Simplified Chinese dictionary (source of truth for the key set). */
		const zh = {
			"card.title": "Anchor",
			"card.description": "会话问题锚点：在屏幕右侧悬浮显示当前会话中你的提问，点击可跳转到对应位置。",
			"switch.title": "开关",
			"switch.enable": "启用 Anchor 问题锚点",
			"switch.hint": "开启后，从左侧选中会话时，屏幕右侧会悬浮显示该会话的用户提问列表。"
		};
		/** English dictionary, complete against the zh key set. */
		const en = {
			"card.title": "Anchor",
			"card.description": "Session question anchor: a floating strip on the right edge listing the current session's user questions; click one to jump to it.",
			"switch.title": "Switch",
			"switch.enable": "Enable the Anchor question strip",
			"switch.hint": "When enabled, selecting a session from the sidebar shows a floating strip of that session's user questions on the right edge."
		};
		const cardStyle = {
			border: "1px solid var(--dsw-alias-border-l2)",
			background: "var(--dsw-alias-bg-layer-3)",
			borderRadius: "12px",
			listStyle: "none",
			overflow: "hidden"
		};
		const cardHeadStyle = {
			padding: "14px 16px 10px"
		};
		const cardTitleStyle = {
			color: "var(--dsw-alias-label-primary)",
			fontSize: "15px",
			fontWeight: 600,
			lineHeight: "1.4"
		};
		const cardDescStyle = {
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: "13px",
			lineHeight: "1.5",
			marginTop: "4px"
		};
		const switchSectionStyle = {
			borderTop: "1px solid var(--dsw-alias-border-l2)",
			margin: "0 16px",
			padding: "10px 0 14px",
			display: "flex",
			flexDirection: "column",
			gap: "8px"
		};
		const switchTitleStyle = {
			color: "var(--dsw-alias-label-primary)",
			fontSize: "13px",
			fontWeight: 500,
			lineHeight: "20px"
		};
		const switchRowStyle = {
			display: "flex",
			alignItems: "center",
			gap: "8px",
			cursor: "pointer",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: "13px",
			lineHeight: "20px",
			userSelect: "none"
		};
		const hintStyle = {
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: "12px",
			lineHeight: "17px"
		};
		/**
		* The Anchor settings card, registered into the Plugins page's "Plugin
		* configuration" tab. It hosts the "开关" (Switch) section: the display /
		* load switch for the minimap, persisted to localStorage and applied
		* immediately (the plugin's client half is hot-loaded, so the switch is a
		* real load switch — toggling mounts or unmounts the widget on the spot).
		* @param props - standard slot props (`t` bound to the anchor namespace).
		* @returns the card element.
		*/
		function AnchorCard(props) {
			const t = props.t;
			const [enabled, setEnabledState] = react.useState(() => readEnabled());
			const toggle = () => {
				const next = !enabled;
				setEnabledState(next);
				writeEnabled(next);
				applyEnabled();
			};
			return react.createElement("div", { style: cardStyle },
				react.createElement("div", { style: cardHeadStyle },
					react.createElement("div", { style: cardTitleStyle }, t("card.title")),
					react.createElement("div", { style: cardDescStyle }, t("card.description"))
				),
				react.createElement("div", { style: switchSectionStyle },
					react.createElement("div", { style: switchTitleStyle }, t("switch.title")),
					react.createElement("label", { style: switchRowStyle },
						react.createElement("input", {
							type: "checkbox",
							checked: enabled,
							onChange: toggle,
							style: { accentColor: "var(--dsw-alias-brand-primary)" }
						}),
						react.createElement("span", null, t("switch.enable"))
					),
					react.createElement("div", { style: hintStyle }, t("switch.hint"))
				)
			);
		}
		//#endregion

		//#region plugin
		/** Services required by the plugin. */
		const inject = ["slots", "locale"];
		/**
		* Client plugin body: register the anchor dictionaries and the settings
		* card into the Plugins page's "Plugin configuration" tab, then mount the
		* floating minimap when enabled (effect cleanup unmounts it on unload).
		* @param ctx - client root context.
		*/
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "anchor: dictionaries");
			ctx.slots.inject("settings.plugin.item", () => ctx.slots.register({
				name: "settings.plugin.item",
				key: "anchor",
				order: 30,
				locale: NS
			}, AnchorCard));
			ctx.effect(() => {
				if (!readEnabled()) return;
				mountWidget();
				return () => unmountWidget();
			}, "anchor: minimap");
		}
		//#endregion

		exports.inject = inject;
		exports.apply = apply;
		exports.readEnabled = readEnabled;
		return module.exports;
	}
});
