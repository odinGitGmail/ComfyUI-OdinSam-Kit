/** 按控件值动态显隐控件（接线口在场由 input_presence 统一增删） */

import { findWidget, setWidgetVisible } from "../core/widget_utils.js";

/**
 * 规则是否命中当前 watch 值。
 * @param {object} rule
 * @param {any} value
 */
export function ruleMatches(rule, value) {
    const text = value == null ? "" : String(value);
    if (Array.isArray(rule.equals) && rule.equals.length) {
        return rule.equals.map(String).includes(text);
    }
    if (Array.isArray(rule.notEquals) && rule.notEquals.length) {
        return !rule.notEquals.map(String).includes(text);
    }
    // 未指定 equals/notEquals：任意非空视为命中
    return text.length > 0;
}

/**
 * 计算当前应显示的受控 inputs / widgets。
 * @param {object} node
 * @param {Array} rules
 * @returns {{inputs:Set<string>, widgets:Set<string>, controlledInputs:Set<string>, controlledWidgets:Set<string>}}
 */
export function evaluateVisibility(node, rules) {
    const controlledInputs = new Set();
    const controlledWidgets = new Set();
    const visibleInputs = new Set();
    const visibleWidgets = new Set();

    for (const rule of rules || []) {
        for (const name of rule.showInputs || []) controlledInputs.add(name);
        for (const name of rule.showWidgets || []) controlledWidgets.add(name);

        const watchWidget = findWidget(node, rule.watch);
        if (!watchWidget) continue;
        if (!ruleMatches(rule, watchWidget.value)) continue;

        for (const name of rule.showInputs || []) visibleInputs.add(name);
        for (const name of rule.showWidgets || []) visibleWidgets.add(name);
    }

    return {
        inputs: visibleInputs,
        widgets: visibleWidgets,
        controlledInputs,
        controlledWidgets,
    };
}

/**
 * 应用显隐结果（仅控件；口侧由 syncInputPresence 处理）。
 * @param {object} node
 * @param {ReturnType<typeof evaluateVisibility>} evaluation
 * @param {(name:string)=>boolean} [extraWidgetVisible]
 */
export function applyVisibilityEvaluation(
    node,
    evaluation,
    extraWidgetVisible = () => true
) {
    for (const name of evaluation.controlledWidgets) {
        const widget = findWidget(node, name);
        const show = evaluation.widgets.has(name) && extraWidgetVisible(name);
        setWidgetVisible(node, widget, show);
    }
}

/**
 * 给 watch 控件挂上 callback，值变化时触发。
 * @param {object} node
 * @param {Array} rules
 * @param {()=>void} onChange
 */
export function bindWatchCallbacks(node, rules, onChange) {
    const seen = new Set();
    for (const rule of rules || []) {
        if (seen.has(rule.watch)) continue;
        seen.add(rule.watch);
        const widget = findWidget(node, rule.watch);
        if (!widget) continue;
        // 禁止重复包裹：ensureSections 多次进入时否则会指数叠加 refresh
        if (widget.__oskVisWatchBound) {
            widget.__oskVisOnChange = onChange;
            continue;
        }
        widget.__oskVisWatchBound = true;
        widget.__oskVisOnChange = onChange;
        const prev = widget.callback;
        widget.callback = function () {
            const result = prev?.apply(this, arguments);
            try {
                widget.__oskVisOnChange?.();
            } catch (err) {
                console.warn("[OdinSamKit] visibility refresh failed", err);
            }
            return result;
        };
    }
}
