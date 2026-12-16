import { describe, expect, it } from "vitest";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  atelierTheme,
  cell,
  defineDeck,
  defineSlide,
  group,
  image,
  line,
  presetShape,
  rect,
  roundRect,
  section,
  shape,
  slide,
  solid,
  stack,
  stroke,
  table,
  tableBorder,
  text,
} from "@faslide/sdk";
import type { GroupChildNode, GroupNodeDef, SceneGroupNode, SceneImageNode, SceneShapeNode, SceneTableNode } from "@faslide/core";
import { compileOrThrow, compileDeck, loadAssets } from "../../../packages/compiler/src";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SMOKE_DIR = resolve(ROOT, "tests/fixtures/projects/smoke");
const PNG = "assets/abstract-orbit.png";

function onlySlide(nodes: Parameters<typeof defineSlide>[1], title = "elements") {
  return defineDeck({ title, theme: atelierTheme, author: "FaSlide", language: "zh-CN" }, [
    section("main", {}, [slide({ id: "p1" }, nodes)]),
  ]);
}

describe("native line / connector authoring and compile", () => {
  it("compiles straight lines with flips, side, dash and start/end arrowheads", async () => {
    const doc = onlySlide([
      line({ id: "diag", from: [500, 320], to: [100, 120], stroke: stroke("accent.base", 3, { dash: "dash" }), startArrow: "oval", endArrow: "stealth" }),
      line({ id: "flat", from: [40, 200], to: [300, 200], stroke: stroke("ink.primary", 2), endArrow: "triangle" }),
      line({ id: "up", from: [360, 500], to: [360, 260], endArrow: "diamond" }),
      shape({ id: "box", box: [10, 10, 50, 50], geometry: { kind: "rect" }, fill: "accent.soft", stroke: stroke("border.strong", 1, { endArrow: "triangle" }) }),
      presetShape("flowDecision", { id: "decision", box: [600, 80, 160, 90] }),
      presetShape("star8", { id: "star8", box: [600, 220, 120, 120] }),
    ]);
    const result = await compileOrThrow(doc);
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const nodes = result.scene.pages[0]!.nodes as SceneShapeNode[];
    const diag = nodes.find((n) => n.id === "diag")!;
    expect(diag.frame).toEqual({ x: 100, y: 120, width: 400, height: 200 });
    expect(diag.geometry).toEqual({ kind: "line", flipH: true, flipV: true });
    expect(diag.fill).toBeUndefined();
    expect(diag.stroke).toEqual({ color: "#ae4229", width: 3, dash: "dash", startArrow: "oval", endArrow: "stealth" });
    const flat = nodes.find((n) => n.id === "flat")!;
    expect(flat.frame).toEqual({ x: 40, y: 200, width: 260, height: 1 });
    expect(flat.geometry).toEqual({ kind: "line" });
    expect(flat.stroke?.endArrow).toBe("triangle");
    expect(flat.stroke?.startArrow).toBeUndefined();
    const up = nodes.find((n) => n.id === "up")!;
    expect(up.geometry).toEqual({ kind: "line", flipV: true });
    expect(up.stroke?.endArrow).toBe("diamond");
    // 箭头只属于 line 几何；闭合形状上的箭头字段被忽略，保证预览与 PPTX 一致。
    const box = nodes.find((n) => n.id === "box")!;
    expect(box.stroke?.endArrow).toBeUndefined();
    // 预置形状仍是原生自定义路径几何（无位图）。
    const decision = nodes.find((n) => n.id === "decision")!;
    expect(decision.geometry.kind).toBe("path");
    if (decision.geometry.kind === "path") expect(decision.geometry.commands.at(-1)?.type).toBe("Z");
    expect(nodes.find((n) => n.id === "star8")!.geometry.kind).toBe("path");
  });
});

