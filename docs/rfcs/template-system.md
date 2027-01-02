# FaSlide 模板系统设计（草案）

> Status: Draft — not implemented. This is an internal design draft, not public documentation and not part of the FaSlide CLI. Every `faslide template ...` command and every code block below is a proposed format only.

状态：设计已收敛，尚未实现。本文记录模板包契约、分发模型和后续阶段，作为实现依据。

## 1. 目标

FaSlide 模板是一套可复制的 TypeScript 模块包，可以包含：

- Theme：主题色、字体、文本/形状/表格/图表样式；
- Components：可复用组件函数；
- Layouts：封面、章节页、内容页等布局函数；
- Assets：图片、SVG、字体等素材；
- Example：用于校验、预览和生成示例 PPTX 的 `example/deck.ts`。

模板包采用 **package-shaped，而非 package-managed** 的形式：

- 有名称、版本、入口、约定目录和素材；
- 使用普通 TypeScript 模块与相对导入；
- 不引入 npm 依赖解析、`node_modules`、lockfile 或插件运行时。

## 2. 核心原则

- 模板是 TS 代码包，不是 `.pptx` / `.potx`。
- 模板是普通模块，不是插件：没有注册表、生命周期、动态加载或沙箱。
- 模板快照放在 deck 目录内，构建只读取项目内快照。
- 模板只依赖 `@faslide/sdk` 和模板内相对文件。
- 模板不引入第三方依赖；需要辅助代码时直接放在模板目录内。
- 模板代码和素材不进入 Scene，Scene 保持渲染无关。
- 模板版本使用明确版本号，不支持版本范围和自动升级。
- 全局缓存只负责下载和复用，不参与构建。
- 网站和 CLI 消费同一份静态 Registry。

## 3. 目录模型

### 3.1 项目模板快照

模板使用后复制到 deck 目录内：

```text
sales-deck/
  deck.ts
  theme.ts
  pages/
  templates/
    acme-brand/
      TEMPLATE.md
      index.ts
      theme.ts
      components/
        KpiCard.ts
      layouts/
        CoverSlide.ts
      assets/
        logo.svg
      example/
        deck.ts
```

模板快照放在 deck 内，使 TS 导入和素材路径都保持普通相对路径，同时符合 Compiler 的资源边界：

- `loadDeckEntry()` 的 `rootDir` 是 deck 入口目录；
- `loadAssets()` 只读取 deck 目录内的素材；
- 模板快照位于 deck 内时，不需要修改资源解析器，也不需要额外 asset provider。

### 3.2 全局模板缓存

后续阶段可选位置：

```text
~/.faslide/templates/<name>/<version>/
```

可通过 `FASLIDE_HOME` 覆盖。全局目录只作为模板下载缓存，不是构建事实来源。

构建只读取：

```text
<deck>/templates/<name>/
```

如果快照缺失，应明确报错，不静默读取全局最新版：

```text
TEMPLATE_SNAPSHOT_MISSING
Project template "acme-brand" is missing.
Run: faslide template add acme-brand@1.0.0 --deck <deck-dir>
```

## 4. 模板包契约

推荐结构：

```text
acme-brand/
  TEMPLATE.md
  index.ts
  theme.ts
  components/
    KpiCard.ts
  layouts/
    CoverSlide.ts
  assets/
    logo.svg
  example/
    deck.ts
```

约定：

- `TEMPLATE.md`：元数据与使用说明，同时作为模板包清单；
- `index.ts`：唯一公共入口，统一 re-export；
- `theme.ts`：模板默认 Theme；
- `components/`：组件函数；
- `layouts/`：布局函数；
- `assets/`：模板素材；
- `example/deck.ts`：示例 Deck，用于校验、预览和生成 PPTX。

不使用 `package.json`。`TEMPLATE.md` 的 frontmatter 已足够表达模板元数据，同时避免引入 npm 字段和依赖语义。

## 5. TEMPLATE.md

格式参考 SKILL.md：

````md
---
name: acme-brand
version: 1.0.0
description: Acme 品牌主题、组件与幻灯片布局。
author: Acme Design
license: MIT
---

# Acme Brand Template

## 使用方法

```ts
import { theme, KpiCard, CoverSlide } from "./templates/acme-brand";
```

## 包含内容

- 品牌主题色与字体
- KPI 卡片组件
- 封面页与内容页布局
- Logo 与背景素材
````

字段：

