import { testTheme, coolTestTheme } from "../../../helpers/theme";

import { describe, expect, it } from "vitest";
import { loadThemeFonts } from "@faslide/compiler";
import { metricCard, cell } from "@faslide/sdk";
import type { Diagnostic, TableNodeDef, Theme } from "@faslide/core";
import { layoutTextBody, layoutNodes, layoutTable, type ComposeContext, type TextLayoutContext } from "../../../../packages/compiler/src/layout";

async function context(theme: Theme, schemeName = theme.defaultScheme, diagnostics: Diagnostic[] = []): Promise<TextLayoutContext> {
  const fonts = await loadThemeFonts(theme, new Map());
  return { theme, schemeName, fonts, diagnostics, pageId: "p", nodeId: "n" };
}

describe("text layout", () => {
  it("shapes real glyph runs with HarfBuzz metrics and strong face mapping", async () => {
    const ctx = await context(testTheme);
    const res = layoutTextBody(
      { role: "body", inset: { top: 0, left: 0, bottom: 0, right: 0 }, paragraphs: [{ runs: [{ text: "增长 " }, { text: "14.2%", marks: ["strong"] }] }] },
      { x: 0, y: 0, width: 600, height: 100 },
      ctx,
    );
    expect(res.body.paragraphs[0]!.lines).toHaveLength(1);
    const spans = res.body.paragraphs[0]!.lines[0]!.spans;
    expect(spans.map((s) => s.text).join("")).toBe("增长 14.2%");
    expect(spans.find((s) => s.text.includes("增长"))!.fontFamily).toBe("LXGW Neo XiHei");
    expect(spans.find((s) => s.text === "14.2%")!.fontFamily).toBe("Alimama ShuHeiTi");
    expect(spans.reduce((w, s) => w + s.width, 0)).toBeCloseTo(res.body.paragraphs[0]!.lines[0]!.width, 4);
    expect(res.requiredHeight).toBeCloseTo(20 * 1.62, 4);
  });

  it("wraps CJK without starting a line with closing punctuation and reports overflow separately", async () => {
    const ctx = await context(coolTestTheme);
    const res = layoutTextBody(
      {
        role: "body",
        paragraphs: [{ runs: [{ text: "规模增长保持韧性，盈利结构与现金流质量同步修复；风险与机会都集中在华东区域与订阅业务。" }] }],
      },
      { x: 0, y: 0, width: 300, height: 500 },
      ctx,
    );
    const lines = res.body.paragraphs[0]!.lines.map((l) => l.spans.map((s) => s.text).join(""));
    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) expect(line.startsWith("，")).toBe(false);
    expect(lines.join("")).toBe("规模增长保持韧性，盈利结构与现金流质量同步修复；风险与机会都集中在华东区域与订阅业务。");
    expect(res.horizontalOverflow).toBe(false);
    const narrow = layoutTextBody(
      { role: "lead", paragraphs: [{ runs: [{ text: "这是很长很长的文字需要超出固定高度来触发溢出诊断" }] }] },
      { x: 0, y: 0, width: 150, height: 24 },
      ctx,
    );
    expect(narrow.requiredHeight).toBeGreaterThan(24);
  });

  it("supports alignment, vertical anchoring, growShape measurement and explicit insets", async () => {
    const ctx = await context(testTheme);
    const res = layoutTextBody(
      { role: "h3", paragraphs: [{ runs: [{ text: "居中标题" }] }], align: "center", verticalAlign: "middle", inset: { top: 20, right: 16, bottom: 20, left: 16 } },
      { x: 0, y: 0, width: 300, height: 140 },
      ctx,
    );
    const line = res.body.paragraphs[0]!.lines[0]!;
    expect(line.x).toBeCloseTo(16 + (300 - 32 - line.width) / 2, 4);
    expect(line.top).toBeGreaterThan(20);
    expect(res.requiredHeight).toBeLessThan(140);
    // Missing glyphs and unknown roles never crash; they become structured diagnostics.
    const badCtx = await context(testTheme, "default", []);
    layoutTextBody({ role: "no-such-role", paragraphs: [{ runs: [{ text: "abc" }] }] }, { x: 0, y: 0, width: 200, height: 40 }, badCtx);
    expect(badCtx.diagnostics.map((d) => d.code)).toContain("THEME_UNKNOWN_TYPE");
  });
});

describe("flow layout and native table facts", () => {
  it("lays out metric cards inside a grid and drops transparent containers", async () => {
    const diagnostics: Diagnostic[] = [];
    const textCtx = await context(testTheme, "default", diagnostics);
    const ctx: ComposeContext = { ...textCtx, assets: new Map() };
    const nodes = layoutNodes(
      [{ kind: "grid", id: "g", frame: { x: 76, y: 200, width: 1128, height: 160 }, columns: 3, columnGap: 24, children: [metricCard({ label: "A", value: "1" }), metricCard({ label: "B", value: "2" }), metricCard({ label: "C", value: "3" })] }],
      ctx,
    );
    expect(nodes).toHaveLength(3);
    expect(nodes.every((n) => n.kind === "shape" && n.frame.height > 100)).toBe(true);
    expect(new Set(nodes.map((n) => n.frame.height)).size).toBe(1);
    expect(nodes[0]!.frame.x).toBeCloseTo(76, 4);
    expect(nodes[1]!.frame.x).toBeCloseTo(76 + 360 + 24, 4);
    expect(nodes[2]!.frame.x).toBeCloseTo(76 + 2 * 384, 4);
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  });

  it("computes auto column widths, zebra fills and merged cell spans from one table model", async () => {
    const diagnostics: Diagnostic[] = [];
    const ctx = await context(testTheme, "default", diagnostics);
    const tableNode: TableNodeDef = {
      kind: "table",
      id: "t",
      frame: { x: 72, y: 100, width: 600, height: 10 },
      columns: [{ width: 200 }, {}, {}],
      headerRows: 1,
      rows: [
        [cell("项目"), cell("本期"), cell("同期")],
        [{ ...cell("营业收入"), colSpan: 2 }, cell("4.82")],
        [cell("净利润"), cell("0.61"), cell("0.44")],
      ],
    };
    const res = layoutTable(tableNode, tableNode.frame!, ctx);
    expect(res.columnWidths).toEqual([200, 200, 200]);
    expect(res.cells).toHaveLength(8);
    const merged = res.cells.find((c) => c.row === 1 && c.col === 0)!;
    expect(merged.colSpan).toBe(2);
    expect(res.cells.some((c) => c.row === 1 && c.col === 1)).toBe(false);
    expect(res.cells.find((c) => c.row === 1 && c.col === 2)!.col).toBe(2);
    expect(res.rowHeights.length).toBe(3);
    expect(res.totalHeight).toBeCloseTo(res.rowHeights.reduce((a, b) => a + b, 0), 6);
    // Headers use headerBackground; first body row uses cellBackground; second body row is striped.
    expect(res.cells.find((c) => c.row === 0 && c.col === 0)!.fill).toEqual({ kind: "solid", color: "#ae4229" });
    expect(res.cells.find((c) => c.row === 1 && c.col === 0)!.fill).toEqual({ kind: "solid", color: "#fffdf8" });
    expect(res.cells.find((c) => c.row === 2 && c.col === 0)!.fill).toEqual({ kind: "solid", color: "#f7f2e8" });
    expect(res.borderWidth).toBe(1);
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  });
});
