import { strToU8, zipSync } from "@faslide/core/zip";
import { XML_DECL, colLetter, escAttr, escText } from "./xml";

/**
 * 内嵌图表工作簿（最小但完整可读的 .xlsx，内置 ZIP + zlib）。
 * 布局：Sheet1 第 1 行 A1="Category"（表头占位），B1.. = 系列名；第 2 行起 A 列 = 分类，B.. = 各系列有限数值。
 * 部件集合沿用旧 writer 经 PowerPoint 实测的完整清单（含 sharedStrings/styles/theme/docProps），
 * 避免 PowerPoint 报 “embedded workbook is corrupt”。
 */

export interface WorkbookDataSource {
  categories: readonly string[];
  series: ReadonlyArray<{ name: string; values: readonly number[] }>;
}

export interface WorkbookColumn {
  header: string;
  kind: "string" | "number";
  values: ReadonlyArray<string | number>;
}

/** 扩展图表（散点/气泡/股价/瀑布/组合）使用任意列布局；旧四类继续走 categories/series 约定。 */
export interface WorkbookTableSource {
  columns: readonly WorkbookColumn[];
}

function workbookColumns(source: WorkbookDataSource | WorkbookTableSource): readonly WorkbookColumn[] {
  if ("columns" in source) return source.columns;
  const categoryCount = source.categories.length;
  return [
    { header: "Category", kind: "string", values: source.categories },
    ...source.series.map((item) => ({
      header: item.name,
      kind: "number" as const,
      values: item.values.slice(0, categoryCount),
    })),
  ];
}

/** 固定 ZIP 时间戳：1980-01-01 00:00:00（本地时间字段，DOS 最小可表示时间）。 */
export const FIXED_ZIP_MTIME = new Date(1980, 0, 1, 0, 0, 0);

function numberCellText(value: number): string {
  if (Object.is(value, -0)) return "0";
  return String(value);
}

function escapeCellText(text: string): string {
  const escaped = escText(text);
  const preserve = /^\s|\s$/.test(text) ? ' xml:space="preserve"' : "";
  return `<t${preserve}>${escaped}</t>`;
}

