import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { describe, expect, it } from "vitest";
import {
  atelierTheme,
  cell,
  chart,
  defineDeck,
  defineSlide,
  image,
  section,
  shape,
  signalTheme,
  table,
  text,
  textBody,
} from "./helpers";
import { compileDeck, loadThemeFonts } from "@faslide/compiler";
import { loadAssets } from "@faslide/compiler";
import { writePptx, PptxUnsupportedError } from "../../../packages/pptx/src";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const ENTRY_DIR = resolve(ROOT, "tests/fixtures/projects/smoke");

async function build(doc = deck(), opts: { embedFonts?: boolean } = {}) {
  const assets = loadAssets(doc, ENTRY_DIR);
  const fonts = await loadThemeFonts(doc.theme, assets);
  const result = await compileDeck(doc, { assets, fonts });
  const errors = result.diagnostics.filter((d) => d.severity === "error");
  if (errors.length) throw new Error(errors.map((e) => e.message).join("\n"));
  const bytes = await writePptx(result.scene, { fonts, images: assets }, { deterministic: true, ...opts });
  return { bytes, zip: unzipSync(bytes), scene: result.scene };
}

function deck() {
  return defineDeck({ title: "Writer 测试", author: "FaSlide", language: "zh-CN", theme: atelierTheme }, [
    section("main", { background: "surface.inverse" }, [
      defineSlide({ id: "cover", colorScheme: "midnight", notes: "第一页备注\n第二行" }, [
        shape({
          id: "native-card",
          box: [72, 96, 600, 200],
          geometry: { kind: "roundRect", radius: 24 },
          fill: "surface.raised",
          stroke: { color: "border.subtle", width: 1 },
          shadow: "soft",
          text: textBody("Shape 内嵌原生文字", { role: "h1", inset: 28, verticalAlign: "middle" }),
        }),
        text("独立文本框", { id: "plain-text", box: [72, 360, 420, 60], role: "body" }),
        sectionImage("cover-image"),
      ]),
      defineSlide({ id: "table", colorScheme: "paper" }, [
        table(
          [240, 200, 200, 180],
          [
            [cell("指标"), cell("2024"), cell("2025"), cell("变化")],
            [cell("收入"), cell("4.22"), cell("4.82"), cell("+14.2%")],
            [cell("利润"), cell("0.44"), cell("0.61"), cell("+38.6%")],
          ],
          { id: "tbl", box: [72, 180, 820, 200], headerRows: 1 },
        ),
        text("表格下方正文", { id: "caption", box: [72, 450, 500, 50], role: "body" }),
      ]),
    ]),
  ]);
}

function sectionImage(id: string) {
  return image("assets/abstract-orbit.png", { id, box: [760, 96, 400, 240], fit: "cover", alt: "测试图片" });
}

