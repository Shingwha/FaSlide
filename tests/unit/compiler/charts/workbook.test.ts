import { testTheme } from "../../../helpers/theme";

import { describe, expect, it } from "vitest";
import { unzipSync } from "@faslide/core/zip";
import type { ChartSpecDef } from "@faslide/core";
import { buildChartParts, resolveChartSpec } from "../../../../packages/compiler/src/charts/index";
import { PKG_RELS_NS, PACKAGE_REL_TYPE } from "../../../../packages/compiler/src/charts/xml";
import { baseSpec, samplePie } from "./helpers/fixtures";
import { child, childNames, childrenNamed, must, opt, parseXml, path, type XmlElement } from "./helpers/xml";

const decoder = new TextDecoder("utf-8");

function unzipText(parts: ReturnType<typeof buildChartParts>): Record<string, string> {
  const entries = unzipSync(parts.workbook);
  const out: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(entries)) out[name] = decoder.decode(bytes);
  return out;
}

function chartParts(spec: ChartSpecDef, chartId = 1): ReturnType<typeof buildChartParts> {
  const resolved = resolveChartSpec(spec, testTheme, "default");
  if (!resolved.chart) throw new Error(resolved.diagnostics.map((item) => item.message).join("; "));
  return buildChartParts(resolved.chart, { chartId });
}

describe("ChartParts · chartId / rels / 内容类型", () => {
  it("workbookName、contentType 与 relsXml 指向 ../embeddings/<workbookName>，rId1 与 chartXml externalData 对齐", () => {
    for (const chartId of [1, 7, 42]) {
      const parts = chartParts(baseSpec(), chartId);
      expect(parts.workbookName).toBe(`Microsoft_Excel_Worksheet${chartId}.xlsx`);
      expect(parts.contentType).toBe("application/vnd.openxmlformats-officedocument.drawingml.chart+xml");
      const rels = parseXml(parts.relsXml);
      expect(rels.name).toBe("Relationships");
      expect(rels.attrs.xmlns).toBe(PKG_RELS_NS);
      expect(childNames(rels)).toEqual(["Relationship"]);
      const rel = must(rels, "Relationship");
      expect(rel.attrs).toEqual({
        Id: "rId1",
        Type: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package",
        Target: `../embeddings/Microsoft_Excel_Worksheet${chartId}.xlsx`,
      });
      expect(rel.attrs.Type).toBe(PACKAGE_REL_TYPE);
      const chart = parseXml(parts.chartXml);
      expect(must(chart, "c:externalData").attrs["r:id"]).toBe(rel.attrs.Id);
    }
  });

  it("chartId 非正整数抛 RangeError；非法已解析 spec 抛清晰错误；空白 language 退回 zh-CN", () => {
    const resolved = resolveChartSpec(baseSpec(), testTheme, "default").chart!;
    expect(() => buildChartParts(resolved, { chartId: 0 })).toThrow(RangeError);
    expect(() => buildChartParts(resolved, { chartId: -3 })).toThrow(RangeError);
    expect(() => buildChartParts(resolved, { chartId: 1.5 })).toThrow(RangeError);
    expect(() => buildChartParts(resolved, { chartId: Number.NaN })).toThrow(RangeError);
    expect(() => buildChartParts({ ...resolved, type: "line3D" as never }, { chartId: 1 })).toThrow(/不支持的图表类型/);
    expect(() => buildChartParts({ ...resolved, series: [] }, { chartId: 1 })).toThrow(/至少需要 1 个系列/);
    expect(() => buildChartParts({ ...resolved, type: "pie" }, { chartId: 1 })).toThrow(/饼图仅允许单系列/);
    expect(() => buildChartParts({ ...resolved, categories: [] }, { chartId: 1 })).toThrow(/非空 categories/);
    expect(() => buildChartParts({ ...resolved, series: [{ ...resolved.series[0]!, values: [1, 2] }] }, { chartId: 1 })).toThrow(/长度/);
    expect(() =>
      buildChartParts({ ...resolved, series: [{ ...resolved.series[0]!, values: [1, Number.NaN, 3, 4] }, resolved.series[1]!] }, { chartId: 1 }),
    ).toThrow(/非有限数值/);
    const blankLang = buildChartParts(resolved, { chartId: 1, language: "   " });
    expect(must(parseXml(blankLang.chartXml), "c:lang").attrs.val).toBe("zh-CN");
  });

  it("chartId 与 language 不影响 workbook 字节；不同数据生成不同工作簿", () => {
    const resolved = resolveChartSpec(baseSpec(), testTheme, "default").chart!;
    const a = buildChartParts(resolved, { chartId: 1, language: "zh-CN" });
    const b = buildChartParts(resolved, { chartId: 99, language: "en-US" });
    expect(Buffer.from(a.workbook).equals(Buffer.from(b.workbook))).toBe(true);
    const other = buildChartParts({ ...resolved, series: [{ ...resolved.series[0]!, values: [1, 2, 3, 4] }, resolved.series[1]!] }, { chartId: 1 });
    expect(Buffer.from(a.workbook).equals(Buffer.from(other.workbook))).toBe(false);
  });
});

