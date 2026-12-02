/**
 * 通用整行 toggle：任意行壳右侧可放，不绑死分区头。
 * 用法：createOskToggleEl({ checked, onChange }) 后交给 createOskWidgetRow.control。
 */

import { ROW } from "./theme.js";

/**
 * @param {HTMLElement} el
 * @param {boolean} on
 */
export function paintOskToggle(el, on) {
    if (!(el instanceof HTMLElement)) return;
    const knob = el.querySelector(".osk-toggle__knob");
    el.classList.toggle("is-on", Boolean(on));
    el.setAttribute("aria-checked", on ? "true" : "false");
    el.style.background = on ? "#3d3d3d" : "#1a1a1a";
    el.style.borderColor = on ? ROW.borderHover : ROW.border;
    if (knob instanceof HTMLElement) {
        knob.style.transform = on ? "translateX(16px)" : "translateX(0)";
    }
}

/**
 * @param {{
 *   checked?: boolean,
 *   disabled?: boolean,
 *   title?: string,
 *   onChange?: (next: boolean, ev: Event) => void,
 * }} [opt]
 * @returns {HTMLButtonElement}
 */
export function createOskToggleEl(opt = {}) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "osk-toggle osk-shell-control osk-shell-control--toggle";
    btn.setAttribute("role", "switch");
    btn.title = opt.title != null ? String(opt.title) : "";
    btn.disabled = Boolean(opt.disabled);

    btn.style.cssText = [
        "appearance:none",
        "-webkit-appearance:none",
        "box-sizing:border-box",
        "position:relative",
        "flex:0 0 auto",
        "width:36px",
        "height:20px",
        "margin:0 0 0 auto",
        "padding:2px",
        "border-radius:999px",
        `border:1px solid ${ROW.border}`,
        "background:#1a1a1a",
        "cursor:pointer",
        "outline:none",
        "box-shadow:none",
        "transition:background .12s ease,border-color .12s ease",
    ].join(";");

    const knob = document.createElement("span");
    knob.className = "osk-toggle__knob";
    knob.style.cssText = [
        "display:block",
        "width:14px",
        "height:14px",
        "border-radius:50%",
        "background:#f0f0f0",
        "box-shadow:none",
        "transform:translateX(0)",
        "transition:transform .12s ease",
        "pointer-events:none",
    ].join(";");
    btn.appendChild(knob);

    paintOskToggle(btn, Boolean(opt.checked));

    btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (btn.disabled) return;
        const next = btn.getAttribute("aria-checked") !== "true";
        paintOskToggle(btn, next);
        try {
            opt.onChange?.(next, ev);
        } catch (_) {
            /* ignore */
        }
    });

    btn.__oskSetChecked = (on) => paintOskToggle(btn, Boolean(on));
    return btn;
}
