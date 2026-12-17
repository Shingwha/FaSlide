# Theme and Styles Specification

## Two representations

1. **Logical theme** — value returned by `defineTheme(input)`. Contains author configuration and typed references usable in nodes/components.
2. **Resolved theme** — internal compiler materialization containing concrete colors, font stacks/faces, type styles and default data. It does not appear in public types or serialized Scene.

Defining a logical theme makes references available to `defineDeck` and author code. A theme value affects output only when referenced.

## `defineTheme` input

```ts
defineTheme({
  name?: string,
  colors: Record<string, string>,
  fonts?: Record<string, string | { file: string; family?: string }>,
  spacing?: Record<string, number>,
  radii?: Record<string, number>,
  strokeWidths?: Record<string, number>,
  shadows?: Record<string, { color: string; blur: number; offsetX?: number; offsetY?: number; opacity?: number }>,
  chartPalettes?: { categorical?: string[]; sequential?: string[]; diverging?: string[] },
  textStyles?: Record<string, TextStyleInput>,
  surfaceStyles?: Record<string, SurfaceStyleInput>,
  tableStyles?: Record<string, TableStyleInput>,
  chartStyles?: Record<string, ChartStyleInput>,
}): Theme
```

### Colors

- Required keys: `background`, `surface`, `text`, `muted`, `primary`, `onPrimary`, `border`.
- Optional semantic keys: `accent`, `onAccent`, `positive`, `warning`, `danger`, `info`, derived when omitted.
- Additional valid identifier keys become custom color handles.
- Values are strict six-digit `#RRGGBB`, lower-cased on resolution. Alpha is expressed through `opacity` on paints.
- `chartPalettes` holds ordered categorical colors and optional sequential/diverging arrays. They are accessed as handles and used wherever a chart style references them.

### Fonts

- `fonts` is a map of arbitrary font token names to registered font references (family/key/file/alias) or project-local `{ file, family? }` TTF/OTF definitions.
- Defaults: `heading`, `body`, `emphasis`, `mono` each reference MiSans.
- Theme.default handles exist for every default/name in the input. Registered fonts load on demand through the font library/cache; local files resolve under project root and use the same font parser and embed pipeline.
- A neutral internal `__baseline` stack/face exists for unstyled content and neutral charts/tables.

### Numeric tokens, shadows and chart palettes

- `spacing` defaults: `{ xs:4, sm:8, md:16, lg:24, xl:32, xxl:48, huge:64 }`.
- `radii` defaults: `{ none:0, sm:4, md:12, lg:20, xl:28, pill:9999 }`.
- `strokeWidths` defaults: `{ hairline:1, regular:1.5, strong:2 }`.
- `shadows` accepts named definitions with strict color/blur/offset/opacity. Defaults `soft` and `lifted` are neutral shadow definitions.
- `chartPalettes` expose `theme.chartPalettes.categorical`, `.sequential`, `.diverging` handles that can be passed to local `defineChartStyle`.
- Handles are typed objects containing `{kind, theme, name}`; raw px/colors are literal local exceptions. In theme definitions, bare keys such as `"heading"`, `"text"`, `"surface"`, `"soft"`, `"lg"` resolve against that theme's maps.

## Style recipes

### Text

```ts
TextStyleInput { font?, size?, color?, lineHeight?, tracking?, italic?, underline? }
defineTextStyle(input): TextStyle
```

Defaults when materializing built-in text styles: size 18px, lineHeight 1.4, color `text` where applicable. Built-in named defaults: `display,h1,h2,h3,eyebrow,lead,body,small,caption,metric,tableHeader,tableBody`; custom names add or replace entries.

### Surface

```ts
SurfaceStyleInput { fill?, stroke?, shadow?, radius?, padding? }
defineSurfaceStyle(input): SurfaceStyle
```

A shape/component can receive `appearance: theme.surfaceStyles.card` or a local style; explicit fill/stroke/shadow/radius override. Default named surfaces include `card` and `plain`; custom names can use theme tokens by key.

### Tables

```ts
TableStyleInput {
  headerFill?, headerStyle?, headerColor?,
  bodyFill?, bodyStyle?, bodyColor?,
  stripeFill?, stripeRows?, borderColor?, borderWidth?, paddingX?, paddingY?
}
defineTableStyle(input): TableStyle
```

Named or local table styles supply default header/body paints, border width/color, padding and text styles. Cell explicit props override; cells without explicit style use the table style roles, otherwise neutral baseline. Named default `default` is available as a handle but only applies when passed as `style`.

### Charts

```ts
ChartStyleInput {
  palette?, categorical?, sequential?, diverging?,
  font?, title?, label?, axis?, legend?,
  titleSize?, labelSize?, axisSize?, legendSize?,
  titleColor?, labelColor?, axisColor?, legendColor?, gridColor?
}
defineChartStyle(input): ChartStyle
```

`palette` is categorical palette shorthand. Style names can reference text styles; color/size fields override individual roles. Compiler maps supported fields into chart theme data per explicit chart style. Unstyled charts use neutral baseline palette/typography. `theme.chartStyles.default` is only applied when explicitly referenced.

## References and precedence

- Runtime references carry theme object identity. Compiler rejects foreign references with `THEME_REFERENCE_FOREIGN`.
- Text resolution: inline span explicit > paragraph explicit > text/shape explicit > referenced style recipe > neutral baseline.
- Paragraph color is lower priority than inline span mark color. Run-specific color is highest.
- For fill/stroke/shadow/radius and table/chart properties: explicit node/part values > referenced style > neutral baseline.
- `undefined` inherits; `null` clears paint/stroke/shadow where allowed.
- Unstyled text uses neutral baseline (MiSans, 18px, neutral dark text) independent of the authored theme. Unstyled shapes have no paint. Unstyled table/chart use neutral colors/typography.
- Unused theme entries never change Scene.

## Component contract

Optional components in `@faslide/components` accept explicit style handles or raw values for named appearance parts. They use their own documented neutral defaults when props are omitted. They do not accept a theme object and do not look up theme keys implicitly.

## Materialization notes

- Compiler merges defaults with authored values and produces the internal theme structures consumed by layout/chart resolution.
- Paragraph/node explicit overrides that define reusable typography are registered as deterministic internal type styles; inline span overrides are registered as deterministic internal marks keyed by resolved font/color/italic/underline.
- Theme `colors`/`fontFaces`/`fontStacks`/`type`/`marks`/`space`/`radius`/`stroke`/`shadows`/`data` are internal materialization details and follow the core theme contract.
- Custom theme reference names currently use string-indexed typed record handles. Unknown or malformed references are validated at compile time and reported as diagnostics.
