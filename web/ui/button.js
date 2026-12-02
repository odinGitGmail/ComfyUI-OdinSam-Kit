/**
 * KIT 通用按钮（单按钮 / 一行双按钮）
 */

import { findWidget, removeNodeWidget } from "../core/widget_utils.js";
import { clearDomHostChrome, pinDomWidgetHeight } from "./dom_host.js";
import "./pointer_shield.js";
import { UI, VARIANT_PALETTE } from "./theme.js";

/**
 * @param {HTMLButtonElement} btn
 * @param {keyof typeof VARIANT_PALETTE} variant
 */
function paintButton(btn, variant) {
    const p = VARIANT_PALETTE[variant] || VARIANT_PALETTE.default;
    const hoverBorder = p.hoverBorder || UI.borderHover;
    btn.style.cssText = [
        "appearance:none",
        "-webkit-appearance:none",
        "flex:1 1 0",
        "display:inline-flex",
        "align-items:center",
        "justify-content:center",
        "gap:6px",
        "box-sizing:border-box",
        "margin:0",
        "padding:0 10px",
        `height:${UI.rowH - 2}px`,
        `min-height:${UI.rowH - 2}px`,
        `max-height:${UI.rowH - 2}px`,
        `border-radius:${UI.radius}px`,
        `border:1px solid ${p.border}`,
        `background:${p.bg}`,
        `color:${p.color}`,
        `font-size:${UI.fontSize}px`,
        "font-weight:600",
        "letter-spacing:0.02em",
        "line-height:1",
        "cursor:pointer",
        "user-select:none",
        "box-shadow:none",
        "outline:none",
        "text-shadow:none",
        "transition:background .12s ease,border-color .12s ease,color .12s ease,box-shadow .12s ease",
    ].join(";");

    btn.onmouseenter = () => {
        btn.style.background = p.hoverBg;
        btn.style.borderColor = hoverBorder;
        btn.style.color = UI.textStrong;
        btn.style.boxShadow = "0 0 0 1px rgba(230,230,230,0.45)";
    };
    btn.onmouseleave = () => {
        btn.style.background = p.bg;
        btn.style.borderColor = p.border;
        btn.style.color = p.color;
        btn.style.boxShadow = "none";
    };
}

/**
 * @param {{
 *   label: string,
 *   onClick?: (ev: Event)=>void,
 *   variant?: keyof typeof VARIANT_PALETTE,
 *   block?: boolean,
 *   title?: string,
 * }} opt
 */
export function createOskButtonEl(opt) {
    const variant = opt?.variant || "default";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `osk-btn osk-btn--${variant}${opt?.block !== false ? " osk-btn--block" : ""}`;
    btn.textContent = String(opt?.label ?? "");
    if (opt?.title) btn.title = String(opt.title);
    paintButton(btn, variant);
    if (opt?.block !== false) {
        btn.style.flex = "none";
        btn.style.width = "100%";
    }
    btn.__oskReleaseAction = (ev) => opt?.onClick?.(ev);
    return btn;
}

/**
 * @param {Array<{ label: string, onClick: ()=>void, variant?: string, title?: string }>} items
 */
export function createOskButtonRowEl(items) {
    const row = document.createElement("div");
    row.className = "osk-btn-row";
    row.style.cssText = [
        "display:flex",
        "flex-direction:row",
        "align-items:center",
        `gap:${UI.gap}px`,
        "width:100%",
        "box-sizing:border-box",
        "margin:0",
        "padding:0",
        `height:${UI.rowH}px`,
        `min-height:${UI.rowH}px`,
        "background:transparent",
        "border:none",
    ].join(";");

    for (const item of items || []) {
        const btn = createOskButtonEl({
            label: item.label,
            variant: item.variant || "default",
            block: false,
            title: item.title,
            onClick: () => item.onClick?.(),
        });
        btn.style.flex = "1 1 0";
        btn.style.width = "auto";
        btn.style.minWidth = "0";
        row.appendChild(btn);
    }
    return row;
}

/**
 * @param {object} node
 * @param {{ name: string, label: string, onClick: ()=>void, variant?: string, title?: string }} opt
 */
