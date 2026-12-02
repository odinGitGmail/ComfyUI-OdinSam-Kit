/** 挂载 window.OdinSamKit，供探测与运行时注册 */

import { KIT_NAME, KIT_VERSION } from "./constants.js";
import { normalizeConfig } from "../convention/parse_config.js";
import {
    getLabelResolver,
    registerLabelResolver,
    setSlotLabel,
    unregisterLabelResolver,
} from "../dynamic/labels.js";
import {
    createOskButtonEl,
    createOskButtonRowEl,
    ensureOskButtonRowWidget,
    ensureOskButtonWidget,
} from "../ui/button.js";
import {
    createSectionHeaderWidget,
    pinSectionHeaderSize,
} from "../ui/section.js";
import { refreshNodeSize } from "../layout/size.js";
import {
    SKIN_DEFAULT_ENABLED,
    SKIN_SETTING_ID,
    isSkinEnabled,
    onSkinEnabledChange,
} from "./skin_setting.js";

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

        /** 创建单个按钮 DOM */
        createButton: createOskButtonEl,
        /** 创建一行多按钮 DOM */
        createButtonRow: createOskButtonRowEl,
        /** 节点上挂单个按钮控件 */
        ensureButtonWidget: ensureOskButtonWidget,
        /** 节点上挂一行 +/- 按钮（推荐） */
        ensureButtonRowWidget: ensureOskButtonRowWidget,
        /** 分区标题（DOM） */
        createSectionHeaderWidget,
        pinSectionHeaderSize,
        /** 贴内容收高 */
        refreshNodeSize,

        /**
         * 皮肤 UI 开关（设置项 id / 默认值 / 查询 / 订阅）。
         * 自绘套壳的业务节点必须先问 isSkinEnabled()，关闭时不要强挂 odinsam_kit.css。
         */
        skin: {
            settingId: SKIN_SETTING_ID,
            defaultEnabled: SKIN_DEFAULT_ENABLED,
            isEnabled: isSkinEnabled,
            onChange: onSkinEnabledChange,
        },
        /** @deprecated 请用 skin.isEnabled；保留短名方便探测 */
        isSkinEnabled,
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
