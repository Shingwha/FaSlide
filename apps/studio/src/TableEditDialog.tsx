import { useEffect, useMemo, useState } from "react";
import type { PaintDef, TableCellDef, TableColumnDef, TableNodeDef } from "@faslide/core";
import { Icon } from "./icons";
import { remapParagraphRuns } from "./rich-text";
import { buildDialogRuns, runsForEditing, serializeRunsForEditing } from "./editor";

interface TableEditDialogProps {
  node: TableNodeDef;
  onCancel: () => void;
  onApply: (node: TableNodeDef) => void;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function cellText(cell: TableCellDef | undefined): string {
  if (!cell?.text) return "";
  return cell.text.paragraphs.map((p) => serializeRunsForEditing(p.runs)).join("\n");
}

function emptyCell(): TableCellDef {
  return { text: { paragraphs: [{ runs: [{ text: "" }] }] } };
}

type FillChoice = string;
const TABLE_FILL_ROLES = ["surface.raised", "surface.subtle", "accent.soft", "accent.base"];

function fillChoice(paint: PaintDef | null | undefined): FillChoice {
  if (paint === undefined) return "";
  if (paint === null) return "__none__";
  return paint.kind === "solid" ? paint.color : "__keep__";
}

function applyFillChoice(choice: FillChoice, original: PaintDef | null | undefined): PaintDef | null | undefined {
  if (choice === "__keep__") return original === undefined ? undefined : clone(original);
  if (choice === "") return undefined;
  if (choice === "__none__") return null;
  return { kind: "solid", color: choice };
}

function FillChoiceSelect({ label, ariaLabel, value, onChange }: { label: string; ariaLabel: string; value: FillChoice; onChange: (value: FillChoice) => void }) {
  return (
    <label className="table-style-choice"><span>{label}</span>
      <select aria-label={ariaLabel} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">继承主题</option>
        <option value="__none__">透明 / 无填充</option>
        {value === "__keep__" ? <option value="__keep__" disabled>渐变 / 复杂填充（保持）</option> : null}
        {TABLE_FILL_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
      </select>
    </label>
  );
}

function setCellText(cell: TableCellDef | undefined, text: string): TableCellDef {
  const next: TableCellDef = cell ? clone(cell) : emptyCell();
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const existing = next.text?.paragraphs ?? [];
  const paragraphs = lines.map((line, index) => {
    const base = existing[Math.min(index, existing.length - 1)];
    const displayRuns = base ? runsForEditing(base.runs) : [];
    const oldLine = displayRuns.map((run) => run.text).join("");
    const remapped = remapParagraphRuns(displayRuns, oldLine, line);
    return {
      ...(base?.role ? { role: base.role } : {}),
      ...(base?.align ? { align: base.align } : {}),
      ...(base?.list ? { list: { ...base.list } } : {}),
      ...(base?.spaceBefore !== undefined ? { spaceBefore: base.spaceBefore } : {}),
      ...(base?.spaceAfter !== undefined ? { spaceAfter: base.spaceAfter } : {}),
      runs: buildDialogRuns({ text: line, runs: remapped }, base?.runs),
    };
  });
  next.text = { ...(next.text ?? {}), paragraphs: paragraphs.length ? paragraphs : [{ runs: [{ text: "" }] }] };
  return next;
}

/** Grid editor for native tables. Handles plain grids fully; merged tables allow text edits only. */
export function TableEditDialog({ node, onCancel, onApply }: TableEditDialogProps) {
  const [columns, setColumns] = useState<TableColumnDef[]>(() => clone(node.columns));
  const [rows, setRows] = useState<TableCellDef[][]>(() => clone(node.rows));
  const [headerRows, setHeaderRows] = useState(node.headerRows ?? 1);
  const [rowHeights, setRowHeights] = useState<Array<number | undefined>>(() => Array.from({ length: rows.length }, (_, index) => node.rowHeights?.[index] || undefined));
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);
  const [stripeRows, setStripeRows] = useState(node.stripeRows !== false);
  const [headerFill, setHeaderFill] = useState<FillChoice>(() => fillChoice(node.headerFill));
  const [bodyFill, setBodyFill] = useState<FillChoice>(() => fillChoice(node.bodyFill));
  const [stripeFill, setStripeFill] = useState<FillChoice>(() => fillChoice(node.stripeFill));
  const [borderMode, setBorderMode] = useState<"inherit" | "none" | "custom">(() => (node.border === undefined ? "inherit" : node.border === null ? "none" : "custom"));
  const [borderColor, setBorderColor] = useState<string>(() => node.border?.color ?? "border.subtle");
  const [borderWidth, setBorderWidth] = useState(() => String(node.border?.width ?? 1));
  const [borderDash, setBorderDash] = useState<"solid" | "dash" | "dot">(() => node.border?.dash ?? "solid");

  const merged = useMemo(() => rows.some((row) => row.some((cell) => (cell.colSpan ?? 1) > 1 || (cell.rowSpan ?? 1) > 1)), [rows]);

  const grid = useMemo(() => {
    const colCount = columns.length;
    const cells: Array<Array<{ anchor: TableCellDef; r: number; c: number; rowSpan: number; colSpan: number } | null>> = rows.map(() => Array.from({ length: colCount }, () => null));
    const covered: boolean[][] = rows.map(() => Array.from({ length: colCount }, () => false));
    rows.forEach((row, r) => {
      let c = 0;
      for (const cell of row) {
        while (c < colCount && covered[r]![c]) c += 1;
        if (c >= colCount) break;
        const rowSpan = Math.max(1, Math.trunc(cell.rowSpan ?? 1));
        const colSpan = Math.max(1, Math.trunc(cell.colSpan ?? 1));
        cells[r]![c] = { anchor: cell, r, c, rowSpan, colSpan };
        for (let rr = r; rr < Math.min(rows.length, r + rowSpan); rr++) {
          for (let cc = c; cc < Math.min(colCount, c + colSpan); cc++) {
            if (rr !== r || cc !== c) covered[rr]![cc] = true;
          }
        }
        c += colSpan;
      }
    });
    return { cells, covered };
  }, [rows, columns.length]);

  const updateCell = (r: number, c: number, text: string) => {
    setRows((current) => {
      const next = clone(current);
      const row = next[r];
      if (!row) return current;
      let col = 0;
      for (let i = 0; i < row.length; i++) {
        while (col < columns.length && grid.covered[r]![col]) col += 1;
        if (col === c) {
          row[i] = setCellText(row[i], text);
          return next;
        }
        col += Math.max(1, row[i]!.colSpan ?? 1);
      }
      return current;
    });
  };

  const addRow = () => {
    if (merged) return;
    setRows((current) => [...current, Array.from({ length: columns.length }, () => emptyCell())]);
    setRowHeights((current) => [...current, undefined]);
  };
  const removeRow = () => {
    if (merged || rows.length <= 1) return;
    setRows((current) => current.slice(0, -1));
    setRowHeights((current) => current.slice(0, -1));
    setHeaderRows((n) => Math.min(n, Math.max(0, rows.length - 2)));
  };
  const addColumn = () => {
    if (merged) return;
    setColumns((current) => {
      // Keep fixed-width tables within their frame after adding a column.
      if (current.length > 0 && current.every((column) => column.width !== undefined)) {
        const frameWidth = node.frame?.width ?? current.reduce((sum, column) => sum + (column.width ?? 0), 0);
        const count = current.length + 1;
        const each = Math.floor(frameWidth / count);
        return [...current, {}].map((column, index) => ({ ...column, width: index === count - 1 ? frameWidth - each * (count - 1) : each }));
      }
      return [...current, {}];
    });
    setRows((current) => current.map((row) => [...row, emptyCell()]));
  };
  const removeColumn = () => {
    if (merged || columns.length <= 1) return;
    setColumns((current) => current.slice(0, -1));
    setRows((current) => current.map((row) => row.slice(0, -1)));
  };
  /** Equalize every column to fill the table frame (auto layout tables without widths are left untouched). */
  const equalizeColumns = () => {
    if (merged || !columns.length) return;
    const frameWidth = node.frame?.width ?? columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
    if (!(frameWidth > 0) || columns.every((column) => column.width === undefined)) return;
    setColumns((current) => {
      const count = current.length;
      const each = Math.floor((frameWidth / count) * 100) / 100;
      return current.map((column, index) => ({ ...column, width: index === count - 1 ? Math.round((frameWidth - each * (count - 1)) * 100) / 100 : each }));
    });
  };
  const selectedSlot = selectedCell ? grid.cells[selectedCell.r]?.[selectedCell.c] ?? null : null;
  const rightSlot = selectedSlot && selectedSlot.c + selectedSlot.colSpan < columns.length ? grid.cells[selectedSlot.r]?.[selectedSlot.c + selectedSlot.colSpan] ?? null : null;
  const belowSlot = selectedSlot ? grid.cells[selectedSlot.r + selectedSlot.rowSpan]?.[selectedSlot.c] ?? null : null;
  const canMergeRight = !!(selectedSlot && rightSlot && rightSlot.rowSpan === selectedSlot.rowSpan);
  const canMergeDown = !!(selectedSlot && belowSlot && selectedSlot.colSpan === 1 && belowSlot.colSpan === 1);
  const canSplit = !!(selectedSlot && (selectedSlot.colSpan > 1 || selectedSlot.rowSpan > 1));
  const combineText = (a: TableCellDef, b: TableCellDef): string => [cellText(a), cellText(b)].filter((text) => text.length > 0).join("\n");
  const mergeRight = () => {
    if (!selectedSlot || !rightSlot || !canMergeRight) return;
    const sourceRow = rows[selectedSlot.r];
    if (!sourceRow) return;
    const aIndex = sourceRow.findIndex((cell) => cell === selectedSlot.anchor);
    const bIndex = sourceRow.findIndex((cell) => cell === rightSlot.anchor);
    if (aIndex < 0 || bIndex < 0) return;
    const next = clone(rows);
    const row = next[selectedSlot.r];
    if (!row) return;
    const merged = clone(selectedSlot.anchor);
    merged.colSpan = selectedSlot.colSpan + rightSlot.colSpan;
    const text = combineText(selectedSlot.anchor, rightSlot.anchor);
    row[aIndex] = text ? setCellText(merged, text) : merged;
    row.splice(bIndex, 1);
    setRows(next);
  };
  const mergeDown = () => {
    if (!selectedSlot || !belowSlot || !canMergeDown) return;
    const sourceRow = rows[selectedSlot.r];
    const sourceBelow = rows[selectedSlot.r + selectedSlot.rowSpan];
    if (!sourceRow || !sourceBelow) return;
    const aIndex = sourceRow.findIndex((cell) => cell === selectedSlot.anchor);
    const bIndex = sourceBelow.findIndex((cell) => cell === belowSlot.anchor);
    if (aIndex < 0 || bIndex < 0) return;
    const next = clone(rows);
    const row = next[selectedSlot.r];
    const belowRow = next[selectedSlot.r + selectedSlot.rowSpan];
    if (!row || !belowRow) return;
    const merged = clone(selectedSlot.anchor);
    merged.rowSpan = selectedSlot.rowSpan + belowSlot.rowSpan;
    const text = combineText(selectedSlot.anchor, belowSlot.anchor);
    row[aIndex] = text ? setCellText(merged, text) : merged;
    belowRow.splice(bIndex, 1);
    setRows(next);
  };
  const splitSelected = () => {
    if (!selectedSlot || !canSplit) return;
    const { r, c, rowSpan, colSpan, anchor } = selectedSlot;
    const next = clone(rows);
    const updated = clone(anchor);
    delete updated.rowSpan;
    delete updated.colSpan;
    const result = next.map((row, rr) => {
      if (rr < r || rr >= r + rowSpan) return row;
      const built: TableCellDef[] = [];
      for (let cc = 0; cc < columns.length; cc++) {
        const slot = grid.cells[rr]?.[cc];
        if (rr === r && cc === c) {
          built.push(updated);
        } else if (rr >= r && rr < r + rowSpan && cc >= c && cc < c + colSpan && !slot) {
          built.push(emptyCell());
        } else if (slot) {
          built.push(slot.anchor);
        }
      }
      return built;
    });
    setRows(result);
  };
  const fixedWidths = columns.length > 0 && columns.every((column) => column.width !== undefined);
  const resizeColumn = (index: number, rawValue: number) => {
    if (!fixedWidths || !Number.isFinite(rawValue)) return;
    const frameWidth = node.frame?.width ?? columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
    const count = columns.length;
    const minWidth = 32;
    if (!(frameWidth >= minWidth * count)) return;
    const target = Math.max(minWidth, Math.min(rawValue, frameWidth - minWidth * (count - 1)));
    const remaining = frameWidth - target;
    const others = count - 1;
    setColumns((current) => {
      const next = current.map((column) => ({ ...column }));
      let left = remaining;
      let seen = 0;
      for (let i = 0; i < count; i++) {
        const column = next[i]!;
        if (i === index) {
          column.width = Math.round(target * 100) / 100;
        } else {
          seen += 1;
          const width = seen === others ? left : Math.floor((remaining / others) * 100) / 100;
          column.width = Math.round(width * 100) / 100;
          left -= width;
        }
      }
      return next;
    });
  };
  const selectedFill = selectedSlot && selectedSlot.anchor.fill && selectedSlot.anchor.fill.kind === "solid" ? selectedSlot.anchor.fill.color : "";
  const setSelectedFill = (color: string) => {
    if (!selectedSlot) return;
    const { r, c } = selectedSlot;
    setRows((current) => {
      const anchorIndex = rows[r]?.findIndex((cell) => cell === selectedSlot.anchor) ?? -1;
      if (anchorIndex < 0) return current;
      const next = clone(current);
      const cell = next[r]?.[anchorIndex];
      if (!cell) return current;
      if (!color) delete cell.fill;
      else cell.fill = { kind: "solid", color: color as never };
      return next;
    });
    setSelectedCell({ r, c });
  };
  const selectedAlign = selectedSlot?.anchor.align ?? "";
  const setSelectedAlign = (value: string) => {
    if (!selectedSlot) return;
    const { r, c } = selectedSlot;
    const anchorIndex = rows[r]?.findIndex((cell) => cell === selectedSlot.anchor) ?? -1;
    if (anchorIndex < 0) return;
    setRows((current) => {
      const next = clone(current);
      const cell = next[r]?.[anchorIndex];
      if (!cell) return current;
      if (!value) delete cell.align;
      else cell.align = value as TableCellDef["align"];
      return next;
    });
    setSelectedCell({ r, c });
  };

  const apply = () => {
    const next: TableNodeDef = {
      ...clone(node),
      columns: clone(columns),
      rows: clone(rows),
      headerRows: Math.max(0, Math.min(Math.trunc(headerRows) || 0, Math.max(0, rows.length - 1))),
    };
    delete next.headerFill;
    delete next.bodyFill;
    delete next.stripeFill;
    delete next.stripeRows;
    const nextHeaderFill = applyFillChoice(headerFill, node.headerFill);
    const nextBodyFill = applyFillChoice(bodyFill, node.bodyFill);
    const nextStripeFill = applyFillChoice(stripeFill, node.stripeFill);
    if (nextHeaderFill !== undefined) next.headerFill = nextHeaderFill;
    if (nextBodyFill !== undefined) next.bodyFill = nextBodyFill;
    if (nextStripeFill !== undefined) next.stripeFill = nextStripeFill;
    if (!stripeRows) next.stripeRows = false;
    if (borderMode === "inherit") delete next.border;
    else if (borderMode === "none") next.border = null;
    else {
      const width = Math.max(0.5, Math.min(12, Number(borderWidth) || 1));
      next.border = { color: borderColor as never, width: Math.round(width * 100) / 100, dash: borderDash };
    }
    const normalized = rowHeights.slice(0, rows.length).map((value) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.min(600, Math.max(24, Math.round(value))) : 0));
    if (normalized.some((value) => value > 0)) next.rowHeights = normalized;
    else delete next.rowHeights;
    onApply(next);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      } else if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        apply();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="table-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="table-edit-title">
        <div className="text-edit-head">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" />EDIT TABLE</div>
            <h2 id="table-edit-title">编辑表格</h2>
            <p>{node.name ?? node.id}{merged ? " · 含合并单元格：可继续改字或拆分合并；增删行列暂锁定" : " · 原生表格网格，可直接修改单元格、合并/拆分与行列"}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="关闭表格编辑"><Icon name="x" size={17} /></button>
        </div>
        <div className="table-edit-toolbar">
          <button type="button" className="btn btn-secondary btn-sm" onClick={addRow} disabled={merged}><Icon name="plus" size={13} />添加行</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={removeRow} disabled={merged || rows.length <= 1}>删除末行</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addColumn} disabled={merged}><Icon name="plus" size={13} />添加列</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={removeColumn} disabled={merged || columns.length <= 1}>删除末列</button>
          <button type="button" className="btn btn-secondary btn-sm table-equalize-btn" onClick={equalizeColumns} disabled={merged || columns.every((column) => column.width === undefined)} title="按表格 frame 宽度等分所有列">等分列宽</button>
          <span className="table-edit-toolbar-sep" />
          <button type="button" className="btn btn-secondary btn-sm table-merge-right-btn" onClick={mergeRight} disabled={!canMergeRight} title="先点击一个单元格，再与右侧相邻单元格合并">向右合并</button>
          <button type="button" className="btn btn-secondary btn-sm table-merge-down-btn" onClick={mergeDown} disabled={!canMergeDown} title="先点击一个单元格，再与下方相邻单元格合并">向下合并</button>
          <button type="button" className="btn btn-secondary btn-sm table-split-btn" onClick={splitSelected} disabled={!canSplit} title="将当前合并单元格拆分为 1×1 单元格">拆分合并</button>
          <span className="table-edit-toolbar-sep" />
          <label className="table-header-rows">表头行数
            <input type="number" min={0} max={Math.max(0, rows.length - 1)} value={headerRows} onChange={(event) => setHeaderRows(Number(event.target.value))} />
          </label>
          <span className="table-edit-dim">{rows.length} 行 × {columns.length} 列</span>
        </div>
        <div className="table-edit-fillbar table-style-bar" aria-label="表格样式">
          <span className="table-edit-fill-label">表格样式</span>
          <label className="table-style-choice"><span>默认边框</span>
            <select aria-label="表格默认边框" value={borderMode} onChange={(event) => setBorderMode(event.target.value as "inherit" | "none" | "custom")}>
              <option value="inherit">继承主题</option>
              <option value="none">无边框</option>
              <option value="custom">自定义</option>
            </select>
          </label>
          {borderMode === "custom" ? (
            <>
              <label className="table-style-choice"><span>颜色</span>
                <select aria-label="表格边框颜色" value={borderColor} onChange={(event) => setBorderColor(event.target.value)}>
                  {Array.from(new Set(["border.subtle", "border.strong", "accent.base", "ink.primary", "ink.muted", "ink.inverse", borderColor])).map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
              <label className="table-style-choice"><span>线宽</span>
                <input type="number" aria-label="表格边框宽度" min={0.5} max={12} step={0.5} value={borderWidth} onChange={(event) => setBorderWidth(event.target.value)} />
              </label>
              <label className="table-style-choice"><span>线型</span>
                <select aria-label="表格边框线型" value={borderDash} onChange={(event) => setBorderDash(event.target.value as "solid" | "dash" | "dot")}>
                  <option value="solid">实线 solid</option><option value="dash">虚线 dash</option><option value="dot">点线 dot</option>
                </select>
              </label>
            </>
          ) : null}
          <label className="table-style-check"><input type="checkbox" aria-label="表格斑马纹" checked={stripeRows} onChange={(event) => setStripeRows(event.target.checked)} />启用斑马纹条纹</label>
          <FillChoiceSelect label="表头填充" ariaLabel="表格表头填充" value={headerFill} onChange={setHeaderFill} />
          <FillChoiceSelect label="表体填充" ariaLabel="表格表体填充" value={bodyFill} onChange={setBodyFill} />
          <FillChoiceSelect label="条纹填充" ariaLabel="表格斑马纹填充" value={stripeFill} onChange={setStripeFill} />
        </div>
        <div className="table-edit-scroll">
          <table className="table-edit-grid">
            <thead>
              <tr>
                <th className="table-edit-corner" />
                {columns.map((column, c) => (
                  <th key={c}>列 {c + 1}
                    <small>{fixedWidths && column.width !== undefined ? (
                      <span className="table-col-width-wrap">
                        <input
                          key={`${c}-${Math.round(column.width * 100) / 100}`}
                          className="table-col-width"
                          type="number"
                          min={32}
                          max={Math.max(32, Math.round((node.frame?.width ?? columns.reduce((sum, col) => sum + (col.width ?? 0), 0)) - 32 * (columns.length - 1)))}
                          step={1}
                          defaultValue={Math.round(column.width * 100) / 100}
                          aria-label={`列 ${c + 1} 宽度（px）`}
                          onBlur={(event) => { const value = Number(event.target.value); if (Number.isFinite(value) && Math.abs(value - (column.width ?? 0)) > 0.01) resizeColumn(c, value); else event.target.value = String(Math.round(column.width ?? 0)); }}
                          onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }}
                        /><em>px</em>
                      </span>
                    ) : "自适应"}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((_, r) => (
                <tr key={r}>
                  <th className="table-edit-rowlabel">行 {r + 1}{r < headerRows ? <small>表头</small> : null}
                    <input
                      className="table-row-height"
                      type="number"
                      min={24}
                      max={600}
                      step={2}
                      placeholder="自动"
                      aria-label={`行 ${r + 1} 最小高度（px）`}
                      title="该行最小高度（px）；内容更多时可自动增高；留空为自动"
                      value={rowHeights[r] ?? ""}
                      onChange={(event) => {
                        const raw = event.target.value;
                        const value = raw === "" ? undefined : Number(raw);
                        setRowHeights((current) => { const copy = [...current]; copy[r] = value !== undefined && Number.isFinite(value) ? value : undefined; return copy; });
                      }}
                      onBlur={(event) => {
                        const raw = event.target.value;
                        const value = raw === "" ? undefined : Math.min(600, Math.max(24, Math.round(Number(raw))));
                        setRowHeights((current) => { const copy = [...current]; copy[r] = value !== undefined && Number.isFinite(value) ? value : undefined; return copy; });
                      }}
                    />
                  </th>
                  {columns.map((_, c) => {
                    const slot = grid.cells[r]?.[c];
                    if (!slot) return null;
                    return (
                      <td key={c} rowSpan={slot.rowSpan} colSpan={slot.colSpan} className={`${r < headerRows ? "is-header " : ""}${selectedCell?.r === r && selectedCell?.c === c ? "is-selected" : ""}`}>
                        <textarea
                          aria-label={`第 ${r + 1} 行第 ${c + 1} 列`}
                          value={cellText(slot.anchor)}
                          onChange={(event) => updateCell(r, c, event.target.value)}
                          onFocus={() => setSelectedCell({ r, c })}
                          rows={1}
                          spellCheck={false}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-edit-fillbar">
          <span className="table-edit-fill-label">单元格填充{selectedSlot ? ` · 第 ${selectedSlot.r + 1} 行第 ${selectedSlot.c + 1} 列${selectedSlot.colSpan > 1 || selectedSlot.rowSpan > 1 ? "（合并）" : ""}` : "（先点击一个单元格）"}</span>
          <select value={selectedFill || ""} onChange={(event) => setSelectedFill(event.target.value)} disabled={!selectedSlot} aria-label="选中单元格填充色">
            <option value="">继承表格默认</option>
            <option value="surface.raised">surface.raised · 表面</option>
            <option value="surface.subtle">surface.subtle · 柔和表面</option>
            <option value="accent.soft">accent.soft · 强调柔和</option>
          </select>
          <select value={selectedAlign} onChange={(event) => setSelectedAlign(event.target.value)} disabled={!selectedSlot} aria-label="选中单元格对齐">
            <option value="">默认对齐</option>
            <option value="start">左对齐</option>
            <option value="center">居中</option>
            <option value="end">右对齐</option>
          </select>
          {selectedSlot ? <button type="button" className="table-edit-fill-clear" onClick={() => setSelectedFill("")} disabled={!selectedFill}>清除填充</button> : null}
        </div>
        <div className="text-edit-foot">
          <span className="new-hint">{merged ? "合并单元格可改文字或点击「拆分合并」；含合并时增删行列暂锁定。" : "点击单元格后可向右/向下合并或拆分；也支持单元格内多行。提交后重新排版并导出为原生 a:tbl。"} <kbd>Ctrl</kbd> + <kbd>Enter</kbd> 应用，<kbd>Esc</kbd> 取消。</span>
          <div className="new-dialog-actions">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>取消</button>
            <button type="button" className="btn btn-primary" onClick={apply}><Icon name="check" size={15} />应用表格修改</button>
          </div>
        </div>
      </div>
    </div>
  );
}
