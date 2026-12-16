import { describe, expect, it } from "vitest";
import { atelierTheme, cell, createStarterDeck, defineDeck, defineSlide, formula, formulaRun, p, section, table, text } from "@faslide/sdk";
import { compileDeck, DeckDocumentValidationError, normalizeDeckDocument } from "../../../../packages/compiler/src";

function mixedDeck() {
  return defineDeck({ title: "行内公式测试", theme: atelierTheme, language: "zh-CN" }, [
    section("s", { colorScheme: "paper" }, [
      defineSlide({ id: "page" }, [
        text([p("质能方程 ", formulaRun("E = mc^2"), " 与面积 \\(S = \\pi r^2\\)。")], {
          id: "mixed",
          box: [72, 72, 900, 60],
          role: "body",
          fit: "growShape",
        }),
        text([p("分式 ", formulaRun("\\frac{a+b}{c}"), " 会撑高行盒。")], {
          id: "fraction-line",
          box: [72, 180, 900, 60],
          role: "body",
          fit: "growShape",
        }),
        text("纯文字对照", { id: "plain", box: [72, 300, 900, 60], role: "body", fit: "growShape" }),
      ]),
    ]),
  ]);
}

describe("inline formula layout", () => {
  it("mixes formulaRun and legacy \\(...\\) delimiters into one paragraph without losing text", async () => {
    const result = await compileDeck(mixedDeck());
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const page = result.scene.pages[0]!;
    const mixed = page.nodes.find((n) => n.id === "mixed");
    expect(mixed?.kind).toBe("shape");
    if (mixed?.kind !== "shape") return;
    const line = mixed.text!.paragraphs[0]!.lines[0]!;
    const formulas = line.spans.filter((span) => span.formula);
    expect(formulas.map((span) => span.formula!.latex)).toEqual(["E = mc^2", "S = \\pi r^2"]);
    expect(formulas[0]!.text).toBe("");
    expect(formulas[0]!.glyphs).toEqual([]);
    expect(formulas[0]!.formula!.mathml).toContain("<msup>");
    expect(formulas[1]!.formula!.mathml).toContain("<mi>π</mi>");
    expect(formulas[0]!.formula!.width).toBeGreaterThan(0);
    expect(formulas[0]!.formula!.height).toBeGreaterThan(0);
    // 公式前后的文字仍按顺序保留在同一个 ResolvedLine 中。
    expect(line.spans.map((span) => span.text).join("")).toBe("质能方程  与面积 。");
    expect(line.spans.find((span) => span.text.includes("质能方程"))).toBeTruthy();
    expect(line.spans.find((span) => span.text.includes("与面积"))).toBeTruthy();
    // 两个公式之间的文字 x 坐标恰好接在前一个公式之后。
    const order = line.spans.map((span) => span.x);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(line.width).toBeCloseTo(line.spans.reduce((sum, span) => sum + span.width, 0), 3);
  });

  it("expands the line box for tall formulas but not for plain text", async () => {
    const result = await compileDeck(mixedDeck());
    const page = result.scene.pages[0]!;
    const shape = (id: string) => {
      const node = page.nodes.find((n) => n.id === id);
      if (!node || node.kind !== "shape") throw new Error(`missing shape ${id}`);
      return node;
    };
    const plainLine = shape("plain").text!.paragraphs[0]!.lines[0]!;
    const fractionLine = shape("fraction-line").text!.paragraphs[0]!.lines[0]!;
    expect(fractionLine.height).toBeGreaterThan(plainLine.height);
    expect(fractionLine.baseline).toBeGreaterThan(plainLine.baseline);
    expect(shape("fraction-line").frame.height).toBeGreaterThanOrEqual(shape("fraction-line").text!.contentHeight);
  });

  it("wraps text and formulas inside the shape width", async () => {
    const doc = defineDeck({ title: "wrap", theme: atelierTheme }, [
      section("s", {}, [
        defineSlide({ id: "p" }, [
          text([p("公式换行测试：", formulaRun("\\frac{a+b}{c+d}"), " 后面的正文继续排布，直到超过窄文本框的宽度后自然换行，公式整体不可拆分。", formulaRun("\\sqrt{x^2+y^2}"), " 结束。")], {
            id: "wrap",
            box: [72, 72, 260, 60],
            role: "body",
            fit: "growShape",
          }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const node = result.scene.pages[0]!.nodes[0]!;
    if (node.kind !== "shape") throw new Error("expected shape");
    const lines = node.text!.paragraphs[0]!.lines;
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line.width).toBeLessThanOrEqual(260 + 0.01);
    const formulaCount = lines.flatMap((line) => line.spans).filter((span) => span.formula).length;
    expect(formulaCount).toBe(2);
    expect(node.frame.height).toBeGreaterThanOrEqual(node.text!.contentHeight);
  });

  it("reports FORMULA_INVALID for an unparsable inline formula and keeps the literal fallback text", async () => {
    const doc = defineDeck({ title: "bad inline", theme: atelierTheme }, [
      section("s", {}, [
        defineSlide({ id: "p" }, [
          text([p("坏公式 ", formulaRun("\\frac{1}{"), " 结束")], { id: "bad-inline", box: [72, 72, 700, 60], role: "body", fit: "growShape" }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const errors = result.diagnostics.filter((item) => item.code === "FORMULA_INVALID");
    // growShape 会先测量再布局；允许同一节点上报重复诊断，但至少有一条带 nodeId 的错误。
    expect(errors.length).toBeGreaterThanOrEqual(1);
    expect(errors.every((item) => item.severity === "error")).toBe(true);
    expect(errors.some((item) => item.nodeId === "bad-inline")).toBe(true);
    const node = result.scene.pages[0]!.nodes[0]!;
    if (node.kind !== "shape") throw new Error("expected shape");
    const line = node.text!.paragraphs[0]!.lines[0]!;
    expect(line.spans.some((span) => span.formula)).toBe(false);
    expect(line.spans.map((span) => span.text).join("")).toContain("\\frac{1}{");
  });

  it("keeps block formula diagnostics and resolves requested fontSize/color/align", async () => {
    const doc = defineDeck({ title: "block", theme: atelierTheme }, [
      section("s", {}, [
        defineSlide({ id: "p" }, [
          formula("\\frac{\\alpha}{\\beta}", { id: "ok-block", box: [72, 72, 500, 100], fontSize: 30, color: "accent.base", align: "end" }),
          formula("\\frac{1}{", { id: "bad-block", box: [72, 200, 500, 100], fontSize: 30 }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const node = result.scene.pages[0]!.nodes.find((item) => item.id === "ok-block");
    expect(node?.kind).toBe("formula");
    if (node?.kind === "formula") {
      expect(node.fontSize).toBe(30);
      expect(node.align).toBe("end");
      expect(node.mathml).toContain("<mfrac>");
      expect(node.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(result.diagnostics.some((item) => item.code === "FORMULA_INVALID" && item.nodeId === "bad-block")).toBe(true);
  });
});

describe("inline formula tables and document normalization", () => {
  it("lays out formulas inside table cells and reports cell overflow node context", async () => {
    const doc = defineDeck({ title: "table formula", theme: atelierTheme }, [
      section("s", { colorScheme: "paper" }, [
        defineSlide({ id: "p" }, [
          table([200, 360, 300], [
            [cell("项目"), cell("公式"), cell("说明")],
            [cell("求和"), cell([p("求和 ", formulaRun("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}"))]), cell("整段为公式与文字混排")],
            [cell("非法"), cell([p(formulaRun("\\frac{1}{"))]), cell("应报告错误")],
          ], { id: "tbl", box: [72, 72, 860, 200], headerRows: 1 }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const tableNode = result.scene.pages[0]!.nodes.find((n) => n.id === "tbl");
    expect(tableNode?.kind).toBe("table");
    if (tableNode?.kind !== "table") return;
    const formulaCell = tableNode.cells.find((c) => c.row === 1 && c.col === 1)!;
    const formulaSpans = formulaCell.text!.paragraphs[0]!.lines.flatMap((line) => line.spans).filter((span) => span.formula);
    expect(formulaSpans).toHaveLength(1);
    expect(formulaSpans[0]!.formula!.mathml).toContain("<msubsup>");
    expect(formulaSpans[0]!.formula!.width).toBeGreaterThan(0);
    // 含分式/求和的单元格所需行高大于纯文字表头与普通单元格。
    expect(tableNode.rowHeights[1]!).toBeGreaterThan(40);
    const errors = result.diagnostics.filter((item) => item.code === "FORMULA_INVALID");
    expect(errors.length).toBeGreaterThanOrEqual(1);
    expect(errors.every((item) => item.severity === "error")).toBe(true);
    expect(errors.some((item) => item.nodeId === "tbl")).toBe(true);
  });

  it("normalizes JSON formula runs that omit text, including table cells, without mutating the caller", () => {
    const raw = JSON.parse(JSON.stringify(createStarterDeck("atelier"))) as any;
    const cover = raw.sections[0].slides[0].nodes.find((n: any) => n.id === "cover-lead");
    cover.text.paragraphs = [
      { runs: [{ text: "公式：" }, { kind: "formula", latex: "E = mc^2" }, { text: "。" }] },
      { runs: [{ kind: "formula", latex: "\\frac{a}{b}", text: "", marks: ["accent"] }] },
    ];
    raw.sections[1].slides[0].nodes.push({
      kind: "table",
      id: "managed-table",
      frame: { x: 80, y: 500, width: 600, height: 100 },
      columns: [{ width: 300 }, { width: 300 }],
      rows: [[{ text: { paragraphs: [{ runs: [{ text: "值" }] }] } }, { text: { paragraphs: [{ runs: [{ kind: "formula", latex: "\\sqrt{2}" }] }] } }]],
    });
    const doc = normalizeDeckDocument(raw);
    const normalizedCover = doc.sections[0]!.slides[0]!.nodes.find((n) => n.id === "cover-lead");
    if (!normalizedCover || normalizedCover.kind !== "shape") throw new Error("missing cover-lead");
    expect(normalizedCover.text!.paragraphs[0]!.runs[1]).toMatchObject({ kind: "formula", latex: "E = mc^2", text: "" });
    // 输入对象不被校验过程改写。
    expect((cover.text.paragraphs[0].runs[1] as any).text).toBeUndefined();

    raw.sections[0].slides[0].nodes.find((n: any) => n.id === "cover-lead").text.paragraphs[0].runs[1].latex = "   ";
    expect(() => normalizeDeckDocument(raw)).toThrow(DeckDocumentValidationError);
  });
});
