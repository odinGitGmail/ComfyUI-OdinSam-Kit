/** 统一应用 KIT：动态 I/O → 分区/显隐 → 标签 →（可选）皮肤 */

import {
    findWidget,
    refreshNodeSize,
    rememberUserSize,
    setWidgetVisible,
} from "./widget_utils.js";
import { ensureDynamic, refreshDynamic } from "../dynamic/dynamic_controller.js";
import { rememberInputCatalog } from "../dynamic/input_presence.js";
import { ensureSections, refreshNodeUi } from "../sections/section_controller.js";
import { applyKitLabels } from "../dynamic/labels.js";
import { isSkinEnabled } from "./skin_setting.js";
import { skinKitNodeWidgets } from "../ui/native_skin.js";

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
 * 清除节点上排队的延迟 refresh，避免叠爆。
 * @param {object} node
 */
function clearDeferredTimers(node) {
    const prev = node.__oskDeferTimers || [];
    for (const id of prev) {
        try {
            clearTimeout(id);
        } catch (_) {
            /* ignore */
        }
    }
    node.__oskDeferTimers = [];
}

/**
 * Vue 晚挂 DOM / 晚恢复口时：必须再跑 refreshDynamic（与皮肤无关）。
 * @param {object} node
 * @param {object} config
 * @param {number[]} delays
 */
function scheduleDynamicRetries(node, config, delays) {
    clearDeferredTimers(node);
    node.__oskDeferTimers = delays.map((ms) =>
        setTimeout(() => {
            try {
                // 只做动态口 + 显隐 + 钉高；皮肤由 skinKitNodeWidgets 内部判断开关
                refreshDynamic(node, config);
                refreshNodeUi(node, config);
                refreshDynamic(node, config);
                rehideCountWatches(node, config);
                applyKitLabels(node, config);
                if (isSkinEnabled()) {
                    skinKitNodeWidgets(node, config);
                }
                refreshNodeSize(node);
            } catch (err) {
                console.warn("[OdinSamKit] deferred refresh failed", err);
            }
        }, ms)
    );
}

/**
 * 真正执行一次 refresh（不做防抖）。
 * 皮肤开关只影响换肤；linkChains / countSync / visibility 始终执行。
 * @param {object} node
 * @param {object} config
 */
function refreshKitNow(node, config) {
    if (!node || !config) return;
    if (node.__oskRefreshing) {
        // 重入：合并到下一拍，禁止直接丢弃（否则链式口会停在全量 a–z）
        node.__oskRefreshPending = true;
        return;
    }
    node.__oskRefreshing = true;
    node.__oskRefreshPending = false;
    try {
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
        // 6) 图2 换肤（关皮肤时内部 no-op，不影响上面动态口）
        skinKitNodeWidgets(node, config);
        // 7) 钉高
        refreshNodeSize(node);
    } catch (err) {
        console.warn("[OdinSamKit] refreshKitNow failed", err);
    } finally {
        node.__oskRefreshing = false;
    }

    if (node.__oskRefreshPending) {
        node.__oskRefreshPending = false;
        refreshKit(node, config);
    }
}

/**
 * 对外 refresh：合并短时间连打（粘贴连线 / 显隐 / 折叠）。
 * @param {object} node
 * @param {object} config
 */
export function refreshKit(node, config) {
    if (!node || !config) return;
    node.__oskConfig = config;
    if (node.__oskRefreshTimer != null) {
        try {
            clearTimeout(node.__oskRefreshTimer);
        } catch (_) {
            /* ignore */
        }
    }
    // 粘贴时 onConnectionsChange 会连发；合并到一帧后
    node.__oskRefreshTimer = setTimeout(() => {
        node.__oskRefreshTimer = null;
        try {
            refreshKitNow(node, config);
        } catch (err) {
            console.warn("[OdinSamKit] refreshKit failed", err);
        }
    }, 50);
}

/**
 * @param {object} node
 * @param {object} config
 */
export function ensureKit(node, config) {
    if (!node || !config) return;
    node.__oskConfig = config;

    // 粘贴时 onNodeCreated / nodeCreated / onConfigure 连打 → 合并
    if (node.__oskEnsureTimer != null) {
        try {
            clearTimeout(node.__oskEnsureTimer);
        } catch (_) {
            /* ignore */
        }
    }
    node.__oskEnsureTimer = setTimeout(() => {
        node.__oskEnsureTimer = null;
        try {
            rememberUserSize(node);
            rememberInputCatalog(node);

            const fullRefresh = () => refreshKit(node, config);
            ensureDynamic(node, config, fullRefresh);
            ensureSections(node, config, fullRefresh);
            refreshKitNow(node, config);

            // Vue 晚绑定会把 INPUT_TYPES 全量口加回来：必须再跑 refreshDynamic
            // （与皮肤开关无关；关皮肤时以前只重试 skin 导致链式口失效）
            if (!node.__oskDynamicRetryBound) {
                node.__oskDynamicRetryBound = true;
                scheduleDynamicRetries(node, config, [80, 250, 600, 1200]);
            } else {
                scheduleDynamicRetries(node, config, [100, 400]);
            }
        } catch (err) {
            console.warn("[OdinSamKit] ensureKit failed", err);
        }
    }, 0);
}
