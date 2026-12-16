import { describe, expect, it } from "vitest";
import {
  atelierTheme,
  cell,
  connector,
  defineDeck,
  defineSlide,
  ellipse,
  group,
  image,
  line,
  rect,
  roundRect,
  section,
  slide,
  solid,
  stroke,
  table,
  tableBorder,
  textBody,
} from "@faslide/sdk";

describe("element SDK helpers", () => {
  it("line() produces a minimal diagonally oriented frame with start/end arrows", () => {
    const right = line({ id: "r", from: [40, 80], to: [240, 140], stroke: stroke("accent.base", 2), endArrow: "triangle" });
    expect(right.kind).toBe("shape");
    expect(right.frame).toEqual({ x: 40, y: 80, width: 200, height: 60 });
    expect(right.geometry).toEqual({ kind: "line" });
    expect(right.fill).toBeNull();
    expect(right.stroke).toEqual({ color: "accent.base", width: 2, dash: "solid", endArrow: "triangle" });
    const leftUp = connector({ from: { x: 300, y: 260 }, to: { x: 100, y: 60 }, stroke: stroke("ink.primary", 3, { dash: "dash", startArrow: "oval" }), startArrow: "diamond" });
    expect(leftUp.frame).toEqual({ x: 100, y: 60, width: 200, height: 200 });
    expect(leftUp.geometry).toEqual({ kind: "line", flipH: true, flipV: true });
    expect(leftUp.stroke).toEqual({ color: "ink.primary", width: 3, dash: "dash", startArrow: "diamond" });
    // 水平/垂直线的 frame 至少 1px，避免整页布局把它当零高度丢弃。
    expect(line({ from: [10, 20], to: [110, 20] }).frame).toEqual({ x: 10, y: 20, width: 100, height: 1 });
    expect(line({ from: [20, 30], to: [20, 130] }).frame).toEqual({ x: 20, y: 30, width: 1, height: 100 });
    expect(() => line({ from: [0, Number.NaN], to: [10, 10] })).toThrow(/有限坐标/);
  });

  it("group() is normalized recursively alongside layout containers", () => {
    const doc = defineDeck({ title: "groups", theme: atelierTheme }, [
      section("s", {}, [
        slide({ id: "p" }, [
          group("g", [100, 100, 300, 200], [
            roundRect({ box: [0, 0, 120, 80], radius: 10, fill: "surface.raised" }),
            group("g-inner", [140, 20, 120, 80], [rect({ box: [10, 10, 80, 50], fill: "accent.soft" })]),
          ]),
        ]),
      ]),
    ]);
    const g = doc.sections[0]!.slides[0]!.nodes[0]!;
    expect(g.kind).toBe("group");
    if (g.kind !== "group") throw new Error("expected group");
    expect(g.children.map((child) => child.id)).toEqual(["g:n0", "g-inner"]);
    const nested = g.children[1]!;
    expect(nested.kind === "group" && nested.children[0]!.id).toBe("g-inner:n0");
    // 分组内外的重复 id 同样被 defineDeck 拒绝。
    expect(() =>
      defineDeck({ title: "dup", theme: atelierTheme }, [
        section("s", {}, [
          slide({ id: "p" }, [
            group("g", [100, 100, 300, 200], [rect({ id: "dup", box: [30, 0, 20, 20], fill: "accent.base" })]),
            rect({ id: "dup", box: [0, 0, 10, 10], fill: "accent.base" }),
          ]),
        ]),
      ]),
    ).toThrow(/重复的节点 id/);
  });

  it("image() supports radius/shape/mask precedence, border and shadow tokens", () => {
    const rounded = image("a.png", { box: [0, 0, 200, 120], radius: 18, border: stroke("accent.base", 2), shadow: "soft" });
    expect(rounded.mask).toEqual({ kind: "roundRect", radius: 18 });
    expect(rounded.border).toEqual({ color: "accent.base", width: 2, dash: "solid" });
    expect(rounded.shadow).toBe("soft");
    expect(rounded.fit).toBe("cover");
    const circle = image("a.png", { shape: "circle", radius: 18 });
    expect(circle.mask).toEqual({ kind: "ellipse" });
    const star = image("a.png", { shape: "star8" });
    expect(star.mask?.kind).toBe("path");
    const explicit = image("a.png", { shape: "circle", mask: { kind: "rect" } });
    expect(explicit.mask).toEqual({ kind: "rect" });
    const plain = image("a.png");
    expect(plain.mask).toBeUndefined();
    expect(plain.border).toBeUndefined();
  });

  it("table()/cell() forward enhanced style fields and clone author data", () => {
    const borders = { top: tableBorder("accent.base", 3, "dot"), right: null as null, padding: { top: 9, right: 6, bottom: 9, left: 12 } };
    const footerBorders = { bottom: { color: "border.strong" as const, width: 2, dash: "dash" as const } };
    const header = cell("表头", { role: "tableHeader", align: "center", borders: borders.top ? { top: borders.top, right: borders.right } : {}, padding: borders.padding, verticalAlign: "middle" });
    expect(header.text?.verticalAlign).toBe("middle");
    expect(header.borders).toEqual({ top: { color: "accent.base", width: 3, dash: "dot" }, right: null });
    expect(header.padding).toEqual({ top: 9, right: 6, bottom: 9, left: 12 });
    const t = table([120, 120], [[header, cell("B")], [cell("C"), cell("D", { borders: footerBorders })]], {
      id: "tbl",
      box: [10, 20, 240, 80],
      headerRows: 1,
      rowHeights: [36],
      border: tableBorder("border.strong", 2, "dash"),
      padding: 7,
      headerFill: solid("accent.base"),
      bodyFill: null,
      stripeFill: solid("surface.subtle"),
      stripeRows: false,
      name: "样式表",
      tags: ["a"],
      opacity: 0.9,
    });
    expect(t.name).toBe("样式表");
    expect(t.tags).toEqual(["a"]);
    expect(t.opacity).toBe(0.9);
    expect(t.border).toEqual({ color: "border.strong", width: 2, dash: "dash" });
    expect(t.padding).toBe(7);
    expect(t.headerFill).toEqual({ kind: "solid", color: "accent.base" });
    expect(t.bodyFill).toBeNull();
    expect(t.stripeFill).toEqual({ kind: "solid", color: "surface.subtle" });
    expect(t.stripeRows).toBe(false);
    // 作者传入对象被复制，后续修改不会污染节点定义。
    (footerBorders.bottom as { width: number }).width = 99;
    expect((t.rows[1]![1]!.borders?.bottom as { width: number }).width).toBe(2);
    // 简单新增表格 helper 保持可用（不传任何样式字段）。
    const simple = table([100, 100], [[cell("A"), cell("B")]]);
    expect(simple.columns).toEqual([{ width: 100 }, { width: 100 }]);
    expect(simple.border).toBeUndefined();
    // 保留 ellipse/textBody 等既有 helper 行为。
    expect(ellipse({ box: [0, 0, 10, 10] }).geometry).toEqual({ kind: "ellipse" });
    expect(textBody("x").paragraphs[0]?.runs[0]?.text).toBe("x");
  });
});
