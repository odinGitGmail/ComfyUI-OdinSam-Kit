"""节点注册表。"""

from .demo_dynamic_node import OdinSamKitDynamicDemo
from .demo_section_node import OdinSamKitDemo

NODE_CLASS_MAPPINGS = {
    "OdinSamKitDemo": OdinSamKitDemo,
    "OdinSamKitDynamicDemo": OdinSamKitDynamicDemo,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "OdinSamKitDemo": "OdinSamKit Demo (Sections)",
    "OdinSamKitDynamicDemo": "OdinSamKit Demo (Dynamic I/O)",
}

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS"]
