/** 控件 / 接线口显隐与查找（尺寸逻辑见 layout/size.js） */

import { SECTION_HEADER_HEIGHT, SECTION_WIDGET_PREFIX } from "./constants.js";
import { pinDomWidgetHeight } from "../ui/dom_host.js";

const ORIGIN = new WeakMap();

/**
 * 从节点上移除旧控件（兼容 removeWidget / 直接 splice）。
 * @param {object} node
 * @param {object} widget
 */
export function removeNodeWidget(node, widget) {
    if (!node || !widget) return;
    try {
        if (typeof node.removeWidget === "function") {
            node.removeWidget(widget);
            return;
        }
    } catch (_) {
        /* fall through */
    }
    const list = node.widgets;
    if (!Array.isArray(list)) return;
    const idx = list.indexOf(widget);
    if (idx >= 0) list.splice(idx, 1);
    try {
        widget.onRemove?.();
    } catch (_) {
        /* ignore */
    }
}

/**
 * 找到控件在 Comfy/Vue 里真正占布局的宿主节点。
 * @param {object} widget
 * @returns {HTMLElement|null}
 */
function findWidgetDomHost(widget) {
    try {
        const el = widget.element || widget.inputEl || widget.inputEl?.parentElement;
        if (!el || typeof el.closest !== "function") return el || null;
        return (
            el.closest(".dom-widget") ||
            el.closest("[class*='widget']") ||
            el.closest(".svelte-widget") ||
            el.parentElement ||
            el
        );
    } catch (_) {
        return null;
    }
}

/**
 * @param {object} widget
 * @param {boolean} visible
 */
function applyWidgetDomVisibility(widget, visible) {
    try {
        const el = widget.element || widget.inputEl;
        const host = findWidgetDomHost(widget);

        for (const target of [el, host]) {
            if (!target || !target.style) continue;
            if (visible) {
                target.style.display = "";
                target.style.visibility = "";
                target.style.height = "";
                target.style.minHeight = "";
                target.style.maxHeight = "";
                target.style.flex = "";
                target.style.flexGrow = "";
                target.style.margin = "";
                target.style.padding = "";
                target.style.overflow = "";
                target.style.opacity = "";
                target.style.pointerEvents = "";
            } else {
                target.style.display = "none";
                target.style.visibility = "hidden";
                target.style.height = "0px";
                target.style.minHeight = "0px";
                target.style.maxHeight = "0px";
                target.style.flex = "0 0 0px";
                target.style.flexGrow = "0";
                target.style.margin = "0";
                target.style.padding = "0";
                target.style.overflow = "hidden";
                target.style.opacity = "0";
                target.style.pointerEvents = "none";
            }
        }
    } catch (_) {
        /* 忽略 DOM 访问差异 */
    }
}

/**
 * 显示或隐藏一个 widget。
 * @param {object} node
 * @param {object|null|undefined} widget
 * @param {boolean} visible
 */
export function setWidgetVisible(node, widget, visible) {
    if (!widget) return;

    if (!ORIGIN.has(widget)) {
        ORIGIN.set(widget, {
            type: widget.type,
            computeSize: widget.computeSize,
            hasComputeSize: Object.prototype.hasOwnProperty.call(widget, "computeSize"),
        });
    }
    const origin = ORIGIN.get(widget);

    widget.hidden = !visible;
    widget.options = widget.options || {};
    widget.options.hidden = !visible;

    if (visible) {
        widget.type = origin.type;
        if (origin.hasComputeSize) {
            widget.computeSize = origin.computeSize;
        } else {
            try {
                delete widget.computeSize;
            } catch (_) {
                widget.computeSize = undefined;
            }
        }
        if (widget.computedHeight != null) widget.computedHeight = undefined;
        if (widget.elementHeight != null) widget.elementHeight = undefined;
        if (String(widget.name || "").startsWith(SECTION_WIDGET_PREFIX)) {
            pinDomWidgetHeight({}, widget, SECTION_HEADER_HEIGHT);
        }
    } else {
        widget.type = "oskHidden";
        widget.computeSize = () => [0, -4];
        widget.computedHeight = 0;
        widget.elementHeight = 0;
    }

    applyWidgetDomVisibility(widget, visible);

    if (Array.isArray(widget.linkedWidgets)) {
        for (const linked of widget.linkedWidgets) {
            setWidgetVisible(node, linked, visible);
        }
    }
}

/**
 * @param {object|null|undefined} input
 * @param {boolean} visible
 */
export function setInputVisible(input, visible) {
    if (!input) return;
    input.hidden = !visible;
    if (input.options && typeof input.options === "object") {
        input.options.hidden = !visible;
    }
}

/**
 * @param {object} node
 * @param {string} name
 */
export function findWidget(node, name) {
    return (node.widgets || []).find((w) => w?.name === name) || null;
}

/**
 * @param {object} node
 * @param {string} name
 */
export function findInput(node, name) {
    return (node.inputs || []).find((inp) => inp?.name === name) || null;
}

/**
 * @param {object} node
 * @param {object} widget
 * @param {string} beforeName
 */
export function moveWidgetBefore(node, widget, beforeName) {
    const list = node.widgets;
    if (!Array.isArray(list) || !widget) return;

    const from = list.indexOf(widget);
    if (from < 0) return;

    let to = list.findIndex((w) => w?.name === beforeName);
    if (to < 0) return;
    if (from < to) to -= 1;
    if (from === to) return;

    list.splice(from, 1);
    list.splice(to, 0, widget);
}

export { pinSectionHeaderSize } from "../ui/section.js";
export { measureContentSize } from "../layout/measure.js";
export {
    rememberUserSize,
    bindNodeComputeSize,
    refreshNodeSize,
} from "../layout/size.js";
