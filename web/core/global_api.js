/** 挂载 window.OdinSamKit，供探测与运行时注册 */

import { KIT_NAME, KIT_VERSION } from "./constants.js";
import { normalizeConfig } from "../convention/parse_config.js";
import {
    getLabelResolver,
    registerLabelResolver,
    setSlotLabel,
    unregisterLabelResolver,
} from "../dynamic/labels.js";

const registry = new Map();

/**
 * @returns {object}
 */
export function createGlobalApi() {
    return {
        name: KIT_NAME,
        version: KIT_VERSION,
        /**
         * 运行时为某节点类型注册配置（优先级高于 DESCRIPTION 嵌入）。
         * @param {string} nodeType
         * @param {object} config
         */
        register(nodeType, config) {
            const normalized = normalizeConfig(config);
            if (!nodeType || !normalized) {
                console.warn("[OdinSamKit] register() ignored: invalid args");
                return false;
            }
            registry.set(String(nodeType), normalized);
            return true;
        },
        /**
         * @param {string} nodeType
         */
        getRegistered(nodeType) {
            return registry.get(String(nodeType)) || null;
        },
        /**
         * @param {string} nodeType
         */
        unregister(nodeType) {
            return registry.delete(String(nodeType));
        },
        listRegistered() {
            return Array.from(registry.keys());
        },

        /**
         * 少数节点自控显示名：注册后优先于 KIT 默认。
         * fn 返回 null/undefined/"" 时回退 KIT 默认。
         * @param {string} nodeType
         * @param {(ctx: object) => (string|null|undefined)} fn
         */
        registerLabelResolver,

        /**
         * @param {string} nodeType
         */
        unregisterLabelResolver,

        /**
         * @param {string} nodeType
         */
        getLabelResolver,

        /**
         * 临时写入单个槽位 label（下次 refresh 仍会按优先级重算）。
         */
        setSlotLabel,
    };
}

/**
 * 幂等挂载到 window。
 * @param {object} api
 */
export function installGlobalApi(api) {
    const previous = window.OdinSamKit;
    if (previous && previous.version && previous.version !== api.version) {
        console.info(
            `[OdinSamKit] replacing global API ${previous.version} -> ${api.version}`
        );
    }
    window.OdinSamKit = api;
    return api;
}
