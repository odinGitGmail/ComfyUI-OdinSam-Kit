/**
 * 显示名解析（只改 label，不改内部 name）
 *
 * 优先级：
 *   自定义 resolver  >  linkChain.labelFrom(upstreamTitle)  >  静态 labels  >  原始 name
 */

import { findInput, findWidget } from "../core/widget_utils.js";
import { findOutput, isSlotLinked } from "./io_utils.js";
import { resolveChainNames } from "./link_chain.js";

/** @type {Map<string, Function>} */
const labelResolvers = new Map();

const DEFAULT_UPSTREAM_FORMAT = "{title}({name})";

/**
 * @param {string} nodeType
 * @param {(ctx: object) => (string|null|undefined)} fn
 */
export function registerLabelResolver(nodeType, fn) {
    if (!nodeType || typeof fn !== "function") {
        console.warn("[OdinSamKit] registerLabelResolver() ignored: invalid args");
        return false;
    }
    labelResolvers.set(String(nodeType), fn);
    return true;
}

/**
 * @param {string} nodeType
 */
export function unregisterLabelResolver(nodeType) {
    return labelResolvers.delete(String(nodeType));
}

/**
 * @param {string} nodeType
 */
export function getLabelResolver(nodeType) {
    return labelResolvers.get(String(nodeType)) || null;
}

/**
 * @param {string} format
 * @param {{title?: string, name: string}} vars
 */
export function formatLabel(format, vars) {
    const tpl = format || DEFAULT_UPSTREAM_FORMAT;
    return String(tpl)
        .replaceAll("{title}", vars.title ?? "")
        .replaceAll("{name}", vars.name ?? "");
}

/**
 * 从输入槽解析上游节点（兼容 links 为对象或 Map）。
 * @param {object} node
 * @param {object|null|undefined} input
 */
export function getUpstreamNode(node, input) {
    if (!node?.graph || !input || !isSlotLinked(input)) return null;

    const linkId = input.link;
    if (linkId == null) return null;

    let link = null;
    const links = node.graph.links;
    if (links) {
        if (typeof links.get === "function") {
            link = links.get(linkId);
        } else {
            link = links[linkId];
        }
    }
    if (!link) return null;

    const originId = link.origin_id ?? link.originId;
    if (originId == null) return null;
    return node.graph.getNodeById?.(originId) || null;
}

/**
 * @param {object} upstream
 */
export function readUpstreamTitle(upstream) {
    if (!upstream) return "";
    try {
        if (typeof upstream.getTitle === "function") {
            const t = upstream.getTitle();
            if (t != null && String(t).trim()) return String(t).trim();
        }
    } catch (_) {}
    if (upstream.title != null && String(upstream.title).trim()) {
        return String(upstream.title).trim();
    }
    if (upstream.type != null) return String(upstream.type);
    return "";
}

/**
 * 收集链式口上的 labelFrom 规则：name → chain 配置
 * @param {object} config
 */
function buildChainLabelRules(config) {
    /** @type {Map<string, object>} */
    const map = new Map();
    for (const chain of config.linkChains || []) {
        if (!chain) continue;
        const names = resolveChainNames(chain);
        for (const name of names) {
            map.set(name, chain);
        }
    }
    return map;
}

/**
 * 解析单个槽位最终显示名。
 * @param {object} node
 * @param {object} config
 * @param {string} slotName
 * @param {"input"|"output"|"widget"} side
 * @param {object|null} slot
 * @param {Map<string, object>} chainRules
 */
export function resolveSlotLabel(node, config, slotName, side, slot, chainRules) {
    const staticLabel =
        config.labels && config.labels[slotName] != null
            ? String(config.labels[slotName])
            : null;

    const typeName = node.comfyClass || node.type || "";
    const upstream = side === "input" ? getUpstreamNode(node, slot) : null;
    const upstreamTitle = readUpstreamTitle(upstream);

    const chain = chainRules.get(slotName) || null;
    let kitDefault = staticLabel || slotName;

    if (
        side === "input" &&
        chain &&
        chain.labelFrom === "upstreamTitle" &&
        upstreamTitle
    ) {
        kitDefault = formatLabel(chain.labelFormat || DEFAULT_UPSTREAM_FORMAT, {
            title: upstreamTitle,
            name: slotName,
        });
    }

    const resolver = getLabelResolver(typeName);
    if (resolver) {
        try {
            const custom = resolver({
                node,
                slotName,
                side,
                slot,
                upstreamNode: upstream,
                upstreamTitle,
                staticLabel,
                defaultLabel: kitDefault,
                chain,
                config,
            });
            if (custom != null && custom !== "") {
                return String(custom);
            }
        } catch (err) {
            console.warn("[OdinSamKit] label resolver failed", typeName, err);
        }
    }

    return kitDefault;
}

/**
 * 写入单个槽位 label。
 * @param {object} node
 * @param {string} name
 * @param {string} text
 * @param {"input"|"output"|"widget"|"auto"} [side]
 */
export function setSlotLabel(node, name, text, side = "auto") {
    if (!node || !name || text == null) return;
    const label = String(text);

    if (side === "input" || side === "auto") {
        const input = findInput(node, name);
        if (input) input.label = label;
    }
    if (side === "output" || side === "auto") {
        const output = findOutput(node, name);
        if (output) output.label = label;
    }
    if (side === "widget" || side === "auto") {
        const widget = findWidget(node, name);
        if (widget) widget.label = label;
    }
}

/**
 * 按完整优先级刷新节点上所有相关显示名。
 * @param {object} node
 * @param {object} config
 */
export function applyKitLabels(node, config) {
    if (!node || !config) return;

    const chainRules = buildChainLabelRules(config);
    const seen = new Set();

    const visit = (name, side, slot) => {
        if (!name || seen.has(`${side}:${name}`)) return;
        seen.add(`${side}:${name}`);
        const text = resolveSlotLabel(node, config, name, side, slot, chainRules);
        setSlotLabel(node, name, text, side);
    };

    for (const input of node.inputs || []) {
        if (input?.name) visit(input.name, "input", input);
    }
    for (const output of node.outputs || []) {
        if (output?.name) visit(output.name, "output", output);
    }
    for (const widget of node.widgets || []) {
        if (!widget?.name) continue;
        // 跳过 KIT 自己的分区头 / 按钮
        if (String(widget.name).startsWith("osk_")) continue;
        visit(widget.name, "widget", widget);
    }

    // 静态 labels 里可能指向尚未创建的口：记下无妨；有则已处理
    for (const name of Object.keys(config.labels || {})) {
        if (findInput(node, name)) visit(name, "input", findInput(node, name));
        else if (findOutput(node, name)) visit(name, "output", findOutput(node, name));
        else if (findWidget(node, name)) visit(name, "widget", findWidget(node, name));
    }
}

/**
 * 兼容旧调用：仅套静态 labels。
 * @param {object} node
 * @param {Record<string,string>|null|undefined} labels
 */
export function applyLabels(node, labels) {
    applyKitLabels(node, { labels: labels || {}, linkChains: [] });
}
