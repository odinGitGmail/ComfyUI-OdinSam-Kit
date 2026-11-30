"""业务节点声明 OdinSamKit 配置的约定工具。

把配置嵌入 DESCRIPTION，前端会自动解析；未安装 KIT 时也不影响节点加载。
"""

from __future__ import annotations

import json
from typing import Any

BEGIN = "@@ODINSAM_KIT@@"
END = "@@/ODINSAM_KIT@@"


def embed_kit_config(description: str, config: dict[str, Any]) -> str:
    """将 KIT 配置嵌入可读描述文本。

    Args:
        description: 给人看的节点说明。
        config: 分区 / 显隐等配置字典（见 README）。

    Returns:
        带嵌入块的完整 DESCRIPTION 字符串。
    """
    payload = json.dumps(config, ensure_ascii=False, separators=(",", ":"))
    base = (description or "").rstrip()
    return f"{base}\n\n{BEGIN}\n{payload}\n{END}"


def extract_kit_config(description: str | None) -> dict[str, Any] | None:
    """从 DESCRIPTION 中解析 KIT 配置（供测试或调试）。"""
    if not description:
        return None
    start = description.find(BEGIN)
    end = description.find(END)
    if start < 0 or end < 0 or end <= start:
        return None
    raw = description[start + len(BEGIN) : end].strip()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None
