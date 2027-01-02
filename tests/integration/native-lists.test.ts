import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { compileOk, createTestFonts } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  id: "native-lists-test",
  colors: {
    background: "#FFFFFF", surface: "#FFFFFF", text: "#111827", muted: "#52606D",
    primary: "#1F3A93", onPrimary: "#FFFFFF", border: "#D7DDE8",
  },
});

describe("native list and logical paragraph contract", () => {
  it("keeps logical content in Scene and exports native bullets, numbering, and run restarts in one paragraph per item", async () => {
    const firstText = "First long item that should wrap across multiple native visual lines while keeping one logical native paragraph for numbering and continuation";
    const result = await compileOk(theme, [
      SDK.text({ id: "list", frame: [50, 50, 600, 620], textStyle: { fontSize: 20, lineHeight: 1.5 }, text: [
        SDK.paragraph({ parts: [firstText], list: { type: "number" } }),
        SDK.paragraph({ parts: ["Second"], list: { type: "number" } }),
        SDK.paragraph({ parts: ["Sub bullet"], list: { type: "bullet", level: 1 } }),
        SDK.paragraph({ parts: ["Restart at three"], list: { type: "number", start: 3 } }),
        SDK.paragraph({ parts: ["Continue at four"], list: { type: "number" } }),
        SDK.paragraph({ parts: ["Restart at one"], list: { type: "number", start: 1 } }),
        SDK.paragraph({ parts: ["Plain paragraph"] }),
        SDK.paragraph({ parts: ["New run"], list: { type: "number" } }),
        SDK.paragraph({ parts: ["Deep bullet"], list: { type: "bullet", level: 2 } }),
      ] }),
      SDK.text({ id: "formula-only", frame: [700, 50, 320, 100], text: [SDK.paragraph({ parts: [SDK.inlineMath("a^2+b^2=c^2")] })] }),
      SDK.text({ id: "formula-inline", frame: [700, 180, 320, 100], text: [SDK.paragraph({ parts: ["E = ", SDK.inlineMath("mc^2"), " ok"] })] }),
    ], { fonts });
    const nodes = result.scene.pages[0]!.nodes as any[];
    const listNode = nodes.find((node) => node.id === "list");
    const paragraphs = listNode.text.paragraphs as any[];
    const texts = paragraphs.map((paragraph) => paragraph.logicalRuns.map((span: any) => span.text).join(""));
    expect(texts).toEqual([
      firstText, "Second", "Sub bullet", "Restart at three", "Continue at four", "Restart at one", "Plain paragraph", "New run", "Deep bullet",
    ]);
    const first = paragraphs[0];
    expect(first.lines.length).toBeGreaterThan(1);
    expect(first.lines.flatMap((line: any) => line.spans.map((span: any) => span.text)).join("")).not.toBe(firstText);
    expect(first.logicalRuns.map((span: any) => span.text).join("")).toBe(firstText);
    expect(JSON.stringify(result.scene)).not.toContain("• ");
    expect(JSON.stringify(result.scene)).not.toContain("1. First");

    expect(paragraphs[0].list).toEqual({ kind: "number", level: 0, start: 1, hanging: 30, indent: 30, startsRun: true });
    expect(paragraphs[1].list).toEqual({ kind: "number", level: 0, start: 1, hanging: 30, indent: 30 });
    expect(paragraphs[2].list).toEqual({ kind: "bullet", level: 1, start: 1, hanging: 30, indent: 60 });
    expect(paragraphs[3].list).toEqual({ kind: "number", level: 0, start: 3, hanging: 30, indent: 30, startsRun: true, startAt: 3 });
    expect(paragraphs[4].list).toEqual({ kind: "number", level: 0, start: 3, hanging: 30, indent: 30, startAt: 3 });
    expect(paragraphs[5].list).toEqual({ kind: "number", level: 0, start: 1, hanging: 30, indent: 30, startsRun: true });
    expect(paragraphs[6].list).toBeUndefined();
    expect(paragraphs[7].list).toEqual({ kind: "number", level: 0, start: 1, hanging: 30, indent: 30, startsRun: true });
    expect(paragraphs[8].list).toEqual({ kind: "bullet", level: 2, start: 1, hanging: 30, indent: 90 });

    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    const nativeParagraphs = [...xml.matchAll(/<a:p>(.*?)<\/a:p>/gs)].map((match) => match[1]!);
    const item = (text: string) => {
      const found = nativeParagraphs.filter((paragraph) => paragraph.includes(text));
      expect(found, `one native paragraph for ${text}`).toHaveLength(1);
      return found[0]!;
    };
    const firstP = item("First long item");
    expect(firstP).toContain('<a:buAutoNum type="arabicPeriod"/>');
    expect(firstP).toContain('marL="285750" indent="-285750" lvl="0" algn="l"');
    expect(firstP).not.toContain("<a:br/>");
    expect(firstP).toContain("continuation</a:t>");
    expect(item("Second")).toContain('<a:buAutoNum type="arabicPeriod"/>');
    const sub = item("Sub bullet");
    expect(sub).toContain('<a:buFont typeface="Tiny Sans"/><a:buChar char="◦"/>');
    expect(sub).toContain('marL="571500" indent="-285750" lvl="1"');
    expect(item("Deep bullet")).toContain('<a:buChar char="▪"/>');
    expect(item("Restart at three")).toContain('<a:buAutoNum type="arabicPeriod" startAt="3"/>');
    expect(item("Continue at four")).toContain('<a:buAutoNum type="arabicPeriod" startAt="3"/>');
    expect(item("Restart at one")).toContain('<a:buAutoNum type="arabicPeriod"/>');
    expect(item("Restart at one")).not.toContain("startAt");
    const plain = item("Plain paragraph");
    expect(plain).toContain("<a:buNone/>");
    expect(plain).toContain('marL="0" indent="0"');
    expect(item("New run")).toContain('<a:buAutoNum type="arabicPeriod"/>');
    expect(item("New run")).not.toContain("startAt");
    expect(xml).toContain("<m:oMathPara");
    expect(xml).toContain("<m:oMath>");
    expect(xml).toContain("E = ");
  });

  it("isolates adjacent restarted runs that reuse a native start value while keeping authored geometry", async () => {
    const result = await compileOk(theme, [SDK.text({
      id: "restarts", frame: [50, 50, 760, 560], textStyle: { fontSize: 20, lineHeight: 1.5 },
      text: [
        SDK.paragraph({ parts: ["First run one"], list: { type: "number" } }),
        SDK.paragraph({ parts: ["First run two"], list: { type: "number" } }),
        SDK.paragraph({ parts: ["Restart at one"], list: { type: "number", start: 1 } }),
        SDK.paragraph({ parts: ["Restart continues two"], list: { type: "number" } }),
        SDK.paragraph({ parts: ["Restart at two"], list: { type: "number", start: 2 } }),
        SDK.paragraph({ parts: ["Restart at two again"], list: { type: "number", start: 2 } }),
        SDK.paragraph({ parts: ["Second two-run continues"], list: { type: "number" } }),
      ],
    })], { fonts });
    const paragraphs = ((result.scene.pages[0]!.nodes[0] as any).text.paragraphs as any[]);
    expect(paragraphs.map((item) => item.list)).toEqual([
      { kind: "number", level: 0, start: 1, hanging: 30, indent: 30, startsRun: true },
      { kind: "number", level: 0, start: 1, hanging: 30, indent: 30 },
      { kind: "number", level: 0, start: 1, nativeLevel: 8, hanging: 30, indent: 30, startsRun: true },
      { kind: "number", level: 0, start: 1, nativeLevel: 8, hanging: 30, indent: 30 },
      { kind: "number", level: 0, start: 2, hanging: 30, indent: 30, startsRun: true, startAt: 2 },
      { kind: "number", level: 0, start: 2, nativeLevel: 8, hanging: 30, indent: 30, startsRun: true, startAt: 2 },
      { kind: "number", level: 0, start: 2, nativeLevel: 8, hanging: 30, indent: 30, startAt: 2 },
    ]);
    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    const paragraphsXml = [...xml.matchAll(/<a:p>(.*?)<\/a:p>/gs)].map((match) => match[1]!);
    const item = (text: string) => paragraphsXml.find((paragraph) => paragraph.includes(text))!;
    expect(item("First run one")).toContain('marL="285750" indent="-285750" lvl="0" algn="l"');
    expect(item("First run two")).toContain('<a:buAutoNum type="arabicPeriod"/>');
    expect(item("Restart at one")).toContain('marL="285750" indent="-285750" lvl="8" algn="l"');
    expect(item("Restart at one")).toContain('<a:buAutoNum type="arabicPeriod"/>');
    expect(item("Restart continues two")).toContain('lvl="8"');
    expect(item("Restart at two")).toContain('lvl="0" algn="l"><');
    expect(item("Restart at two")).toContain('<a:buAutoNum type="arabicPeriod" startAt="2"/>');
    expect(item("Restart at two again")).toContain('lvl="8"');
    expect(item("Restart at two again")).toContain('<a:buAutoNum type="arabicPeriod" startAt="2"/>');
    expect(item("Second two-run continues")).toContain('lvl="8"');
    expect(item("Second two-run continues")).toContain('<a:buAutoNum type="arabicPeriod" startAt="2"/>');
  });

  it("diagnoses invalid list metadata and unknown list options", async () => {
    const cases: Array<[string, unknown, string, number?]> = [
      ["kind", { type: "star" }, "LIST_INVALID_KIND"],
      ["non-object", true, "LIST_INVALID_KIND"],
      ["negative level", { type: "bullet", level: -1 }, "LIST_INVALID_LEVEL"],
      ["fractional level", { type: "number", level: 1.5 }, "LIST_INVALID_LEVEL"],
      ["level too high", { type: "bullet", level: 9 }, "LIST_INVALID_LEVEL"],
      ["zero start", { type: "number", start: 0 }, "LIST_INVALID_START"],
      ["fractional start", { type: "number", start: 1.5 }, "LIST_INVALID_START"],
      ["bullet start", { type: "bullet", start: 1 }, "LIST_INVALID_START"],
      ["unknown list field", { type: "number", startAt: 4 }, "UNKNOWN_OPTION"],
      ["negative spacing", { type: "bullet", level: 0 }, "VALUE_INVALID", -1],
    ];
    for (const [name, list, code, spaceBefore] of cases) {
      const paragraph = SDK.paragraph({ parts: ["item"], list: list as any, ...(spaceBefore !== undefined ? { spaceBefore } : {}) });
      const result = await compileDeck(SDK.definePresentation({
        title: "List diagnostics", theme,
        sections: [SDK.defineSection({ slides: [SDK.defineSlide({ children: [SDK.text({ frame: [20, 20, 600, 100], text: [paragraph] })] })] })],
      }), { fonts });
      expect(result.diagnostics.map((item) => item.code), name).toContain(code);
      for (const item of result.diagnostics) expect(item.message, name).not.toMatch(/[\u4e00-\u9fff]/);
      if (code !== "UNKNOWN_OPTION" && code !== "VALUE_INVALID") {
        expect((result.scene.pages[0]!.nodes[0] as any).text?.paragraphs[0]?.list, name).toBeUndefined();
      }
    }
  });
});
