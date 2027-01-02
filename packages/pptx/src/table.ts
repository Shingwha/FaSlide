import { anchorInsets, emuFromPx } from "@faslide/contracts";
import { type ResolvedTableCellBorder, type SceneTableNode } from "@faslide/ir";

import { PptxUnsupportedError } from "./errors";
import { cellAnchor, cellTxBodyXml, textHasFormula } from "./text";
import { fillXml } from "./draw";
import { escAttr, solidFill } from "./xml";

export interface TableEmitContext {
  nextId(): number;
  lang: string;
}

const TABLE_DASH_XML: Record<ResolvedTableCellBorder["dash"], string> = { solid: "solid", dash: "dash", dot: "sysDot" };

function lnXml(side: "L" | "R" | "T" | "B", border: ResolvedTableCellBorder | null): string {
  if (!border || !(border.width > 0)) return `<a:ln${side}><a:noFill/></a:ln${side}>`;
  const w = Math.max(1, emuFromPx(border.width));
  const dash = TABLE_DASH_XML[border.dash] ?? "solid";
  return `<a:ln${side} w="${w}" cap="flat" cmpd="sng" algn="ctr">${solidFill(border.color, border.opacity ?? 1)}<a:prstDash val="${dash}"/><a:round/></a:ln${side}>`;
}

function tcPrXml(defaults: { borderColor: string; borderWidth: number }, cell: SceneTableNode["cells"][number]): string {
  const baseInset = cell.padding ?? cell.text?.inset ?? { top: 0, right: 0, bottom: 0, left: 0 };
  const inset = cell.text
    ? anchorInsets(baseInset, {
        verticalAlign: cell.text.verticalAlign,
        verticalShift: cell.text.verticalShift ?? 0,
        horizontalShift: cell.text.horizontalShift ?? 0,
      })
    : baseInset;
  const anchor = cell.text ? cellAnchor(cell.text) : "t";
  const margins = `marL="${emuFromPx(inset.left)}" marR="${emuFromPx(inset.right)}" marT="${emuFromPx(inset.top)}" marB="${emuFromPx(inset.bottom)}" anchor="${anchor}"`;
  const defaultBorder: ResolvedTableCellBorder | null =
    defaults.borderWidth > 0 ? { color: defaults.borderColor, width: defaults.borderWidth, dash: "solid" } : null;
  const sides = cell.borders ?? { top: defaultBorder, right: defaultBorder, bottom: defaultBorder, left: defaultBorder };
  const borders = lnXml("L", sides.left) + lnXml("R", sides.right) + lnXml("T", sides.top) + lnXml("B", sides.bottom);
  const fill = cell.fill ? fillXml(cell.fill, 1) : "<a:noFill/>";
  return `<a:tcPr ${margins}>${borders}${fill}</a:tcPr>`;
}

function emptyCellXml(): string {
  return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="zh-CN" dirty="0"/></a:p></a:txBody><a:tcPr/></a:tc>`;
}

/** Native a:tbl inside p:graphicFrame. Layout facts (grid widths/row heights) come from Scene. */
export function tableXml(node: SceneTableNode, ctx: TableEmitContext): string {
  if ((node.opacity ?? 1) < 0.9995) throw new PptxUnsupportedError(`表格节点 ${node.id} 不支持元素透明度`);
  const rows = node.rowHeights.length;
  const cols = node.columnWidths.length;
  if (!rows || !cols) throw new PptxUnsupportedError(`表格节点 ${node.id} 为空`);
  const build = (formulaFallback: boolean): string => {
  const topLeft = new Map<string, SceneTableNode["cells"][number]>();
  const owner = new Map<string, { cell: SceneTableNode["cells"][number]; isTopRow: boolean; isLeftCol: boolean }>();
  for (const cell of node.cells) {
    topLeft.set(`${cell.row}:${cell.col}`, cell);
    for (let r = cell.row; r < cell.row + cell.rowSpan; r++) {
      for (let c = cell.col; c < cell.col + cell.colSpan; c++) {
        owner.set(`${r}:${c}`, { cell, isTopRow: r === cell.row, isLeftCol: c === cell.col });
      }
    }
  }
  const grid = node.columnWidths.map((w) => `<a:gridCol w="${Math.max(1, emuFromPx(w))}"/>`).join("");
  let trs = "";
  for (let r = 0; r < rows; r++) {
    let tcs = "";
    for (let c = 0; c < cols; c++) {
      const entry = owner.get(`${r}:${c}`);
      if (!entry) {
        tcs += emptyCellXml();
        continue;
      }
      if (entry.isTopRow && entry.isLeftCol) {
        const cell = entry.cell;
        const attrs =
          `${cell.colSpan > 1 ? ` gridSpan="${cell.colSpan}"` : ""}` +
          `${cell.rowSpan > 1 ? ` rowSpan="${cell.rowSpan}"` : ""}`;
        const txBody = cell.text
          ? cellTxBodyXml(cell.text, { lang: ctx.lang, formulaFallback })
          : `<a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="${escAttr(ctx.lang)}" dirty="0"/></a:p></a:txBody>`;
        tcs += `<a:tc${attrs}>${txBody}${tcPrXml(node, cell)}</a:tc>`;
      } else {
        const hMerge = !entry.isLeftCol;
        const vMerge = !entry.isTopRow;
        const attrs = `${hMerge ? ' hMerge="1"' : ""}${vMerge ? ' vMerge="1"' : ""}`;
        tcs += `<a:tc${attrs}><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="${escAttr(ctx.lang)}" dirty="0"/></a:p></a:txBody><a:tcPr/></a:tc>`;
      }
    }
    trs += `<a:tr h="${Math.max(1, emuFromPx(node.rowHeights[r]!))}">${tcs}</a:tr>`;
  }
  const id = ctx.nextId();
  const xfrm = `<p:xfrm><a:off x="${emuFromPx(node.frame.x)}" y="${emuFromPx(node.frame.y)}"/><a:ext cx="${Math.max(1, emuFromPx(node.frame.width))}" cy="${Math.max(1, emuFromPx(node.frame.height))}"/></p:xfrm>`;
  return (
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${escAttr(node.name ?? node.id)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `${xfrm}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
    `<a:tbl><a:tblPr firstRow="0" bandRow="0"><a:tableStyleId>{2D5ABB26-0587-4C30-8999-92F81FD0307C}</a:tableStyleId></a:tblPr>` +
    `<a:tblGrid>${grid}</a:tblGrid>${trs}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`
  );
  };
  if (!node.cells.some((cell) => textHasFormula(cell.text))) return build(false);
  return (
    `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">` +
    `<mc:Choice xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main" Requires="a14">${build(false)}</mc:Choice>` +
    `<mc:Fallback>${build(true)}</mc:Fallback></mc:AlternateContent>`
  );
}
