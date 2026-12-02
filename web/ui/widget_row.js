/**
 * 图2 风格控件行：整行圆角底 + 左标签 + 透明控件（单行右对齐 / 多行左对齐）。
 * 底色/描边/四态交给 CSS（.osk-widget-row），避免内联样式盖住 :hover。
 */

import { TEXT_MIN_H } from "../layout/metrics.js";
import { ROW, UI } from "./theme.js";

/**
 * @param {HTMLElement} el
 * @param {string} css
 */
function applyCss(el, css) {
    el.style.cssText = css;
}

/**
 * @param {{
 *   label: string,
 *   multiline?: boolean,
 *   disabled?: boolean,
 *   control: HTMLElement,
 * }} opt
 */
export function createOskWidgetRow(opt) {
    const multiline = Boolean(opt?.multiline);
    const disabled = Boolean(opt?.disabled);
    const row = document.createElement("div");
    row.className = `osk-widget-row osk-kit-row${
        multiline ? " osk-widget-row--multiline osk-kit-row--multiline" : ""
    }${disabled ? " is-disabled" : ""}`;

    const label = document.createElement("span");
    label.className = "osk-widget-row__label osk-kit-row__label";
    label.textContent = String(opt?.label ?? "");

    const controlWrap = document.createElement("div");
    controlWrap.className = "osk-widget-row__control";
    applyCss(
        controlWrap,
        multiline
            ? [
                  "flex:1 1 auto",
                  "display:flex",
                  "min-height:0",
                  "width:100%",
              ].join(";")
            : [
                  "flex:1 1 auto",
                  "display:flex",
                  "align-items:center",
                  "justify-content:flex-end",
                  "gap:6px",
                  "min-width:0",
                  "height:100%",
                  /* 值在行内右对齐；控件本身无底无边，不再套右侧小框 */
              ].join(";")
    );

    const control = opt.control;
    if (control) {
        controlWrap.appendChild(control);
    }

    row.append(label, controlWrap);
    if (multiline) {
        row.style.minHeight = `${TEXT_MIN_H}px`;
    } else {
        row.style.height = `${ROW.height}px`;
        row.style.minHeight = `${ROW.height}px`;
        row.style.maxHeight = `${ROW.height}px`;
    }

    row.__oskLabelEl = label;
    row.__oskControlWrap = controlWrap;
    return row;
}

/**
 * 把原生 input/select/textarea 收成「无底无边」控件。
 * @param {HTMLElement} el
 * @param {{ multiline?: boolean, align?: "left"|"right" }} [opt]
 */
export function paintPlainControl(el, opt = {}) {
    if (!el?.style) return;
    const multiline = Boolean(opt.multiline);
    const align = opt.align || (multiline ? "left" : "right");
    const base = [
        "appearance:none",
        "-webkit-appearance:none",
        "box-sizing:border-box",
        "margin:0",
        "padding:0",
        "border:none",
        "outline:none",
        "box-shadow:none",
        "background:transparent",
        `color:${UI.value}`,
        `font-size:${UI.fontSize}px`,
        "font-weight:500",
        "font-family:inherit",
        `text-align:${align}`,
        "width:100%",
        "min-width:0",
    ];
    if (multiline) {
        base.push("flex:1 1 auto", "resize:none", "line-height:1.35", "overflow:auto");
    } else {
        base.push("height:100%", "line-height:1");
    }
    applyCss(el, base.join(";"));
}

/**
 * @param {HTMLElement} row
 * @param {string} text
 * @param {boolean} [disabled]
 */
export function setOskWidgetRowLabel(row, text, disabled = false) {
    const label = row?.__oskLabelEl;
    if (!label) return;
    label.textContent = String(text ?? "");
    label.style.color = disabled ? UI.textMuted : UI.textStrong;
    row.classList.toggle("is-disabled", Boolean(disabled));
}
