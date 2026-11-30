/** 分区折叠控制器：插入标题、切换显隐，并与 visibility / countSync 协同 */

import { SECTION_WIDGET_PREFIX } from "../core/constants.js";
import {
    findInput,
    findWidget,
    moveWidgetBefore,
    refreshNodeSize,
    setInputVisible,
    setWidgetVisible,
} from "../core/widget_utils.js";
import { evaluateCountWidgetVisibility } from "../dynamic/count_sync.js";
import { collectAllChainNames } from "../dynamic/link_chain.js";
import {
    applyVisibilityEvaluation,
    bindWatchCallbacks,
    evaluateVisibility,
} from "../visibility/visibility_controller.js";
import { createSectionHeaderWidget, removeNodeWidget } from "./section_header.js";
import { isSectionCollapsed, seedDefaults, setSectionCollapsed } from "./state.js";

/**
 * 某 widget/input 是否属于已折叠分区。
 * @param {object} config
 * @param {object} node
 * @param {string} name
 * @param {"widgets"|"inputs"} kind
 */
function isInCollapsedSection(config, node, name, kind) {
    for (const section of config.sections || []) {
        const list = kind === "widgets" ? section.widgets : section.inputs;
        if (!list.includes(name)) continue;
        if (isSectionCollapsed(node, section.id, section.defaultCollapsed)) {
            return true;
        }
    }
    return false;
}

/**
 * 将分区标题放到合理位置：
 * 1) 有 widgets 锚点 → 插到首个存在的 widget 前
 * 2) 仅有 inputs → 插到控件区顶部（紧挨已有 osk_ 头/按钮之后、业务控件之前）
 * @param {object} node
 * @param {object} header
 * @param {object} section
 */
export function placeSectionHeader(node, header, section) {
    const list = node.widgets;
    if (!Array.isArray(list) || !header) return;

    const anchor =
        (section.widgets || []).find((name) => findWidget(node, name)) || null;
    if (anchor) {
        moveWidgetBefore(node, header, anchor);
        return;
    }

    // 无 widgets：沉底是 bug；改放到业务控件之前
    const from = list.indexOf(header);
    if (from >= 0) list.splice(from, 1);

    let insertAt = 0;
    for (let i = 0; i < list.length; i++) {
        const name = String(list[i]?.name || "");
        if (name.startsWith("osk_")) {
            insertAt = i + 1;
            continue;
        }
        break;
    }
    list.splice(insertAt, 0, header);
}

/**
 * 刷新分区内容与显隐规则。
 * 显示条件：分区未折叠 ∩（若受 visibility/countSync 管辖则规则也允许）。
 * @param {object} node
 * @param {object} config
 */
export function refreshNodeUi(node, config) {
    if (!node || !config) return;

    const evaluation = evaluateVisibility(node, config.visibility);
    const countEval = evaluateCountWidgetVisibility(node, config.countSync);
    // 链式口折叠由 link-chain 增删，不在这里 hide（Comfy 对 input.hidden 不可靠）
    const chainNames = collectAllChainNames(config);

    // 1) 仅处理「不受 visibility / countSync 管辖」的分区成员
    for (const section of config.sections || []) {
        const collapsed = isSectionCollapsed(node, section.id, section.defaultCollapsed);
        for (const name of section.widgets || []) {
            if (evaluation.controlledWidgets.has(name)) continue;
            if (countEval.controlledWidgets.has(name)) continue;
            setWidgetVisible(node, findWidget(node, name), !collapsed);
        }
        for (const name of section.inputs || []) {
            if (evaluation.controlledInputs.has(name)) continue;
            if (chainNames.has(name)) continue;
            setInputVisible(findInput(node, name), !collapsed);
        }

        const header = findWidget(node, `${SECTION_WIDGET_PREFIX}${section.id}`);
        header?.oskRepaint?.();
    }

    // 2) visibility 受控项：规则允许 ∩ 分区未折叠
    applyVisibilityEvaluation(
        node,
        evaluation,
        (name) => !isInCollapsedSection(config, node, name, "widgets"),
        (name) => !isInCollapsedSection(config, node, name, "inputs")
    );

    // 3) countSync 编号控件：count 允许 ∩ 分区未折叠（禁止展开分区时全亮）
    for (const name of countEval.controlledWidgets) {
        const show =
            countEval.visibleWidgets.has(name) &&
            !isInCollapsedSection(config, node, name, "widgets");
        setWidgetVisible(node, findWidget(node, name), show);
    }

    refreshNodeSize(node);
}

/**
 * 确保分区标题已插入，并完成首次绑定。
 * @param {object} node
 * @param {object} config
 * @param {()=>void} [onRefresh] 若提供则折叠/显隐变化时走完整刷新
 */
export function ensureSections(node, config, onRefresh) {
    const refresh = () => {
        if (onRefresh) onRefresh();
        else refreshNodeUi(node, config);
    };

    if (!node || !config?.sections?.length) {
        if (config?.visibility?.length || config?.countSync?.length) {
            bindWatchCallbacks(node, config.visibility, refresh);
            refresh();
        }
        return;
    }

    // 允许升级：若仍有 DOM 分区头，强制走重建逻辑
    const hasDomHeader = (node.widgets || []).some(
        (w) =>
            String(w?.name || "").startsWith(SECTION_WIDGET_PREFIX) && w.element
    );
    if (node.__oskBound && !hasDomHeader) {
        refreshNodeUi(node, config);
        return;
    }
    node.__oskBound = true;
    node.__oskConfig = config;

    seedDefaults(node, config.sections);

    for (const section of config.sections) {
        const headerName = `${SECTION_WIDGET_PREFIX}${section.id}`;
        const existing = findWidget(node, headerName);
        // 旧 DOM 分区头会吞高度 → 拆掉重建为 canvas button
        if (existing?.element) {
            removeNodeWidget(node, existing);
        } else if (existing && !existing.element) {
            placeSectionHeader(node, existing, section);
            existing.oskRepaint?.();
            continue;
        }

        const header = createSectionHeaderWidget(
            node,
            section,
            (collapsed) => {
                setSectionCollapsed(node, section.id, collapsed);
                refresh();
            },
            () => isSectionCollapsed(node, section.id, section.defaultCollapsed)
        );

        placeSectionHeader(node, header, section);
    }

    bindWatchCallbacks(node, config.visibility, refresh);
    refresh();
}
