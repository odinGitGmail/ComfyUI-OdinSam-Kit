/**
 * 方案 A 核心：自建整行 div 壳。
 * 一行黑底圆角 = 左 label（亮白）+ 右值（无底无边，右对齐）。
 * 原 widget 只负责存值 / callback / 序列化；壳 serialize:false。
 */

import { findWidget } from "../core/widget_utils.js";
import { ROW_H, TEXT_MIN_H } from "../layout/metrics.js";
import { clearDomHostChrome, pinDomWidgetHeight } from "./dom_host.js";
import { createOskToggleEl, paintOskToggle } from "./toggle.js";
import { createOskWidgetRow, paintPlainControl } from "./widget_row.js";

export const SHELL_PREFIX = "osk_shell__";

/**
 * @param {string} sourceName
 */
export function shellNameFor(sourceName) {
    return `${SHELL_PREFIX}${sourceName}`;
}

/**
 * @param {object|null|undefined} widget
 */
export function isShellWidget(widget) {
    return Boolean(
        widget &&
            (widget.type === "osk_shell" ||
                String(widget.name || "").startsWith(SHELL_PREFIX))
    );
}

/**
 * @param {object} widget
 */
export function isReplacedSourceWidget(widget) {
    return Boolean(widget?.__oskReplacedByShell);
}

/**
 * @param {object} node
 * @param {object} widget
 * @param {*} next
 */
function commitToSource(node, widget, next) {
    if (!widget) return;
    const old = widget.value;
    if (Object.is(old, next)) return;
    widget.value = next;
    try {
        widget.callback?.(next, node, widget);
    } catch (_) {
        /* ignore */
    }
    try {
        node.onWidgetChanged?.(widget.name, next, old, widget);
    } catch (_) {
        /* ignore */
    }
    node.setDirtyCanvas?.(true, true);
}

/**
 * @param {object} widget
 */
function detectKind(widget) {
    const t = String(widget?.type || "").toLowerCase();
    if (t === "button") return "button";
    if (t === "toggle" || t === "boolean" || t === "bool") return "toggle";
    if (typeof widget?.value === "boolean" && t !== "number" && t !== "slider") {
        return "toggle";
    }
    if (t === "customtext") return "multiline";
    if (widget?.options?.multiline === true) return "multiline";
    if (t === "number" || t === "slider") return "number";
    if (t === "combo") return "combo";
    if (Array.isArray(widget?.options?.values)) return "combo";
    if (typeof widget?.options?.values === "function") return "combo";
    if (widget?.inputEl?.tagName === "TEXTAREA") {
        return widget?.options?.multiline ? "multiline" : "text";
    }
    if (typeof widget?.value === "number" && widget?.options && ("min" in widget.options || "max" in widget.options || "step" in widget.options)) {
        return "number";
    }
    return "text";
}

/**
 * @param {object} widget
 * @returns {string[]}
 */
function readComboValues(widget) {
    const raw = widget?.options?.values;
    try {
        if (typeof raw === "function") {
            const out = raw.call(widget);
            return Array.isArray(out) ? out.map(String) : [];
        }
    } catch (_) {
        return [];
    }
    return Array.isArray(raw) ? raw.map(String) : [];
}

/**
 * @param {object} node
 * @param {object} source
 * @param {object} [config]
 */
function resolveLabel(node, source, config) {
    if (source.__oskShellLabel) return String(source.__oskShellLabel);
    const name = String(source.name || "");
    const fromCfg = config?.labels?.[name];
    if (fromCfg != null && String(fromCfg).trim()) return String(fromCfg).trim();
    const lab = source.__oskLabelBeforeShell || source.label;
    if (lab != null && String(lab).trim() && String(lab) !== "\u200b") {
        return String(lab).trim();
    }
    return name;
}

/**
 * @param {HTMLElement} el
 */
