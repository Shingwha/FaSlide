import { testTheme } from "../../helpers/theme";

import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { describe, expect, it } from "vitest";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { formula, formulaRun, p } from "@faslide/sdk";
import { cell, defineDeck, defineSlide, section, table, text } from "./helpers";
import { compileDeck, loadAssets, loadThemeFonts } from "@faslide/compiler";
import { writePptx } from "../../../packages/pptx/src";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const ENTRY_DIR = resolve(ROOT, "tests/fixtures/projects/smoke");

function formulaDeck() {
  return defineDeck({ title: "公式导出测试", author: "FaSlide", language: "zh-CN", theme: testTheme }, [
    section("s", { }, [
      defineSlide({ id: "page" }, [
        text(
          [
            p("能量 ", formulaRun("E = mc^2"), " 与分式 ", formulaRun("\\frac{a+b}{c}"), " 以及旧写法 \\(x^2\\)。"),
            p(formulaRun("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}")),
          ],
          { id: "inline-shape", box: [72, 72, 820, 140], role: "body", fit: "growShape" },
        ),
        table(
          [220, 560],
          [
            [cell("项目"), cell("内容")],
            [cell("求和"), cell([p("求和 ", formulaRun("\\frac{1}{2}"), " 与根号 ", formulaRun("\\sqrt{2}"))])],
          ],
          { id: "formula-table", box: [72, 260, 780, 120], headerRows: 1 },
        ),
        formula("\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}", {
          id: "block-formula",
          box: [72, 460, 600, 120],
          fontSize: 30,
          color: "primary",
          align: "center",
        }),
      ]),
    ]),
  ]);
}

async function build() {
  const doc = formulaDeck();
  const assets = loadAssets(doc, ENTRY_DIR);
  const fonts = await loadThemeFonts(doc.theme, assets);
  const result = await compileDeck(doc, { assets, fonts });
  const errors = result.diagnostics.filter((item) => item.severity === "error");
  if (errors.length) throw new Error(errors.map((item) => `${item.code}: ${item.message}`).join("\n"));
  const bytes = await writePptx(result.scene, { fonts, images: assets }, { deterministic: true });
  return { bytes, zip: unzipSync(bytes), result };
}

function alternateBlocks(xml: string): string[] {
  return xml.match(/<mc:AlternateContent[\s\S]*?<\/mc:AlternateContent>/g) ?? [];
}

