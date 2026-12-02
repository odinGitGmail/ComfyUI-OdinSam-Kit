/** 解析节点上的 OdinSamKit 声明 */

import { CONFIG_BEGIN, CONFIG_END } from "../core/constants.js";

function asStringArray(value) {
    return Array.isArray(value) ? value.map(String) : [];
}

function normalizeLinkChains(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((c) => c && typeof c === "object")
        .map((c) => {
            const labelFrom =
                c.labelFrom === "upstreamTitle" ? "upstreamTitle" : null;
            return {
                side: c.side === "output" ? "output" : "input",
                names: asStringArray(c.names),
                letters: typeof c.letters === "string" ? c.letters : null,
                type: c.type != null ? String(c.type) : "*",
                min: Number(c.min) || 1,
                max: c.max != null ? Number(c.max) : undefined,
                labelFrom,
                labelFormat:
                    labelFrom && c.labelFormat != null
                        ? String(c.labelFormat)
                        : labelFrom
                          ? "{title}({name})"
                          : null,
            };
        })
        .filter((c) => c.names.length || c.letters);
}

function normalizeCountSync(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((r) => r && typeof r === "object" && r.watch)
        .map((r) => ({
            watch: String(r.watch),
            min: Number(r.min) || 1,
            max: Number(r.max) || 1,
            outputs:
                r.outputs && typeof r.outputs === "object"
                    ? {
                          prefix: String(r.outputs.prefix || ""),
                          type: r.outputs.type != null ? String(r.outputs.type) : "*",
                          start: Number(r.outputs.start) || 1,
                          labelPrefix:
                              r.outputs.labelPrefix != null
                                  ? String(r.outputs.labelPrefix)
                                  : null,
                      }
                    : null,
            widgets:
                r.widgets && typeof r.widgets === "object"
                    ? {
                          prefix: String(r.widgets.prefix || ""),
                          start: Number(r.widgets.start) || 1,
                          labelPrefix:
                              r.widgets.labelPrefix != null
                                  ? String(r.widgets.labelPrefix)
                                  : null,
                      }
                    : null,
        }))
        .filter((r) => r.outputs?.prefix || r.widgets?.prefix);
}

function normalizeCountButtons(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((b) => b && typeof b === "object" && b.watch)
        .map((b) => ({
            watch: String(b.watch),
            plusLabel: b.plusLabel != null ? String(b.plusLabel) : "+",
            minusLabel: b.minusLabel != null ? String(b.minusLabel) : "-",
            plusName: b.plusName != null ? String(b.plusName) : undefined,
            minusName: b.minusName != null ? String(b.minusName) : undefined,
            hideWatch: Boolean(b.hideWatch),
            min: b.min != null ? Number(b.min) : undefined,
            max: b.max != null ? Number(b.max) : undefined,
        }));
}

function normalizeLabels(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
        if (k && v != null) out[String(k)] = String(v);
    }
    return out;
}

/**
 * 规范化配置，过滤非法字段。
 * @param {any} raw
 * @returns {object|null}
 */
/**
 * 可选 grow：声明的控件吃节点多余高度（如底部预览）。
 * @param {any} raw
 * @returns {{ widgets: string[], minHeight: number|null }}
 */
function normalizeGrow(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return { widgets: [], minHeight: null };
    }
    const widgets = asStringArray(raw.widgets).filter(Boolean);
    let minHeight = null;
    if (raw.minHeight != null && Number.isFinite(Number(raw.minHeight))) {
        minHeight = Math.max(40, Math.floor(Number(raw.minHeight)));
    }
    return { widgets, minHeight };
}

/**
 * 节点外框高度策略：缺省 content（锁回内容高）；free = KIT 不改高度。
 * @param {any} raw
 * @returns {{ height: "content"|"free" }}
 */
function normalizeSize(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return { height: "content" };
    }
    return {
        height: raw.height === "free" ? "free" : "content",
    };
}

export function normalizeConfig(raw) {
    if (!raw || typeof raw !== "object") return null;

    const sections = Array.isArray(raw.sections)
        ? raw.sections
              .filter((s) => s && typeof s === "object" && s.id && s.title)
              .map((s) => ({
                  id: String(s.id),
                  title: String(s.title),
                  widgets: asStringArray(s.widgets),
                  inputs: asStringArray(s.inputs),
                  defaultCollapsed: Boolean(s.defaultCollapsed),
              }))
        : [];

    const visibility = Array.isArray(raw.visibility)
        ? raw.visibility
              .filter((r) => r && typeof r === "object" && r.watch)
              .map((r) => ({
                  watch: String(r.watch),
                  equals: Array.isArray(r.equals) ? r.equals.map(String) : null,
                  notEquals: Array.isArray(r.notEquals) ? r.notEquals.map(String) : null,
                  showInputs: asStringArray(r.showInputs),
                  showWidgets: asStringArray(r.showWidgets),
              }))
        : [];

    const linkChains = normalizeLinkChains(raw.linkChains);
    const countSync = normalizeCountSync(raw.countSync);
    const countButtons = normalizeCountButtons(raw.countButtons);
    const labels = normalizeLabels(raw.labels);
    const grow = normalizeGrow(raw.grow);
    const size = normalizeSize(raw.size);

    const hasAnything =
        sections.length ||
        visibility.length ||
        linkChains.length ||
        countSync.length ||
        countButtons.length ||
        Object.keys(labels).length ||
        (grow.widgets && grow.widgets.length) ||
        size.height === "free";

    if (!hasAnything) return null;

    return {
        version: Number(raw.version) || 1,
        sections,
        visibility,
        linkChains,
        countSync,
        countButtons,
        labels,
        grow,
        size,
    };
}

/**
 * 从 DESCRIPTION 文本提取嵌入配置。
 * @param {string|null|undefined} description
 * @returns {object|null}
 */
export function parseEmbeddedConfig(description) {
    if (!description || typeof description !== "string") return null;

    const start = description.indexOf(CONFIG_BEGIN);
    const end = description.indexOf(CONFIG_END);
    if (start < 0 || end < 0 || end <= start) return null;

    const raw = description.slice(start + CONFIG_BEGIN.length, end).trim();
    try {
        return normalizeConfig(JSON.parse(raw));
    } catch (_) {
        console.warn("[OdinSamKit] invalid embedded config JSON");
        return null;
    }
}

/**
 * 合并注册表配置与 DESCRIPTION 配置；注册表优先。
 * @param {object|null} registered
 * @param {object|null} embedded
 */
export function resolveConfig(registered, embedded) {
    return normalizeConfig(registered) || normalizeConfig(embedded);
}