function collapseEl(el) {
    if (!(el instanceof HTMLElement)) return;
    el.classList.add("osk-orig-hidden");
    el.setAttribute("data-osk-orig-hidden", "1");
    el.style.setProperty("display", "none", "important");
    el.style.setProperty("visibility", "hidden", "important");
    el.style.setProperty("height", "0", "important");
    el.style.setProperty("min-height", "0", "important");
    el.style.setProperty("max-height", "0", "important");
    el.style.setProperty("margin", "0", "important");
    el.style.setProperty("padding", "0", "important");
    el.style.setProperty("border", "none", "important");
    el.style.setProperty("overflow", "hidden", "important");
    el.style.setProperty("opacity", "0", "important");
    el.style.setProperty("pointer-events", "none", "important");
}

/**
 * @param {object} node
 * @param {object} widget
 */
function hideSourceVisual(node, widget) {
    widget.__oskReplacedByShell = true;
    if (widget.label && widget.label !== "\u200b") {
        widget.__oskLabelBeforeShell = widget.label;
    }
    widget.label = "\u200b";
    widget.computeSize = (width) => [
        Math.max(100, Number(width) || 200),
        0,
    ];
    widget.computedHeight = 0;
    widget.elementHeight = 0;

    /** @type {Set<HTMLElement>} */
    const hosts = new Set();
    const seeds = [widget.element, widget.inputEl];
    for (const seed of seeds) {
        if (!(seed instanceof HTMLElement)) continue;
        hosts.add(seed);
        const host =
            seed.closest?.(
                ".dom-widget, .svelte-widget, .widget, .comfy-widget, [class*='Widget']"
            ) || seed;
        if (host instanceof HTMLElement) hosts.add(host);
        if (seed.parentElement instanceof HTMLElement) hosts.add(seed.parentElement);
    }

    try {
        const root =
            document.querySelector(`.lg-node[data-node-id="${node?.id}"]`) ||
            document.querySelector(`[data-node-id="${node?.id}"]`);
        const name = String(widget.name || "");
        if (root && name) {
            for (const el of root.querySelectorAll(
                `[data-widget-name="${name}"], [data-name="${name}"]`
            )) {
                if (!(el instanceof HTMLElement)) continue;
                const host =
                    el.closest?.(
                        ".dom-widget, .svelte-widget, .widget, .comfy-widget"
                    ) || el;
                if (host instanceof HTMLElement) hosts.add(host);
            }
        }
    } catch (_) {
        /* ignore */
    }

    for (const el of hosts) {
        // 千万别藏掉我们自己的壳
        if (el.closest?.(".osk-widget-row, .osk-kit-row")) continue;
        if (el.classList?.contains?.("osk-widget-row")) continue;
        if (el.querySelector?.(":scope > .osk-widget-row, :scope > .osk-section-header, :scope > .osk-btn")) {
            continue;
        }
        collapseEl(el);
    }

    // 联动控件（如 seed 旁的 dice）一并藏
    if (Array.isArray(widget.linkedWidgets)) {
        for (const linked of widget.linkedWidgets) {
            if (linked && linked !== widget) hideSourceVisual(node, linked);
        }
    }
}

/**
 * @param {string} kind
 * @param {object} node
 * @param {object} source
 */
