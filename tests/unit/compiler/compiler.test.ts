import { describe, expect, it } from "vitest";
import {
  atelierTheme,
  defineDeck,
  defineSlide,
  p,
  section,
  shape,
  signalTheme,
  stack,
  strong,
  text,
  textBody,
} from "@faslide/sdk";
import { compileDeck } from "../../../packages/compiler/src";

describe("compileDeck · static core", () => {
  it("compiles native shape text, chrome layers and deck/section/slide backgrounds", async () => {
    const doc = defineDeck(
      { title: "编译冒烟", theme: atelierTheme, author: "FaSlide", language: "zh-CN" },
      [
        section("s1", { title: "Opening", colorScheme: "paper" }, [
          defineSlide({ id: "cover", notes: "第一页备注" }, [
            shape({
              id: "hero",
              box: [72, 120, 600, 180],
              geometry: { kind: "roundRect", radius: 20 },
              fill: "surface.raised",
              shadow: "soft",
              opacity: 1,
              text: textBody([p("Shape 内的 ", strong("原生文字"), " 与 English")], {
                role: "h1",
                inset: { top: 24, right: 28, bottom: 24, left: 28 },
                verticalAlign: "middle",
              }),
            }),
            ...(import.meta ? [] : []),
          ]),
        ]),
        section("s2", { title: "Dark", colorScheme: "midnight", background: "surface.inverse" }, [
          defineSlide({ id: "dark" }, [
            stack({ id: "hero-stack", box: [72, 80, 800, 260], gap: 16 }, [
              text("深色章节页", { role: "h1", box: [0, 0, 800, 80] }),
              text("正文第二行", { role: "body", box: [0, 0, 800, 60] }),
            ]),
          ]),
        ]),
      ],
    );
    const result = await compileDeck(doc);
    const errors = result.diagnostics.filter((d) => d.severity === "error");
    if (errors.length) console.log(errors);
    expect(errors).toEqual([]);
    expect(result.scene.pages).toHaveLength(2);
    const cover = result.scene.pages[0]!;
    expect(cover.background).toEqual([{ kind: "solid", color: "#f7f2e8" }]);
    expect(cover.notes).toBe("第一页备注");
    const hero = cover.nodes.find((n) => n.id === "hero");
    expect(hero?.kind).toBe("shape");
    if (hero?.kind === "shape") {
      expect(hero.fill).toEqual({ kind: "solid", color: "#fffdf8" });
      expect(hero.shadow?.blur).toBe(24);
      expect(hero.text?.paragraphs[0]?.lines.length).toBeGreaterThan(0);
      expect(hero.text?.paragraphs[0]?.lines.flatMap((l) => l.spans.map((s) => s.text)).join("")).toContain("Shape");
      const strongSpan = hero.text?.paragraphs[0]?.lines.flatMap((l) => l.spans).find((s) => s.text === "原生文字");
      expect(strongSpan?.fontFamily).toBe("Alimama ShuHeiTi");
      expect(strongSpan?.fontSize).toBe(48);
    }
    const dark = result.scene.pages[1]!;
    expect(dark.background).toEqual([{ kind: "solid", color: "#f5eee0" }]);
    expect(dark.nodes.map((n) => n.id)).toEqual(["hero-stack:n0", "hero-stack:n1"]);
    // Deterministic: recompiling yields identical page hashes.
    const again = await compileDeck(doc);
    expect(again.pageHashes).toEqual(result.pageHashes);
    expect(JSON.stringify(again.scene)).toBe(JSON.stringify(result.scene));
  });

  it("supports Signal theme and growShape with intrinsic height", async () => {
    const doc = defineDeck({ title: "Signal", theme: signalTheme }, [
      section("s", {}, [
        defineSlide({ id: "p" }, [
          text("一段会自动撑开高度的标题", {
            box: [80, 80, 360, 20],
            role: "h2",
            fit: "growShape",
            inset: 0,
          }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const node = result.scene.pages[0]!.nodes[0]!;
    expect(node.frame.height).toBeGreaterThan(20);
    if (node.kind === "shape") {
      expect(node.text?.paragraphs[0]?.lines.length).toBeGreaterThan(1);
    }
  });

  it("reports overflow and missing roles explicitly", async () => {
    const doc = defineDeck({ title: "Broken", theme: signalTheme }, [
      section("s", {}, [
        defineSlide({ id: "p" }, [
          text("这段很长的文字会超过固定框的高度并且必须被报告出来", {
            box: [80, 80, 180, 10],
            role: "body",
          }),
          shape({
            id: "bad-role",
            box: [80, 150, 100, 80],
            geometry: { kind: "rect" },
            fill: "no.such.role",
          }),
        ]),
      ]),
    ]);
    const result = await compileDeck(doc);
    const codes = result.diagnostics.map((d) => d.code);
    expect(codes).toContain("LAYOUT_OVERFLOW");
    expect(codes).toContain("THEME_UNKNOWN_ROLE");
  });
});
