/** Pure rich-text helpers shared by the text dialog, table editor and unit tests. */

export interface MarkedRun {
  text: string;
  marks?: string[];
}

export interface InlineMarksSpan {
  para: number;
  start: number;
  end: number;
  marks: string[];
}

export interface RichParagraph {
  runs?: MarkedRun[];
  marks?: string[];
}

/** Marks common to every non-empty run; these are safe to show as whole-paragraph marks. */
export function commonRunMarks(runs: readonly MarkedRun[] | undefined): string[] {
  const nonEmpty = (runs ?? []).filter((run) => run.text.length > 0);
  if (!nonEmpty.length) return [];
  let common = [...new Set(nonEmpty[0]!.marks ?? [])];
  for (const run of nonEmpty.slice(1)) {
    const marks = new Set(run.marks ?? []);
    common = common.filter((mark) => marks.has(mark));
  }
  return common;
}

/** Convert persisted runs into dialog-local spans, excluding marks already supplied as paragraph marks. */
export function inlineSpansFromRuns(paragraphs: readonly RichParagraph[]): InlineMarksSpan[] {
  const spans: InlineMarksSpan[] = [];
  paragraphs.forEach((paragraph, para) => {
    const base = new Set(paragraph.marks ?? []);
    let offset = 0;
    for (const run of paragraph.runs ?? []) {
      const marks = [...new Set(run.marks ?? [])].filter((mark) => !base.has(mark));
      if (marks.length && run.text.length) spans.push({ para, start: offset, end: offset + run.text.length, marks });
      offset += run.text.length;
    }
  });
  return spans;
}

function marksPerChar(text: string, spans: readonly InlineMarksSpan[]): Array<Set<string>> {
  const chars = Array.from({ length: text.length }, () => new Set<string>());
  let lineStart = 0;
  let para = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === "\n") {
      for (const span of spans) {
        if (span.para !== para) continue;
        const from = lineStart + Math.max(0, Math.min(span.start, i - lineStart));
        const to = lineStart + Math.max(0, Math.min(span.end, i - lineStart));
        for (let c = from; c < to; c++) for (const mark of span.marks) chars[c]!.add(mark);
      }
      lineStart = i + 1;
      para += 1;
    }
  }
  return chars;
}

function sameMarks(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((mark) => b.has(mark));
}

function remapCharMarks(oldText: string, newText: string, oldMarks: ReadonlyArray<ReadonlySet<string>>): Array<Set<string>> {
  let prefix = 0;
  const maxPrefix = Math.min(oldText.length, newText.length);
  while (prefix < maxPrefix && oldText[prefix] === newText[prefix]) prefix += 1;
  let suffix = 0;
  const maxSuffix = Math.min(oldText.length - prefix, newText.length - prefix);
  while (suffix < maxSuffix && oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]) suffix += 1;
  const removed = oldText.length - prefix - suffix;
  const inserted = newText.length - prefix - suffix;
  const inherited = prefix > 0 ? oldMarks[prefix - 1]! : oldMarks[removed > 0 ? prefix : 0] ?? new Set<string>();
  const next: Array<Set<string>> = [];
  for (let i = 0; i < newText.length; i++) {
    if (i < prefix) next.push(new Set(oldMarks[i]));
    else if (i < prefix + inserted) next.push(new Set(inherited));
    else next.push(new Set(oldMarks[i - inserted + removed] ?? []));
  }
  return next;
}

/**
 * Carry persisted/selected marks through a normal text edit (typing, pasting, deleting,
 * splitting/joining lines). Inserted characters inherit the marks of the preceding character
 * (or the following one at position 0); wholesale replacement naturally yields plain text.
 */
export function remapInlineSpans(spans: readonly InlineMarksSpan[], oldText: string, newText: string): InlineMarksSpan[] {
  if (oldText === newText) return spans.map((span) => ({ ...span, marks: [...span.marks] }));
  if (!spans.length) return [];
  const next = remapCharMarks(oldText, newText, marksPerChar(oldText, spans));
  const result: InlineMarksSpan[] = [];
  let lineStart = 0;
  let para = 0;
  const flushLine = (end: number) => {
    let cursor = lineStart;
    while (cursor < end) {
      const set = next[cursor]!;
      let to = cursor + 1;
      while (to < end && sameMarks(set, next[to]!)) to += 1;
      if (set.size) result.push({ para, start: cursor - lineStart, end: to - lineStart, marks: [...set] });
      cursor = to;
    }
    lineStart = end + 1;
    para += 1;
  };
  for (let i = 0; i < newText.length; i++) if (newText[i] === "\n") flushLine(i);
  flushLine(newText.length);
  return result;
}

/** Rebuild the character mark map of one paragraph as native runs (used by the table editor). */
export function remapParagraphRuns(runs: readonly MarkedRun[] | undefined, oldText: string, newText: string): MarkedRun[] {
  const spans: InlineMarksSpan[] = [];
  let offset = 0;
  for (const run of runs ?? []) {
    if (run.marks?.length && run.text.length) spans.push({ para: 0, start: offset, end: offset + run.text.length, marks: [...run.marks] });
    offset += run.text.length;
  }
  if (oldText === newText) return runs?.map((run) => ({ text: run.text, ...(run.marks?.length ? { marks: [...run.marks] } : {}) })) ?? [{ text: newText }];
  if (!spans.length) return newText.length ? [{ text: newText }] : [{ text: "" }];
  const next = remapCharMarks(oldText, newText, marksPerChar(oldText, spans));
  const built: MarkedRun[] = [];
  let cursor = 0;
  while (cursor < newText.length) {
    const set = next[cursor]!;
    let to = cursor + 1;
    while (to < newText.length && sameMarks(set, next[to]!)) to += 1;
    built.push({ text: newText.slice(cursor, to), ...(set.size ? { marks: [...set] } : {}) });
    cursor = to;
  }
  return built.length ? built : [{ text: "" }];
}
