/** 统一应用 KIT：动态 I/O → 分区/显隐 → 标签 */

import { findWidget, rememberUserSize, setWidgetVisible } from "./widget_utils.js";
import { ensureDynamic, refreshDynamic } from "../dynamic/dynamic_controller.js";
import { ensureSections, refreshNodeUi } from "../sections/section_controller.js";
import { applyKitLabels } from "../dynamic/labels.js";

/**
 * countButtons.hideWatch 需在分区 refresh 之后再藏一次，避免被 section 重新显示。
 * @param {object} node
 * @param {object} config
 */
function rehideCountWatches(node, config) {
    for (const button of config.countButtons || []) {
        if (!button.hideWatch) continue;
        setWidgetVisible(node, findWidget(node, button.watch), false);
    }
}

/**
 * @param {object} node
 * @param {object} config
 */
export function refreshKit(node, config) {
    if (!node || !config) return;
    // 1) 先增删口 + countSync；链式口会按「已折叠分区」remove
    refreshDynamic(node, config);
    // 2) 分区控件显隐（链式口跳过 hide，已由 link-chain 处理）
    refreshNodeUi(node, config);
    // 3) 折叠状态可能刚变：再 sync 一次链式口，避免与步骤1顺序打架
    refreshDynamic(node, config);
    // 4) 恢复 hideWatch
    rehideCountWatches(node, config);
    // 5) 标签
    applyKitLabels(node, config);
}

/**
 * @param {object} node
 * @param {object} config
 */
export function ensureKit(node, config) {
    if (!node || !config) return;
    node.__oskConfig = config;

    // 尽早挂钩，避免首次选项变化前用户拖拽宽度丢失
    rememberUserSize(node);

    const fullRefresh = () => refreshKit(node, config);
    ensureDynamic(node, config, fullRefresh);
    ensureSections(node, config, fullRefresh);
    applyKitLabels(node, config);
    refreshKit(node, config);
}
