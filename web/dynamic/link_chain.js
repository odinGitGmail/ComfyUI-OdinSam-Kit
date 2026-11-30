/**
 * 链式接线口：接上 a 才出现 b（真实增删槽位，禁止 hide）
 * 语义对齐 FormatPaths：
 *   wantCount = min(max, max(min, highestLinked + 2))
 *
 * 分区折叠协同：若某链名属于已折叠分区，则对该口 remove（未接线）或 hide（已接线）；
 * 展开后再走正常 sync。
 */

import { findInput, setInputVisible } from "../core/widget_utils.js";
import { findInputIndex, isSlotLinked } from "./io_utils.js";

/**
 * @param {object} chain
 * @returns {string[]}
 */
export function resolveChainNames(chain) {
    if (Array.isArray(chain?.names) && chain.names.length) {
        return chain.names.map(String);
    }
    if (typeof chain?.letters === "string" && chain.letters.length) {
        const text = chain.letters.trim();
        const range = /^([a-z])-([a-z])$/i.exec(text);
        if (range) {
            const from = range[1].toLowerCase().charCodeAt(0);
            const to = range[2].toLowerCase().charCodeAt(0);
            const out = [];
            for (let c = Math.min(from, to); c <= Math.max(from, to); c++) {
                out.push(String.fromCharCode(c));
            }
            return out;
        }
        return text.toLowerCase().split("").filter((ch) => /[a-z]/.test(ch));
    }
    return [];
}

/**
 * 折叠分区内的链式口：未接线 remove；已接线保留但 hide（不断线）。
 * @param {object} node
 * @param {string[]} names
 * @param {Set<string>} suppressedNames
 */
function suppressCollapsedChainSlots(node, names, suppressedNames) {
    if (!suppressedNames?.size) return;

    for (let i = names.length - 1; i >= 0; i--) {
        const name = names[i];
        if (!suppressedNames.has(name)) continue;

        const idx = findInputIndex(node, name);
        if (idx < 0) continue;

        if (isSlotLinked(node.inputs[idx])) {
            // 已接线不能 remove，只能 hide（不断线）
            setInputVisible(node.inputs[idx], false);
            continue;
        }
        node.removeInput(idx);
    }
}

/**
 * 同步一条 input 链：只 addInput / removeInput（折叠名除外）。
 * @param {object} node
 * @param {object} chain
 * @param {Set<string>} [suppressedNames] 已折叠分区中的链名
 */
export function syncLinkChain(node, chain, suppressedNames = null) {
    if (!node || chain?.side === "output") {
        if (chain?.side === "output") return;
    }

    const names = resolveChainNames(chain);
    if (!names.length) return;

    if (!node.inputs) node.inputs = [];

    // 先处理折叠压制（remove / hide）
    suppressCollapsedChainSlots(node, names, suppressedNames);

    const type = chain.type || "*";
    const minCount = Math.max(1, Number(chain.min) || 1);
    const maxCount = Math.min(names.length, Number(chain.max) || names.length);

    let highestLinked = -1;
    for (let i = 0; i < names.length; i++) {
        if (isSlotLinked(findInput(node, names[i]))) {
            highestLinked = i;
        }
    }

    const wantCount = Math.min(maxCount, Math.max(minCount, highestLinked + 2));

    // 从末尾删掉超出 wantCount 的未接端口
    for (let i = names.length - 1; i >= wantCount; i--) {
        const name = names[i];
        if (suppressedNames?.has(name)) continue; // 已在 suppress 阶段处理
        const idx = findInputIndex(node, name);
        if (idx < 0) continue;
        if (isSlotLinked(node.inputs[idx])) continue;
        node.removeInput(idx);
    }

    // 按序补齐到 wantCount（跳过已折叠名）
    for (let i = 0; i < wantCount; i++) {
        const name = names[i];
        if (suppressedNames?.has(name)) continue;
        if (findInput(node, name)) {
            // 展开后确保可见
            setInputVisible(findInput(node, name), true);
            continue;
        }
        node.addInput(name, type);
    }
}

/**
 * @param {object} node
 * @param {object[]} chains
 * @param {Set<string>} [suppressedNames]
 */
export function syncAllLinkChains(node, chains, suppressedNames = null) {
    for (const chain of chains || []) {
        syncLinkChain(node, chain, suppressedNames);
    }
}

/**
 * @param {object} config
 * @returns {Set<string>}
 */
export function collectAllChainNames(config) {
    const set = new Set();
    for (const chain of config?.linkChains || []) {
        for (const name of resolveChainNames(chain)) set.add(name);
    }
    return set;
}

/**
 * 已折叠分区里声明的链式口名（供 sync 时 remove）。
 * @param {object} node
 * @param {object} config
 * @param {(node:object,id:string,def?:boolean)=>boolean} isCollapsedFn
 * @returns {Set<string>}
 */
export function collectSuppressedChainNames(node, config, isCollapsedFn) {
    const chainNames = collectAllChainNames(config);
    const suppressed = new Set();
    if (!chainNames.size || typeof isCollapsedFn !== "function") return suppressed;

    for (const section of config?.sections || []) {
        if (!isCollapsedFn(node, section.id, section.defaultCollapsed)) continue;
        for (const name of section.inputs || []) {
            if (chainNames.has(name)) suppressed.add(name);
        }
    }
    return suppressed;
}
