/** 声明式 +/-：一行双按钮 + 点击后强制贴内容高 */

import {
    findWidget,
    refreshNodeSize,
    removeNodeWidget,
    setWidgetVisible,
} from "../core/widget_utils.js";
import { ensureOskButtonRowWidget } from "../ui/button.js";
import { readCount } from "./count_sync.js";

/**
 * @param {object} node
 * @param {()=>void} [onChanged]
 */
function bumpAndRelayout(node, onChanged) {
    node.__oskUserResized = false;
    node.__oskPreferredHeight = 0;
    try {
        onChanged?.();
    } catch (err) {
        console.warn("[OdinSamKit] count button refresh failed", err);
    }
    for (const ms of [0, 40, 120, 280]) {
        setTimeout(() => {
            try {
                node.__oskUserResized = false;
                node.__oskPreferredHeight = 0;
                refreshNodeSize(node);
            } catch (_) {
                /* ignore */
            }
        }, ms);
    }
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
    const rowName = `osk_count_btns_${buttonRule.watch}`;

    const bump = (delta) => {
        const widget = findWidget(node, buttonRule.watch);
        if (!widget) return;
        const min = Math.max(1, Number(countRule?.min) || Number(buttonRule.min) || 1);
        const max = Math.max(min, Number(countRule?.max) || Number(buttonRule.max) || min);
        let next = Math.floor(Number(widget.value) || min) + delta;
        next = Math.min(max, Math.max(min, next));
        if (next === widget.value) return;
        widget.value = next;
        bumpAndRelayout(node, onChanged);
    };

    // 拆掉旧版两个独立全宽按钮
    for (const legacy of [plusName, minusName]) {
        const old = findWidget(node, legacy);
        if (old) removeNodeWidget(node, old);
    }

    ensureOskButtonRowWidget(node, {
        name: rowName,
        plusName,
        minusName,
        plusLabel,
        minusLabel,
        onPlus: () => bump(1),
        onMinus: () => bump(-1),
    });

    if (buttonRule.hideWatch) {
        setWidgetVisible(node, findWidget(node, buttonRule.watch), false);
    }

    if (countRule) readCount(node, countRule);
}
