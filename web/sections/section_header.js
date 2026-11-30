/** 可点击的分区标题：canvas 自绘，文案居左 */

import { SECTION_HEADER_HEIGHT, SECTION_WIDGET_PREFIX } from "../core/constants.js";

/**
 * 从节点上移除旧控件（兼容 removeWidget / 直接 splice）。
 * @param {object} node
 * @param {object} widget
 */
export function removeNodeWidget(node, widget) {
    if (!node || !widget) return;
    try {
        if (typeof node.removeWidget === "function") {
            node.removeWidget(widget);
            return;
        }
    } catch (_) {
        /* fall through */
    }
    const list = node.widgets;
    if (!Array.isArray(list)) return;
    const idx = list.indexOf(widget);
    if (idx >= 0) list.splice(idx, 1);
    try {
        widget.onRemove?.();
    } catch (_) {
        /* ignore */
    }
}

/**
 * 左对齐绘制分区标题条。
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} node
 * @param {number} widgetWidth
 * @param {number} y
 * @param {number} height
 * @param {string} text
 */
function drawSectionHeader(ctx, node, widgetWidth, y, height, text) {
    // 与 Comfy BaseWidget.margin 一致，避免标题条比 combo/滑条更宽、右侧对不齐
    const margin = 15;
    const H = height || SECTION_HEADER_HEIGHT;
    const x = margin;
    const w = Math.max(40, widgetWidth - margin * 2);

    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1;
    if (typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(x, y, w, H, 4);
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.fillRect(x, y, w, H);
        ctx.strokeRect(x, y, w, H);
    }

    ctx.fillStyle = "#e8e8e8";
    ctx.font = "600 12px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const labelX = x + 10;
    const maxTextW = w - 20;
    let drawText = text || "";
    if (ctx.measureText(drawText).width > maxTextW) {
        while (drawText.length > 1 && ctx.measureText(`${drawText}…`).width > maxTextW) {
            drawText = drawText.slice(0, -1);
        }
        drawText = `${drawText}…`;
    }
    ctx.fillText(drawText, labelX, y + H / 2);
    ctx.restore();
}

/**
 * 创建分区标题（canvas button + 自绘居左，固定行高，不参与序列化）。
 * @param {object} node
 * @param {{id:string,title:string}} section
 * @param {(collapsed:boolean)=>void} onToggle
 * @param {()=>boolean} getCollapsed
 */
export function createSectionHeaderWidget(node, section, onToggle, getCollapsed) {
    const widgetName = `${SECTION_WIDGET_PREFIX}${section.id}`;

    const old = (node.widgets || []).find((w) => w?.name === widgetName);
    if (old) removeNodeWidget(node, old);

    const labelOf = () => {
        const collapsed = Boolean(getCollapsed());
        return `${collapsed ? "▶" : "▼"}  ${section.title}`;
    };

    const widget = node.addWidget("button", labelOf(), null, () => {
        onToggle(!getCollapsed());
        paint();
        node.setDirtyCanvas?.(true, true);
    });

    widget.name = widgetName;
    widget.label = labelOf();
    widget.serialize = false;
    widget.oskSectionId = section.id;
    widget.computeSize = (width) => [
        Math.max(100, Number(width) || Number(node.size?.[0]) || 200),
        SECTION_HEADER_HEIGHT,
    ];

    // 覆盖默认居中绘制 → 居左
    widget.draw = function (ctx, n, widgetWidth, y, height) {
        drawSectionHeader(ctx, n, widgetWidth, y, height, this.label || labelOf());
    };

    const paint = () => {
        const text = labelOf();
        widget.label = text;
        widget.oskRepaint = paint;
    };

    widget.oskRepaint = paint;
    paint();
    return widget;
}
