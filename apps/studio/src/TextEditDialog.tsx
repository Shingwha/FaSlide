import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { inlineSpansFromRuns, remapInlineSpans, type InlineMarksSpan, type MarkedRun } from "./rich-text";

export interface TextParagraphStyle {
  role?: string;
  align?: "start" | "center" | "end";
  marks?: string[];
  /** Persisted runs, used only to restore inline marks when opening the dialog. */
  runs?: MarkedRun[];
}

export interface TextEditParagraph extends TextParagraphStyle {
  text: string;
  runs?: Array<{ text: string; marks?: string[] }>;
}

type InlineSpan = InlineMarksSpan;

function buildRuns(text: string, baseMarks: string[], spans: InlineSpan[]): Array<{ text: string; marks?: string[] }> | undefined {
  const clipped = spans.filter((span) => span.start < span.end);
  if (!clipped.length) return undefined;
  const boundaries = new Set<number>([0, text.length]);
  for (const span of clipped) {
    boundaries.add(Math.max(0, Math.min(text.length, span.start)));
    boundaries.add(Math.max(0, Math.min(text.length, span.end)));
  }
  const points = [...boundaries].sort((a, b) => a - b);
  const runs: Array<{ text: string; marks?: string[] }> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i]!;
    const end = points[i + 1]!;
    if (end <= start) continue;
    const marks = new Set(baseMarks);
    for (const span of clipped) if (span.start <= start && span.end >= end) span.marks.forEach((mark) => marks.add(mark));
    const runText = text.slice(start, end);
    if (runText) runs.push({ text: runText, ...(marks.size ? { marks: [...marks] } : {}) });
  }
  return runs.length ? runs : undefined;
}

interface TextEditDialogProps {
  title: string;
  initial: string;
  initialParagraphs: TextParagraphStyle[];
  availableMarks: string[];
  onCancel: () => void;
  onApply: (value: string, paragraphs: TextEditParagraph[]) => void;
}

const ROLES = ["display", "h1", "h2", "h3", "eyebrow", "lead", "body", "small", "caption", "metric", "tableHeader", "tableBody"];

const lineAtCursor = (area: HTMLTextAreaElement | null): number => {
  if (!area) return 0;
  return area.value.slice(0, area.selectionStart ?? 0).split("\n").length - 1;
};

