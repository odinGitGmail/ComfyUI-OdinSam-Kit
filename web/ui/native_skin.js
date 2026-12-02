/**
 * KIT 节点换肤入口：自建整行 div 壳（label 左亮白 + 值右对齐无底无边）。
 * 原 widget 隐藏外观但仍序列化；不 redefine value。
 *
 * 注意：不再用 MutationObserver 触发整页换肤。
 * 粘贴/连线时 DOM 突变极多，观察器会与 Vue、hideSourceVisual 互撞卡死。
 * 动态显隐只靠 refreshKit + 有限次延迟补跑。
 */

import { isSkinEnabled } from "../core/skin_setting.js";
import { ensureAllShellRows } from "./shell_row.js";
import { NODE } from "./theme.js";

/** @type {WeakMap<object, number[]>} */
const RETRY_TIMERS = new WeakMap();

/** @type {WeakMap<object, number>} */
const LAST_PASS_AT = new WeakMap();

const MIN_PASS_INTERVAL_MS = 120;

/**
 * @param {object} node
 * @returns {HTMLElement|null}
 */
function findNodeEl(node) {
    try {
        return (
            document.querySelector(`.lg-node[data-node-id="${node.id}"]`) ||
            document.querySelector(`[data-node-id="${node.id}"]`)
        );
    } catch (_) {
        return null;
    }
}

/**
 * 只统一节点体底（比行壳亮一档）；标题条 node.color 不动。
 * @param {object} node
 */
function applyNodeBodyColor(node) {
    if (!node || node.__oskBodyColorPinned) return;
    try {
        if (node.bgcolor != null) node.__oskPrevBgcolor = node.bgcolor;
        node.bgcolor = NODE.body;
        node.__oskBodyColorPinned = true;
    } catch (_) {
        /* ignore */
    }
}

/**
 * @param {object} node
 */
function markKitNodeEl(node) {
    const el = findNodeEl(node);
    if (!el) return null;
    el.classList.add("osk-kit-node", "osk-kit-shelled");
    el.dataset.oskKit = "1";
    applyNodeBodyColor(node);
    try {
        el.style.setProperty("--osk-node-body", NODE.body);
    } catch (_) {
        /* ignore */
    }
    return el;
}

/**
 * @param {object} node
 * @param {object} [config]
 * @param {{ force?: boolean }} [opt]
 */
function runShellPass(node, config, opt = {}) {
    const now = Date.now();
    const last = LAST_PASS_AT.get(node) || 0;
    if (!opt.force && now - last < MIN_PASS_INTERVAL_MS) return;
    LAST_PASS_AT.set(node, now);
    markKitNodeEl(node);
    ensureAllShellRows(node, config || node.__oskConfig);
}

/**
 * Vue 晚挂 DOM：有限次补跑。显隐变化依赖 refreshKit 调用本函数。
 * @param {object} node
 * @param {object} [config]
 */
function scheduleShellRetries(node, config) {
    const prev = RETRY_TIMERS.get(node) || [];
    for (const id of prev) {
        try {
            window.clearTimeout(id);
        } catch (_) {
            /* ignore */
        }
    }
    const next = [];
    // 次数少一点：粘贴时多个入口叠加也不至于打爆主线程
    for (const ms of [0, 120, 450]) {
        next.push(
            window.setTimeout(() => {
                try {
                    runShellPass(node, config, { force: true });
                } catch (_) {
                    /* ignore */
                }
            }, ms)
        );
    }
    RETRY_TIMERS.set(node, next);
}

/**
 * @param {object} node
 * @param {object} [config]
 */
export function skinKitNodeWidgets(node, config) {
    if (!node) return;
    if (config) node.__oskConfig = config;
    // 皮肤关闭：不建壳、不清已有壳（关开关时会整页刷新）
    if (!isSkinEnabled()) {
        node.__oskNativeSkinned = false;
        const prev = RETRY_TIMERS.get(node) || [];
        for (const id of prev) {
            try {
                window.clearTimeout(id);
            } catch (_) {
                /* ignore */
            }
        }
        RETRY_TIMERS.set(node, []);
        return;
    }
    node.__oskNativeSkinned = true;
    runShellPass(node, config, { force: true });
    scheduleShellRetries(node, config);
}
