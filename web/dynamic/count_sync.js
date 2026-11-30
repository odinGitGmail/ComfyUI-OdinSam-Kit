/**
 * 计数同步：监视 count 控件
 * - 输出口：addOutput / removeOutput（禁止只 hide）
 * - 编号控件：hide（避免破坏 widgets_values，对齐 FormatPaths 的 template）
 */

import { findWidget, setWidgetVisible } from "../core/widget_utils.js";
import { findOutput, findOutputIndex, isSlotLinked, numberedName } from "./io_utils.js";

/**
 * @param {object} node
 * @param {object} rule
 */
export function readCount(node, rule) {
    const widget = findWidget(node, rule.watch);
    let value = Number(widget?.value);
    if (!Number.isFinite(value)) value = Number(rule.min) || 1;
    const min = Math.max(1, Number(rule.min) || 1);
    const max = Math.max(min, Number(rule.max) || min);
    value = Math.min(max, Math.max(min, Math.floor(value)));
    if (widget && widget.value !== value) {
        widget.value = value;
    }
    return value;
}

/**
 * 将「带固定前缀+编号」的输出口同步到 target 个。
 * 假定 Python RETURN_TYPES 已预留足够槽位，或允许前端动态增减。
 * @param {object} node
 * @param {object} spec
 * @param {number} target
 * @param {number} max
 */
export function syncNumberedOutputs(node, spec, target, max) {
    if (!spec?.prefix) return;
    if (!node.outputs) node.outputs = [];

    const prefix = String(spec.prefix);
    const start = Number(spec.start) || 1;
    const type = spec.type || "*";
    const ceiling = Math.max(target, max || target);

    // 从大编号往下删未接输出
    for (let i = ceiling - 1; i >= target; i--) {
        const name = numberedName(prefix, start, i);
        const idx = findOutputIndex(node, name);
        if (idx < 0) continue;
        if (isSlotLinked(node.outputs[idx])) continue;
        node.removeOutput(idx);
    }

    // 不足则补
    for (let i = 0; i < target; i++) {
        const name = numberedName(prefix, start, i);
        let out = findOutput(node, name);
        if (!out) {
            node.addOutput(name, type);
            out = findOutput(node, name);
        }
        if (!out) continue;
        out.name = name;
        out.type = type;
        if (spec.labelPrefix) {
            out.label = `${spec.labelPrefix}${start + i}`;
        }
    }
}

/**
 * @param {object} node
 * @param {object} spec
 * @param {number} target
 * @param {number} max
 */
export function syncNumberedWidgets(node, spec, target, max) {
    if (!spec?.prefix) return;
    const prefix = String(spec.prefix);
    const start = Number(spec.start) || 1;
    const ceiling = Math.max(target, max || target);

    for (let i = 0; i < ceiling; i++) {
        const name = numberedName(prefix, start, i);
        const widget = findWidget(node, name);
        if (!widget) continue;
        const show = i < target;
        setWidgetVisible(node, widget, show);
        if (show && spec.labelPrefix) {
            widget.label = `${spec.labelPrefix}${start + i}`;
        }
    }
}

/**
 * 若超出 target 的输出仍被占用，抬高实际 count。
 * @param {object} node
 * @param {object} rule
 * @param {number} target
 */
function raiseCountForLinkedOutputs(node, rule, target) {
    if (!rule.outputs?.prefix) return target;
    const prefix = String(rule.outputs.prefix);
    const start = Number(rule.outputs.start) || 1;
    const max = Number(rule.max) || target;
    let raised = target;
    for (let i = target; i < max; i++) {
        const name = numberedName(prefix, start, i);
        const idx = findOutputIndex(node, name);
        if (idx >= 0 && isSlotLinked(node.outputs[idx])) {
            raised = i + 1;
        }
    }
    if (raised !== target) {
        const widget = findWidget(node, rule.watch);
        if (widget) widget.value = raised;
    }
    return raised;
}

/**
 * @param {object} node
 * @param {object} rule
 */
export function syncCountRule(node, rule) {
    if (!rule?.watch) return;
    let target = readCount(node, rule);
    target = raiseCountForLinkedOutputs(node, rule, target);
    const max = Number(rule.max) || target;

    if (rule.outputs) {
        syncNumberedOutputs(node, rule.outputs, target, max);
    }
    if (rule.widgets) {
        syncNumberedWidgets(node, rule.widgets, target, max);
    }
}

/**
 * @param {object} node
 * @param {object[]} rules
 */
export function syncAllCountRules(node, rules) {
    for (const rule of rules || []) {
        syncCountRule(node, rule);
    }
}

/**
 * 计算 countSync 管辖的编号控件及其「按 count 应显示」集合。
 * 供分区刷新协同：展开分区时不得无条件强制显示这些控件。
 * @param {object} node
 * @param {object[]} rules
 * @returns {{controlledWidgets: Set<string>, visibleWidgets: Set<string>}}
 */
export function evaluateCountWidgetVisibility(node, rules) {
    const controlledWidgets = new Set();
    const visibleWidgets = new Set();

    for (const rule of rules || []) {
        if (!rule?.widgets?.prefix) continue;
        const target = readCount(node, rule);
        const max = Math.max(target, Number(rule.max) || target);
        const prefix = String(rule.widgets.prefix);
        const start = Number(rule.widgets.start) || 1;

        for (let i = 0; i < max; i++) {
            const name = numberedName(prefix, start, i);
            controlledWidgets.add(name);
            if (i < target) visibleWidgets.add(name);
        }
    }

    return { controlledWidgets, visibleWidgets };
}