function buildControl(kind, node, source) {
    if (kind === "multiline") {
        const ta = document.createElement("textarea");
        ta.className = "osk-shell-control osk-shell-control--multiline";
        ta.value = source.value != null ? String(source.value) : "";
        ta.rows = 3;
        paintPlainControl(ta, { multiline: true, align: "left" });
        ta.addEventListener("input", () => commitToSource(node, source, ta.value));
        return ta;
    }

    if (kind === "combo") {
        const sel = document.createElement("select");
        sel.className = "osk-shell-control osk-shell-control--combo";
        const values = readComboValues(source);
        for (const v of values) {
            const opt = document.createElement("option");
            opt.value = v;
            opt.textContent = v;
            sel.appendChild(opt);
        }
        const cur = source.value != null ? String(source.value) : "";
        if (cur && !values.includes(cur)) {
            const opt = document.createElement("option");
            opt.value = cur;
            opt.textContent = cur;
            sel.appendChild(opt);
        }
        sel.value = cur;
        paintPlainControl(sel, { align: "right" });
        sel.addEventListener("change", () => commitToSource(node, source, sel.value));
        return sel;
    }

    if (kind === "number") {
        const input = document.createElement("input");
        input.className = "osk-shell-control osk-shell-control--number";
        input.type = "number";
        if (source.options?.min != null) input.min = String(source.options.min);
        if (source.options?.max != null) input.max = String(source.options.max);
        if (source.options?.step != null) input.step = String(source.options.step);
        input.value = source.value != null ? String(source.value) : "0";
        paintPlainControl(input, { align: "right" });
        const apply = () => {
            const n = Number(input.value);
            commitToSource(node, source, Number.isFinite(n) ? n : input.value);
        };
        input.addEventListener("change", apply);
        input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") apply();
        });
        return input;
    }

    if (kind === "button") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "osk-shell-control osk-shell-control--button";
        btn.textContent =
            source.__oskShellLabel ||
            source.label ||
            source.name ||
            "按钮";
        if (String(btn.textContent) === "\u200b") {
            btn.textContent = String(source.name || "按钮");
        }
        paintPlainControl(btn, { align: "right" });
        btn.style.cursor = "pointer";
        btn.style.textAlign = "right";
        btn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            try {
                source.callback?.(source.value, node, source);
            } catch (_) {
                /* ignore */
            }
            node.setDirtyCanvas?.(true, true);
        });
        return btn;
    }

    if (kind === "toggle") {
        return createOskToggleEl({
            checked: Boolean(source.value),
            disabled: Boolean(source.disabled),
            title: String(source.name || ""),
            onChange: (next) => commitToSource(node, source, next),
        });
    }

    const input = document.createElement("input");
    input.className = "osk-shell-control osk-shell-control--text";
    input.type = "text";
    input.value = source.value != null ? String(source.value) : "";
    if (source.options?.placeholder) {
        input.placeholder = String(source.options.placeholder);
    }
    paintPlainControl(input, { align: "right" });
    input.addEventListener("change", () => commitToSource(node, source, input.value));
    input.addEventListener("input", () => {
        // 与原 STRING 一致：输入过程也写回，避免只靠 change
        source.value = input.value;
    });
    input.addEventListener("blur", () => commitToSource(node, source, input.value));
    return input;
}

/**
 * @param {HTMLElement} control
 * @param {object} source
 * @param {string} kind
 */
function syncControlFromSource(control, source, kind) {
    if (!(control instanceof HTMLElement) || !source) return;
    if (document.activeElement === control) return;
    const cur = source.value;
    if (kind === "number") {
        const next = cur != null ? String(cur) : "";
        if (control.value !== next) control.value = next;
        return;
    }
    if (kind === "combo" && control instanceof HTMLSelectElement) {
        const values = readComboValues(source);
        const want = new Set(values);
        // 选项可能被工作流/后端改掉，轻量重建
        const existing = [...control.options].map((o) => o.value);
        const same =
            existing.length === values.length &&
            existing.every((v, i) => v === values[i]);
        if (!same) {
            control.innerHTML = "";
            for (const v of values) {
                const opt = document.createElement("option");
                opt.value = v;
                opt.textContent = v;
                control.appendChild(opt);
            }
        }
        const s = cur != null ? String(cur) : "";
        if (s && !want.has(s) && !existing.includes(s)) {
            const opt = document.createElement("option");
            opt.value = s;
            opt.textContent = s;
            control.appendChild(opt);
        }
        if (control.value !== s) control.value = s;
        return;
    }
    if (kind === "button") return;
    if (kind === "toggle") {
        if (typeof control.__oskSetChecked === "function") {
            control.__oskSetChecked(Boolean(cur));
        } else {
            paintOskToggle(control, Boolean(cur));
        }
        return;
    }
    const next = cur != null ? String(cur) : "";
    if ("value" in control && control.value !== next) {
        control.value = next;
    }
}