describe("formula PPTX writer", () => {
  it("writes inline formulas as native a14:m OMML in the same paragraph as surrounding text", async () => {
    const { zip, result } = await build();
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]!);
    const blocks = alternateBlocks(slide);
    // Shape + table + block formula 各产生一个 AlternateContent。
    expect(blocks.length).toBe(3);
    const shapeBlock = blocks.find((block) => block.includes("inline-shape"))!;
    expect(shapeBlock).toBeTruthy();
    const [choiceXml] = [shapeBlock.split("<mc:Fallback>")[0]!, shapeBlock.split("<mc:Fallback>")[1]!];
    const fallbackXml = shapeBlock.split("<mc:Fallback>")[1]!;
    // 行内公式与正文在同一个 a:p 中：文字 run → a14:m > m:oMath → 文字 run。
    const firstPara = /<a:p>[\s\S]*?<\/a:p>/.exec(choiceXml)![0];
    const energyIdx = firstPara.indexOf("<a:t>能量 </a:t>");
    const mathIdx = firstPara.indexOf("<a14:m ");
    const afterIdx = firstPara.indexOf("<a:t> 与分式 </a:t>");
    expect(energyIdx).toBeGreaterThan(-1);
    expect(mathIdx).toBeGreaterThan(energyIdx);
    expect(afterIdx).toBeGreaterThan(mathIdx);
    expect(firstPara).toContain('xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"');
    expect(firstPara).toContain('xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"');
    expect(firstPara).toContain("<m:oMath>");
    expect(firstPara).toContain("<m:f>");
    expect(firstPara).toContain("<m:sSup>");
    // 旧版 \\(...\\) 语法在 PPTX 中同样变成原生行内公式。
    expect(firstPara).toContain("<m:t>x</m:t>");
    expect(firstPara).not.toContain("<m:oMathPara");
    // 独占一行的公式用 m:oMathPara display 结构。
    expect(choiceXml).toContain("<m:oMathPara ");
    expect(choiceXml).toContain("<m:oMathParaPr><m:jc m:val=\"left\"/></m:oMathParaPr>");
    expect(choiceXml).toContain("<m:nary>");
    // 字号按 px→磅换算：body=20px → sz=1500；不能写成 20pt=2000。
    expect(choiceXml).toMatch(/<m:r>(?:<m:rPr>[\s\S]*?<\/m:rPr>)?<a:rPr sz="1500"/);
    expect(choiceXml).not.toMatch(/<m:r>(?:<m:rPr>[\s\S]*?<\/m:rPr>)?<a:rPr sz="2000"/);
    expect(choiceXml).toContain('typeface="Cambria Math"');
    expect(choiceXml).toContain("<m:ctrlPr>");
    // Fallback：旧版 Office 看到的是 LaTeX 源码普通文字，不含任何 a14/m 数学标记。
    expect(fallbackXml).not.toContain("a14:m");
    expect(fallbackXml).not.toContain("<m:oMath");
    expect(fallbackXml).toContain("<a:t>E = mc^2</a:t>");
    expect(fallbackXml).toContain("<a:t>\\frac{a+b}{c}</a:t>");
    expect(fallbackXml).toContain("inline-shape");
    const sceneShape = result.scene.pages[0]!.nodes.find((node) => node.id === "inline-shape");
    expect(sceneShape?.kind).toBe("shape");
  });

  it("keeps table cells intact and emits native OMML inside a:tc with a LaTeX fallback table", async () => {
    const { zip } = await build();
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]!);
    const tableBlock = alternateBlocks(slide).find((block) => block.includes("formula-table"))!;
    expect(tableBlock).toBeTruthy();
    const [choiceXml, fallbackXml] = [tableBlock.split("<mc:Fallback>")[0]!, tableBlock.split("<mc:Fallback>")[1]!];
    expect(choiceXml).toContain("<a:tbl>");
    expect(choiceXml).toContain("<a:tc>");
    expect(choiceXml).toMatch(/<a:tc>[\s\S]*?<a14:m [^>]*>[\s\S]*?<m:oMath>[\s\S]*?<m:f>[\s\S]*?<\/a14:m>[\s\S]*?<\/a:tc>/);
    expect(choiceXml).toContain("<a:t>求和 </a:t>");
    expect(choiceXml).toContain("<a:t> 与根号 </a:t>");
    expect(choiceXml).toContain("<m:rad>");
    expect(fallbackXml).toContain("<a:tbl>");
    expect(fallbackXml).not.toContain("a14:m");
    expect(fallbackXml).not.toContain("<m:oMath");
    expect(fallbackXml).toContain("<a:t>求和 </a:t>");
    expect(fallbackXml).toContain("\\sqrt{2}");
  });

  it("writes block formulas natively at the requested pixel font size with deterministic bytes", async () => {
    const first = await build();
    const second = await build();
    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true);
    const slide = strFromU8(first.zip["ppt/slides/slide1.xml"]!);
    const block = alternateBlocks(slide).find((candidate) => candidate.includes("block-formula"))!;
    expect(block).toBeTruthy();
    const [choiceXml, fallbackXml] = [block.split("<mc:Fallback>")[0]!, block.split("<mc:Fallback>")[1]!];
    expect(choiceXml).toContain("<m:oMathPara ");
    expect(choiceXml).toContain("<m:jc m:val=\"center\"/>");
    expect(choiceXml).toContain('<m:rad>');
    // fontSize=30px → 22.5pt → sz=2250（旧实现 *100 会误写成 3000）。
    expect(choiceXml).toMatch(/<m:r>(?:<m:rPr>[\s\S]*?<\/m:rPr>)?<a:rPr sz="2250"/);
    expect(choiceXml).not.toContain('sz="3000"');
    expect(fallbackXml).toContain('<a:rPr lang="zh-CN" sz="2250" dirty="0">');
    expect(fallbackXml).toContain("\\int_0^\\infty");
  });
});
