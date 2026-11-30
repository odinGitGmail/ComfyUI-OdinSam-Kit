/** 动态接线口共用工具（增删，不做 hide） */

/**
 * @param {object|null|undefined} slot
 */
export function isSlotLinked(slot) {
    if (!slot) return false;
    if (slot.link != null && slot.link !== undefined) return true;
    if (Array.isArray(slot.links) && slot.links.length > 0) return true;
    return false;
}

/**
 * @param {object} node
 * @param {string} name
 */
export function findOutput(node, name) {
    return (node.outputs || []).find((out) => out?.name === name) || null;
}

/**
 * @param {object} node
 * @param {string} name
 */
export function findInputIndex(node, name) {
    return (node.inputs || []).findIndex((inp) => inp?.name === name);
}

/**
 * @param {object} node
 * @param {string} name
 */
export function findOutputIndex(node, name) {
    return (node.outputs || []).findIndex((out) => out?.name === name);
}

/**
 * 生成编号名称：prefix + (start + i)
 * @param {string} prefix
 * @param {number} start
 * @param {number} index0
 */
export function numberedName(prefix, start, index0) {
    return `${prefix}${start + index0}`;
}