describe("native group + layout containers", () => {
  it("resolves nested groups with local child frames and keeps layout containers flattening", async () => {
    const inner = group("g-inner", [150, 20, 100, 80], [rect({ id: "inner-rect", box: [10, 10, 60, 40], fill: "accent.base" })]);
    const outer = group(
      "g-outer",
      [100, 80, 400, 220],
      [
        roundRect({ id: "g-card", box: [0, 0, 200, 100], radius: 12, fill: "surface.raised", stroke: stroke("border.subtle", 1) }),
        inner,
        line({ id: "g-line", from: [10, 150], to: [210, 190], stroke: stroke("accent.base", 2), endArrow: "triangle" }),
      ],
      { name: "原生组合" },
    );
    const doc = onlySlide([
      stack({ id: "st", box: [40, 60, 520, 260], gap: 12, padding: 8 }, [
        text("容器内标题", { id: "st-title", box: [0, 0, 400, 52], role: "h2" }),
        group("g-in-stack", [0, 0, 240, 100], [rect({ id: "stacked-rect", box: [20, 20, 100, 50], fill: "accent.soft" })]),
      ]),
      outer,
    ]);
    const result = await compileOrThrow(doc);
    const nodes = result.scene.pages[0]!.nodes;
    expect(nodes.map((n) => n.id)).toEqual(["st-title", "g-in-stack", "g-outer"]);
    const title = nodes[0]!;
    expect(title.frame).toMatchObject({ x: 48, y: 68, width: 400, height: 52 });
    const inStack = nodes[1]! as SceneGroupNode;
    expect(inStack.kind).toBe("group");
    expect(inStack.frame).toEqual({ x: 48, y: 132, width: 240, height: 100 });
    expect(inStack.children.map((n) => [n.id, n.frame])).toEqual([["stacked-rect", { x: 20, y: 20, width: 100, height: 50 }]]);
    const grouped = nodes[2]! as SceneGroupNode;
    expect(grouped.kind).toBe("group");
    expect(grouped.name).toBe("原生组合");
    expect(grouped.frame).toEqual({ x: 100, y: 80, width: 400, height: 220 });
    expect(grouped.children.map((n) => n.id)).toEqual(["g-card", "g-inner", "g-line"]);
    const card = grouped.children[0]! as SceneShapeNode;
    expect(card.frame).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    const nested = grouped.children[1]! as SceneGroupNode;
    expect(nested.kind).toBe("group");
    expect(nested.frame).toEqual({ x: 150, y: 20, width: 100, height: 80 });
    expect(nested.children[0]!.frame).toEqual({ x: 10, y: 10, width: 60, height: 40 });
    // 编译两次 Scene 完全确定。
    const again = await compileOrThrow(doc);
    expect(JSON.stringify(again.scene)).toBe(JSON.stringify(result.scene));
  });

  it("rejects layout containers inside a group with a structured diagnostic", async () => {
    const badChild = { kind: "stack", id: "bad-child", frame: { x: 0, y: 0, width: 10, height: 10 }, children: [] } as unknown as GroupChildNode;
    const badGroup: GroupNodeDef = { kind: "group", id: "bad-group", frame: { x: 10, y: 10, width: 100, height: 100 }, children: [badChild] };
    const result = await compileDeck(onlySlide([badGroup]));
    expect(result.diagnostics.some((d) => d.severity === "error" && d.code === "GROUP_UNSUPPORTED_CHILD" && d.nodeId === "bad-child")).toBe(true);
  });
});

describe("enhanced native tables", () => {
  it("resolves independent cell borders, padding, header/stripe fills and keeps merges", async () => {
    const styled = table(
      [200, 180, 160],
      [
        [
          cell("指标", { borders: { top: { color: "accent.base", width: 3, dash: "dot" }, left: { color: "border.strong", width: 4 }, right: null, bottom: null }, padding: { top: 10, right: 14, bottom: 12, left: 14 } }),
          cell("本期"),
          cell("同比"),
        ],
        [cell("营业收入", { rowSpan: 2 }), cell("4.82"), cell("+14.2%")],
        [cell("0.61"), cell("+38.6%")],
      ],
      {
        id: "tbl",
        box: [60, 100, 540, 10],
        headerRows: 1,
        rowHeights: [48, 0, 0],
        border: tableBorder("border.strong", 2, "dash"),
        padding: 8,
        headerFill: solid("accent.base"),
        bodyFill: solid("surface.raised"),
        stripeFill: solid("surface.subtle"),
      },
    );
    const plain = table([100, 100], [[cell(" A "), cell(" B ")], [cell(" C "), cell(" D ")]], {
      id: "plain",
      box: [60, 320, 200, 10],
      headerRows: 0,
      border: null,
      stripeRows: false,
      headerFill: null,
      bodyFill: null,
      stripeFill: null,
      padding: 4,
    });
    const result = await compileOrThrow(onlySlide([styled, plain]));
    const node = result.scene.pages[0]!.nodes.find((n) => n.id === "tbl") as SceneTableNode;
    expect(node.kind).toBe("table");
    expect(node.columnWidths).toEqual([200, 180, 160]);
    expect(node.rowHeights[0]).toBeGreaterThanOrEqual(48);
    expect(node.cells).toHaveLength(8);
    const merged = node.cells.find((c) => c.row === 1 && c.col === 0)!;
    expect(merged.rowSpan).toBe(2);
    expect(node.cells.some((c) => c.row === 2 && c.col === 0)).toBe(false);
    const head = node.cells.find((c) => c.row === 0 && c.col === 0)!;
    expect(head.borders).toEqual({
      top: { color: "#ae4229", width: 3, dash: "dot" },
      left: { color: "#b8a98f", width: 4, dash: "solid" },
      right: null,
      bottom: null,
    });
    expect(head.padding).toEqual({ top: 10, right: 14, bottom: 12, left: 14 });
    expect(head.text?.inset).toEqual({ top: 10, right: 14, bottom: 12, left: 14 });
    expect(head.fill).toEqual({ kind: "solid", color: "#ae4229" });
    // 未覆盖的单元格继承整表边框/内边距。
    const normal = node.cells.find((c) => c.row === 1 && c.col === 1)!;
    expect(normal.borders?.top).toEqual({ color: "#b8a98f", width: 2, dash: "dash" });
    expect(normal.borders?.left).toEqual({ color: "#b8a98f", width: 2, dash: "dash" });
    expect(normal.padding).toEqual({ top: 8, right: 8, bottom: 8, left: 8 });
    // 表头覆盖 / 表体覆盖 / 斑马纹覆盖。
    expect(node.cells.find((c) => c.row === 1 && c.col === 1)!.fill).toEqual({ kind: "solid", color: "#fffdf8" });
    expect(node.cells.find((c) => c.row === 2 && c.col === 1)!.fill).toEqual({ kind: "solid", color: "#efe6d6" });
    // 无边框、关闭条纹、padding=4 的透明表格。
    const flat = result.scene.pages[0]!.nodes.find((n) => n.id === "plain") as SceneTableNode;
    expect(flat.borderWidth).toBe(0);
    expect(flat.cells.every((c) => c.borders && c.borders.top === null && c.borders.left === null && c.borders.right === null && c.borders.bottom === null)).toBe(true);
    expect(flat.cells.every((c) => c.padding?.top === 4 && c.padding?.left === 4)).toBe(true);
    expect(flat.cells[0]!.fill).toBeUndefined();
    expect(flat.cells[2]!.fill).toBeUndefined();
  });
});

