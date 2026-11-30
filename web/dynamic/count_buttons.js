/** 声明式 +/- 按钮：canvas button，避免 DOM 被撑高 */

import { findWidget, setWidgetVisible } from "../core/widget_utils.js";
import { readCount } from "./count_sync.js";
import { removeNodeWidget } from "../sections/section_header.js";

/**
 * @param {object} node
 * @param {string} name
 * @param {string} label
 * @param {()=>void} onClick
 */
function ensureCanvasButton(node, name, label, onClick) {
    let widget = findWidget(node, name);

    // 旧 DOM 按钮 → 拆掉重建
    if (widget?.element) {
        removeNodeWidget(node, widget);
        widget = null;
    }

    if (widget) {
        widget.label = label;
        widget.callback = () => onClick();
        widget.computeSize = (width) => [
            Math.max(100, Number(width) || Number(node.size?.[0]) || 200),
            28,
        ];
        return widget;
    }

    widget = node.addWidget("button", label, null, () => onClick());
    widget.name = name;
    widget.label = label;
    widget.serialize = false;
    if (widget.options) widget.options.label = label;
    widget.computeSize = (width) => [
        Math.max(100, Number(width) || Number(node.size?.[0]) || 200),
        28,
    ];
    return widget;
}

/**
 * @param {object} node
 * @param {object} buttonRule
 * @param {object} countRule
 * @param {()=>void} onChanged
 */
export function ensureCountButtons(node, buttonRule, countRule, onChanged) {
    if (!node || !buttonRule?.watch) return;

    const plusName = buttonRule.plusName || `osk_plus_${buttonRule.watch}`;
    const minusName = buttonRule.minusName || `osk_minus_${buttonRule.watch}`;
    const plusLabel = buttonRule.plusLabel || "+";
    const minusLabel = buttonRule.minusLabel || "-";

    const bump = (delta) => {
        const widget = findWidget(node, buttonRule.watch);
        if (!widget) return;
        const min = Math.max(1, Number(countRule?.min) || Number(buttonRule.min) || 1);
        const max = Math.max(min, Number(countRule?.max) || Number(buttonRule.max) || min);
        let next = Math.floor(Number(widget.value) || min) + delta;
        next = Math.min(max, Math.max(min, next));
        if (next === widget.value) return;
        widget.value = next;
        onChanged?.();
    };

    ensureCanvasButton(node, plusName, plusLabel, () => bump(1));
    ensureCanvasButton(node, minusName, minusLabel, () => bump(-1));

    if (buttonRule.hideWatch) {
        setWidgetVisible(node, findWidget(node, buttonRule.watch), false);
    }

    if (countRule) readCount(node, countRule);
}
