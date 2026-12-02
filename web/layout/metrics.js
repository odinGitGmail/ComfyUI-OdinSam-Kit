/**
 * KIT 统一尺寸
 * 规则：除文本框 / 可选 grow 控件外高度固定；
 * 文本框与 grow（如底部预览）可吃节点多出的高度。
 */

import { SECTION_HEADER_HEIGHT } from "../core/constants.js";

/** 非文本单行控件固定行高（对齐期望图，略大气） */
export const ROW_H = 40;

/** 控件之间估算间距（黑底行贴齐，无间隙） */
export const WIDGET_GAP = 0;

/** 文本框最小高度（约 3 行可视） */
export const TEXT_MIN_H = 80;

/** grow 预览类控件最小高度（可被配置覆盖） */
export const GROW_MIN_H = 160;

/**
 * 节点外壳：标题栏 + 底部门楣徽章留白。
 * 太小会裁切 OdinSam-FormatPaths 徽章；太大底下空一截。
 */
export const NODE_CHROME_H = 56;

/** 接线口行高（首行与标题区重叠，不重复计入） */
export const SLOT_H = 20;

export { SECTION_HEADER_HEIGHT };

export const METRICS = Object.freeze({
    ROW_H,
    WIDGET_GAP,
    TEXT_MIN_H,
    GROW_MIN_H,
    NODE_CHROME_H,
    SLOT_H,
    SECTION_HEADER_HEIGHT,
});
