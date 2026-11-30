/** 动态 I/O 总控：link-chain + count-sync + labels + count-buttons */

import { findWidget, refreshNodeSize } from "../core/widget_utils.js";
import { isSectionCollapsed } from "../sections/state.js";
import { ensureCountButtons } from "./count_buttons.js";
import { syncAllCountRules } from "./count_sync.js";
import { applyKitLabels } from "./labels.js";
import {
    collectSuppressedChainNames,
    syncAllLinkChains,
} from "./link_chain.js";

function hasDynamicConfig(config) {
    return Boolean(
        config?.linkChains?.length ||
            config?.countSync?.length ||
            config?.countButtons?.length ||
            (config?.labels && Object.keys(config.labels).length)
    );
}

/**
 * 刷新动态部分（增删口 → 标签）。
 * @param {object} node
 * @param {object} config
 */
export function refreshDynamic(node, config) {
    if (!node || !config) return;
    const suppressed = collectSuppressedChainNames(
        node,
        config,
        isSectionCollapsed
    );
    syncAllLinkChains(node, config.linkChains, suppressed);
    syncAllCountRules(node, config.countSync);
    applyKitLabels(node, config);
    refreshNodeSize(node);
}

/**
 * 首次绑定动态能力。
 * @param {object} node
 * @param {object} config
 * @param {()=>void} [onRefresh]
 */
export function ensureDynamic(node, config, onRefresh) {
    if (!node || !hasDynamicConfig(config)) return;

    const refresh = () => {
        refreshDynamic(node, config);
        onRefresh?.();
    };

    if (!node.__oskDynamicBound) {
        node.__oskDynamicBound = true;

        for (const rule of config.countSync || []) {
            const widget = findWidget(node, rule.watch);
            if (!widget || widget.__oskCountBound) continue;
            widget.__oskCountBound = true;
            const prev = widget.callback;
            widget.callback = function () {
                const result = prev?.apply(this, arguments);
                try {
                    refresh();
                } catch (err) {
                    console.warn("[OdinSamKit] count-sync refresh failed", err);
                }
                return result;
            };
        }

        for (const buttonRule of config.countButtons || []) {
            const countRule =
                (config.countSync || []).find((r) => r.watch === buttonRule.watch) ||
                null;
            ensureCountButtons(node, buttonRule, countRule, refresh);
        }
    } else {
        for (const buttonRule of config.countButtons || []) {
            const countRule =
                (config.countSync || []).find((r) => r.watch === buttonRule.watch) ||
                null;
            ensureCountButtons(node, buttonRule, countRule, refresh);
        }
    }

    refresh();
}

export { hasDynamicConfig };
