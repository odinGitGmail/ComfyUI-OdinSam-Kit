/**
 * 固定业务口在场同步：sections / visibility 判定隐藏时真实 removeInput，
 * 需要显示时按 catalog 的 type 加回（现行 Vue 前端不认 input.hidden）。
 */

import { PROP_KEY } from "../core/constants.js";
import { findInput } from "../core/widget_utils.js";
import { findInputIndex } from "./io_utils.js";

/**
 * @param {object} node
 */
function ensurePropBag(node) {
    if (!node.properties || typeof node.properties !== "object") {
        node.properties = {};
    }
    if (!node.properties[PROP_KEY] || typeof node.properties[PROP_KEY] !== "object") {
        node.properties[PROP_KEY] = { collapsed: {} };
    }
    return node.properties[PROP_KEY];
}

/**
 * @param {object} node
 */
function ensureCatalogStore(node) {
    if (!node.__oskInputCatalog || typeof node.__oskInputCatalog !== "object") {
        node.__oskInputCatalog = Object.create(null);
    }
    if (!Array.isArray(node.__oskInputOrder)) {
        node.__oskInputOrder = [];
    }
}

/**
 * @param {object} node
 * @param {string} name
 * @param {{ type?: any, label?: any, shape?: any }} meta
 */
function writeCatalogEntry(node, name, meta) {
    const prev = node.__oskInputCatalog[name] || {};
    node.__oskInputCatalog[name] = {
        type:
            meta.type != null && meta.type !== ""
                ? meta.type
                : prev.type != null && prev.type !== ""
                  ? prev.type
                  : "*",
        label: meta.label != null ? meta.label : prev.label,
        shape: meta.shape != null ? meta.shape : prev.shape,
    };
    if (!node.__oskInputOrder.includes(name)) {
        node.__oskInputOrder.push(name);
    }
}

/**
 * 从 Comfy nodeData.input 补 type（工作流里口已被删时仍能加回）。
 * @param {object} node
 */
export function seedInputCatalogFromNodeData(node) {
    if (!node) return;
    ensureCatalogStore(node);
    const input =
        node.constructor?.nodeData?.input ||
        node.nodeData?.input ||
        null;
    if (!input || typeof input !== "object") return;

    for (const group of [input.required, input.optional]) {
        if (!group || typeof group !== "object") continue;
        for (const [name, spec] of Object.entries(group)) {
            const type = Array.isArray(spec) ? spec[0] : "*";
            if (!node.__oskInputCatalog[name]) {
                writeCatalogEntry(node, String(name), { type: type || "*" });
            } else if (
                node.__oskInputCatalog[name].type == null ||
                node.__oskInputCatalog[name].type === ""
            ) {
                writeCatalogEntry(node, String(name), { type: type || "*" });
            } else if (!node.__oskInputOrder.includes(String(name))) {
                node.__oskInputOrder.push(String(name));
            }
        }
    }
}

/**
 * 读出随工作流保存的 catalog。
 * @param {object} node
 */
export function loadPersistedInputCatalog(node) {
    if (!node) return;
    ensureCatalogStore(node);
    const bag = node.properties?.[PROP_KEY];
    const saved = bag?.inputCatalog;
    if (saved && typeof saved === "object") {
        for (const [name, meta] of Object.entries(saved)) {
            if (!meta || typeof meta !== "object") continue;
            writeCatalogEntry(node, String(name), meta);
        }
    }
    if (Array.isArray(bag?.inputOrder)) {
        for (const name of bag.inputOrder) {
            const n = String(name);
            if (!node.__oskInputOrder.includes(n)) node.__oskInputOrder.push(n);
        }
    }
}

/**
 * @param {object} node
 */
export function persistInputCatalog(node) {
    if (!node) return;
    ensureCatalogStore(node);
    const bag = ensurePropBag(node);
    bag.inputCatalog = { ...node.__oskInputCatalog };
    bag.inputOrder = [...node.__oskInputOrder];
}

/**
 * 记下当前口的 type，并维护首次见到的顺序。
 * @param {object} node
 * @param {Iterable<string>} [onlyNames] 若给出则只记这些名
 */
export function rememberInputCatalog(node, onlyNames = null) {
    if (!node) return;
    ensureCatalogStore(node);
    loadPersistedInputCatalog(node);
    seedInputCatalogFromNodeData(node);

    const filter = onlyNames ? new Set([...onlyNames].map(String)) : null;
    for (const inp of node.inputs || []) {
        const name = inp?.name != null ? String(inp.name) : "";
        if (!name) continue;
        if (filter && !filter.has(name)) continue;
        writeCatalogEntry(node, name, {
            type: inp.type != null && inp.type !== "" ? inp.type : "*",
            label: inp.label,
            shape: inp.shape,
        });
    }
    persistInputCatalog(node);
}

