"""最小演示节点：只验证分区折叠与接线口显隐，不含任何出图业务。"""

from __future__ import annotations

from ..kit.convention import embed_kit_config

_DEMO_CONFIG = {
    "version": 1,
    "sections": [
        {
            "id": "alpha",
            "title": "Alpha",
            "widgets": ["text_a", "choice", "optional_note"],
            "inputs": [],
            "defaultCollapsed": False,
        },
        {
            "id": "beta",
            "title": "Beta",
            "widgets": ["text_b"],
            "inputs": ["image"],
            "defaultCollapsed": False,
        },
    ],
    "visibility": [
        {
            "watch": "choice",
            "equals": ["show"],
            "showInputs": ["image"],
            "showWidgets": ["text_b"],
        }
    ],
}


class OdinSamKitDemo:
    """演示：Alpha / Beta 分区 + choice 控制 image / text_b 显隐。"""

    CATEGORY = "OdinSamKit"
    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("summary",)
    FUNCTION = "run"
    DESCRIPTION = embed_kit_config(
        "OdinSamKit demo node. Collapse sections and toggle the image input via choice.",
        _DEMO_CONFIG,
    )

    @classmethod
    def INPUT_TYPES(cls):
        # 控件声明顺序与 sections 分组一致，便于标题插入后仍可读
        return {
            "required": {
                "text_a": ("STRING", {"default": "alpha text", "multiline": False}),
                "choice": (["hide", "show"], {"default": "hide"}),
                "optional_note": ("STRING", {"default": "", "multiline": False}),
                "text_b": ("STRING", {"default": "beta text", "multiline": False}),
            },
            "optional": {
                "image": ("IMAGE",),
            },
        }

    @classmethod
    def IS_CHANGED(cls, **_kwargs):
        return float("nan")

    def run(self, text_a, choice, optional_note, text_b, image=None):
        has_image = image is not None
        summary = (
            f"text_a={text_a!r}; choice={choice!r}; text_b={text_b!r}; "
            f"note={optional_note!r}; image={'yes' if has_image else 'no'}"
        )
        return (summary,)