describe("内嵌 xlsx · ZIP 完整性、确定性与部件关系", () => {
  const expectedParts = [
    "[Content_Types].xml",
    "_rels/.rels",
    "docProps/core.xml",
    "docProps/app.xml",
    "xl/workbook.xml",
    "xl/_rels/workbook.xml.rels",
    "xl/worksheets/sheet1.xml",
    "xl/sharedStrings.xml",
    "xl/styles.xml",
    "xl/theme/theme1.xml",
  ];

  it.each(["column", "bar", "line", "pie"] as const)("%s：内置 unzipSync 可解包出完整 10 个 XML 部件且全部良构", (type) => {
    const spec = type === "pie" ? samplePie() : baseSpec({ type });
    const parts = chartParts(spec, 2);
    const entries = unzipSync(parts.workbook);
    expect(Object.keys(entries)).toEqual(expectedParts);
    const texts = unzipText(parts);
    for (const name of expectedParts) {
      expect(entries[name]).toBeInstanceOf(Uint8Array);
      expect(entries[name]!.length).toBeGreaterThan(20);
      const root = parseXml(texts[name]!);
      expect(root.name.length).toBeGreaterThan(0);
      expect(texts[name]!.startsWith('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')).toBe(true);
    }
  });

  it("固定 ZIP 时间戳：首个 local file header 的 mod time=0x0000、mod date=0x0021（1980-01-01）", () => {
    const buffer = Buffer.from(chartParts(baseSpec()).workbook);
    expect(buffer.subarray(0, 4).toString("latin1")).toBe("PK\u0003\u0004");
    expect(buffer.readUInt16LE(10)).toBe(0x0000);
    expect(buffer.readUInt16LE(12)).toBe(0x0021);
  });

  it("确定性：同一输入两次生成的 workbook 字节完全一致（非仅解包后内容一致）", () => {
    const first = chartParts(baseSpec({ title: "Det" }), 5).workbook;
    const second = chartParts(baseSpec({ title: "Det" }), 5).workbook;
    expect(first).toBeInstanceOf(Uint8Array);
    expect(second).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true);
    const sleep = new Promise((resolve) => setTimeout(resolve, 1100));
    return sleep.then(() => {
      const later = chartParts(baseSpec({ title: "Det" }), 5).workbook;
      expect(Buffer.from(first).equals(Buffer.from(later))).toBe(true);
    });
  });

  it("关系与内容类型自洽：每个 Override/Relationship Target 都指向实际存在的部件", () => {
    const parts = chartParts(baseSpec(), 3);
    const entries = unzipSync(parts.workbook);
    const names = new Set(Object.keys(entries));
    const texts = unzipText(parts);

    const types = parseXml(texts["[Content_Types].xml"]!);
    expect(types.name).toBe("Types");
    const overrides = childrenNamed(types, "Override");
    expect(overrides.length).toBeGreaterThanOrEqual(7);
    for (const override of overrides) {
      const partName = override.attrs.PartName!;
      expect(partName.startsWith("/")).toBe(true);
      expect(names.has(partName.slice(1))).toBe(true);
    }
    expect(overrides.map((item) => item.attrs.ContentType)).toContain("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml");
    expect(overrides.map((item) => item.attrs.ContentType)).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml",
    );
    expect(childrenNamed(types, "Default").map((item) => item.attrs.Extension).sort()).toEqual(["rels", "xml"]);

    const rootRels = parseXml(texts["_rels/.rels"]!);
    for (const rel of childrenNamed(rootRels, "Relationship")) {
      expect(names.has(rel.attrs.Target!)).toBe(true);
    }
    const relIds = childrenNamed(rootRels, "Relationship").map((rel) => rel.attrs.Id);
    expect(relIds).toEqual(["rId1", "rId2", "rId3"]);

    const workbookRels = parseXml(texts["xl/_rels/workbook.xml.rels"]!);
    const wbRels = childrenNamed(workbookRels, "Relationship");
    for (const rel of wbRels) {
      expect(names.has(`xl/${rel.attrs.Target!}`)).toBe(true);
    }
    expect(wbRels.map((rel) => rel.attrs.Id)).toEqual(["rId1", "rId2", "rId3", "rId4"]);

    const workbook = parseXml(texts["xl/workbook.xml"]!);
    expect(workbook.name).toBe("workbook");
    const sheets = must(workbook, "sheets");
    expect(childrenNamed(sheets, "sheet").map((sheet) => sheet.attrs)).toEqual([{ name: "Sheet1", sheetId: "1", "r:id": "rId1" }]);
    expect(wbRels.find((rel) => rel.attrs.Id === "rId1")!.attrs.Type).toBe(
      "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet",
    );
  });

  it("工作簿主题字体取图表 fontFamily；styles 具备最小合法结构", () => {
    const texts = unzipText(chartParts(baseSpec()));
    const theme = parseXml(texts["xl/theme/theme1.xml"]!);
    expect(theme.name).toBe("a:theme");
    const major = path(theme, "a:themeElements", "a:fontScheme", "a:majorFont", "a:latin");
    const minor = path(theme, "a:themeElements", "a:fontScheme", "a:minorFont", "a:latin");
    expect(major.attrs.typeface).toBe("LXGW Neo XiHei");
    expect(minor.attrs.typeface).toBe("LXGW Neo XiHei");
    const styles = parseXml(texts["xl/styles.xml"]!);
    expect(childNames(styles)).toEqual(["fonts", "fills", "borders", "cellStyleXfs", "cellXfs", "cellStyles"]);
    expect(child(styles, "fonts")!.attrs.count).toBe("1");
    expect(child(styles, "cellXfs")!.attrs.count).toBe("1");
  });
});

