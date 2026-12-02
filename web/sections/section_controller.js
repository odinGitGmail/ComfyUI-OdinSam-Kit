/** 分区折叠控制器：插入标题、切换显隐，并与 visibility / countSync 协同 */

import { SECTION_WIDGET_PREFIX } from "../core/constants.js";
import {
    findWidget,
    moveWidgetBefore,
    refreshNodeSize,
    setWidgetVisible,
} from "../core/widget_utils.js";
import { evaluateCountWidgetVisibility } from "../dynamic/count_sync.js";
import {
    rememberInputCatalog,
    resolveManagedInputPresence,
    syncInputPresence,
} from "../dynamic/input_presence.js";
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
    // 链式口由 link-chain 增删；其余管辖口走在场同步（禁止只 hidden）
    const chainNames = collectAllChainNames(config);
    rememberInputCatalog(node);

    // 1) 仅处理「不受 visibility / countSync 管辖」的分区控件
    for (const section of config.sections || []) {
        const collapsed = isSectionCollapsed(node, section.id, section.defaultCollapsed);
        for (const name of section.widgets || []) {
            if (evaluation.controlledWidgets.has(name)) continue;
            if (countEval.controlledWidgets.has(name)) continue;
            setWidgetVisible(node, findWidget(node, name), !collapsed);
        }

        const header = findWidget(node, `${SECTION_WIDGET_PREFIX}${section.id}`);
        header?.oskRepaint?.();
    }

    // 2) visibility 受控控件：规则允许 ∩ 分区未折叠（口见步骤 4）
    applyVisibilityEvaluation(
        node,
        evaluation,
        (name) => !isInCollapsedSection(config, node, name, "widgets")
    );

    // 3) countSync 编号控件：count 允许 ∩ 分区未折叠（禁止展开分区时全亮）
    for (const name of countEval.controlledWidgets) {
        const show =
            countEval.visibleWidgets.has(name) &&
            !isInCollapsedSection(config, node, name, "widgets");
        setWidgetVisible(node, findWidget(node, name), show);
    }

    // 4) 非链式管辖口：按分区 ∩ visibility 真实增删（已接线允许断线）
    const { managed, visible } = resolveManagedInputPresence(
        node,
        config,
        evaluation,
        chainNames,
        isSectionCollapsed
    );
    syncInputPresence(node, managed, visible);

    refreshNodeSize(node);
}

/**
 * 拆除节点上全部 / 多余的分区标题。
 * @param {object} node
 * @param {Set<string>|null} keepNames 若给出则只删不在集合内的头；null=全删
 */
function purgeSectionHeaders(node, keepNames = null) {
    const list = [...(node.widgets || [])];
    let removed = false;
    for (const widget of list) {
        const name = String(widget?.name || "");
        if (!name.startsWith(SECTION_WIDGET_PREFIX)) continue;
        if (keepNames && keepNames.has(name)) continue;
        removeNodeWidget(node, widget);
        removed = true;
    }
    return removed;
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

    if (!node) return;

    // sections 为空：不得留头（含从有分区升级到无分区）
    if (!config?.sections?.length) {
        const purged = purgeSectionHeaders(node, null);
        node.__oskBound = false;
        if (config?.visibility?.length || config?.countSync?.length) {
            bindWatchCallbacks(node, config.visibility, refresh);
            refresh();
        } else if (purged) {
            refreshNodeSize(node);
        }
        return;
    }

    // 配置里已删除的分区：把头拆掉
    const keepNames = new Set(
        config.sections.map((s) => `${SECTION_WIDGET_PREFIX}${s.id}`)
    );
    purgeSectionHeaders(node, keepNames);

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
        // 旧 DOM 分区头与当前实现不一致 → 拆掉重建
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
