"""动态 I/O 演示：链式增删口 + count 同步输出口 + labels + +/-（无业务）。"""

from __future__ import annotations

import string

from ..kit.convention import embed_kit_config

_MAX_PATHS = 4
_PARTS = list(string.ascii_lowercase[:6])  # a-f

_DEMO_CONFIG = {
    "version": 1,
    "labels": {
        "a": "Slot A (a)",
        "b": "Slot B (b)",
        "c": "Slot C (c)",
        "d": "Slot D (d)",
        "e": "Slot E (e)",
        "f": "Slot F (f)",
        "path_count": "Output count",
    },
    "linkChains": [
        {
            "side": "input",
            "letters": "a-f",
            "type": "*",
            "min": 1,
            # 已接线：上游 title + (内部名)；未接线：回退 labels
            "labelFrom": "upstreamTitle",
            "labelFormat": "{title}({name})",
        }
    ],
    "countSync": [
        {
            "watch": "path_count",
            "min": 1,
            "max": _MAX_PATHS,
            "outputs": {
                "prefix": "path_",
                "type": "STRING",
                "start": 1,
                "labelPrefix": "path ",
            },
            "widgets": {
                "prefix": "template_",
                "start": 1,
                "labelPrefix": "template ",
            },
        }
    ],
    "countButtons": [
        {
            "watch": "path_count",
            "plusLabel": "+ out",
            "minusLabel": "- out",
            "hideWatch": True,
        }
    ],
    "sections": [
        {
            "id": "parts",
            "title": "Parts",
            "widgets": [],
            "inputs": _PARTS,
            "defaultCollapsed": False,
        },
        {
            "id": "paths",
            "title": "Paths",
            # path_count 由 countButtons.hideWatch 隐藏，不要放进分区以免被重新显示
            "widgets": [f"template_{i}" for i in range(1, _MAX_PATHS + 1)],
            "inputs": [],
            "defaultCollapsed": False,
        },
    ],
}


class OdinSamKitDynamicDemo:
    """演示 link-chain（增删）与 count-sync（增删输出）。"""

    CATEGORY = "OdinSamKit"
    RETURN_TYPES = tuple(["STRING"] * _MAX_PATHS)
    RETURN_NAMES = tuple(f"path_{i}" for i in range(1, _MAX_PATHS + 1))
    FUNCTION = "run"
    DESCRIPTION = embed_kit_config(
        "OdinSamKit dynamic I/O demo: link-chain add/remove inputs, count-sync outputs.",
        _DEMO_CONFIG,
    )

    @classmethod
    def INPUT_TYPES(cls):
        optional = {}
        for name in _PARTS:
            optional[name] = ("*", {"forceInput": True})
        for i in range(1, _MAX_PATHS + 1):
            optional[f"template_{i}"] = (
                "STRING",
                {"default": f"{{{_PARTS[0]}}}" if i == 1 else "", "multiline": False},
            )
        return {
            "required": {
                "path_count": (
                    "INT",
                    {"default": 1, "min": 1, "max": _MAX_PATHS, "step": 1},
                ),
            },
            "optional": optional,
        }

    @classmethod
    def IS_CHANGED(cls, **_kwargs):
        return float("nan")

    def run(self, path_count, **kwargs):
        count = max(1, min(_MAX_PATHS, int(path_count)))
        linked = [name for name in _PARTS if name in kwargs and kwargs[name] is not None]
        results = []
        for i in range(1, _MAX_PATHS + 1):
            if i > count:
                results.append("")
                continue
            template = kwargs.get(f"template_{i}", "") or ""
            results.append(
                f"path_{i}: template={template!r}; linked_parts={','.join(linked) or '-'}"
            )
        return tuple(results)
