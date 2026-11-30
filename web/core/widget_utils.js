/** 控件 / 接线口显隐与布局工具 */

import { SECTION_HEADER_HEIGHT, SECTION_WIDGET_PREFIX } from "./constants.js";

const ORIGIN = new WeakMap();

/** 内容高度变矮判定阈值（像素） */
const CONTENT_SHRINK_EPS = 4;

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
 * 分区标题：钉死 computeSize（canvas button，无 DOM 拉伸问题）。
 * @param {object} widget
 */
export function pinSectionHeaderSize(widget) {
    if (!widget?.name || !String(widget.name).startsWith(SECTION_WIDGET_PREFIX)) {
        return;
    }
    widget.computeSize = (width) => [
        Math.max(100, Number(width) || 200),
        SECTION_HEADER_HEIGHT,
    ];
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
        pinSectionHeaderSize(widget);
    } else {
        // 与 Easy-Use 相同思路：改 type + 负高度，从 litegraph 间距里抠掉占位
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
 */
export function rememberUserSize(node) {
    if (!node || node.__oskSizeHooked) return;
    node.__oskSizeHooked = true;
    const prev = node.onResize;
    node.onResize = function () {
        const result = prev?.apply(this, arguments);
        try {
            if (this.__oskSizingFromKit) return result;
            const w = Number(this.size?.[0]);
            const h = Number(this.size?.[1]);
            if (Number.isFinite(w) && w > 0) this.__oskPreferredWidth = w;
            if (Number.isFinite(h) && h > 0) this.__oskPreferredHeight = h;
        } catch (_) {
            /* ignore */
        }
        return result;
    };
}

/**
 * 单个可见控件的布局高度。
 * @param {object} widget
 * @param {number} width
 */
function measureWidgetHeight(widget, width) {
    if (!widget) return 0;
    if (
        widget.hidden ||
        widget.type === "oskHidden" ||
        widget.options?.hidden
    ) {
        return 0;
    }

    if (String(widget.name || "").startsWith(SECTION_WIDGET_PREFIX)) {
        return SECTION_HEADER_HEIGHT;
    }

    if (String(widget.name || "").startsWith("osk_")) {
        // +/- 等 KIT 按钮
        if (typeof widget.computeSize === "function") {
            try {
                const s = widget.computeSize(width);
                const h = Array.isArray(s) ? Number(s[1]) : 28;
                return Math.max(0, h);
            } catch (_) {
                return 28;
            }
        }
        return 28;
    }

    if (typeof widget.computeSize === "function") {
        try {
            const s = widget.computeSize(width);
            const h = Array.isArray(s) ? Number(s[1]) : NaN;
            if (Number.isFinite(h) && h >= 0) return h;
        } catch (_) {
            /* fall through */
        }
    }

    // multiline / DOM：不要用被撑开后的 offsetHeight 反推（会自我放大）
    const type = String(widget.type || "").toLowerCase();
    if (type === "customtext" || widget.element?.tagName === "TEXTAREA") {
        return 80;
    }
    if (widget.element && type.includes("custom")) {
        return SECTION_HEADER_HEIGHT;
    }
    return 20;
}

/**
 * 手动测算内容高：跳过 oskHidden，不信任「被当前外框托住」的 computeSize。
 * @param {object} node
 * @param {number} widthHint
 * @returns {[number, number]}
 */
export function measureContentSize(node, widthHint) {
    const w = Math.max(1, Number(widthHint) || Number(node.size?.[0]) || 280);

    // 标题 + 基础边距（近似 litegraph）
    let h = 40;
    const visibleInputs = (node.inputs || []).filter((i) => !i?.hidden);
    const visibleOutputs = (node.outputs || []).filter((o) => !o?.hidden);
    h += Math.max(visibleInputs.length, visibleOutputs.length, 0) * 20;

    let widgetH = 0;
    for (const widget of node.widgets || []) {
        const wh = measureWidgetHeight(widget, w);
        if (wh > 0) widgetH += wh + 4;
    }
    h += widgetH;

    // 与原生 computeSize 取较小者，避免手动估过大；若原生明显偏大（藏控件未生效）则信手动
    let nativeH = 0;
    try {
        if (typeof node.computeSize === "function") {
            const out = node.computeSize([w, 0]);
            nativeH = Array.isArray(out) ? Number(out[1]) || 0 : 0;
        }
    } catch (_) {
        nativeH = 0;
    }

    let finalH = Math.max(80, h);
    if (nativeH > 0 && nativeH < finalH) {
        finalH = Math.max(80, nativeH);
    }
    // 原生若仍接近当前外框且远大于手动，说明藏控件未进 computeSize → 用手动
    const currentH = Number(node.size?.[1]) || 0;
    if (nativeH >= currentH - 8 && h + 40 < nativeH) {
        finalH = Math.max(80, h);
    }

    return [w, finalH];
}

/**
 * @param {object} node
 */
export function refreshNodeSize(node) {
    if (!node) return;
    try {
        rememberUserSize(node);

        // 钉死可见分区头，防止均分剩余高度
        for (const widget of node.widgets || []) {
            if (!widget?.hidden && widget.type !== "oskHidden") {
                pinSectionHeaderSize(widget);
            }
        }

        const currentW = Number(node.size?.[0]) || 0;
        const currentH = Number(node.size?.[1]) || 0;
        const preferredW = Number(node.__oskPreferredWidth) || 0;
        const preferredH = Number(node.__oskPreferredHeight) || 0;
        const lastComputedH = Number(node.__oskLastComputedHeight) || 0;

        const width =
            preferredW > 0 ? preferredW : currentW > 0 ? currentW : 280;

        const [, contentH] = measureContentSize(node, width);
        const computedH = Math.max(80, contentH);

        const contentShrunk =
            lastComputedH > 0 && computedH < lastComputedH - CONTENT_SHRINK_EPS;
        // 当前外框明显高于内容：即使 last 未建立，也应收（修复「全折叠仍巨高」）
        const frameTooTall = currentH > computedH + 24;

        let height;
        if (contentShrunk || frameTooTall) {
            height = computedH;
            // 清掉偏高的偏好，否则下次又被 preferredH 撑回去
            if (preferredH > computedH) {
                node.__oskPreferredHeight = computedH;
            }
        } else if (preferredH > computedH) {
            height = preferredH;
        } else {
            height = computedH;
        }

        node.__oskLastComputedHeight = computedH;

        if (width === currentW && height === currentH) {
            node.setDirtyCanvas?.(true, true);
            return;
        }

        node.__oskSizingFromKit = true;
        try {
            node.setSize?.([width, height]);
        } finally {
            node.__oskSizingFromKit = false;
        }
        node.setDirtyCanvas?.(true, true);
        node.graph?.setDirtyCanvas?.(true, true);
    } catch (_) {
        node.__oskSizingFromKit = false;
    }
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
