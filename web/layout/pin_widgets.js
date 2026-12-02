/**
 * 钉控件高度：非文本固定；多行文本 / grow 控件可随节点变高（均分多余高度）。
 * 注意：Comfy 单行 STRING 也常是 <textarea>，不能仅凭 DOM 判定可长高。
 */

import { SECTION_WIDGET_PREFIX } from "../core/constants.js";
import {
    GROW_MIN_H,
    ROW_H,
    SECTION_HEADER_HEIGHT,
    TEXT_MIN_H,
} from "./metrics.js";
import {
    isReplacedSourceWidget,
    isShellWidget,
} from "../ui/shell_row.js";

/**
 * @param {object|null|undefined} node
 * @returns {{ names: Set<string>, minHeight: number }}
 */
export function readGrowSpec(node) {
    const grow = node?.__oskConfig?.grow;
    const names = new Set(
        Array.isArray(grow?.widgets) ? grow.widgets.map(String) : []
    );
    const configured = Number(grow?.minHeight);
    const minHeight =
        Number.isFinite(configured) && configured > 0
            ? Math.max(40, Math.floor(configured))
            : GROW_MIN_H;
    return { names, minHeight };
}

/**
 * @param {object|null|undefined} widget
 * @returns {boolean}
 */
export function isVisibleWidget(widget) {
    if (!widget) return false;
    if (widget.hidden || widget.type === "oskHidden" || widget.options?.hidden) {
        return false;
    }
    // 已被整行壳替换的原控件：占位高度为 0，不参与布局
    if (isReplacedSourceWidget(widget)) return false;
    return true;
}

/**
 * 可见且声明为多行的文本框（才允许吃节点多余高度）。
 * @param {object|null|undefined} widget
 * @returns {boolean}
 */
export function isMultilineWidget(widget) {
    if (!isVisibleWidget(widget)) return false;
    const type = String(widget.type || "").toLowerCase();
    if (type === "customtext") return true;
    if (type === "osk_shell" && widget.options?.multiline === true) return true;
    if (isShellWidget(widget) && widget.options?.multiline === true) return true;
    if (widget.options?.multiline === true) return true;
    return false;
}

/**
 * 可见且在 grow.widgets 声明中的控件。
 * @param {object|null|undefined} node
 * @param {object|null|undefined} widget
 */
export function isGrowWidget(node, widget) {
    if (!isVisibleWidget(widget)) return false;
    const { names } = readGrowSpec(node);
    if (!names.size) return false;
    return names.has(String(widget.name || ""));
}

/**
 * 可吃多余高度的控件（多行文本 ∪ grow）。
 * @param {object|null|undefined} node
 * @param {object|null|undefined} widget
 */
export function isGrowableWidget(node, widget) {
    return isMultilineWidget(widget) || isGrowWidget(node, widget);
}

/**
 * 节点上是否存在可增长控件。
 * @param {object|null|undefined} node
 */
export function nodeHasGrowableWidgets(node) {
    return (node?.widgets || []).some((w) => isGrowableWidget(node, w));
}

/**
 * @param {object} widget
 * @returns {number}
 */
export function fixedWidgetHeight(widget) {
    if (String(widget?.name || "").startsWith(SECTION_WIDGET_PREFIX)) {
        return SECTION_HEADER_HEIGHT;
    }
    return ROW_H;
}

/**
 * @param {object|null|undefined} node
 * @param {object} widget
 */
export function growableMinHeight(node, widget) {
    if (isGrowWidget(node, widget)) {
        return readGrowSpec(node).minHeight;
    }
    if (isMultilineWidget(widget)) return TEXT_MIN_H;
    return fixedWidgetHeight(widget);
}

/**
 * @param {HTMLElement|null|undefined} el
 * @param {number} height
 * @param {{ grow?: boolean, minHeight?: number, containImages?: boolean }} [opt]
 */
function styleHeight(el, height, opt = {}) {
    if (!el?.style) return;
    const minH = Math.max(1, Number(opt.minHeight) || TEXT_MIN_H);
    el.style.boxSizing = "border-box";
    // grow 必须 !important：CSS 曾用 height:auto !important 盖掉内联钉高，导致预览区上空一大截
    if (opt.grow) {
        el.classList?.add?.("osk-grow-host");
        el.style.setProperty("height", `${height}px`, "important");
        el.style.setProperty("min-height", `${minH}px`, "important");
        el.style.setProperty("max-height", "none", "important");
        el.style.setProperty("flex", "1 1 auto", "important");
        el.style.setProperty("flex-grow", "1", "important");
        el.style.setProperty("align-self", "stretch", "important");
        el.style.setProperty("display", "flex", "important");
        el.style.setProperty("flex-direction", "column", "important");
        el.style.setProperty("align-items", "center", "important");
        el.style.setProperty("justify-content", "center", "important");
        el.style.setProperty("overflow", "hidden", "important");
    } else {
        el.classList?.remove?.("osk-grow-host");
        el.style.height = `${height}px`;
        el.style.minHeight = `${height}px`;
        el.style.maxHeight = `${height}px`;
        el.style.flex = "0 0 auto";
        el.style.flexGrow = "0";
        el.style.alignSelf = "flex-start";
        el.style.overflowY = "hidden";
        el.style.overflowX = "hidden";
    }
    el.style.flexShrink = opt.grow ? "1" : "0";
    el.style.resize = "none";
}