/** Paragraph text + whole-paragraph formatting editor (role, alignment, named theme marks). Commits once as one undoable transaction. */
export function TextEditDialog({ title, initial, initialParagraphs, availableMarks, onCancel, onApply }: TextEditDialogProps) {
  const [value, setValue] = useState(initial);
  const [activeLine, setActiveLine] = useState(0);
  const [overrides, setOverrides] = useState<Record<number, TextParagraphStyle>>({});
  const [inlineSpans, setInlineSpans] = useState<InlineSpan[]>(() => inlineSpansFromRuns(initialParagraphs));
  const [inlineError, setInlineError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lines = value.replace(/\r\n/g, "\n").split("\n");
  const styleFor = (index: number): TextParagraphStyle => {
    if (overrides[index]) return overrides[index]!;
    const base = initialParagraphs[Math.min(index, Math.max(0, initialParagraphs.length - 1))];
    return { ...(base?.role ? { role: base.role } : {}), ...(base?.align ? { align: base.align } : {}), ...(base?.marks?.length ? { marks: [...base.marks] } : {}) };
  };
  const current = styleFor(Math.min(activeLine, lines.length - 1));
  const patchStyle = (index: number, patch: Partial<TextParagraphStyle>) => {
    const next = { ...styleFor(index), ...patch };
    setOverrides((previous) => ({ ...previous, [index]: next }));
  };
  const paragraphs = (): TextEditParagraph[] => lines.map((text, index) => {
    const style = styleFor(index);
    const runs = buildRuns(text, style.marks ?? [], inlineSpans.filter((span) => span.para === index));
    return { text, ...style, ...(runs ? { runs } : {}) };
  });
  const toggleInlineMark = (mark: string) => {
    const area = textareaRef.current;
    if (!area) return;
    const start = area.selectionStart ?? 0;
    const end = area.selectionEnd ?? 0;
    if (start === end) {
      setInlineError("请先在文本框中选择要加标记的连续文字");
      return;
    }
    const valueText = area.value;
    const lineStart = valueText.lastIndexOf("\n", start - 1) + 1;
    const lineBreak = valueText.indexOf("\n", start);
    const lineEnd = lineBreak < 0 ? valueText.length : lineBreak;
    if (end > lineEnd) {
      setInlineError("行内标记仅支持同一段落内的连续文字");
      return;
    }
    const para = valueText.slice(0, start).split("\n").length - 1;
    const relStart = start - lineStart;
    const relEnd = end - lineStart;
    const length = lines[para]?.length ?? 0;
    const chars: Array<Set<string>> = Array.from({ length }, () => new Set<string>());
    for (const span of inlineSpans.filter((item) => item.para === para)) {
      for (let i = Math.max(0, span.start); i < Math.min(length, span.end); i++) for (const item of span.marks) chars[i]!.add(item);
    }
    for (let i = relStart; i < relEnd; i++) {
      const set = chars[i];
      if (!set) continue;
      if (set.has(mark)) set.delete(mark);
      else set.add(mark);
    }
    const rebuilt: InlineSpan[] = [];
    let cursor = 0;
    while (cursor < length) {
      const set = chars[cursor]!;
      let next = cursor + 1;
      while (next < length && set.size === chars[next]!.size && [...set].every((item) => chars[next]!.has(item))) next += 1;
      if (set.size) rebuilt.push({ para, start: cursor, end: next, marks: [...set] });
      cursor = next;
    }
    setInlineSpans([...inlineSpans.filter((item) => item.para !== para), ...rebuilt]);
    setInlineError(null);
  };
  const apply = () => onApply(value, paragraphs());

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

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
  }, [value, overrides, onApply, onCancel, initialParagraphs]);

  const line = Math.min(activeLine, lines.length - 1);
  const marks = current.marks ?? [];
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="text-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="text-edit-title">
        <div className="text-edit-head">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" />EDIT TEXT</div>
            <h2 id="text-edit-title">编辑文字</h2>
            <p>{title}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="关闭文字编辑"><Icon name="x" size={17} /></button>
        </div>
        <label className="text-edit-label">
          <span>文字内容（每个换行对应一个段落；点击段落可设置整段格式）</span>
          <textarea
            ref={textareaRef}
            value={value}
            rows={7}
            spellCheck={false}
            onChange={(event) => {
              const next = event.target.value;
              setInlineSpans((current) => remapInlineSpans(current, value, next));
              setValue(next);
              setInlineError(null);
              setActiveLine(lineAtCursor(event.target));
            }}
            onClick={(event) => setActiveLine(lineAtCursor(event.currentTarget))}
            onKeyUp={(event) => setActiveLine(lineAtCursor(event.currentTarget))}
          />
        </label>
        <div className="text-format-bar">
          <div className="text-format-head"><strong>整段格式</strong><span>第 {line + 1} / {lines.length} 段</span></div>
          <div className="text-format-controls">
            <label>角色
              <select value={current.role ?? ""} onChange={(event) => patchStyle(line, { role: event.target.value || undefined })} aria-label="段落文字角色">
                <option value="">继承</option>
                {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
              </select>
            </label>
            <label>对齐
              <select value={current.align ?? ""} onChange={(event) => patchStyle(line, { align: (event.target.value || undefined) as TextParagraphStyle["align"] })} aria-label="段落对齐">
                <option value="">继承</option><option value="start">左对齐</option><option value="center">居中</option><option value="end">右对齐</option>
              </select>
            </label>
          </div>
          <div className="text-mark-toggles" aria-label="段落标记">
            {availableMarks.map((mark) => {
              const on = marks.includes(mark);
              return (
                <button
                  type="button"
                  key={mark}
                  className={`text-mark-toggle${on ? " active" : ""}`}
                  aria-pressed={on}
                  data-mark={mark}
                  onClick={() => patchStyle(line, { marks: on ? marks.filter((item) => item !== mark) : [...marks, mark] })}
                >{mark}</button>
              );
            })}
          </div>
          <div className="text-inline-bar">
            <div className="text-inline-head"><strong>行内标记（选区）</strong><span>先选中同一段落中的文字，再点标记</span></div>
            <div className="text-mark-toggles" aria-label="行内标记">
              {availableMarks.map((mark) => (
                <button
                  type="button"
                  key={`inline-${mark}`}
                  className="text-mark-toggle inline"
                  data-inline-mark={mark}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => toggleInlineMark(mark)}
                >{mark}</button>
              ))}
            </div>
            {inlineError ? <small className="text-inline-error" role="alert">{inlineError}</small> : null}
          </div>
        </div>
        <div className="text-edit-foot">
          <span className="new-hint">整段应用角色/对齐/主题标记（strong · em · accent · muted · underline 等）；行内公式 <code>\(latex\)</code> 标记保存时保留为原生公式 run；<kbd>Ctrl</kbd> + <kbd>Enter</kbd> 应用，<kbd>Esc</kbd> 取消。</span>
          <div className="new-dialog-actions">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>取消</button>
            <button type="button" className="btn btn-primary" onClick={apply}><Icon name="check" size={15} />应用修改</button>
          </div>
        </div>
      </div>
    </div>
  );
}
