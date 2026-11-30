/** 分区展开状态读写（写入 node.properties，随工作流保存） */

import { PROP_KEY } from "../core/constants.js";

function ensureBag(node) {
    if (!node.properties || typeof node.properties !== "object") {
        node.properties = {};
    }
    if (!node.properties[PROP_KEY] || typeof node.properties[PROP_KEY] !== "object") {
        node.properties[PROP_KEY] = { collapsed: {} };
    }
    if (
        !node.properties[PROP_KEY].collapsed ||
        typeof node.properties[PROP_KEY].collapsed !== "object"
    ) {
        node.properties[PROP_KEY].collapsed = {};
    }
    return node.properties[PROP_KEY];
}

/**
 * 读取某分区是否折叠。
 * @param {object} node
 * @param {string} sectionId
 * @param {boolean} defaultCollapsed
 */
export function isSectionCollapsed(node, sectionId, defaultCollapsed = false) {
    const bag = ensureBag(node).collapsed;
    if (Object.prototype.hasOwnProperty.call(bag, sectionId)) {
        return Boolean(bag[sectionId]);
    }
    return Boolean(defaultCollapsed);
}

/**
 * 写入某分区折叠状态。
 * @param {object} node
 * @param {string} sectionId
 * @param {boolean} collapsed
 */
export function setSectionCollapsed(node, sectionId, collapsed) {
    ensureBag(node).collapsed[sectionId] = Boolean(collapsed);
}

/**
 * 用配置里的 defaultCollapsed 初始化尚未记录的分区。
 * @param {object} node
 * @param {Array} sections
 */
export function seedDefaults(node, sections) {
    const bag = ensureBag(node).collapsed;
    for (const section of sections || []) {
        if (!Object.prototype.hasOwnProperty.call(bag, section.id)) {
            bag[section.id] = Boolean(section.defaultCollapsed);
        }
    }
}