describe("内嵌 xlsx · 工作表布局、共享字符串与 ChartML 缓存一致", () => {
  it("第 1 行：A1=Category、B1.. 系列名；之后每行分类 + 数值；共享字符串去重且 count 记录总引用数", () => {
    const spec = baseSpec({
      categories: ["Q1", "Q2", "Q3", "Q4"],
      series: [
        { name: "Revenue", values: [12.5, -3, 0, 22] },
        { name: "Cost", values: [8, 11.5, 7, 13] },
      ],
    });
    const parts = chartParts(spec, 1);
    const texts = unzipText(parts);
    const sst = parseXml(texts["xl/sharedStrings.xml"]!);
    expect(sst.name).toBe("sst");
    const shared = childrenNamed(sst, "si").map((si) => must(si, "t").text);
    expect(shared).toEqual(["Category", "Revenue", "Cost", "Q1", "Q2", "Q3", "Q4"]);
    expect(sst.attrs.count).toBe("7");
    expect(sst.attrs.uniqueCount).toBe("7");
    const index = (text: string): string => String(shared.indexOf(text));
    const sheet = parseXml(texts["xl/worksheets/sheet1.xml"]!);
    expect(sheet.name).toBe("worksheet");
    expect(sheet.attrs.xmlns).toBe("http://schemas.openxmlformats.org/spreadsheetml/2006/main");
    const sheetData = must(sheet, "sheetData");
    expect(childNames(sheetData)).toEqual(["row", "row", "row", "row", "row"]);
    expect(childrenNamed(sheetData, "row").map((row) => row.attrs.r)).toEqual(["1", "2", "3", "4", "5"]);

    const rows = childrenNamed(sheetData, "row");
    const headerCells = childrenNamed(rows[0]!, "c");
    expect(headerCells.map((cell) => [cell.attrs.r, cell.attrs.t, must(cell, "v").text])).toEqual([
      ["A1", "s", index("Category")],
      ["B1", "s", index("Revenue")],
      ["C1", "s", index("Cost")],
    ]);
    const expectedRows: Array<[string, string, string]> = [
      ["Q1", "12.5", "8"],
      ["Q2", "-3", "11.5"],
      ["Q3", "0", "7"],
      ["Q4", "22", "13"],
    ];
    for (let r = 0; r < expectedRows.length; r++) {
      const rowNumber = r + 2;
      const cells = childrenNamed(rows[r + 1]!, "c");
      expect(cells.map((cell) => cell.attrs.r)).toEqual([`A${rowNumber}`, `B${rowNumber}`, `C${rowNumber}`]);
      expect(cells[0]!.attrs.t).toBe("s");
      expect(must(cells[0]!, "v").text).toBe(index(expectedRows[r]![0]));
      for (const [offset, col] of [[1, "B"], [2, "C"]] as const) {
        const numeric = cells[offset]!;
        expect(numeric.attrs.t).toBeUndefined(); // 数值单元格不写 t="s"
        expect(numeric.attrs.r).toBe(`${col}${rowNumber}`);
        expect(must(numeric, "v").text).toBe(expectedRows[r]![offset]);
      }
    }
  });

  it("共享字符串重复值去重：count 为总引用次数、uniqueCount 为唯一数", () => {
    const spec: ChartSpecDef = {
      type: "column",
      categories: ["Same", "Same", "Other"],
      series: [{ name: "S", values: [1, 2, 3] }],
    };
    const texts = unzipText(chartParts(spec));
    const sst = parseXml(texts["xl/sharedStrings.xml"]!);
    expect(childrenNamed(sst, "si").map((si) => must(si, "t").text)).toEqual(["Category", "S", "Same", "Other"]);
    expect(sst.attrs.count).toBe("5"); // 表头 2 + 分类 3
    expect(sst.attrs.uniqueCount).toBe("4");
  });

  it("ChartML 的系列名/分类/数值缓存与工作簿实际单元格逐项一致（含负数、小数、零）", () => {
    const spec = baseSpec({
      categories: ["一 & 二", "Q2 <3>", `Q"4"`, "Last"],
      series: [
        { name: "营收 & <A>", values: [12.5, -3.75, 0, 1e-7] },
        { name: `净利 "B" 'x'`, values: [8, 11.5, 7, 13] },
      ],
      title: "对账",
    });
    const parts = chartParts(spec, 1);
    const texts = unzipText(parts);
    const sst = parseXml(texts["xl/sharedStrings.xml"]!);
    const shared = childrenNamed(sst, "si").map((si) => must(si, "t").text);
    expect(shared).toEqual(["Category", "营收 & <A>", `净利 "B" 'x'`, "一 & 二", "Q2 <3>", `Q"4"`, "Last"]);
    const sheet = parseXml(texts["xl/worksheets/sheet1.xml"]!);
    const rows = childrenNamed(must(sheet, "sheetData"), "row");
    const cellMap = new Map<string, XmlElement>();
    for (const row of rows) for (const cell of childrenNamed(row, "c")) cellMap.set(cell.attrs.r!, cell);

    const chart = parseXml(parts.chartXml);
    const area = path(chart, "c:chart", "c:plotArea");
    const serNodes = childrenNamed(must(area, "c:barChart"), "c:ser");
    expect(serNodes).toHaveLength(2);
    for (const [seriesIndex, ser] of serNodes.entries()) {
      const nameRef = path(ser, "c:tx", "c:strRef");
      const nameFormula = must(nameRef, "c:f").text;
      const nameCol = nameFormula.match(/^Sheet1!\$([A-Z]+)\$1$/)![1]!;
      expect(nameFormula).toBe(`Sheet1!$${nameCol}$1`);
      const cachedName = path(nameRef, "c:strCache", "c:pt", "c:v").text;
      const nameCell = cellMap.get(`${nameCol}1`)!;
      expect(nameCell.attrs.t).toBe("s");
      expect(shared[Number(must(nameCell, "v").text)]).toBe(cachedName);
      expect(cachedName).toBe(spec.series[seriesIndex]!.name);

      const catRef = path(ser, "c:cat", "c:strRef");
      expect(must(catRef, "c:f").text).toBe("Sheet1!$A$2:$A$5");
      const cachedCats = childrenNamed(must(catRef, "c:strCache"), "c:pt").map((pt) => must(pt, "c:v").text);
      expect(cachedCats).toEqual(spec.categories);
      for (let r = 0; r < cachedCats.length; r++) {
        const catCell = cellMap.get(`A${r + 2}`)!;
        expect(catCell.attrs.t).toBe("s");
        expect(shared[Number(must(catCell, "v").text)]).toBe(cachedCats[r]);
      }

      const valRef = path(ser, "c:val", "c:numRef");
      const valFormula = must(valRef, "c:f").text;
      const valCol = valFormula.match(/^Sheet1!\$([A-Z]+)\$2:\$\1\$5$/)![1]!;
      const cachedValues = childrenNamed(must(valRef, "c:numCache"), "c:pt").map((pt) => must(pt, "c:v").text);
      expect(cachedValues).toEqual(spec.series[seriesIndex]!.values.map(String));
      for (let r = 0; r < cachedValues.length; r++) {
        const numCell = cellMap.get(`${valCol}${r + 2}`)!;
        expect(numCell.attrs.t).toBeUndefined();
        expect(must(numCell, "v").text).toBe(cachedValues[r]);
      }
    }
  });

  it("超过 26 个系列时列字母扩展到 AA/AB…，公式与工作表单元格一致", () => {
    const series = Array.from({ length: 28 }, (_, index) => ({ name: `S${index}`, values: [index, index + 1] }));
    const spec: ChartSpecDef = { type: "line", categories: ["A", "B"], series };
    const parts = chartParts(spec, 1);
    const root = parseXml(parts.chartXml);
    const serNodes = childrenNamed(must(path(root, "c:chart", "c:plotArea"), "c:lineChart"), "c:ser");
    expect(serNodes).toHaveLength(28);
    expect(serNodes[25]!.children.length).toBeGreaterThan(0);
    // 系列 0 在 B 列；系列 24 → Z，系列 25 → AA，系列 26 → AB，系列 27 → AC。
    expect(path(serNodes[24]!, "c:tx", "c:strRef", "c:f").text).toBe("Sheet1!$Z$1");
    expect(path(serNodes[24]!, "c:val", "c:numRef", "c:f").text).toBe("Sheet1!$Z$2:$Z$3");
    expect(path(serNodes[25]!, "c:tx", "c:strRef", "c:f").text).toBe("Sheet1!$AA$1");
    expect(path(serNodes[25]!, "c:val", "c:numRef", "c:f").text).toBe("Sheet1!$AA$2:$AA$3");
    expect(path(serNodes[26]!, "c:tx", "c:strRef", "c:f").text).toBe("Sheet1!$AB$1");
    expect(path(serNodes[26]!, "c:val", "c:numRef", "c:f").text).toBe("Sheet1!$AB$2:$AB$3");
    expect(path(serNodes[27]!, "c:tx", "c:strRef", "c:f").text).toBe("Sheet1!$AC$1");
    expect(path(serNodes[27]!, "c:val", "c:numRef", "c:f").text).toBe("Sheet1!$AC$2:$AC$3");
    const texts = unzipText(parts);
    const sheet = parseXml(texts["xl/worksheets/sheet1.xml"]!);
    const rows = childrenNamed(must(sheet, "sheetData"), "row");
    const headerRefs = childrenNamed(rows[0]!, "c").map((cell) => cell.attrs.r);
    expect(headerRefs.slice(-4)).toEqual(["Z1", "AA1", "AB1", "AC1"]);
    const row2 = childrenNamed(rows[1]!, "c");
    expect(row2.map((cell) => cell.attrs.r)).toContain("AC2");
    const ac2 = row2.find((cell) => cell.attrs.r === "AC2")!;
    expect(must(ac2, "v").text).toBe("27");
    // 工作表 row 1 的 AC1 引用共享字符串 S27
    const sst = parseXml(texts["xl/sharedStrings.xml"]!);
    const shared = childrenNamed(sst, "si").map((si) => must(si, "t").text);
    const ac1 = childrenNamed(rows[0]!, "c").find((cell) => cell.attrs.r === "AC1")!;
    expect(shared[Number(must(ac1, "v").text)]).toBe("S27");
    expect(shared).toContain("S0");
    expect(shared).toContain("S26");
    expect(opt(sst, "extLst")).toBeUndefined();
  });
});
