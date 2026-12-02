/**
 * 节点外框尺寸：挂钩、computeSize 覆盖、贴内容收高。
 * size.height === "free" 时：KIT 不写回高度、不设 --node-height、不清用户拉高。
 */

import { pinSectionHeaderSize } from "../ui/section.js";
import { NODE_CHROME_H, ROW_H } from "./metrics.js";
import { measureContentSize, measureVueDomHeight } from "./measure.js";
import {
    isVisibleWidget,
    nodeHasGrowableWidgets,
    pinWidgetMetrics,
} from "./pin_widgets.js";

const CONTENT_SHRINK_EPS = 4;

/**
 * @param {object|null|undefined} node
 * @returns {boolean}
 */
export function isNodeHeightFree(node) {
    return node?.__oskConfig?.size?.height === "free";
}

/**
 * @param {object} node
 * @param {number} computedH
 */
function resolveFrameHeight(node, computedH) {
    if (isNodeHeightFree(node)) {
        const preferredH = Number(node.__oskPreferredHeight) || 0;
        const currentH = Number(node.size?.[1]) || 0;
        if (preferredH > 0) return preferredH;
        if (currentH > 0) return currentH;
        return computedH;
    }

    const preferredH = Number(node.__oskPreferredHeight) || 0;
    const hasGrowable = nodeHasGrowableWidgets(node);
    const userResized = !!node.__oskUserResized;

    // 有多行文本或 grow 预览时：保留用户拉高；缩小不低于内容最小高
    if (hasGrowable && userResized && preferredH > computedH) {
        return preferredH;
    }
    node.__oskPreferredHeight = computedH;
    if (!hasGrowable) node.__oskUserResized = false;
    return computedH;
}

/**
 * @param {object} node
 * @param {number} width
 * @param {number} height
 * @param {{ heightFree?: boolean }} [opt]
 */
function applyNodeFrameSize(node, width, height, opt = {}) {
    const w = Math.max(1, Math.round(width));
    const heightFree = Boolean(opt.heightFree);
    const currentH = Number(node.size?.[1]) || 0;
    const h = heightFree
        ? Math.max(1, Math.round(currentH > 0 ? currentH : height))
        : Math.max(1, Math.round(height));

    try {
        if (heightFree) {
            // 只动宽度，高度留给用户 / 官方预览
            if (Array.isArray(node.size) && node.size.length >= 2) {
                node.size[0] = w;
            } else {
                node.size = [w, h];
            }
            node.setSize?.([w, Number(node.size?.[1]) || h]);
        } else {
            node.size = [w, h];
            if (Number(node.size?.[0]) !== w || Number(node.size?.[1]) !== h) {
                if (Array.isArray(node.size) && node.size.length >= 2) {
                    node.size[0] = w;
                    node.size[1] = h;
                }
                node.setSize?.([w, h]);
            }
        }
    } catch (_) {
        /* ignore */
    }

    try {
        const el =
            document.querySelector(`.lg-node[data-node-id="${node.id}"]`) ||
            document.querySelector(`[data-node-id="${node.id}"]`);
        if (el?.style) {
            el.style.setProperty("--node-width", `${w}px`);
            if (!heightFree) {
                el.style.setProperty("--node-height", `${h}px`);
            }
        }
    } catch (_) {
        /* ignore */
    }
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
            if (this.__oskSizingFromKit || this.__oskRefreshSize) return result;
            const w = Number(this.size?.[0]);
            const h = Number(this.size?.[1]);
            if (Number.isFinite(w) && w > 0) this.__oskPreferredWidth = w;
            if (Number.isFinite(h) && h > 0) {
                const minH = Number(this.__oskMinContentH) || 0;
                const hugsContent = minH > 0 && Math.abs(h - minH) <= 8;
                this.__oskPreferredHeight = h;
                // free：任意用户拉高都记；非 free：贴内容高时不算用户拉高
                if (isNodeHeightFree(this) || !hugsContent) {
                    this.__oskUserResized = true;
                }
            }
            this.__oskRefreshSize = true;
            try {
                refreshNodeSize(this);
            } finally {
                this.__oskRefreshSize = false;
            }
        } catch (_) {
            this.__oskRefreshSize = false;
        }
        return result;
    };
}

