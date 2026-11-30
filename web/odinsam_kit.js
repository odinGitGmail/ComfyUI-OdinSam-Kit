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
import { parseEmbeddedConfig, resolveConfig } from "./convention/parse_config.js";

const api = installGlobalApi(createGlobalApi());

const stylesheet = document.createElement("link");
stylesheet.rel = "stylesheet";
stylesheet.href = new URL("./css/odinsam_kit.css", import.meta.url).href;
document.head.append(stylesheet);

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
        setTimeout(() => {
            try {
                ensureKit(this, config);
            } catch (_) {}
        }, 0);
        return result;
    };

    const onConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function (info) {
        const result = onConfigure?.apply(this, arguments);
        setTimeout(() => {
            try {
                ensureKit(this, config);
                refreshKit(this, config);
            } catch (err) {
                console.warn(`[OdinSamKit] onConfigure failed for ${nodeData?.name}`, err);
            }
        }, 0);
        return result;
    };

    // 链式口依赖连线变化 → 必须增删，不能只 hide
    const onConnectionsChange = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function () {
        const result = onConnectionsChange?.apply(this, arguments);
        try {
            refreshKit(this, config);
        } catch (err) {
            console.warn(`[OdinSamKit] onConnectionsChange failed for ${nodeData?.name}`, err);
        }
        return result;
    };
}

app.registerExtension({
    name: EXTENSION_NAME,

    async setup() {
        console.info(`[OdinSamKit] ready v${KIT_VERSION}`);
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