| 字段 | 必填 | 说明 |
|---|---|---|
| `name` | 是 | 模板 ID，小写 kebab-case，全局唯一 |
| `version` | 是 | 明确版本号，例如 `1.0.0` |
| `description` | 是 | 简短描述，用于列表和详情页 |
| `author` | 发布时必填 | 作者或维护团队 |
| `license` | 发布时必填 | 使用许可 |
| `tags` | 否 | 分类和搜索标签 |

入口和素材目录使用默认约定，不增加 `entry`、`assets`、`dependencies`、`scripts` 等字段。后续如果出现真实需求，再增加可选字段。

## 6. 导入与素材解析

### 6.1 TS 导入

Deck 使用普通相对路径导入模板：

```ts
import { theme, KpiCard, CoverSlide } from "./templates/acme-brand";
```

不引入包名 alias、resolver hook 或 `node_modules` 解析。

### 6.2 素材路径

模板素材路径相对于 deck 根目录，而不是组件文件位置：

```ts
picture({
  src: "templates/acme-brand/assets/logo.svg",
  frame: [48, 48, 160, 48],
});
```

不引入 `templateAsset()` helper。模板固定在 `templates/<name>/` 下，路径稳定且可被现有资源解析器直接校验。

模板内素材必须位于模板目录内，禁止通过 `..` 或绝对路径引用模板外文件。

## 7. Theme、组件与布局

### 7.1 Theme

模板导出普通 Theme：

```ts
export const theme = defineTheme({
  id: "acme-brand",
  colors: { ... },
  fonts: { ... },
  textStyles: { ... },
  shapeStyles: { ... },
  chartStyles: { ... },
});
```

第一版不新增 `Theme.extend`。项目需要定制时，可以创建新的 Theme，或由模板导出接受覆盖参数的主题工厂函数。组件签名中的主题参数应接受 `Theme` 句柄或模板导出的具体主题类型；不要把颜色字面量复制进模板组件。

### 7.2 Components

组件是普通同步函数：

```ts
export function KpiCard(props: {
  label: string;
  value: string;
  theme?: Theme;
}): AuthorNode {
  // ...
}
```

约定：

- 显式接收数据和样式参数；
- 可以提供默认 `theme` 参数；
- 不依赖隐式全局主题；
- 不返回函数或运行时对象；
- 返回值是普通 FaSlide 节点数据。

### 7.3 Layouts

布局也是普通函数，返回 `Slide`：

```ts
export function CoverSlide(props: {
  title: string;
  subtitle?: string;
}): Slide {
  // ...
}
```

布局可以组合组件，但仍然是普通 TypeScript 函数，不引入组件注册表或页面 DSL。

## 8. Registry 与分发

### 8.1 Registry

网站和 CLI 共用一份由 CI 生成的静态 `registry.json`：

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-27T00:00:00Z",
  "templates": [
    {
      "id": "acme-brand",
      "title": "Acme Brand",
      "description": "Acme 品牌主题、组件与幻灯片布局",
      "author": "Acme Design",
      "license": "MIT",
      "latest": "1.0.0",
      "versions": [
        {
          "version": "1.0.0",
          "download": "https://example.com/acme-brand-1.0.0.zip",
          "sha256": "...",
          "preview": "https://example.com/templates/acme-brand/",
          "pptx": "https://example.com/acme-brand-1.0.0.pptx",
          "source": "https://github.com/OWNER/FaSlide-Market/tree/main/templates/acme-brand"
        }
      ]
    }
  ]
}
```

Registry 由 CI 从 `TEMPLATE.md` 和发布产物生成，不手工维护。

### 8.2 模板包发布

每个模板版本单独发布：

```text
tag: acme-brand@1.0.0
asset: acme-brand-1.0.0.zip
asset: SHA256
```

发布流程：

1. 校验模板元数据、入口、导出和素材；
2. 使用固定版本 FaSlide CLI 构建 `example/deck.ts`；
3. 生成 Scene Bundle、封面和示例 PPTX；
4. 打包模板 ZIP；
5. 生成 SHA256；
6. 上传到 GitHub Release；
7. 更新 Registry。

Market CI 固定 `faslideVersion`，避免 FaSlide 升级意外改变所有模板预览。

## 9. CLI（拟议，尚未实现）

建议的最小命令集（当前 CLI 不包含 `template` 命令）：

```text
faslide template list
faslide template info <name>
faslide template add <name>[@version] --deck <deck-dir>
faslide template update <name>[@version] --deck <deck-dir>
faslide template validate <dir>
```

语义：

| 命令 | 作用 |
|---|---|
| `list` | 列出 Registry 中的模板 |
| `info` | 显示版本、作者、License、预览和下载地址 |
| `add` | 下载、校验、缓存并复制模板到 deck |
| `update` | 显式升级 deck 内模板快照 |
| `validate` | 模板作者和 CI 使用的契约校验 |

`validate` 定位为开发者命令，不是普通 deck 作者的主流程。它和 `add`、`update`、Market CI 共用同一个 `validateTemplate()` 实现。

第一版不支持：

- 版本范围；
- lockfile；
- 自动更新；
- 依赖解析；
- 模板脚本生命周期；
- 从全局缓存隐式更新项目。

模板快照本身就是版本固定。

## 10. 线上网站

网站使用静态站点，不引入后端：

- 首页：搜索、分类、标签、Featured 模板；
- 模板卡片：封面、名称、描述、版本、作者；
- 详情页：Scene 预览、组件/布局/素材清单、License、源码链接、版本历史；
- 安装命令一键复制；
- 示例 PPTX 下载。

预览复用现有 `@faslide/scene-web` 和 Viewer。模板网站与 Gallery 共用预览能力，但内容定位独立：

- Gallery：展示完成的演示稿；
- Market：展示可复用的模板包。

Market 前端代码放在 FaSlide 主仓库，`FaSlide-Market` 仓库只保存模板内容、`registry.json` 和 CI workflow，不做前端代码同步。

## 11. 第三方模板提交

第一版采用 PR + curated 审核，不做网页上传后台。

提交流程：

```text
贡献者提交 PR
  -> templates/<name>/ 新增或更新
  -> CI 校验 TEMPLATE.md、入口、素材和 example/deck.ts
  -> CI 构建预览 Scene 与示例 PPTX
  -> 维护者审核合并
  -> 打模板版本 tag
  -> 发布 ZIP、SHA256 和 Registry