describe("image masks, borders and shadows", () => {
  it("resolves radius/ellipse/preset-path masks with border and theme shadow", async () => {
    const doc = onlySlide([
      image(PNG, { id: "rounded", box: [80, 120, 320, 220], fit: "contain", radius: 28, border: stroke("surface.raised", 4), shadow: "soft", alt: "圆角图" }),
      image(PNG, { id: "round", box: [440, 120, 200, 200], fit: "cover", crop: { left: 0.05, top: 0.05, right: 0.05, bottom: 0.05 }, shape: "circle", border: stroke("accent.base", 3, { dash: "dash" }) }),
      image(PNG, { id: "star", box: [680, 120, 200, 200], fit: "cover", shape: "star8", shadow: { color: "ink.primary", blur: 12, offsetX: 2, offsetY: 4, opacity: 0.3 } }),
      image(PNG, { id: "custom", box: [920, 120, 200, 160], fit: "cover", mask: { kind: "path", viewBox: { width: 100, height: 100 }, commands: [{ type: "M", x: 50, y: 0 }, { type: "L", x: 100, y: 100 }, { type: "L", x: 0, y: 100 }, { type: "Z" }] } }),
      image(PNG, { id: "contain", box: [80, 380, 320, 200], fit: "contain", shape: "ellipse", border: stroke("border.strong", 2) }),
    ]);
    const assets = loadAssets(doc, SMOKE_DIR);
    const result = await compileOrThrow(doc, { assets });
    const nodes = result.scene.pages[0]!.nodes as SceneImageNode[];
    const rounded = nodes.find((n) => n.id === "rounded")!;
    expect(rounded.mask).toEqual({ kind: "roundRect", radius: 28 });
    expect(rounded.border).toEqual({ color: "#fffdf8", width: 4, dash: "solid" });
    expect(rounded.shadow).toMatchObject({ blur: 24 });
    expect(rounded.shadow?.color).toMatch(/^#/);
    expect(rounded.alt).toBe("圆角图");
    const round = nodes.find((n) => n.id === "round")!;
    expect(round.mask).toEqual({ kind: "ellipse" });
    expect(round.border).toEqual({ color: "#ae4229", width: 3, dash: "dash" });
    expect(round.crop).toEqual({ left: 0.05, top: 0.05, right: 0.05, bottom: 0.05 });
    const star = nodes.find((n) => n.id === "star")!;
    expect(star.mask?.kind).toBe("path");
    if (star.mask?.kind === "path") {
      expect(star.mask.viewBox).toEqual({ width: 100, height: 100 });
      expect(star.mask.commands.at(-1)?.type).toBe("Z");
      expect(star.mask.commands.length).toBe(17);
    }
    expect(star.shadow).toEqual({ color: "#1b2726", blur: 12, offsetX: 2, offsetY: 4, opacity: 0.3 });
    expect(nodes.find((n) => n.id === "custom")!.mask?.kind).toBe("path");
    // contain 图片的 frame 收缩后蒙版跟随实际图片框。
    const contain = nodes.find((n) => n.id === "contain")!;
    expect(contain.mask).toEqual({ kind: "ellipse" });
    expect(contain.border?.width).toBe(2);
    expect(contain.frame.width).toBeLessThanOrEqual(320);
  });
});