function stylesXml(): string {
  return (
    XML_DECL +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>` +
    `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
}

function xlThemeXml(fontFamily: string): string {
  const font = escAttr(fontFamily);
  return (
    XML_DECL +
    `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office">` +
    `<a:themeElements>` +
    `<a:clrScheme name="Office">` +
    `<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>` +
    `<a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>` +
    `<a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2>` +
    `<a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2>` +
    `<a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4>` +
    `<a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6>` +
    `<a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink>` +
    `</a:clrScheme>` +
    `<a:fontScheme name="Office">` +
    `<a:majorFont><a:latin typeface="${font}"/><a:ea typeface="${font}"/><a:cs typeface=""/></a:majorFont>` +
    `<a:minorFont><a:latin typeface="${font}"/><a:ea typeface="${font}"/><a:cs typeface=""/></a:minorFont>` +
    `</a:fontScheme>` +
    `<a:fmtScheme name="Office">` +
    `<a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>` +
    `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="50000"/><a:satMod val="300000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="50000"/><a:satMod val="300000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="16200000" scaled="1"/></a:gradFill>` +
    `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="50000"/><a:satMod val="300000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="50000"/><a:satMod val="300000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="16200000" scaled="1"/></a:gradFill>` +
    `</a:fillStyleLst>` +
    `<a:lnStyleLst><a:ln w="9525" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>` +
    `<a:ln w="25400" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>` +
    `<a:ln w="38100" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>` +
    `</a:lnStyleLst>` +
    `<a:effectStyleLst><a:effectStyle><a:effectLst><a:outerShdw blurRad="40000" dist="20000" dir="5400000" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="38000"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle>` +
    `<a:effectStyle><a:effectLst><a:outerShdw blurRad="40000" dist="23000" dir="5400000" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="35000"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle>` +
    `<a:effectStyle><a:effectLst><a:outerShdw blurRad="40000" dist="23000" dir="5400000" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="35000"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle>` +
    `</a:effectStyleLst>` +
    `<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>` +
    `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="40000"/><a:satMod val="350000"/></a:schemeClr></a:gs><a:gs pos="40000"><a:schemeClr val="phClr"><a:tint val="45000"/><a:shade val="99000"/><a:satMod val="350000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="20000"/><a:satMod val="255000"/></a:schemeClr></a:gs></a:gsLst><a:path path="circle"><a:fillToRect l="50000" t="-80000" r="50000" b="180000"/></a:path></a:gradFill>` +
    `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="80000"/><a:satMod val="300000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="30000"/><a:satMod val="200000"/></a:schemeClr></a:gs></a:gsLst><a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path></a:gradFill>` +
    `</a:bgFillStyleLst>` +
    `</a:fmtScheme>` +
    `</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`
  );
}

/** 生成 xlsx 内所有 XML 部件（键为 ZIP 内路径，顺序固定）。 */
export function workbookXmlParts(source: WorkbookDataSource | WorkbookTableSource, fontFamily = "Calibri"): Record<string, string> {
  const shared: string[] = [];
  const sharedIndex = new Map<string, number>();
  let stringRefCount = 0;
  const intern = (text: string): number => {
    let index = sharedIndex.get(text);
    if (index === undefined) {
      index = shared.length;
      shared.push(text);
      sharedIndex.set(text, index);
    }
    stringRefCount++;
    return index;
  };

  const columns = workbookColumns(source);
  const rows: string[] = [];
  // 第 1 行：各列表头（旧布局 A1="Category"、B1..=系列名）。
  const headerCells: string[] = columns.map((column, columnIndex) => {
    const ref = `${colLetter(columnIndex)}1`;
    return `<c r="${ref}" t="s"><v>${intern(column.header)}</v></c>`;
  });
  rows.push(`<row r="1">${headerCells.join("")}</row>`);

  const rowCount = columns.reduce((max, column) => Math.max(max, column.values.length), 0);
  for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
    const rowNumber = rowIndex + 2;
    const cells: string[] = [];
    columns.forEach((column, columnIndex) => {
      const ref = `${colLetter(columnIndex)}${rowNumber}`;
      const value = column.values[rowIndex];
      if (column.kind === "string") {
        cells.push(`<c r="${ref}" t="s"><v>${intern(String(value ?? ""))}</v></c>`);
      } else {
        cells.push(`<c r="${ref}"><v>${numberCellText(Number(value ?? 0))}</v></c>`);
      }
    });
    rows.push(`<row r="${rowNumber}">${cells.join("")}</row>`);
  }

  const sheetXml =
    XML_DECL +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetData>${rows.join("")}</sheetData></worksheet>`;

  const sstXml =
    XML_DECL +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${stringRefCount}" uniqueCount="${shared.length}">` +
    shared.map((text) => `<si>${escapeCellText(text)}</si>`).join("") +
    `</sst>`;

  const workbookXml =
    XML_DECL +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`;

  const workbookRels =
    XML_DECL +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>` +
    `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>` +
    `</Relationships>`;

  const contentTypes =
    XML_DECL +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>` +
    `</Types>`;

  const rootRels =
    XML_DECL +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
    `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>` +
    `</Relationships>`;

  // 固定元数据（不写当前时间），保证字节级确定性。
  const coreXml =
    XML_DECL +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
    `xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ` +
    `xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<dc:creator>FaSlide</dc:creator><cp:lastModifiedBy>FaSlide</cp:lastModifiedBy></cp:coreProperties>`;

  const appXml =
    XML_DECL +
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ` +
    `xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">` +
    `<Application>FaSlide</Application></Properties>`;

  return {
    "[Content_Types].xml": contentTypes,
    "_rels/.rels": rootRels,
    "docProps/core.xml": coreXml,
    "docProps/app.xml": appXml,
    "xl/workbook.xml": workbookXml,
    "xl/_rels/workbook.xml.rels": workbookRels,
    "xl/worksheets/sheet1.xml": sheetXml,
    "xl/sharedStrings.xml": sstXml,
    "xl/styles.xml": stylesXml(),
    "xl/theme/theme1.xml": xlThemeXml(fontFamily),
  };
}

/**
 * 生成确定性的 .xlsx ZIP 字节：固定条目顺序、固定 1980-01-01 本地时间戳、固定 deflate 级别。
 * 相同数据两次调用字节完全一致。
 */
export function buildWorkbookBytes(source: WorkbookDataSource | WorkbookTableSource, fontFamily = "Calibri"): Uint8Array {
  const parts = workbookXmlParts(source, fontFamily);
  const files: Record<string, Uint8Array> = {};
  for (const [name, xml] of Object.entries(parts)) files[name] = strToU8(xml);
  return zipSync(files, { level: 6, mtime: FIXED_ZIP_MTIME });
}
