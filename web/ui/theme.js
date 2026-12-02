/**
 * KIT 视觉令牌：行壳 / 按钮 / 节点体底。
 * 标题条颜色仍留给各业务节点；只统一体底与内部控件。
 */

import { ROW_H } from "../layout/metrics.js";

/** 整行（单行控件） */
export const ROW = Object.freeze({
    /** 行底：更深黑；悬停/焦点靠高亮描边 */
    bg: "#0e0e0e",
    bgHover: "#141414",
    border: "#2a2a2a",
    borderHover: "#d0d0d0",
    borderFocus: "#f0f0f0",
    radius: 8,
    height: ROW_H,
    padX: 12,
    gap: 10,
    label: "#ffffff",
    value: "#e8e8e8",
});

/** 多行文本框四态（与单行同色系） */
export const MULTILINE = Object.freeze({
    bg: "#0e0e0e",
    bgHover: "#141414",
    bgFocus: "#141414",
    border: "#2a2a2a",
    borderHover: "#d0d0d0",
    borderFocus: "#f0f0f0",
    borderFocusOut: "#f0f0f0",
    bgFocusOut: "#0e0e0e",
    radius: 8,
    label: "#ffffff",
    text: "#e8e8e8",
});

/**
 * 节点体底：比行壳亮一档，行才能浮出来。
 * 不改标题条（node.color）。
 */
export const NODE = Object.freeze({
    body: "#1a1a1a",
    bodyAlt: "#1e1e1e",
});

/** KIT 按钮：与行壳同系，悬停描边提亮 */
export const BUTTON = Object.freeze({
    bg: "#141414",
    bgHover: "#1c1c1c",
    border: "#3a3a3a",
    borderHover: "#d0d0d0",
    text: "#f0f0f0",
    mutedBg: "#121212",
    mutedBorder: "#333333",
    mutedText: "#b0b0b0",
    radius: 8,
});

export const UI = Object.freeze({
    rowH: ROW_H,
    radius: ROW.radius,
    gap: ROW.gap,
    fontSize: 12,
    fontWeight: 500,
    surface: ROW.bg,
    surfaceHover: ROW.bgHover,
    surfaceMuted: BUTTON.mutedBg,
    border: ROW.border,
    borderHover: ROW.borderHover,
    borderMuted: BUTTON.mutedBorder,
    text: ROW.value,
    textStrong: ROW.label,
    textMuted: BUTTON.mutedText,
    value: ROW.value,
    nodeBody: NODE.body,
    buttonBg: BUTTON.bg,
    buttonBorder: BUTTON.border,
});

/**
 * @typedef {"default"|"accent"|"muted"} OskVariant
 */

/** @type {Record<OskVariant, { bg: string, border: string, color: string, hoverBg: string, hoverBorder: string }>} */
export const VARIANT_PALETTE = Object.freeze({
    default: {
        bg: BUTTON.bg,
        border: BUTTON.border,
        color: BUTTON.text,
        hoverBg: BUTTON.bgHover,
        hoverBorder: BUTTON.borderHover,
    },
    accent: {
        bg: BUTTON.bg,
        border: BUTTON.borderHover,
        color: BUTTON.text,
        hoverBg: BUTTON.bgHover,
        hoverBorder: ROW.borderFocus,
    },
    muted: {
        bg: BUTTON.mutedBg,
        border: BUTTON.mutedBorder,
        color: BUTTON.mutedText,
        hoverBg: BUTTON.bgHover,
        hoverBorder: BUTTON.borderHover,
    },
});