/**
 * @param {object} node
 */
export function bindNodeComputeSize(node) {
    if (!node || node.__oskComputeSizeBound) return;
    node.__oskComputeSizeBound = true;
    const prev = node.computeSize?.bind(node);

    node.computeSize = function (out) {
        try {
            const preferredW = Number(this.__oskPreferredWidth) || 0;
            const currentW = Number(this.size?.[0]) || 0;
            const w =
                preferredW > 0 ? preferredW : currentW > 0 ? currentW : 280;
            const [, contentH] = measureContentSize(this, w);
            const computedH = Math.max(ROW_H + NODE_CHROME_H, contentH);
            this.__oskMinContentH = computedH;

            let height;
            if (isNodeHeightFree(this)) {
                const preferredH = Number(this.__oskPreferredHeight) || 0;
                const currentH = Number(this.size?.[1]) || 0;
                height =
                    preferredH > 0
                        ? preferredH
                        : currentH > 0
                          ? currentH
                          : computedH;
            } else {
                height = resolveFrameHeight(this, computedH);
            }

            const size = [w, height];
            if (Array.isArray(out)) {
                out[0] = size[0];
                out[1] = size[1];
                return out;
            }
            return size;
        } catch (_) {
            return prev ? prev(out) : [280, ROW_H + NODE_CHROME_H];
        }
    };
}

/**
 * @param {object} node
 */
export function refreshNodeSize(node) {
    if (!node) return;
    try {
        rememberUserSize(node);
        bindNodeComputeSize(node);

        for (const widget of node.widgets || []) {
            if (isVisibleWidget(widget)) pinSectionHeaderSize(widget);
        }

        const currentW = Number(node.size?.[0]) || 0;
        const preferredW = Number(node.__oskPreferredWidth) || 0;
        const lastComputedH = Number(node.__oskLastComputedHeight) || 0;
        const width =
            preferredW > 0 ? preferredW : currentW > 0 ? currentW : 280;
        const heightFree = isNodeHeightFree(node);

        pinWidgetMetrics(
            node,
            Number(node.__oskMinContentH) || ROW_H + NODE_CHROME_H
        );

        const [, contentH] = measureContentSize(node, width);
        let computedH = Math.max(ROW_H + NODE_CHROME_H, contentH);
        const domH = measureVueDomHeight(node, width);
        if (domH != null) {
            if (Math.abs(domH - computedH) <= 40) {
                computedH = Math.max(computedH, domH);
            } else {
                computedH = Math.max(
                    ROW_H + NODE_CHROME_H,
                    Math.min(computedH, domH)
                );
            }
        }
        node.__oskMinContentH = computedH;

        if (heightFree) {
            // 不收回高度、不写 --node-height；宽度仍可更新
            const keepH =
                Number(node.__oskPreferredHeight) ||
                Number(node.size?.[1]) ||
                computedH;
            node.__oskLastComputedHeight = computedH;
            node.__oskSizingFromKit = true;
            try {
                applyNodeFrameSize(node, width, keepH, { heightFree: true });
                pinWidgetMetrics(node, keepH);
            } finally {
                node.__oskSizingFromKit = false;
            }
            node.setDirtyCanvas?.(true, true);
            node.graph?.setDirtyCanvas?.(true, true);
            return;
        }

        const contentShrunk =
            lastComputedH > 0 && computedH < lastComputedH - CONTENT_SHRINK_EPS;
        if (contentShrunk) {
            const preferredH = Number(node.__oskPreferredHeight) || 0;
            const hasGrowable = nodeHasGrowableWidgets(node);
            if (!(hasGrowable && node.__oskUserResized && preferredH > computedH)) {
                node.__oskPreferredHeight = computedH;
            }
        }

        const height = resolveFrameHeight(node, computedH);
        node.__oskLastComputedHeight = computedH;

        node.__oskSizingFromKit = true;
        try {
            applyNodeFrameSize(node, width, height);
            pinWidgetMetrics(node, height);
        } finally {
            node.__oskSizingFromKit = false;
        }
        node.setDirtyCanvas?.(true, true);
        node.graph?.setDirtyCanvas?.(true, true);
    } catch (_) {
        node.__oskSizingFromKit = false;
    }
}
