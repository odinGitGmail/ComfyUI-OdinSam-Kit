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
    Reusable <b>ComfyUI node UI toolkit</b> — section collapse, value-based visibility,
    and <b>dynamic I/O</b> (real add/remove ports).
  </p>
  <p>
    Business logic does <b>not</b> belong here.
    Business packs treat this kit as an <b>optional enhancement</b>.
  </p>
  <p>
    <b>Category:</b> <code>OdinSamKit</code> ·
    <b>Registry:</b> <code>odinsam-kit</code> ·
    <b>Publisher:</b> <code>odinsam-cn</code>
  </p>
</div>

---

## Features (v0.2.29)

| Feature | Strategy | Description |
|--------|----------|-------------|
| Figure-2 widget rows | CSS reskin | KIT nodes only: unified rounded row, bright label. **Node chrome colors unchanged.** |
| Optional grow preview | **consumes extra height** | Widgets listed in `grow.widgets` grow with the node (default min 160px, overridable via `minHeight`). Nodes without `grow` keep previous behavior. |
| Node height | **lock to content by default** | Omit or `size.height: "content"`: shrink to content when no multiline/`grow`. `size.height: "free"`: KIT leaves height alone (for native preview, etc.). |
| Section titles + collapse | **widgets hide / inputs add-remove** | Click header to expand/collapse a group |
| State memory | `node.properties` | Collapse state + input catalog saved with the workflow |
| Value visibility | **widgets hide / inputs add-remove** | Show/hide by another widget’s value |
| **Link-chain inputs** | **add / remove only** | Connect `a` → then `b` appears (FormatPaths-style). **Not hide.** |
| **Count-sync outputs** | **add / remove** | Sync `path_1…N` outputs to a count widget |
| Count-sync widgets | hide | Sync `template_1…N` visibility (safe for `widgets_values`) |
| Count buttons | UI only | Declarative `+` / `-` that change the count |
| Labels (default) | display only | Static `labels` map; optional `labelFrom: "upstreamTitle"` → `定位目录(a)` |
| Labels (custom) | override hook | `OdinSamKit.registerLabelResolver(type, fn)` for special nodes |
| Demo nodes | — | Sections demo + Dynamic I/O demo |

### Important: hide vs add/remove

| Target | Strategy | Notes |
|--------|----------|-------|
| Widgets | **hide** | Keeps `widgets_values` stable |
| Inputs (section / visibility / link-chain / count outputs) | **add / remove** | Current Vue nodes still draw dots for `input.hidden` |

- Hidden section / visibility inputs are `removeInput` (**linked sockets may disconnect**), then restored with the catalogued type.
- Do **not** expect “connect a → show b” via `hidden=true`.

---

## Install

```bash
cd ComfyUI/custom_nodes
git clone <your-repo-url> OdinSamKit
```

Restart ComfyUI. Console check:

```js
window.OdinSamKit.version  // current version
window.OdinSamKit.isSkinEnabled()  // skin UI on/off (default false)
window.OdinSamKit.skin.settingId   // "OdinSamKit.UI.EnableSkin"
```

DOM probe: `document.documentElement.classList.contains("osk-skin-on")`.

Business nodes that self-draw kit rows must check `isSkinEnabled()` before loading `odinsam_kit.css` / building shells; use `skin.onChange` to react. Turning skin off reloads the page.

Nodes:

- **OdinSamKit Demo (Sections)**
- **OdinSamKit Demo (Dynamic I/O)**

---

## Dynamic I/O quick demo

1. Add **OdinSamKit Demo (Dynamic I/O)**.
2. Only `a` should exist at first; connect something to `a` → `b` is **created** (not un-hidden).
3. Use **+ out / - out** → `path_N` outputs and `template_N` widgets follow `path_count`.
4. Labels such as `Slot A (a)` come from the `labels` map.

---

## Config schema (new fields)

```json
{
  "version": 1,
  "labels": {
    "a": "Locate dir (a)",
    "path_1": "Path 1"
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
      "plusLabel": "+ out",
      "minusLabel": "- out",
      "hideWatch": true
    }
  ],
  "sections": [],
  "visibility": [],
  "grow": {
    "widgets": ["preview"],
    "minHeight": 160
  }
}
```

`linkChains.names` can replace `letters` if you need non-letter port names.

### Optional grow (bottom preview, etc.)

```json
"grow": { "widgets": ["preview"], "minHeight": 160 }
```

- Only listed widgets consume extra node height; default min height is 160 (override with `minHeight`).
- Nodes without `grow` keep prior behavior (only multiline text grows).

### Optional free height (native preview, etc.)

```json
"size": { "height": "free" }
```

- Default / `"content"`: same as today (shrink to content when no multiline / `grow.widgets`).
- `"free"`: KIT does **not** write height back, does **not** set `--node-height`, does **not** clear user resize; width logic unchanged. No placeholder widget required.

### Sections + countSync

If `template_N` (or any widget) is listed in both `sections[].widgets` and `countSync[].widgets`, visibility is:

**section expanded ∧ count allows** (not “section expanded ⇒ show all”).

### Section header placement

- Has `widgets` → header is inserted before the first existing widget.
- **Inputs-only** section (no widgets) → header is placed at the **top of the widget area** (after other `osk_*` headers/buttons, before business widgets). Declare sections in visual order.
- **`sections: []` / no sections** → no headers; any leftover `osk_section_*` widgets are removed (FormatPaths-style).

### Link-chain inputs + section collapse

If `sections[].inputs` lists names that also belong to `linkChains`, collapse always **removeInput** (including linked sockets; disconnect is allowed). Expand runs normal link-chain sync again.

### Slot labels (most nodes vs special nodes)

**Priority:** custom resolver → `upstreamTitle` (if enabled) → static `labels` → raw name.

Internal name stays `a` (templates still use `{a}`); only the visible label changes.

**Most nodes (KIT default):**

```json
"labels": { "a": "Part a" },
"linkChains": [{ "letters": "a-z", "labelFrom": "upstreamTitle" }]
```

- Disconnected: show static label (or `a`)
- Connected: show `UpstreamTitle(a)`

**Special nodes (self-controlled):**

```js
window.OdinSamKit.registerLabelResolver("FormatPaths", (ctx) => {
  // return a string to override; return null to use KIT default
  if (ctx.side === "input" && ctx.upstreamTitle) {
    return `${ctx.upstreamTitle}(${ctx.slotName})`;
  }
  return null;
});
```

Embed with the same markers as v0.1:

```text
@@ODINSAM_KIT@@
{...json...}
@@/ODINSAM_KIT@@
```

Or `from OdinSamKit.kit import embed_kit_config`.

---

## Python side tips (for FormatPaths-like nodes)

1. Declare chain ports as **optional** `forceInput` in `INPUT_TYPES` (a–z, etc.).
2. Pre-declare enough `RETURN_TYPES` / `template_N` for the max count.
3. Let KIT **remove** unused UI slots; execution still sees optional kwargs only when linked.
4. If the node also ships its own dynamic JS, **do not** manage the same ports twice — prefer KIT or migrate the node JS onto these primitives.

---

## Layout

```text
web/
  odinsam_kit.js
  core/           # apply_kit, constants, widget utils, global API
  convention/     # config parse
  sections/       # collapse + state
  visibility/     # value-based hide
  dynamic/        # link_chain, count_sync, labels, count_buttons
  css/
```

---

## License

MIT (see project metadata).
