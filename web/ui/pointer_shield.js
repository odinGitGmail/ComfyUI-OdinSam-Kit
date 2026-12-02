/**
 * 全局指针屏蔽：在 document 捕获阶段拦住 KIT 控件上的按下，
 * 避免 Vue 节点把底部点击当成缩放。抬起再触发 __oskReleaseAction。
 */

const HIT_SEL = ".osk-btn, .osk-btn-row, .osk-section-header";

/** @type {{ el: HTMLElement, root: HTMLElement, pointerId: number }|null} */
let armedPress = null;

/**
 * @param {EventTarget|null|undefined} target
 * @returns {HTMLElement|null}
 */
function closestKitHit(target) {
    try {
        return target?.closest?.(HIT_SEL) || null;
    } catch (_) {
        return null;
    }
}

/**
 * 可点击执行体：按钮本身，或分区头。
 * @param {HTMLElement} root
 * @param {Element|null} under
 */
function resolveActionEl(root, under) {
    const btn = under?.closest?.(".osk-btn");
    if (btn && root.contains(btn)) return btn;
    if (root.classList.contains("osk-section-header")) return root;
    if (root.classList.contains("osk-btn")) return root;
    return null;
}

export function installPointerShield() {
    if (typeof document === "undefined") return;
    if (document.documentElement.dataset.oskUiShield === "1") return;
    document.documentElement.dataset.oskUiShield = "1";

    document.addEventListener(
        "pointerdown",
        (ev) => {
            if (ev.button != null && ev.button !== 0) return;
            const root = closestKitHit(ev.target);
            if (!root) return;
            const el =
                ev.target?.closest?.(".osk-btn, .osk-section-header") || root;
            armedPress = { el, root, pointerId: ev.pointerId };
            ev.preventDefault();
            ev.stopImmediatePropagation();
        },
        true
    );

    const endPress = (ev, fire) => {
        const armed = armedPress;
        if (!armed || armed.pointerId !== ev.pointerId) return;
        armedPress = null;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (!fire) return;

        const under =
            typeof document.elementFromPoint === "function"
                ? document.elementFromPoint(ev.clientX, ev.clientY)
                : null;
        const actionEl =
            resolveActionEl(armed.root, under) ||
            (armed.el?.isConnected ? armed.el : null);
        if (!actionEl || !armed.root.contains(actionEl)) return;
        const fn = actionEl.__oskReleaseAction;
        if (typeof fn === "function") {
            try {
                fn(ev);
            } catch (err) {
                console.warn("[OdinSamKit] ui release failed", err);
            }
        }
    };

    document.addEventListener("pointerup", (ev) => endPress(ev, true), true);
    document.addEventListener("pointercancel", (ev) => endPress(ev, false), true);
    document.addEventListener(
        "click",
        (ev) => {
            if (!closestKitHit(ev.target)) return;
            ev.preventDefault();
            ev.stopImmediatePropagation();
        },
        true
    );
}

installPointerShield();