/**
 * 彻底塌缩：隐藏控件不能再占一行黑底间距。
 * @param {object} widget
 */
function collapseZeroWidget(widget) {
    if (!widget) return;
    widget.hidden = true;
    widget.computeSize = () => [0, -4];
    widget.computedHeight = 0;
    widget.elementHeight = 0;
    const seeds = [widget.element, widget.inputEl, widget.__oskRowEl];
    for (const seed of seeds) {
        if (!(seed instanceof HTMLElement)) continue;
        collapseEl(seed);
        const host =
            seed.closest?.(
                ".dom-widget, .svelte-widget, .widget, .comfy-widget"
            ) || seed.parentElement;
        if (host instanceof HTMLElement) collapseEl(host);
    }
}

/**
 * @param {object} node
 * @param {object} source
 * @param {object} [config]
 */
function buildShellRow(node, source, config) {
    const kind = detectKind(source);
    const label = resolveLabel(node, source, config);
    source.__oskShellLabel = label;
    const multiline = kind === "multiline";
    const control = buildControl(kind, node, source);
    const row = createOskWidgetRow({
        label,
        multiline,
        control,
        disabled: Boolean(source.disabled),
    });
    row.dataset.oskShellFor = String(source.name || "");
    row.__oskKind = kind;
    row.__oskControl = control;
    return { row, kind, multiline, label };
}

/**
 * @param {object} node
 * @param {object} shell
 * @param {object} source
 * @param {object} [config]
 */
function refreshExistingShell(node, shell, source, config) {
    const row = shell.__oskRowEl || shell.element;
    if (!(row instanceof HTMLElement)) return;
    const labelText = resolveLabel(node, source, config);
    source.__oskShellLabel = labelText;
    const labelEl = row.__oskLabelEl || row.querySelector(".osk-widget-row__label");
    if (labelEl) labelEl.textContent = labelText;
    const kind = row.__oskKind || detectKind(source);
    const control = row.__oskControl || row.querySelector(".osk-shell-control");
    if (control) syncControlFromSource(control, source, kind);
    hideSourceVisual(node, source);
    clearDomHostChrome(row);
}

/**
 * 把壳插到源控件后面，保证顺序。
 * @param {object} node
 * @param {object} source
 * @param {object} shell
 */
function placeShellAfterSource(node, source, shell) {
    const list = node.widgets;
    if (!Array.isArray(list)) return;
    const si = list.indexOf(source);
    const ci = list.indexOf(shell);
    if (si < 0 || ci < 0) return;
    if (ci === si + 1) return;
    list.splice(ci, 1);
    const at = list.indexOf(source);
    list.splice(at + 1, 0, shell);
}

/**
 * @param {object} node
 * @param {object} source
 * @param {object} [config]
 */