```

这样可以支持第三方模板，同时避免：

- 账号系统；
- 后端服务；
- 对象存储；
- 上传接口；
- 审核后台；
- 数据库。

模板代码会在构建时执行，因此第一版采用 curated 模式：

- 只上架官方或审核模板；
- 强制 SHA256 校验；
- 展示作者、License 和源码；
- 下载阶段不执行模板代码；
- CI 在隔离 runner 中构建示例；
- 网站只展示构建好的 Scene 和 PPTX，不在服务端执行模板。

后续如果需要网页上传，再增加独立后端和提交门户；模板包格式、Registry 和 CLI 保持不变。

## 12. 非目标

当前阶段不做：

- `.pptx` / `.potx` 模板导入；
- SlideMaster / SlideLayout 注入；
- 原始 OOXML 放入 Scene；
- npm 依赖解析；
- `node_modules` 和 lockfile；
- 插件注册表或插件运行时；
- 模板代码动态加载；
- 模板脚本生命周期；
- 服务端执行模板代码；
- 网页上传后台和用户系统；
- 复杂版本范围和自动升级。

## 13. 分阶段路线

### 阶段一：模板包契约

- 定义 `TEMPLATE.md` 格式；
- 定义模板目录约定；
- 实现 `validateTemplate()`；
- 实现本地复制和校验；
- 确认 deck 内快照路径 `templates/<name>/`。

### 阶段二：Registry 与 CLI 下载

- 生成 `registry.json`；
- 实现模板 ZIP 与 SHA256；
- 实现全局缓存；
- 实现 `template list/info/add/update/validate`；
- 构建只读取 deck 内快照。

### 阶段三：Market 静态站与 PR 提交流程

- `FaSlide-Market` 模板仓库；
- CI 校验和预览构建；
- 模板详情页和搜索；
- 模板版本 tag 发布；
- 示例 PPTX 下载。

### 阶段四：可选生态能力

- 搜索、分类、标签完善；
- 模板评分或使用统计；
- 网页提交后台；
- 模板签名和审核流程；
- 社区投稿。

## 14. 验收标准

- 模板快照位于 `<deck>/templates/<name>/`，构建只读取快照。
- Deck 通过相对路径导入模板，不需要 resolver hook。
- 模板素材使用 deck 根目录相对路径，且限制在模板目录内。
- `TEMPLATE.md` 包含 `name`、`version`、`description`，发布模板包含 `author`、`license`。
- 模板不引入 npm 依赖，只依赖 `@faslide/sdk` 和相对文件。
- `faslide template validate <dir>` 与 `add`、`update`、CI 共用同一套校验。
- 网站和 CLI 消费同一份 `registry.json`。
- 第三方模板通过 PR 和 CI 审核进入 Registry。
- 全局缓存更新或删除不影响已有 deck 构建。
- 模板更新只能通过显式命令完成。
