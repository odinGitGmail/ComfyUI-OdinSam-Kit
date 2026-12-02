/**
 * OdinSamKit 前端入口
 * - 挂载 window.OdinSamKit
 * - 分区折叠 / 按值显隐（hide）
 * - 链式口 / 计数输出口（add·remove）
 */

import { app } from "../../scripts/app.js";
import { ensureKit, refreshKit } from "./core/apply_kit.js";
import { EXTENSION_NAME, KIT_VERSION } from "./core/constants.js";
import { createGlobalApi, installGlobalApi } from "./core/global_api.js";
import {
    bindSkinStylesheet,
    getSkinSettingDescriptor,
    isSkinEnabled,
} from "./core/skin_setting.js";
import { parseEmbeddedConfig, resolveConfig } from "./convention/parse_config.js";

const api = installGlobalApi(createGlobalApi());
try {
    window.__OSK_KIT_VERSION = KIT_VERSION;
} catch (_) {
    /* ignore */
}

const stylesheet = document.createElement("link");
stylesheet.id = "osk-kit-skin-css";
stylesheet.rel = "stylesheet";
stylesheet.href = new URL("./css/odinsam_kit.css", import.meta.url).href;
// 默认禁用皮肤：先挂上再按设置开关 disabled
stylesheet.disabled = !isSkinEnabled();
document.head.append(stylesheet);
bindSkinStylesheet(stylesheet);

/**
 * @param {object} nodeData
 */
function configForNodeData(nodeData) {
    if (!nodeData?.name) return null;
    const registered = api.getRegistered(nodeData.name);
    const embedded = parseEmbeddedConfig(nodeData.description);
    return resolveConfig(registered, embedded);
}

/**
 * @param {object} nodeType
 * @param {object} nodeData
 * @param {object} config
 */
function bindNodeType(nodeType, nodeData, config) {
    if (nodeType.prototype.__oskKitBound) return;
    nodeType.prototype.__oskKitBound = true;

    const onNodeCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
        const result = onNodeCreated?.apply(this, arguments);
        try {
            ensureKit(this, config);
        } catch (err) {
            console.warn(`[OdinSamKit] onNodeCreated failed for ${nodeData?.name}`, err);
        }
        return result;
    };

    const onConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function (info) {
        const result = onConfigure?.apply(this, arguments);
        try {
            // ensureKit 已防抖并内含 refresh；粘贴时不要再叠一次 refreshKit
            ensureKit(this, config);
        } catch (err) {
            console.warn(`[OdinSamKit] onConfigure failed for ${nodeData?.name}`, err);
        }
        return result;
    };

    // 链式口依赖连线变化 → 必须增删，不能只 hide
    // 粘贴恢复连线会连发本回调：refreshKit 内部已 50ms 合并
    const onConnectionsChange = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function () {
        const result = onConnectionsChange?.apply(this, arguments);
        try {
            if (this.__oskRefreshing || this.__oskEnsureTimer != null) {
                // 创建/ensure 过程中的连线风暴：只排队一次 refresh
                refreshKit(this, config);
                return result;
            }
            refreshKit(this, config);
        } catch (err) {
            console.warn(`[OdinSamKit] onConnectionsChange failed for ${nodeData?.name}`, err);
        }
        return result;
    };
}

app.registerExtension({
    name: EXTENSION_NAME,

    // 设置 → OdinSamKit：启用皮肤 UI（默认关）
    settings: [getSkinSettingDescriptor()],

    async setup() {
        // 设置系统就绪后再同步一次 CSS disabled（默认禁用）
        try {
            bindSkinStylesheet(stylesheet);
        } catch (_) {
            /* ignore */
        }
        console.info(
            `[OdinSamKit] ready v${KIT_VERSION} skin=${isSkinEnabled() ? "on" : "off"}`
        );
    },

    async beforeRegisterNodeDef(nodeType, nodeData) {
        const config = configForNodeData(nodeData);
        if (!config) return;
        bindNodeType(nodeType, nodeData, config);
    },

    async nodeCreated(node) {
        const typeName = node?.comfyClass || node?.type;
        if (!typeName) return;

        const registered = api.getRegistered(typeName);
        const embedded = parseEmbeddedConfig(node?.constructor?.nodeData?.description);
        const config = resolveConfig(registered, embedded) || node.__oskConfig;
        if (!config) return;

        try {
            ensureKit(node, config);
        } catch (err) {
            console.warn("[OdinSamKit] nodeCreated enhance failed", err);
        }
    },
});

api.refreshNode = refreshKit;
api.ensureKit = ensureKit;
