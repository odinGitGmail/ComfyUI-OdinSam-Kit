/**
 * Comfy DOM widget 宿主去灰底。
 */

import { UI } from "./theme.js";

/**
 * @param {HTMLElement|null|undefined} el
 */
export function clearDomHostChrome(el) {
    if (!el || typeof el.closest !== "function") return;
    try {
        const host = el.closest(".dom-widget") || el.parentElement;
        if (!host?.style) return;
        host.style.background = "transparent";
        host.style.border = "none";
        host.style.boxShadow = "none";
        host.style.padding = "0";
        host.style.margin = "0";
        host.style.gap = "0";
        host.style.minHeight = "0";
        host.style.height = "auto";
    } catch (_) {
        /* ignore */
    }
}

/**
 * @param {object} node
 * @param {object} widget
 * @param {number} height
 */
export function pinDomWidgetHeight(node, widget, height) {
    widget.computeSize = (width) => [
        Math.max(100, Number(width) || Number(node.size?.[0]) || 200),
        height,
    ];
    widget.computedHeight = height;
    widget.elementHeight = height;
}
