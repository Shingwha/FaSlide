# 02 · 主题与样式系统

## 1. 公开模型

主题分两层：

1. **Authoring theme**：`defineTheme(input)` 返回的 `Theme`。逻辑配置 + 类型化 token/style 句柄，可传入 `defineDeck({theme})`。
2. **Resolved theme**：compiler 内部物化结果（字体实例、具体色板、派生色阶、默认值），只在编译期存在，不进入 SDK 类型、Scene 配置或持久化格式。

### Token 句柄

`theme` 暴露以下键；每个值都是带对象身份/主题身份的引用，不是字符串：

- `colors.<name>: ColorRef`
- `fonts.<name>: FontRef`
- `spacing.<name>: NumberRef<"spacing">`
- `radii.<name>: NumberRef<"radius">`
- `strokeWidths.<name>: NumberRef<"strokeWidth">`
- `shadows.<name>: ShadowRef`
- `chartPalettes.categorical/sequential/diverging`: 颜色引用数组（或样式输入）
- `textStyles/surfaceStyles/tableStyles/chartStyles.<name>`: 对应样式句柄

引用运行时至少包含 `{ kind, theme, name }`，compiler 以 `theme` 身份解析并拒绝来自其他主题对象的句柄（错误 `THEME_REFERENCE_FOREIGN` 或归并到 `THEME_UNKNOWN_ROLE`）。纯十六进制/数字/内联样式值不与主题身份绑定。

### 颜色

- `defineTheme.colors` 至少允许原有七个必需键：`background, surface, text, muted, primary, onPrimary, border`；其余 `accent, onAccent, positive, warning, danger, info` 可省略并保留原派生规则。
- 额外任意合法标识符键成为自定义颜色 token；颜色值在定义时只作为原始配置保存，compiler 物化时严格验证 `#RRGGBB`，不接收 `#RGB`/`#RRGGBBAA`/命名色/null。
- `chart` 不再放 colors；新增 `chartPalettes`。`categorical` 非空可选，`sequential`/`diverging` 可选；缺省沿用 derivation。非法数据是内容错误。
- 节点/样式上的颜色只接 `ColorRef | HexColor`（或 `null` 清除），不接受 `"primary"`/`"#fff"` 简写。`ColorRole=string` 不再公开。

### 字体

- `fonts` 可省略全部；默认 names `heading/body/emphasis/mono` 全部指向注册 MiSans。
- 值：
  - 字符串：已注册字体 family/key/file/alias/path/builtin 引用，沿用现有 `resolveBuiltinFontMeta` 规则。
  - `{ file: string }`：项目内 TTF/OTF 相对项目根路径，`family`/`weight`/`style`/`format` 可从字体解析或由对象可选指定；加载失败是内容错误。文件必须项目根内。
  - 可选 `{ family: string; weight?: number; style?: "normal"|"italic"; format?: "ttf"|"otf"; file: string }` 形式供实现扩展，但 spec 最低要求接受 `{file}` 和字符串。
- 字体 roles 任意命名，旧内置样式默认引用 heading/body/emphasis/mono；自定义字体不自动应用到任何组件。

### 数值 token

- `spacing` 缺省 `{xs:4, sm:8, md:16, lg:24, xl:32, xxl:48, huge:64}`（可覆盖/添加）。用于 `gap/columnGap/rowGap`、`padding/inset`（单个引用作为所有边或结构中各边可分别引用；实现可规范成 computed）。
- `radii` 缺省 `{none:0, sm:4, md:12, lg:20, xl:28, pill:9999}`；`roundRect`、图片圆角/蒙版等接受 `number | RadiusRef`，奇数/负值由 compiler 规范化/校验（现有 clamp 行为保留）。
- `strokeWidths` 缺省 `{hairline:1, regular:1.5, strong:2}`；stroke() color/width 属性可接。若实现不做 width token 引用于 stroke helper，则至少在主题里可被显式引用并物化。
- `shadows` 任意名字；值接受显式 shadow 定义（不能用字符串角色）。缺省 `soft/lifted` 沿用旧数值但只是主题可选值/中性基线，不自动套给任意组件/节点；metricCard 组件若需默认阴影用自己的中性定义或调用方显式传。
- 所有 token 数字必须有限且按各属性范围校验；不支持的引用在规范化阶段处理（见 03）。

### 样式配方

