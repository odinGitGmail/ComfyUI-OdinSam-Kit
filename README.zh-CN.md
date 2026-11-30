<div align="center">
  <h1>OdinSamKit</h1>
  <p>
    <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg"></a>
    <a href="pyproject.toml"><img alt="Version" src="https://img.shields.io/badge/version-0.2.11-blue.svg"></a>
    <a href="https://github.com/comfyanonymous/ComfyUI"><img alt="ComfyUI" src="https://img.shields.io/badge/ComfyUI-Custom%20Node-00b894.svg"></a>
    <a href="https://www.python.org/"><img alt="Python" src="https://img.shields.io/badge/Python-%3E%3D3.9-3776AB.svg"></a>
    <a href="https://registry.comfy.org/publishers/odinsam-cn/nodes/odinsam-kit"><img alt="Registry" src="https://img.shields.io/badge/Registry-odinsam--kit-6c5ce7.svg"></a>
  </p>
  <p>
    <a href="README.md">English</a> ·
    <a href="README.zh-CN.md">中文</a>
  </p>
  <p>
    可复用的 <b>ComfyUI 节点 UI 工具包</b> — 分区折叠、按值显隐，
    以及 <b>动态 I/O（真实增删接线口）</b>。
  </p>
  <p>
    这里<b>不放业务逻辑</b>。业务仓把本库当作<b>可选增强</b>。
  </p>
  <p>
    <b>分类：</b> <code>OdinSamKit</code> ·
    <b>Registry：</b> <code>odinsam-kit</code> ·
    <b>Publisher：</b> <code>odinsam-cn</code>
  </p>
</div>

---

## 功能（v0.2.11）

| 功能 | 策略 | 说明 |
|------|------|------|
| 分区标题 + 折叠 | hide 控件/口 | 点击标题展开/收起 |
| 状态记忆 | `node.properties` | 折叠状态随工作流保存 |
| 按控件值显隐 | **hide** | 根据另一控件值显示/隐藏 |
| **链式接线口** | **只增删** | 接上 `a` 才出现 `b`（对齐 FormatPaths）。**不用 hide。** |
| **计数同步输出口** | **增删** | 按 count 同步 `path_1…N` 输出口 |
| 计数同步控件 | hide | 同步 `template_1…N` 可见性（保护 `widgets_values`） |
| 计数按钮 | 仅 UI | 声明式 `+` / `-` 修改 count |
| 显示名（默认） | 仅展示 | 静态 `labels`；可选 `labelFrom: "upstreamTitle"` → `定位目录(a)` |
| 显示名（自控） | 覆盖钩子 | `OdinSamKit.registerLabelResolver(type, fn)` 给特例节点 |
| 演示节点 | — | 分区演示 + 动态 I/O 演示 |

### 重要：hide 与增删

- **链式口**、**count 同步的输出口**使用 `addInput` / `removeInput` / `addOutput` / `removeOutput`。
- 「接上 a 才出现 b」**不能**靠 `hidden=true`。这是对照 FormatPaths 明确否决的做法（节点要变矮，空口不能留着）。

---

## 安装

```bash
cd ComfyUI/custom_nodes
git clone <你的仓库地址> OdinSamKit
```

重启 ComfyUI。控制台：

```js
window.OdinSamKit.version  // "0.2.2"
```

节点：

- **OdinSamKit Demo (Sections)**
- **OdinSamKit Demo (Dynamic I/O)**

---

## 动态 I/O 快速验收

1. 拖出 **OdinSamKit Demo (Dynamic I/O)**。
2. 初始应只有 `a`；给 `a` 接线后，`b` 会被 **创建出来**（不是取消隐藏）。
3. 点 **+ out / - out** → `path_N` 输出口与 `template_N` 随 count 变化。
4. `Slot A (a)` 等来自 `labels` 映射。

---

## 配置（新增字段）

```json
{
  "version": 1,
  "labels": {
    "a": "定位目录(a)",
    "path_1": "路径 1"
  },
  "linkChains": [
    {
      "side": "input",
      "letters": "a-z",
      "type": "*",
      "min": 1,
      "labelFrom": "upstreamTitle",
      "labelFormat": "{title}({name})"
    }
  ],
  "countSync": [
    {
      "watch": "path_count",
      "min": 1,
      "max": 16,
      "outputs": {
        "prefix": "path_",
        "type": "STRING",
        "start": 1,
        "labelPrefix": "path "
      },
      "widgets": {
        "prefix": "template_",
        "start": 1,
        "labelPrefix": "template "
      }
    }
  ],
  "countButtons": [
    {
      "watch": "path_count",
      "plusLabel": "+ 输出",
      "minusLabel": "- 输出",
      "hideWatch": true
    }
  ],
  "sections": [],
  "visibility": []
}
```

也可用 `linkChains.names` 代替 `letters`。

### 分区与 countSync

若 `template_N` 同时出现在 `sections[].widgets` 与 `countSync[].widgets`，显隐条件为：

**分区展开 ∧ count 允许**（不会「一展开就把 16 个模板全亮」）。

### 分区标题位置

- 有 `widgets` → 插到第一个存在的控件前。
- **仅有 inputs**（无 widgets）→ 插到**控件区顶部**（紧挨已有 `osk_*` 头/按钮之后、业务控件之前）。请按视觉顺序声明 `sections`。

### 链式口 + 分区折叠

若 `sections[].inputs` 与 `linkChains` 名称重叠：折叠时对未接线口 **removeInput**，已接线口保留并 hide；展开后再跑 link-chain sync。不要依赖单独的 `input.hidden`。

### 口上显示名（大多数用 KIT / 少数自控）

**优先级：** 自定义 resolver → `upstreamTitle`（若开启） → 静态 `labels` → 原始 name。

内部名仍是 `a`（模板仍写 `{a}`），只改界面 label。

**大多数（KIT 默认）：**

```json
"labels": { "a": "零件 a" },
"linkChains": [{ "letters": "a-z", "labelFrom": "upstreamTitle" }]
```

- 未接线：静态 label（或 `a`）
- 已接线：`上游标题(a)`，例如 `定位目录(a)`

**少数自控：**

```js
window.OdinSamKit.registerLabelResolver("FormatPaths", (ctx) => {
  // 返回字符串则覆盖；返回 null 则回退 KIT 默认
  if (ctx.side === "input" && ctx.upstreamTitle) {
    return `${ctx.upstreamTitle}(${ctx.slotName})`;
  }
  return null;
});
```

嵌入方式与 v0.1 相同：

```text
@@ODINSAM_KIT@@
{...json...}
@@/ODINSAM_KIT@@
```

或 `from OdinSamKit.kit import embed_kit_config`。

---

## 给 FormatPaths 类节点的 Python 建议

1. 链式口在 `INPUT_TYPES` 里做成 **optional + forceInput**（如 a–z）。
2. `RETURN_TYPES` / `template_N` 按最大数量预留。
3. 交给 KIT **删掉**多余 UI 槽；执行时只有接到的 optional 才会进 kwargs。
4. 若节点自己还有动态 JS，**不要**和 KIT 管同一批口 — 迁到 KIT 原语或关掉一边。

---

## 目录

```text
web/
  odinsam_kit.js
  core/           # apply_kit、常量、控件工具、全局 API
  convention/     # 配置解析
  sections/       # 折叠与状态
  visibility/     # 按值 hide
  dynamic/        # link_chain、count_sync、labels、count_buttons
  css/
```

---

## 许可证

MIT（见项目元数据）。