/**
 * grow 预览区内图片按 contain 缩放。
 * @param {HTMLElement|null|undefined} root
 */
function styleContainImages(root) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    try {
        for (const img of root.querySelectorAll("img, canvas, video")) {
            if (!img?.style) continue;
            img.classList?.add?.("osk-grow-media");
            img.style.setProperty("max-width", "100%", "important");
            img.style.setProperty("max-height", "100%", "important");
            img.style.setProperty("width", "auto", "important");
            img.style.setProperty("height", "auto", "important");
            img.style.setProperty("object-fit", "contain", "important");
            img.style.setProperty("object-position", "center", "important");
            img.style.setProperty("display", "block", "important");
            img.style.setProperty("margin", "0 auto", "important");
            img.style.setProperty("flex", "0 1 auto", "important");
        }
    } catch (_) {
        /* ignore */
    }
}

/**
 * @param {object} widget
 * @param {number} height
 * @param {{ grow?: boolean, minHeight?: number, containImages?: boolean }} [opt]
 */
function pinDomHeight(widget, height, opt = {}) {
    const roots = [widget.element, widget.inputEl].filter(Boolean);
    for (const root of roots) {
        styleHeight(root, height, opt);
        try {
            const hosts = [];
            const domHost = root.classList?.contains?.("dom-widget")
                ? root
                : root.closest?.(".dom-widget");
            if (domHost) hosts.push(domHost);
            const lgHost = root.closest?.(".lg-node-widget");
            if (lgHost) hosts.push(lgHost);
            for (const host of hosts) {
                if (host !== root) styleHeight(host, height, opt);
            }
        } catch (_) {
            /* ignore */
        }
        try {
            if (typeof root.querySelectorAll === "function") {
                if (opt.containImages) {
                    styleContainImages(root);
                    const host = root.closest?.(".dom-widget, .lg-node-widget");
                    if (host) styleContainImages(host);
                } else {
                    const sel = opt.grow
                        ? "textarea"
                        : "input:not([type='checkbox']):not([type='radio']), select, button, [role='combobox'], textarea";
                    for (const child of root.querySelectorAll(sel)) {
                        styleHeight(child, height, opt);
                    }
                }
            }
        } catch (_) {
            /* ignore */
        }
    }
}

/**
 * @param {object} node
 * @param {object} widget
 * @param {number} height
 */
function pinComputeHeight(node, widget, height) {
    widget.computeSize = (width) => {
        const w = Math.max(100, Number(width) || Number(node.size?.[0]) || 200);
        return [w, height];
    };
    widget.computedHeight = height;
    widget.elementHeight = height;
    widget.options = widget.options || {};
}

/**
 * 按当前节点高度分配：固定件钉死，多行文本与 grow 控件均分多余高度。
 * @param {object} node
 * @param {number} [frameH]
 * @returns {{ minH: number, growables: object[], extra: number }}
 */
export function pinWidgetMetrics(node, frameH) {
    const list = (node?.widgets || []).filter(isVisibleWidget);
    const growables = [];
    const fixed = [];

    for (const widget of list) {
        if (isGrowableWidget(node, widget)) growables.push(widget);
        else fixed.push(widget);
    }

    for (const widget of fixed) {
        const h = fixedWidgetHeight(widget);
        pinComputeHeight(node, widget, h);
        pinDomHeight(widget, h, { grow: false });
    }

    const targetH = Math.max(0, Number(frameH) || Number(node.size?.[1]) || 0);
    const n = growables.length;
    if (n === 0) {
        return { minH: 0, growables, texts: growables, extra: 0 };
    }

    const minH = Math.max(0, Number(node.__oskMinContentH) || 0);
    const extra = Math.max(0, targetH - minH);
    const baseShare = Math.floor(extra / n);
    let remain = extra - baseShare * n;

    for (let i = 0; i < n; i++) {
        const widget = growables[i];
        const base = growableMinHeight(node, widget);
        const bonus = baseShare + (i === n - 1 ? remain : 0);
        const h = base + bonus;
        const isGrow = isGrowWidget(node, widget);
        pinComputeHeight(node, widget, h);
        pinDomHeight(widget, h, {
            grow: true,
            minHeight: base,
            containImages: isGrow,
        });
    }

    return { minH, growables, texts: growables, extra };
}
