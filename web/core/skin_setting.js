/**
 * 皮肤开关：Comfy 设置项 + 运行时开关。
 * 默认关闭；关闭时不建壳、不启用皮肤 CSS。
 */

import { app } from "../../scripts/app.js";
import { EXTENSION_NAME } from "./constants.js";

/** @type {string} */
export const SKIN_SETTING_ID = `${EXTENSION_NAME}.EnableSkin`;

/** 落地默认：禁用 */
export const SKIN_DEFAULT_ENABLED = false;

/** @type {HTMLLinkElement|null} */
let stylesheetEl = null;

/** @type {Set<(enabled: boolean) => void>} */
const listeners = new Set();

/**
 * @param {HTMLLinkElement} el
 */
export function bindSkinStylesheet(el) {
    stylesheetEl = el;
    syncSkinStylesheet(isSkinEnabled());
}

/**
 * @returns {boolean}
 */
export function isSkinEnabled() {
    try {
        const v = app.extensionManager?.setting?.get?.(SKIN_SETTING_ID);
        if (typeof v === "boolean") return v;
    } catch (_) {
        /* ignore */
    }
    try {
        const v = app.ui?.settings?.getSettingValue?.(SKIN_SETTING_ID);
        if (typeof v === "boolean") return v;
    } catch (_) {
        /* ignore */
    }
    return SKIN_DEFAULT_ENABLED;
}

/**
 * @param {boolean} enabled
 */
function syncSkinStylesheet(enabled) {
    if (stylesheetEl) {
        stylesheetEl.disabled = !enabled;
    }
    try {
        document.documentElement.classList.toggle("osk-skin-on", !!enabled);
        document.documentElement.classList.toggle("osk-skin-off", !enabled);
    } catch (_) {
        /* ignore */
    }
}

/**
 * 对图上所有已挂 KIT 的节点补/跳过换肤。
 * @param {boolean} enabled
 */
function reskinAllKitNodes(enabled) {
    const graph = app.graph;
    const nodes = graph?._nodes || graph?.nodes || [];
    for (const node of nodes) {
        if (!node?.__oskConfig) continue;
        try {
            if (enabled) {
                // 动态 import 避免循环依赖：apply_kit → native_skin → skin_setting
                import("../ui/native_skin.js").then((m) => {
                    m.skinKitNodeWidgets(node, node.__oskConfig);
                });
            }
        } catch (_) {
            /* ignore */
        }
    }
}

/**
 * 业务节点订阅皮肤开关变化（关皮肤前会先回调，随后整页刷新）。
 * @param {(enabled: boolean) => void} fn
 * @returns {() => void} unsubscribe
 */
export function onSkinEnabledChange(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/**
 * @param {boolean} enabled
 */
function notifySkinListeners(enabled) {
    for (const fn of [...listeners]) {
        try {
            fn(Boolean(enabled));
        } catch (err) {
            console.warn("[OdinSamKit] skin listener failed", err);
        }
    }
}

/**
 * 设置变更后应用：关皮肤建议刷新，避免壳残留。
 * @param {boolean} enabled
 */
export function onSkinSettingChanged(enabled) {
    const on = Boolean(enabled);
    syncSkinStylesheet(on);
    notifySkinListeners(on);
    if (on) {
        reskinAllKitNodes(true);
        return;
    }
    // 关掉后壳还在 DOM 里，刷新最干净
    try {
        window.location.reload();
    } catch (_) {
        /* ignore */
    }
}

/**
 * 声明式设置项（给 app.registerExtension({ settings })）。
 */
export function getSkinSettingDescriptor() {
    return {
        id: SKIN_SETTING_ID,
        name: "启用皮肤 UI",
        type: "boolean",
        defaultValue: SKIN_DEFAULT_ENABLED,
        tooltip:
            "关闭后 KIT 仍保留分区/显隐/链式口等功能，但不套黑底行壳与皮肤样式。关闭时会刷新页面以清掉已套壳。",
        onChange: (value) => {
            onSkinSettingChanged(Boolean(value));
        },
    };
}
