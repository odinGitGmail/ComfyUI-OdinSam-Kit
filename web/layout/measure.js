/**
 * 内容高度测算（手动 + Vue DOM）
 */

import {
    NODE_CHROME_H,
    ROW_H,
    SLOT_H,
    WIDGET_GAP,
} from "./metrics.js";
import {
    fixedWidgetHeight,
    growableMinHeight,
    isGrowableWidget,
    isVisibleWidget,
} from "./pin_widgets.js";

/**
 * 最小内容高：固定件按固定行高；多行文本 / grow 按各自最小高。
 * @param {object} node
 * @param {number} widthHint
 * @returns {[number, number]}
 */
export function measureContentSize(node, widthHint) {
    const w = Math.max(1, Number(widthHint) || Number(node.size?.[0]) || 280);

    let h = NODE_CHROME_H;
    const visibleInputs = (node.inputs || []).filter((i) => !i?.hidden);
    const visibleOutputs = (node.outputs || []).filter((o) => !o?.hidden);
    const slotRows = Math.max(visibleInputs.length, visibleOutputs.length, 0);
    if (slotRows > 1) h += (slotRows - 1) * SLOT_H;

    let widgetH = 0;
    let visibleWidgetCount = 0;
    for (const widget of node.widgets || []) {
        if (!isVisibleWidget(widget)) continue;
        visibleWidgetCount += 1;
        const wh = isGrowableWidget(node, widget)
            ? growableMinHeight(node, widget)
            : fixedWidgetHeight(widget);
        widgetH += wh + WIDGET_GAP;
    }
    h += widgetH;
    if (visibleWidgetCount > 0) h -= WIDGET_GAP;

    return [w, Math.max(ROW_H + NODE_CHROME_H, h)];
}

/**
 * Vue 节点：临时 --node-height:0 量真实内容高。
 * @param {object} node
 * @param {number} width
 * @returns {number|null}
 */
export function measureVueDomHeight(node, width) {
    try {
        const id = node?.id;
        if (id == null) return null;
        const el =
            document.querySelector(`.lg-node[data-node-id="${id}"]`) ||
            document.querySelector(`[data-node-id="${id}"]`);
        if (!el?.style?.setProperty) return null;

        const prevH = el.style.getPropertyValue("--node-height");
        const prevW = el.style.getPropertyValue("--node-width");
        el.style.setProperty("--node-width", `${width}px`);
        el.style.setProperty("--node-height", "0px");
        const raw = el.getBoundingClientRect().height;
        el.style.setProperty("--node-height", prevH || "");
        el.style.setProperty("--node-width", prevW || "");
        const h = Math.ceil(raw);
        return h > 40 ? h : null;
    } catch (_) {
        return null;
    }
}
