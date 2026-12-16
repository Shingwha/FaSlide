import { describe, expect, it } from "vitest";
import { commonRunMarks, inlineSpansFromRuns, remapInlineSpans, remapParagraphRuns } from "../../apps/studio/src/rich-text";

describe("rich text round trip", () => {
  it("restores persisted inline runs instead of flattening them to the first run", () => {
    const paragraphs = [{ runs: [{ text: "plain " }, { text: "important", marks: ["strong", "accent"] }] }];
    const shared = commonRunMarks(paragraphs[0]!.runs);
    expect(shared).toEqual([]);
    const spans = inlineSpansFromRuns(paragraphs.map((paragraph) => ({ ...paragraph, marks: shared })));
    expect(spans).toEqual([{ para: 0, start: 6, end: 15, marks: ["strong", "accent"] }]);
  });

  it("keeps marks when typing, splitting lines and deleting characters inside a styled run", () => {
    const original: Array<{ text: string; marks?: string[] }> = [{ text: "plain " }, { text: "important", marks: ["strong", "accent"] }];
    const base = inlineSpansFromRuns([{ runs: original }]);
    const typed = remapInlineSpans(base, "plain important", "plain impXortant");
    const split = remapInlineSpans(typed, "plain impXortant", "plain impX\nortant");
    const deleted = remapInlineSpans(split, "plain impX\nortant", "plain imp\nortant");
    expect(deleted).toEqual([
      { para: 0, start: 6, end: 9, marks: ["strong", "accent"] },
      { para: 1, start: 0, end: 6, marks: ["strong", "accent"] },
    ]);
    expect(remapParagraphRuns(original, "plain important", "plain impXortant")).toEqual([
      { text: "plain " },
      { text: "impXortant", marks: ["strong", "accent"] },
    ]);
  });

  it("keeps whole-paragraph marks while leaving unstyled runs untouched", () => {
    expect(commonRunMarks([{ text: "a", marks: ["accent"] }, { text: "b", marks: ["accent", "strong"] }])).toEqual(["accent"]);
    const spans = inlineSpansFromRuns([{ marks: ["accent"], runs: [{ text: "a", marks: ["accent"] }, { text: "b", marks: ["accent", "strong"] }] }]);
    expect(spans).toEqual([{ para: 0, start: 1, end: 2, marks: ["strong"] }]);
    expect(remapParagraphRuns([{ text: "plain " }, { text: "important", marks: ["strong", "accent"] }], "plain important", "something else")).toEqual([{ text: "something else" }]);
    expect(remapParagraphRuns([{ text: "业务" }], "业务", "业务线")).toEqual([{ text: "业务线" }]);
  });
});