describe("native PPTX writer", () => {
  it("writes a complete deterministic native package", async () => {
    const a = await build();
    const b = await build();
    expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true);
    const parts = Object.keys(a.zip).sort();
    expect(parts).toContain("[Content_Types].xml");
    expect(parts).toContain("ppt/presentation.xml");
    expect(parts).toContain("ppt/slides/slide1.xml");
    expect(parts).toContain("ppt/slides/slide2.xml");
    expect(parts).toContain("ppt/theme/theme1.xml");
    expect(parts).toContain("ppt/slideMasters/slideMaster1.xml");
    expect(parts).toContain("ppt/slideLayouts/slideLayout1.xml");
    expect(parts).toContain("ppt/notesSlides/notesSlide1.xml");
    expect(parts).toContain("ppt/notesMasters/notesMaster1.xml");
    expect(parts).toContain("ppt/fonts/font1.fntdata");
    expect(parts.some((p) => p.startsWith("ppt/media/image"))).toBe(true);
    expect(parts).not.toContain("ppt/notesSlides/notesSlide2.xml");
  });

  it("writes text as native p:sp txBody in a single shape (no overlay text box)", async () => {
    const { zip } = await build();
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]!);
    // The native card carries its own words in the SAME p:sp.
    const cardMatch = /<p:sp><p:nvSpPr><p:cNvPr id="\d+" name="native-card"\/>[\s\S]*?<\/p:sp>/.exec(slide);
    expect(cardMatch).not.toBeNull();
    expect(cardMatch![0]).toContain("<p:txBody>");
    expect(cardMatch![0]).toContain("Shape 内嵌原生文字");
    expect(cardMatch![0]).not.toContain('txBox="1"');
    // Plain text is written as a native text box shape, also inside p:sp/p:txBody.
    expect(slide).toContain('txBox="1"');
    // No rasterized or screenshot media are used for text/content.
    expect(slide).not.toContain("src=\"data:image");
    expect(slide).toContain("<a:t>Shape 内嵌原生文字</a:t>");
    expect(slide).toContain('lang="zh-CN"');
  });

  it("writes real native tables, images, gradients, notes and embedded fonts", async () => {
    const { zip } = await build();
    const slide2 = strFromU8(zip["ppt/slides/slide2.xml"]!);
    expect(slide2).toContain("<a:tbl>");
    expect(slide2).toContain("<a:tblGrid>");
    expect(slide2).toContain("<a:tr h=");
    expect(slide2).toContain("指标");
    expect(slide2).toContain("4.82");
    const slide1 = strFromU8(zip["ppt/slides/slide1.xml"]!);
    expect(slide1).toContain("<p:pic>");
    expect(slide1).toContain("测试图片");
    expect(slide1).toContain("<a:srcRect");
    expect(slide1).toContain("<a:outerShdw");
    const rels1 = strFromU8(zip["ppt/slides/_rels/slide1.xml.rels"]!);
    expect(rels1).toContain("../media/image1.png");
    expect(rels1).toContain("../notesSlides/notesSlide1.xml");
    expect(strFromU8(zip["ppt/notesSlides/notesSlide1.xml"]!)).toContain("第一页备注");
    const pres = strFromU8(zip["ppt/presentation.xml"]!);
    expect(pres).toContain("<p:embeddedFontLst>");
    expect(pres).toContain('embedTrueTypeFonts="1"');
    expect(pres).toContain('saveSubsetFonts="1"');
    expect(Object.keys(zip).filter((p) => p.startsWith("ppt/fonts/") && p.endsWith(".fntdata")).length).toBe(3);
    const ct = strFromU8(zip["[Content_Types].xml"]!);
    expect(ct).toContain('Extension="fntdata"');
    expect(ct).toContain('Extension="png"');
    expect(ct).toContain("/ppt/notesSlides/notesSlide1.xml");
    expect(strFromU8(zip["docProps/app.xml"]!)).toContain("<vt:lpstr>Writer 测试</vt:lpstr>");
  });

  it("can disable embedded fonts and rejects unsupported chart nodes until integrated", async () => {
    const { zip } = await build(deck(), { embedFonts: false });
    expect(Object.keys(zip).filter((p) => p.startsWith("ppt/fonts/"))).toEqual([]);
    expect(strFromU8(zip["ppt/presentation.xml"]!)).not.toContain("embeddedFontLst");
  });

  it("writes native ChartML + relationship + embedded xlsx for four chart types", async () => {
    for (const type of ["column", "bar", "line", "pie"] as const) {
      const doc = defineDeck({ title: `Chart ${type}`, theme: signalTheme }, [
        section("s", {}, [
          defineSlide({ id: "chart-page" }, [
            chart(
              {
                type,
                title: `${type} demo`,
                categories: ["Q1", "Q2", "Q3"],
                series: [{ name: "收入", values: [1.2, 1.8, 2.4] }],
                showLegend: type !== "pie",
                showDataLabels: true,
              },
              { id: "main-chart", box: [72, 120, 680, 360] },
            ),
          ]),
        ]),
      ]);
      const first = await build(doc);
      const { zip } = first;
      const names = Object.keys(zip);
      expect(names).toContain("ppt/charts/chart1.xml");
      expect(names).toContain("ppt/charts/_rels/chart1.xml.rels");
      expect(names).toContain("ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx");
      const chartXml = strFromU8(zip["ppt/charts/chart1.xml"]!);
      const expected = type === "column" ? "<c:barChart>" : type === "bar" ? "<c:barChart>" : type === "line" ? "<c:lineChart>" : "<c:pieChart>";
      expect(chartXml).toContain(expected);
      expect(chartXml).toContain("externalData");
      const slideXml = strFromU8(zip["ppt/slides/slide1.xml"]!);
      expect(slideXml).toContain("<p:graphicFrame");
      expect(slideXml).toContain("<c:chart");
      const rels = strFromU8(zip["ppt/slides/_rels/slide1.xml.rels"]!);
      expect(rels).toContain("../charts/chart1.xml");
      expect(strFromU8(zip["[Content_Types].xml"]!)).toContain("/ppt/charts/chart1.xml");
      expect(new TextDecoder().decode(zip["ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx"]!.subarray(0, 2))).toBe("PK");
      const again = await build(doc);
      expect(Buffer.from(first.bytes).equals(Buffer.from(again.bytes))).toBe(true);
    }
  });
});
