/**
 * KIT 分区标题：DOM 控件，视觉与按钮同系。
 */

import { SECTION_HEADER_HEIGHT, SECTION_WIDGET_PREFIX } from "../core/constants.js";
import { findWidget, removeNodeWidget } from "../core/widget_utils.js";
import { clearDomHostChrome, pinDomWidgetHeight } from "./dom_host.js";
import "./pointer_shield.js";
import { UI } from "./theme.js";

/**
 * @param {HTMLElement} el
 * @param {string} text
 * @param {boolean} collapsed
 */
function paintSectionHeader(el, text, collapsed) {
    el.className = `osk-section-header${collapsed ? " is-collapsed" : ""}`;
    el.style.cssText = [
        "display:flex",
        "align-items:center",
        "gap:8px",
        "width:100%",
        "box-sizing:border-box",
        "margin:0",
        "padding:0 10px",
        `height:${SECTION_HEADER_HEIGHT}px`,
        `min-height:${SECTION_HEADER_HEIGHT}px`,
        `max-height:${SECTION_HEADER_HEIGHT}px`,
        `border-radius:${UI.radius}px`,
        "border:none",
        `background:${UI.surface}`,
        `color:${collapsed ? UI.textMuted : UI.textStrong}`,
        `font-size:${UI.fontSize}px`,
        "font-weight:600",
        "letter-spacing:0.02em",
        "line-height:1.2",
        "cursor:pointer",
        "user-select:none",
        "box-shadow:none",
        "outline:none",
    ].join(";");
    el.innerHTML = "";
    const chevron = document.createElement("span");
    chevron.className = "osk-section-chevron";
    chevron.textContent = collapsed ? "▶" : "▼";
    const title = document.createElement("span");
    title.className = "osk-section-title";
    title.textContent = text;
    el.append(chevron, title);

    el.onmouseenter = () => {
        el.style.background = UI.surfaceHover;
        el.style.color = UI.textStrong;
    };
    el.onmouseleave = () => {
        el.style.background = UI.surface;
        el.style.color = collapsed ? UI.textMuted : UI.textStrong;
    };
}

/**
 * @param {object} node
 * @param {{id:string,title:string}} section
 * @param {(collapsed:boolean)=>void} onToggle
 * @param {()=>boolean} getCollapsed
 */
export function createSectionHeaderWidget(node, section, onToggle, getCollapsed) {
    const widgetName = `${SECTION_WIDGET_PREFIX}${section.id}`;
    const old = findWidget(node, widgetName);
    if (old) removeNodeWidget(node, old);

    const labelOf = () => String(section.title || "");
    const el = document.createElement("div");
    el.setAttribute("role", "button");
    el.tabIndex = 0;

    const repaint = () => {
        const collapsed = Boolean(getCollapsed());
        paintSectionHeader(el, labelOf(), collapsed);
        if (widget) {
            widget.label = `${collapsed ? "▶" : "▼"}  ${labelOf()}`;
        }
    };

    el.__oskReleaseAction = () => {
        onToggle(!getCollapsed());
        repaint();
        node.setDirtyCanvas?.(true, true);
    };

    let widget = null;
    if (typeof node.addDOMWidget === "function") {
        widget = node.addDOMWidget(widgetName, "osk_section", el, {
            serialize: false,
        });
    } else {
        // 极旧前端：退回 canvas button
        widget = node.addWidget(
            "button",
            `▼  ${labelOf()}`,
            null,
            () => el.__oskReleaseAction?.()
        );
    }

    widget.name = widgetName;
    widget.serialize = false;
    widget.oskSectionId = section.id;
    widget.element = widget.element || el;
    widget.oskRepaint = repaint;
    pinDomWidgetHeight(node, widget, SECTION_HEADER_HEIGHT);
    repaint();
    clearDomHostChrome(el);
    setTimeout(() => clearDomHostChrome(el), 0);
    return widget;
}

/**
 * 兼容旧调用：钉死分区头高度。
 * @param {object} widget
 */
export function pinSectionHeaderSize(widget) {
    if (!widget?.name || !String(widget.name).startsWith(SECTION_WIDGET_PREFIX)) {
        return;
    }
    pinDomWidgetHeight({}, widget, SECTION_HEADER_HEIGHT);
}