export function ensureShellForWidget(node, source, config) {
    if (!node || !source) return null;
    const name = String(source.name || "");
    if (!name || name.startsWith("osk_")) return null;
    if (isShellWidget(source)) return null;
    if (source.type === "oskHidden" && !source.__oskReplacedByShell) {
        // 业务显隐藏起的：壳也必须高度为 0，否则黑底行之间会空一截
        const existing = findWidget(node, shellNameFor(name));
        if (existing) collapseZeroWidget(existing);
        return existing;
    }

    const sName = shellNameFor(name);
    let shell = findWidget(node, sName);
    if (shell) {
        shell.__oskSourceWidget = source;
        if (source.hidden || source.type === "oskHidden") {
            collapseZeroWidget(shell);
            hideSourceVisual(node, source);
            return shell;
        }
        shell.hidden = false;
        if (shell.element?.style) {
            shell.element.style.removeProperty("display");
            shell.element.style.removeProperty("height");
            shell.element.style.removeProperty("max-height");
            shell.element.style.removeProperty("opacity");
            shell.element.style.removeProperty("pointer-events");
            shell.element.classList.remove("osk-orig-hidden");
            shell.element.removeAttribute("data-osk-orig-hidden");
        }
        const multiline = Boolean(shell.options?.multiline);
        pinDomWidgetHeight(node, shell, multiline ? TEXT_MIN_H : ROW_H);
        refreshExistingShell(node, shell, source, config);
        hideSourceVisual(node, source);
        return shell;
    }

    if (source.hidden || source.type === "oskHidden") return null;

    const { row, kind, multiline } = buildShellRow(node, source, config);
    if (typeof node.addDOMWidget !== "function") return null;

    shell = node.addDOMWidget(sName, "osk_shell", row, { serialize: false });
    shell.name = sName;
    shell.serialize = false;
    shell.options = shell.options || {};
    shell.options.serialize = false;
    if (multiline) shell.options.multiline = true;
    shell.__oskShellFor = name;
    shell.__oskSourceWidget = source;
    shell.__oskRowEl = row;
    shell.__oskKind = kind;
    shell.element = shell.element || row;

    pinDomWidgetHeight(node, shell, multiline ? TEXT_MIN_H : ROW_H);
    placeShellAfterSource(node, source, shell);
    hideSourceVisual(node, source);
    clearDomHostChrome(row);
    // 只补一次：多次 setTimeout 在粘贴时会打爆主线程
    setTimeout(() => {
        clearDomHostChrome(row);
        hideSourceVisual(node, source);
    }, 120);
    return shell;
}

/**
 * @param {object} node
 * @param {object} [config]
 */
export function ensureAllShellRows(node, config) {
    if (!node) return;
    const list = [...(node.widgets || [])];
    for (const widget of list) {
        if (!widget) continue;
        if (isShellWidget(widget)) continue;
        if (String(widget.name || "").startsWith("osk_")) continue;
        // 分区头 / KIT 按钮保留自绘，不套壳
        if (widget.type === "osk_section" || widget.type === "osk_btn" || widget.type === "osk_btn_row") {
            continue;
        }
        ensureShellForWidget(node, widget, config);
    }

    // 二次收口：已替换源 / 源已隐藏的壳，高度必须为 0（否则两行黑底之间空一截）
    for (const widget of node.widgets || []) {
        if (!widget) continue;
        if (isReplacedSourceWidget(widget)) {
            hideSourceVisual(node, widget);
            continue;
        }
        if (!isShellWidget(widget)) continue;
        const srcName =
            widget.__oskShellFor ||
            String(widget.name || "").slice(SHELL_PREFIX.length);
        const src = findWidget(node, srcName);
        if (src && (src.hidden || src.type === "oskHidden")) {
            collapseZeroWidget(widget);
        }
    }

    // 节点级标记：CSS 可藏掉「无壳」的原生控件宿主
    try {
        const root =
            document.querySelector(`.lg-node[data-node-id="${node.id}"]`) ||
            document.querySelector(`[data-node-id="${node.id}"]`);
        if (root) {
            root.classList.add("osk-kit-node", "osk-kit-shelled");
            for (const el of root.querySelectorAll(
                ".dom-widget, .svelte-widget, .widget, .comfy-widget"
            )) {
                if (!(el instanceof HTMLElement)) continue;
                if (
                    el.querySelector?.(
                        ".osk-widget-row, .osk-section-header, .osk-btn, .osk-btn-row, .osk-kit-row"
                    )
                ) {
                    continue;
                }
                if (el.closest?.(".osk-widget-row, .osk-section-header, .osk-btn-row")) {
                    continue;
                }
                collapseEl(el);
            }
        }
    } catch (_) {
        /* ignore */
    }
}
