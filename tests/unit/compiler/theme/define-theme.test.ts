import { describe, expect, it } from "vitest";
import * as sdk from "@faslide/sdk";
import * as core from "@faslide/core";
import { defineTheme, gradient, libraryIcon, p, run, shape, stroke, strong, table, tableBorder, cell, text, type ThemeColorsInput } from "@faslide/sdk";
import { BUILTIN_FONT_METADATA, contrastRatio, validateTheme } from "../../../../packages/core/src/theme/index";
import { compileDeck, loadThemeFonts } from "../../../../packages/compiler/src/index";
import { writePptx } from "../../../../packages/pptx/src/index";
import { strFromU8, unzipSync } from "@faslide/core/zip";

const BASE_COLORS: ThemeColorsInput = {
  background: "#F6F7FB",
  surface: "#FFFFFF",
  text: "#111827",
  muted: "#5B6472",
  primary: "#2456D6",
  onPrimary: "#FFFFFF",
  border: "#D7DDE8",
};

describe("defineTheme public contract", () => {
  it("exports defineTheme from the SDK, and removes built-in preset exports", () => {
    expect(typeof sdk.defineTheme).toBe("function");
    expect(sdk.defineTheme).toBe(core.defineTheme);
    for (const removed of ["atelierTheme", "signalTheme", "BUILTIN_THEMES"]) {
      expect(removed in sdk).toBe(false);
      expect(removed in core).toBe(false);
    }
  });

  it("applies defaults: accent=primary, derived onAccent, neutral states, derived chart, all fonts MiSans", () => {
    const theme = defineTheme({ colors: BASE_COLORS });
    expect(theme.name).toBe("Deck theme");
    expect(theme.defaultScheme).toBe("default");
    expect(validateTheme(theme)).toEqual([]);
    const scheme = theme.colors.default!;
    expect(scheme.tokens).toEqual({
      background: "#f6f7fb",
      surface: "#ffffff",
      text: "#111827",
      muted: "#5b6472",
      primary: "#2456d6",
      onPrimary: "#ffffff",
      accent: "#2456d6",
      onAccent: "#ffffff",
      border: "#d7dde8",
      positive: "#15803d",
      warning: "#b45309",
      danger: "#dc2626",
      info: "#2563eb",
    });
    expect(scheme.data.categorical).toHaveLength(6);
    expect(new Set(scheme.data.categorical).size).toBe(6);
    expect(scheme.data.sequential).toHaveLength(5);
    // All four logical font roles default to MiSans, sharing one deduplicated face.
    expect(Object.keys(theme.fontFaces)).toEqual(["lib.MiSans-Regular"]);
    expect(theme.fontFaces["lib.MiSans-Regular"]).toMatchObject({ family: "MiSans", weight: 330, style: "normal", format: "ttf", source: "builtin:MiSans-Regular.ttf", embed: true });
    for (const role of ["heading", "body", "emphasis", "mono"] as const) {
      expect(theme.fontStacks[role]).toEqual({ latin: "lib.MiSans-Regular", cjk: "lib.MiSans-Regular" });
    }
    expect(theme.type.display!.font).toBe("heading");
    expect(theme.type.h1!.font).toBe("heading");
    expect(theme.type.body!.font).toBe("body");
    expect(theme.type.lead!.font).toBe("body");
    expect(theme.type.eyebrow!.font).toBe("emphasis");
    expect(theme.type.metric!.font).toBe("emphasis");
    expect(theme.type.tableHeader!.font).toBe("emphasis");
    expect(theme.marks.strong!).toMatchObject({ font: "emphasis", color: "text" });
    expect(theme.marks.code!).toMatchObject({ font: "mono", color: "text" });
    expect(theme.marks.em!).toEqual({ italic: true });
    // Typography defaults remain complete neutral roles using public token colors.
    expect(Object.keys(theme.type).sort()).toEqual(["body", "caption", "display", "eyebrow", "h1", "h2", "h3", "lead", "metric", "small", "tableBody", "tableHeader"].sort());
    expect(theme.type.h1!.color).toBe("text");
    expect(theme.type.eyebrow!.color).toBe("accent");
    expect(theme.type.caption!.color).toBe("muted");
    expect(theme.data.table.headerBackground).toBe("primary");
    expect(theme.data.table.headerColor).toBe("onPrimary");
    expect(theme.shadows.soft).toEqual({ color: "#000000", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 });
  });

  it("derives onAccent from best black/white contrast and dark-state defaults from dark backgrounds", () => {
    const darkAccent = defineTheme({ colors: { ...BASE_COLORS, accent: "#000000" } });
    expect(darkAccent.colors.default!.tokens.onAccent).toBe("#ffffff");
    const lightAccent = defineTheme({ colors: { ...BASE_COLORS, accent: "#FFFF00" } });
    expect(lightAccent.colors.default!.tokens.onAccent).toBe("#000000");
    expect(contrastRatio(lightAccent.colors.default!.tokens.onAccent, "#ffff00")).toBeGreaterThan(contrastRatio("#ffffff", "#ffff00"));
    const dark = defineTheme({ colors: { ...BASE_COLORS, background: "#111827", surface: "#1F2937", text: "#F9FAFB", muted: "#9CA3AF", primary: "#60A5FA", onPrimary: "#0B1220", border: "#374151" } });
    expect(dark.colors.default!.tokens.positive).toBe("#4ade80");
    expect(dark.colors.default!.tokens.warning).toBe("#fbbf24");
    expect(dark.colors.default!.tokens.danger).toBe("#f87171");
    expect(dark.colors.default!.tokens.info).toBe("#60a5fa");
    expect(validateTheme(dark)).toEqual([]);
  });

  it("keeps an explicit chart palette in order, supports optional colors, and rejects malformed input clearly", () => {
    const theme = defineTheme({
      name: "Brand",
      colors: { ...BASE_COLORS, accent: "#0E8F87", onAccent: "#FFFFFF", positive: "#0C6547", warning: "#784E00", danger: "#A12832", info: "#15559F", chart: ["#112233", "#AABBCC", "#445566"] },
    });
    expect(theme.name).toBe("Brand");
    expect(theme.colors.default!.tokens.accent).toBe("#0e8f87");
    expect(theme.colors.default!.tokens.onAccent).toBe("#ffffff");
    expect(theme.colors.default!.data.categorical).toEqual(["#112233", "#aabbcc", "#445566"]);
    expect(validateTheme(theme)).toEqual([]);

    const missing = (options: unknown) => () => defineTheme(options as never);
    expect(missing({ colors: { ...BASE_COLORS, background: undefined } })).toThrow(/colors\.background is required/);
    expect(missing({ colors: { ...BASE_COLORS, primary: "#FFF" } })).toThrow(/colors\.primary must be a #RRGGBB hex color/);
    expect(missing({ colors: { ...BASE_COLORS, muted: "rgb(0,0,0)" } })).toThrow(/colors\.muted must be a #RRGGBB hex color/);
    expect(missing({ colors: { ...BASE_COLORS, accent: "#GGGGGG" } })).toThrow(/colors\.accent must be a #RRGGBB hex color/);
    expect(missing({ colors: { ...BASE_COLORS, chart: [] } })).toThrow(/colors\.chart must be a non-empty array/);
    expect(missing({ colors: { ...BASE_COLORS, chart: ["#112233", "#12345"] } })).toThrow(/colors\.chart\[1\] must be a #RRGGBB hex color/);
    expect(missing({ colors: { ...BASE_COLORS, primry: "#112233" } })).toThrow(/unknown color token colors\.primry/);
    expect(missing({ colors: BASE_COLORS, fonts: { heading: "Not A Real Font" } })).toThrow(/fonts\.heading references unknown font "Not A Real Font"/);
    expect(missing({ colors: BASE_COLORS, fonts: { heading: "Microsoft YaHei" } })).toThrow(/fonts\.heading references unknown font/);
    expect(missing({ colors: BASE_COLORS, fonts: { title: "MiSans" } })).toThrow(/unknown font role fonts\.title/);
    expect(missing({ colors: BASE_COLORS, fonts: { body: "" } })).toThrow(/fonts\.body must be a non-empty/);
    expect(missing({ colors: BASE_COLORS, name: "  " })).toThrow(/name must be a non-empty string/);
  });

  it("resolves explicit heading/body/emphasis/mono choices to the correct faces and keeps omitted roles MiSans", () => {
    const theme = defineTheme({
      colors: BASE_COLORS,
      fonts: { heading: "思源宋体", body: "LXGW WenKai", emphasis: "Alimama ShuHeiTi", mono: "zcoolxiaoweiLOGO.otf" },
    });
    expect(validateTheme(theme)).toEqual([]);
    const faceOf = (role: "heading" | "body" | "emphasis" | "mono") => theme.fontFaces[theme.fontStacks[role]!.latin]!;
    expect(faceOf("heading")).toMatchObject({ family: "Source Han Serif CN", source: "builtin:SourceHanSerifCN.ttf", format: "ttf" });
    expect(faceOf("body")).toMatchObject({ family: "LXGW WenKai", source: "builtin:LXGWWenKai-Regular.ttf", format: "ttf" });
    expect(faceOf("emphasis")).toMatchObject({ family: "Alimama ShuHeiTi", weight: 700, source: "builtin:AlimamaShuHeiTi-Bold.ttf", format: "ttf" });
    expect(faceOf("mono")).toMatchObject({ family: "xiaowei", source: "builtin:zcoolxiaoweiLOGO.otf", format: "otf" });
    expect(Object.keys(theme.fontFaces)).toHaveLength(4);
    expect(theme.type.display!.font).toBe("heading");
    expect(theme.type.body!.font).toBe("body");
    expect(theme.type.metric!.font).toBe("emphasis");
    expect(theme.marks.strong!.font).toBe("emphasis");
    expect(theme.marks.code!.font).toBe("mono");

    const partial = defineTheme({ colors: BASE_COLORS, fonts: { heading: "得意黑", body: "得意黑" } });
    expect(Object.keys(partial.fontFaces).sort()).toEqual(["lib.MiSans-Regular", "lib.SmileySans-Oblique"]);
    expect(partial.fontStacks.heading).toEqual({ latin: "lib.SmileySans-Oblique", cjk: "lib.SmileySans-Oblique" });
    expect(partial.fontStacks.body).toEqual(partial.fontStacks.heading);
    expect(partial.fontFaces["lib.SmileySans-Oblique"]).toMatchObject({ family: "Smiley Sans", weight: 400, style: "italic" });
    expect(partial.fontFaces[partial.fontStacks.emphasis!.latin]!.family).toBe("MiSans");
    expect(partial.fontFaces[partial.fontStacks.mono!.latin]!.family).toBe("MiSans");
    expect(Object.keys(partial.fontFaces)).toHaveLength(2);
  });

  it("supports all 27 registered fonts by family, registry key, file name and alias", () => {
    expect(BUILTIN_FONT_METADATA).toHaveLength(27);
    for (const meta of BUILTIN_FONT_METADATA) {
      const byFamily = defineTheme({ colors: BASE_COLORS, fonts: { heading: meta.family } });
      expect(validateTheme(byFamily)).toEqual([]);
      const heading = byFamily.fontFaces[byFamily.fontStacks.heading!.latin]!;
      expect(heading).toMatchObject({ family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", source: `builtin:${meta.file}`, format: meta.file.endsWith(".otf") ? "otf" : "ttf" });

      const byKey = defineTheme({ colors: BASE_COLORS, fonts: { body: meta.key } });
      expect(byKey.fontFaces[byKey.fontStacks.body!.latin]!.family).toBe(meta.family);
      const byFile = defineTheme({ colors: BASE_COLORS, fonts: { emphasis: meta.file } });
      expect(byFile.fontFaces[byFile.fontStacks.emphasis!.latin]!.family).toBe(meta.family);
      for (const alias of meta.aliases ?? []) {
        const byAlias = defineTheme({ colors: BASE_COLORS, fonts: { mono: alias } });
        expect(byAlias.fontFaces[byAlias.fontStacks.mono!.latin]!.family).toBe(meta.family);
      }
      // Omitted roles stay MiSans even when another role selects a different face.
      const omittedRole = byFamily.fontStacks.emphasis!.latin;
      expect(byFamily.fontFaces[omittedRole]!.family).toBe("MiSans");
    }
  });
});

describe("author colors and fonts flow through compiler and PPTX", () => {
  function defaultTheme() {
    return defineTheme({ colors: BASE_COLORS });
  }

  it("accepts direct hex and tokens for fills, strokes, gradients, shadows, text, table, chart and icons", async () => {
    const theme = defaultTheme();
    const doc = sdk.defineDeck({ title: "Direct colors", theme }, [
      sdk.section("s", {}, [
        sdk.slide({ id: "p" }, [
          shape({ id: "hex-shape", box: [40, 40, 160, 90], geometry: { kind: "rect" }, fill: "#12AB34", stroke: stroke("#ABCDEF", 2), shadow: { color: "#010203", blur: 8, offsetX: 1, offsetY: 2, opacity: 0.3 } }),
          shape({ id: "gradient-shape", box: [220, 40, 160, 90], geometry: { kind: "rect" }, fill: gradient(45, [{ position: 0, color: "#FF0000" }, { position: 1, color: "primary" }]) }),
          libraryIcon("rocket", { id: "hex-icon", box: [400, 40, 48, 48], color: "#0F0E0D" }),
          text("Token colored text", { id: "token-text", box: [40, 150, 420, 60], role: "body", color: "primary" }),
          text([p(run("Run", ["strong"], "#00AA00"), strong("Mark"), " Para text", { color: "#0000FF" })], { id: "override-text", box: [40, 220, 700, 70], role: "body", color: "#FF0000" }),
          table([300], [[cell("Head")], [cell("Body", { fill: "#112233" })]], { id: "hex-table", box: [40, 310, 300, 100], border: tableBorder("#445566", 2), headerFill: "#010101", bodyFill: "surface", stripeRows: false }),
          sdk.chart({ type: "column", categories: ["A", "B"], series: [{ name: "Hex", values: [1, 2], color: "#AABBCC" }, { name: "Token", values: [2, 3], color: "accent" }, { name: "Default", values: [3, 4] }] }, { id: "color-chart", box: [400, 310, 420, 220] }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const nodes = result.scene.pages[0]!.nodes;
    const byId = (id: string) => nodes.find((node) => node.id === id)!;
    const hexShape = byId("hex-shape");
    expect(hexShape.kind === "shape" ? hexShape.fill : null).toEqual({ kind: "solid", color: "#12ab34" });
    expect(hexShape.kind === "shape" ? hexShape.stroke?.color : null).toBe("#abcdef");
    expect(hexShape.kind === "shape" ? hexShape.shadow?.color : null).toBe("#010203");
    const grad = byId("gradient-shape");
    expect(grad.kind === "shape" ? grad.fill : null).toEqual({ kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#ff0000" }, { position: 1, color: "#2456d6" }] });
    const icon = byId("hex-icon");
    expect(icon.kind === "shape" ? icon.stroke?.color : null).toBe("#0f0e0d");

    const tokenText = byId("token-text");
    expect(tokenText.kind === "shape" ? tokenText.text?.paragraphs.flatMap((pa) => pa.lines).flatMap((line) => line.spans).map((span) => span.color) : []).toEqual(["#2456d6"]);
    const overrideText = byId("override-text");
    const spans = overrideText.kind === "shape" ? overrideText.text!.paragraphs.flatMap((pa) => pa.lines).flatMap((line) => line.spans) : [];
    const spanText = (needle: string) => spans.find((span) => span.text.includes(needle))!;
    expect(spanText("Run").color).toBe("#00aa00");
    expect(spanText("Run").fontFamily).toBe("MiSans");
    expect(spanText("Mark").color).toBe("#0000ff");
    expect(spanText("Mark").fontFamily).toBe("MiSans");
    expect(spanText("Para").color).toBe("#0000ff");
    expect(spans.map((span) => span.text).join("")).toBe("RunMark Para text");

    const tableNode = byId("hex-table");
    expect(tableNode.kind).toBe("table");
    if (tableNode.kind === "table") {
      const body = tableNode.cells.find((c) => c.row === 1 && c.col === 0)!;
      expect(body.fill).toEqual({ kind: "solid", color: "#112233" });
      expect(body.borders?.top).toEqual({ color: "#445566", width: 2, dash: "solid" });
      expect(tableNode.cells.find((c) => c.row === 0 && c.col === 0)!.fill).toEqual({ kind: "solid", color: "#010101" });
      expect(tableNode.borderColor).toBe("#445566");
    }
    const chartNode = byId("color-chart");
    expect(chartNode.kind).toBe("chart");
    if (chartNode.kind === "chart") {
      expect(chartNode.chart.series.map((series) => series.color)).toEqual(["#aabbcc", "#2456d6", "#b45309"]);
      expect(chartNode.chart.series[2]!.color).toBe(theme.colors.default!.data.categorical[2]);
    }
  });

  it("uses MiSans for strong() by default and never implicitly selects Alimama, including generated PPTX XML", async () => {
    const theme = defaultTheme();
    const doc = sdk.defineDeck({ title: "Default fonts", theme }, [
      sdk.section("s", {}, [
        sdk.slide({ id: "p" }, [
          text([p("Title text", { role: "display" })], { id: "display", box: [80, 60, 900, 120], align: "start" }),
          text([p("Body text with ", strong("bold emphasis"), { role: "body" })], { id: "body", box: [80, 220, 1000, 80], align: "start" }),
          text([p(run("Code", ["code"]), { role: "body" })], { id: "code", box: [80, 320, 400, 60], align: "start" }),
          shape({ id: "hex-ppt-shape", box: [80, 420, 160, 80], geometry: { kind: "rect" }, fill: "#12AB34", stroke: stroke("#ABCDEF", 2) }),
        ]),
      ]),
    ]);
    const fonts = await loadThemeFonts(doc.theme, new Map());
    const result = await compileDeck(doc, { fonts });
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const shapeSpans = (id: string) => {
      const node = result.scene.pages[0]!.nodes.find((n) => n.id === id)!;
      return node.kind === "shape" ? node.text!.paragraphs.flatMap((pa) => pa.lines).flatMap((line) => line.spans) : [];
    };
    expect(shapeSpans("display").every((span) => span.fontFamily === "MiSans")).toBe(true);
    expect(shapeSpans("body").every((span) => span.fontFamily === "MiSans")).toBe(true);
    expect(shapeSpans("code").every((span) => span.fontFamily === "MiSans")).toBe(true);

    const pptx = await writePptx(result.scene, { fonts: fonts!, images: new Map() }, { deterministic: true });
    const zip = unzipSync(pptx);
    const slideNames = Object.keys(zip).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    expect(slideNames).toHaveLength(1);
    const slideXml = strFromU8(zip[slideNames[0]!]!);
    expect(slideXml).toContain("MiSans");
    expect(slideXml).toContain("bold emphasis");
    expect(slideXml).not.toContain("Alimama");
    expect(slideXml).not.toContain("Source Han");
    // Direct #RRGGBB fills/strokes survive compiler + PPTX serialization as native a:srgbClr values.
    expect(slideXml).toContain('<a:srgbClr val="12AB34"/>');
    expect(slideXml).toContain('<a:srgbClr val="ABCDEF"/>');
    expect(zip["ppt/presentation.xml"]).toBeDefined();
    expect(zip["ppt/fonts/font1.fntdata"]).toBeDefined();
    expect(Object.keys(zip).filter((p) => p.startsWith("ppt/fonts/") && p.endsWith(".fntdata"))).toHaveLength(1);
  });

  it("maps explicit theme font roles to text spans: heading, body, emphasis and mono, while strong() follows emphasis", async () => {
    const theme = defineTheme({
      colors: BASE_COLORS,
      fonts: { heading: "Source Han Serif CN", body: "LXGW Neo XiHei", emphasis: "Alimama ShuHeiTi" },
    });
    const doc = sdk.defineDeck({ title: "Role fonts", theme }, [
      sdk.section("s", {}, [
        sdk.slide({ id: "p", name: "Fonts" }, [
          text([p("Heading text", { role: "h1" }), p("Body text ", strong("Emphasis")), p(run("Mono", ["code"]), { role: "body" }), p("Eyebrow", { role: "eyebrow" })], { id: "fonts", box: [80, 60, 1100, 460], align: "start" }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const errors = result.diagnostics.filter((d) => d.severity === "error");
    expect(errors).toEqual([]);
    const node = result.scene.pages[0]!.nodes.find((n) => n.id === "fonts")!;
    expect(node.kind).toBe("shape");
    const spans = node.kind === "shape" ? node.text!.paragraphs.flatMap((pa) => pa.lines).flatMap((line) => line.spans) : [];
    const fontOf = (textPart: string) => spans.find((span) => span.text.includes(textPart))!.fontFamily;
    expect(fontOf("Heading")).toBe("Source Han Serif CN");
    expect(fontOf("Body")).toBe("LXGW Neo XiHei");
    expect(fontOf("Emphasis")).toBe("Alimama ShuHeiTi");
    expect(fontOf("Mono")).toBe("MiSans"); // mono omitted -> MiSans
    // Alimama is only used because emphasis was explicitly chosen; heading/body remain distinct faces.
    expect(new Set(Object.values(doc.theme.fontFaces).map((face) => face.family))).toEqual(new Set(["Source Han Serif CN", "LXGW Neo XiHei", "Alimama ShuHeiTi", "MiSans"]));
  });

  it("reports unknown text color overrides and old role names as THEME_UNKNOWN_ROLE errors", async () => {
    const theme = defaultTheme();
    const doc = sdk.defineDeck({ title: "Bad colors", theme }, [
      sdk.section("s", {}, [
        sdk.slide({ id: "p" }, [
          text("Bad", { id: "bad-color", box: [40, 40, 300, 80], role: "body", color: "#GGGGGG" }),
          shape({ id: "legacy-role", box: [40, 150, 100, 80], geometry: { kind: "rect" }, fill: "accent.base" }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const roleErrors = result.diagnostics.filter((d) => d.severity === "error" && d.code === "THEME_UNKNOWN_ROLE");
    expect(roleErrors.length).toBeGreaterThanOrEqual(2);
    expect(roleErrors.some((d) => d.message.includes("#GGGGGG"))).toBe(true);
    expect(roleErrors.some((d) => d.message.includes("accent.base"))).toBe(true);
  });
});