/**
 * 按 catalog 顺序重排当前 inputs（未登记的保持相对靠后）。
 * @param {object} node
 */
function reorderInputsByCatalog(node) {
    const list = node.inputs;
    const order = node.__oskInputOrder;
    if (!Array.isArray(list) || list.length < 2 || !order?.length) return;

    const byName = new Map();
    for (const inp of list) {
        if (inp?.name != null) byName.set(String(inp.name), inp);
    }

    const next = [];
    const used = new Set();
    for (const name of order) {
        const inp = byName.get(name);
        if (!inp) continue;
        next.push(inp);
        used.add(name);
    }
    for (const inp of list) {
        const name = inp?.name != null ? String(inp.name) : "";
        if (!name || used.has(name)) continue;
        next.push(inp);
    }

    if (next.length !== list.length) return;
    list.length = 0;
    list.push(...next);
}

/**
 * 同步管辖口的在场：应隐藏 → remove（含断线）；应显示 → add 回原 type。
 * @param {object} node
 * @param {Iterable<string>} managedNames
 * @param {Iterable<string>} visibleNames
 */
export function syncInputPresence(node, managedNames, visibleNames) {
    if (!node) return;
    if (!node.inputs) node.inputs = [];

    const managed = new Set([...managedNames || []].map(String));
    const visible = new Set([...visibleNames || []].map(String));
    if (!managed.size) return;

    rememberInputCatalog(node, managed);

    for (let i = node.inputs.length - 1; i >= 0; i--) {
        const name = node.inputs[i]?.name != null ? String(node.inputs[i].name) : "";
        if (!managed.has(name)) continue;
        if (visible.has(name)) continue;
        try {
            node.removeInput(i);
        } catch (err) {
            console.warn("[OdinSamKit] removeInput failed", name, err);
        }
    }

    for (const name of visible) {
        if (!managed.has(name)) continue;
        if (findInput(node, name)) continue;

        const meta = node.__oskInputCatalog[name] || { type: "*" };
        const type = meta.type != null && meta.type !== "" ? meta.type : "*";
        try {
            node.addInput(name, type);
            const added = findInput(node, name);
            if (added) {
                if (meta.label != null && meta.label !== "") {
                    added.label = meta.label;
                }
                if (meta.shape != null) {
                    added.shape = meta.shape;
                }
            }
        } catch (err) {
            console.warn("[OdinSamKit] addInput failed", name, type, err);
        }
    }

    reorderInputsByCatalog(node);
    persistInputCatalog(node);
}

/**
 * 收集 sections / visibility 管辖的非链式口，并算出当前应在场集合。
 * @param {object} node
 * @param {object} config
 * @param {{
 *   controlledInputs: Set<string>,
 *   inputs: Set<string>,
 * }} evaluation
 * @param {Set<string>} chainNames
 * @param {(node:object, id:string, def?:boolean)=>boolean} isCollapsedFn
 * @returns {{ managed: Set<string>, visible: Set<string> }}
 */
export function resolveManagedInputPresence(
    node,
    config,
    evaluation,
    chainNames,
    isCollapsedFn
) {
    const managed = new Set();
    const collapsedNames = new Set();

    for (const section of config?.sections || []) {
        const collapsed = Boolean(
            isCollapsedFn?.(node, section.id, section.defaultCollapsed)
        );
        for (const raw of section.inputs || []) {
            const name = String(raw);
            if (chainNames?.has(name)) continue;
            managed.add(name);
            if (collapsed) collapsedNames.add(name);
        }
    }

    const controlled = new Set(
        [...(evaluation?.controlledInputs || [])].map(String)
    );
    const ruleVisible = new Set([...(evaluation?.inputs || [])].map(String));

    for (const n of controlled) {
        if (chainNames?.has(n)) continue;
        managed.add(n);
    }

    const visible = new Set();
    for (const name of managed) {
        if (collapsedNames.has(name)) continue;
        if (controlled.has(name)) {
            if (ruleVisible.has(name)) visible.add(name);
            continue;
        }
        visible.add(name);
    }

    return { managed, visible };
}

/**
 * @param {object} node
 * @param {string} name
 * @returns {boolean}
 */
export function hasManagedInput(node, name) {
    return findInputIndex(node, name) >= 0;
}
