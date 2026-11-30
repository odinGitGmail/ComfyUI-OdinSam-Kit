"""OdinSamKit Python 辅助：约定嵌入与版本。"""

from .convention import BEGIN, END, embed_kit_config, extract_kit_config
from .version import __version__

__all__ = [
    "BEGIN",
    "END",
    "embed_kit_config",
    "extract_kit_config",
    "__version__",
]