```ts
interface TextStyleInput {
  font?: FontName | FontRef;
  size?: number;
  color?: ColorName | ColorRef | HexColor;
  lineHeight?: number; tracking?: number;
  italic?: boolean; underline?: boolean;
}
interface SurfaceStyleInput { fill?: PaintInput | null; stroke?: StrokeInput | null; shadow?: ShadowInput | null; radius?: number | RadiusRef; padding?: InsetsInput; }
interface TableStyleInput { ... } // header/body/stripe surface, textStyle, border, padding, column/row defaults
interface ChartStyleInput { ... } // palette/categorical/sequential/diverging refs or literals, title/label/axis/legend text styles and colors, grid, background
```

- 在 `defineTheme` 入参内部，样式定义里的 `font/color/...` 可以用同主题的键名字符串（例如 `{font:"heading", color:"text"}`）；编译器将其绑定到返回主题的对应 token 引用。自定义 key 仍受泛型检查。
- 在主题外，`defineTextStyle({ font: theme.fonts.heading, size: 28, color: theme.colors.text })` 等返回局部 `TextStyle` 值，可重复传；不要求注册进主题。局部样式必须只含标签/值，不含函数/主题隐式查找。
- 主题的 `textStyles` 与局部 `defineTextStyle` 使用同一语义/解析规则。缺省主题提供 `display,h1,h2,h3,eyebrow,lead,body,small,caption,metric,tableHeader,tableBody`（默认数值/字号沿用旧核心主题）；这些默认样式只有显式引用才生效。
- `surfaceStyles/chartStyles/tableStyles` 同理：主题可定义命名样式，也可以局部定义；没有自动默认到组件。可增加额外命名的样式键。

## 2. 解析优先级（不许另起规则）

对文本：
1. inline `span`/`inlineMath` 的显式属性（行内公式继承段落 role/style）
2. paragraph 显式属性
3. text 节点/形状 `textStyle` 外的显式文本体属性
4. 节点 `style`（TextStyleRef 或局部 TextStyle）
5. 基线中性默认（字体 MiSans 或编译器基线；默认字号/色按公开文档常量）。

`undefined` 继承；对颜色/描边/阴影等可清除属性 `null` 清除样式/基线（文本颜色一般不允许 null，由类型禁止）。不得因背景/填充改变就自动反色文字。

对表格/图表/组件：
- 局部结构字段（如单元格 fill、series.color、chart.title/showLegend）优先于显式 style；style 优先于该类型内置中性基线。
- 组件按语义部位拆分样式（appearance/labelStyle/valueStyle 等）；局部部件属性覆盖对应显式样式。
- 不通过 name/id 查找隐含主题样式。主题仅作为 token/style 值的命名来源。

## 3. 内部物化

`materializeTheme(Theme, projectContext): ResolvedTheme + diagnostics` 在 compiler 内部完成：

- 将颜色定义为 internal `ColorScheme`（tokens + derived data 色阶/图表 palette）和现有 core Theme 结构。
- 将每个 TextStyle 解析成 internal `TypeStyle`（font stack/face id、size、lineHeight、tracking、color、italic/underline）。
- marks/underline 等内部兼容结构可从解析样式合成；不再暴露自由 marks API。节点 normalize 后仍可用旧内部 ResolvedTheme/Scene，前提是公开层不泄漏。
- Custom font faces 合并进 `fontFaces/fontStacks`；资源加载器继续解析本地文件。
- ResolvedTheme 只供 compile/layout/export；Studio 不再持有编辑 theme。

## 4. 与旧主题/组件的关系

- 旧 `@faslide/core` 的 materialized `Theme`、`getThemePalette`、`applyThemePaletteColor` 等仅内部使用；可保留在 core 供 compiler，但不从 SDK 导出。
- 旧 `tone`、`getColorRole` 不再公开；旧 `chart` 属性并入 `chartPalettes`。
- `metricCard`/`footer` 放可选 `@faslide/components`，必须由新 SDK 构造器组合或独立生成等效规范结果（优先用 SDK），不得从 SDK 导入私有 normalized 类型。组件默认不用 Deck theme；所有主题外观由明确 props 传入。
- 不提供主题预设目录；`defineTheme` 默认值仅是中性基线。

## 5. 测试重点（非冗余）

- 自定义 token 类型可用、拼错键 TS 报错；跨主题引用被拒绝。
- 优先级表每条一次：style < node prop < paragraph < span；undefined/null 行为。
- 未引用主题值不影响规范化/Scene；主题样式仅影响引用节点。
- 解析自定义字体/通用 derive 只保留代表性覆盖，旧主题专项细碎测试合并到 theme resolve 单文件。