export function ensureOskButtonWidget(node, opt) {
    if (!node || !opt?.name) return null;
    const name = String(opt.name);
    const label = String(opt.label ?? name);
    const variant = opt.variant || "default";

    let widget = findWidget(node, name);
    const existing =
        widget?.element?.classList?.contains?.("osk-btn")
            ? widget.element
            : widget?.element?.querySelector?.(".osk-btn");

    if (existing) {
        existing.textContent = label;
        paintButton(existing, variant);
        existing.style.width = "100%";
        existing.__oskReleaseAction = () => opt.onClick?.();
        clearDomHostChrome(existing);
        widget.__oskBtnOnClick = opt.onClick;
        pinDomWidgetHeight(node, widget, UI.rowH);
        return widget;
    }

    if (widget) {
        removeNodeWidget(node, widget);
        widget = null;
    }

    const el = createOskButtonEl({
        label,
        variant,
        block: true,
        title: opt.title,
        onClick: () => widget?.__oskBtnOnClick?.(),
    });

    widget =
        typeof node.addDOMWidget === "function"
            ? node.addDOMWidget(name, "osk_btn", el, { serialize: false })
            : node.addWidget("button", label, null, () => widget?.__oskBtnOnClick?.());

    widget.name = name;
    widget.label = label;
    widget.serialize = false;
    widget.__oskBtnOnClick = opt.onClick;
    widget.element = widget.element || el;
    pinDomWidgetHeight(node, widget, UI.rowH);
    clearDomHostChrome(el);
    setTimeout(() => clearDomHostChrome(el), 0);
    return widget;
}

/**
 * @param {object} node
 * @param {{
 *   name: string,
 *   plusLabel: string,
 *   minusLabel: string,
 *   plusName?: string,
 *   minusName?: string,
 *   onPlus: ()=>void,
 *   onMinus: ()=>void,
 * }} opt
 */
export function ensureOskButtonRowWidget(node, opt) {
    if (!node || !opt?.name) return null;
    const name = String(opt.name);

    let widget = findWidget(node, name);
    if (widget?.element?.classList?.contains?.("osk-btn-row")) {
        const buttons = widget.element.querySelectorAll("button.osk-btn");
        if (buttons[0]) {
            buttons[0].textContent = opt.plusLabel;
            buttons[0].__oskReleaseAction = () => widget.__oskOnPlus?.();
            paintButton(buttons[0], "default");
            buttons[0].style.flex = "1 1 0";
            buttons[0].style.width = "auto";
        }
        if (buttons[1]) {
            buttons[1].textContent = opt.minusLabel;
            buttons[1].__oskReleaseAction = () => widget.__oskOnMinus?.();
            paintButton(buttons[1], "muted");
            buttons[1].style.flex = "1 1 0";
            buttons[1].style.width = "auto";
        }
        widget.__oskOnPlus = opt.onPlus;
        widget.__oskOnMinus = opt.onMinus;
        pinDomWidgetHeight(node, widget, UI.rowH);
        clearDomHostChrome(widget.element);
        return widget;
    }

    if (widget) removeNodeWidget(node, widget);
    for (const legacy of [opt.plusName, opt.minusName]) {
        if (!legacy) continue;
        const old = findWidget(node, legacy);
        if (old) removeNodeWidget(node, old);
    }

    const row = createOskButtonRowEl([
        { label: opt.plusLabel, onClick: () => widget?.__oskOnPlus?.() },
        {
            label: opt.minusLabel,
            variant: "muted",
            onClick: () => widget?.__oskOnMinus?.(),
        },
    ]);

    widget =
        typeof node.addDOMWidget === "function"
            ? node.addDOMWidget(name, "osk_btn_row", row, { serialize: false })
            : null;

    if (!widget) {
        ensureOskButtonWidget(node, {
            name: opt.plusName || `${name}_plus`,
            label: opt.plusLabel,
            onClick: () => opt.onPlus?.(),
        });
        ensureOskButtonWidget(node, {
            name: opt.minusName || `${name}_minus`,
            label: opt.minusLabel,
            variant: "muted",
            onClick: () => opt.onMinus?.(),
        });
        return null;
    }

    widget.name = name;
    widget.serialize = false;
    widget.__oskOnPlus = opt.onPlus;
    widget.__oskOnMinus = opt.onMinus;
    widget.element = widget.element || row;
    pinDomWidgetHeight(node, widget, UI.rowH);
    clearDomHostChrome(row);
    setTimeout(() => clearDomHostChrome(row), 0);
    setTimeout(() => clearDomHostChrome(row), 50);
    return widget;
}
