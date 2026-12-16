import { testTheme } from "../../helpers/theme";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cell, defineDeck, defineSlide, grid, group, image, line, rect, roundRect, section, solid, stack, row, stroke, table, tableBorder, textBody } from "@faslide/sdk";
import { compileOrThrow, loadAssets, loadThemeFonts } from "@faslide/compiler";
import type { Scene } from "@faslide/core";
import { findSceneNode, renderScenePage } from "../../../packages/scene-web/src";
import { installDom, type StubElement } from "./dom-stub";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SMOKE_DIR = resolve(ROOT, "tests/fixtures/projects/smoke");
const PNG = "assets/abstract-orbit.png";
let restoreDom: () => void;

beforeAll(() => {
  restoreDom = installDom();
});
afterAll(() => {
  restoreDom();
});

async function compileElements() {
  const doc = defineDeck({ title: "scene-web 投影验收", theme: testTheme, language: "zh-CN" }, [
    section("main", {}, [
      defineSlide({ id: "elements" }, [
        line({ id: "arrow-line", from: [80, 60], to: [400, 200], stroke: stroke("primary", 3), startArrow: "oval", endArrow: "triangle" }),
        group(
          "g-outer",
          [100, 260, 420, 200],
          [
            roundRect({ id: "g-card", box: [0, 0, 200, 100], radius: 14, fill: "surface", stroke: stroke("border", 1), text: textBody("组内卡片", { role: "h3", inset: 16, verticalAlign: "middle" }) }),
            group("g-inner", [220, 10, 160, 100], [rect({ id: "g-rect", box: [10, 10, 80, 50], fill: "primary" })], { name: "内层" }),
          ],
          { name: "外层组合" },
        ),
        table(
          [180, 140, 100],
          [
            [
              cell("指标", { borders: { top: { color: "primary", width: 3, dash: "dot" }, right: null, bottom: null, left: null }, padding: { top: 10, right: 14, bottom: 12, left: 14 } }),
              cell("本期"),
              cell("同比"),
            ],
            [cell("营业收入", { rowSpan: 2 }), cell("4.82"), cell("+14.2%")],
            [cell("0.61"), cell("+38.6%")],
          ],
          { id: "styled-table", box: [560, 260, 420, 10], headerRows: 1, border: tableBorder("border", 2, "dash"), padding: 8, headerFill: solid("primary"), stripeFill: solid("background"), bodyFill: solid("surface") },
        ),
        image(PNG, { id: "img-round", box: [560, 60, 180, 120], fit: "cover", radius: 20, border: stroke("primary", 3), shadow: { color: "text", blur: 16, offsetX: 2, offsetY: 6, opacity: 0.3 } }),
        image(PNG, { id: "img-star", box: [760, 60, 120, 120], fit: "cover", shape: "star8", border: stroke("text", 2) }),
      ]),
      defineSlide({ id: "containers" }, [
        stack({ id: "stk", box: [50, 40, 300, 120], gap: 10 }, [
          roundRect({ id: "stack-a", box: [0, 0, 300, 60], radius: 10, fill: "surface", stroke: stroke("border", 1), text: textBody("Stack A", { role: "body", inset: 10, verticalAlign: "middle" }) }),
          rect({ id: "stack-b", box: [0, 0, 300, 40], fill: "surface" }),
        ]),
        row({ id: "rw", box: [50, 200, 600, 100], gap: 20 }, [
          group("row-group", [0, 0, 120, 100], [rect({ id: "row-rect", box: [10, 10, 100, 80], fill: "primary" })]),
          roundRect({ id: "row-b", box: [0, 0, 160, 100], radius: 12, fill: "surface", stroke: stroke("border", 1) }),
          rect({ id: "row-auto", fill: "surface" }),
        ]),
        grid({ id: "gr", box: [50, 340, 300, 100], columns: 2, columnGap: 10, rowGap: 12 }, [
          rect({ id: "grid-1", box: [0, 0, 300, 40], fill: "surface" }),
          rect({ id: "grid-2", box: [0, 0, 300, 40], fill: "background" }),
          rect({ id: "grid-3", box: [0, 0, 300, 40], fill: "primary" }),
        ]),
      ]),
    ]),
  ]);
  const assets = loadAssets(doc, SMOKE_DIR);
  const fonts = await loadThemeFonts(doc.theme, assets);
  return (await compileOrThrow(doc, { assets, fonts })).scene;
}

function nodeEl(root: StubElement, id: string): StubElement {
  const found = root.queryAll((el) => el.dataset.nodeId === id)[0];
  if (!found) throw new Error(`未找到渲染节点 ${id}`);
  return found;
}

describe("scene-web projection of native lines, groups, styled tables/images", () => {
  it("renders browser SVG/CSS for every new style and keeps child data-node-id", async () => {
    const scene: Scene = await compileElements();
    const page = renderScenePage(scene, 0, { images: { [PNG]: "blob:test-asset" } }) as unknown as StubElement;
    const nodesLayer = page.children[1]!;
    expect(nodesLayer.children.map((el) => el.dataset.nodeId)).toEqual(["arrow-line", "g-outer", "styled-table", "img-round", "img-star"]);

    // 直线 → SVG <line> + 起止箭头。
    const lineSvg = nodeEl(page, "arrow-line").children[0]!;
    expect(lineSvg.tagName).toBe("svg");
    expect(lineSvg.getAttribute("viewBox")).toBe("0 0 320 140");
    const lineEl = lineSvg.children.find((el) => el.tagName === "line")!;
    expect(lineEl.getAttribute("x1")).toBe("0");
    expect(lineEl.getAttribute("y1")).toBe("0");
    expect(lineEl.getAttribute("x2")).toBe("320");
    expect(lineEl.getAttribute("y2")).toBe("140");
    expect(lineEl.getAttribute("fill")).toBe("none");
    expect(lineEl.getAttribute("stroke")).toBe("#ae4229");
    expect(lineEl.getAttribute("stroke-width")).toBe("3");
    const startOval = lineSvg.children.find((el) => el.tagName === "ellipse")!;
    expect(Number(startOval.getAttribute("cx"))).toBeCloseTo(6 * Math.cos(Math.atan2(140, 320)), 3);
    expect(startOval.getAttribute("fill")).toBe("rgba(174, 66, 41, 1)");
    const endTriangle = lineSvg.children.find((el) => el.tagName === "polygon")!;
    expect(endTriangle.getAttribute("points")!.split(" ")).toHaveLength(3);
    expect(endTriangle.getAttribute("fill")).toBe("rgba(174, 66, 41, 1)");

    // 原生组合：绝对定位外层，子节点局部坐标，保留 data-node-id 与嵌套。
    const outer = nodeEl(page, "g-outer");
    expect(outer.className).toContain("sf-group");
    expect(outer.dataset.nodeKind).toBe("group");
    expect(outer.style.left).toBe("100px");
    expect(outer.style.top).toBe("260px");
    expect(outer.style.width).toBe("420px");
    const groupLayer = outer.children[0]!;
    expect(groupLayer.className).toBe("sf-group-children");
    expect(groupLayer.children.map((el) => el.dataset.nodeId)).toEqual(["g-card", "g-inner"]);
    const card = nodeEl(page, "g-card");
    expect(card.style.left).toBe("0px");
    expect(card.style.top).toBe("0px");
    expect(card.children.some((el) => el.className === "sf-text")).toBe(true);
    const inner = nodeEl(page, "g-inner");
    expect(inner.style.left).toBe("220px");
    expect(inner.style.top).toBe("10px");
    const innerRect = nodeEl(page, "g-rect");
    expect(innerRect.style.left).toBe("10px");
    expect(innerRect.style.top).toBe("10px");
    expect(findSceneNode(scene, "g-rect")?.node.kind).toBe("shape");

    // 表格：独立四边 CSS 边框与解析后的填充。
    const tableEl = nodeEl(page, "styled-table");
    expect(tableEl.className).toContain("sf-table");
    const head = tableEl.children.find((el) => el.dataset.cellRow === "0" && el.dataset.cellCol === "0")!;
    expect(head.style.borderTop).toBe("3px dotted rgba(174, 66, 41, 1)");
    expect(head.style.borderRight).toBe("none");
    expect(head.style.borderBottom).toBe("none");
    expect(head.style.borderLeft).toBe("none");
    expect(head.style.background).toBe("rgba(174, 66, 41, 1)");
    const body = tableEl.children.find((el) => el.dataset.cellRow === "1" && el.dataset.cellCol === "1")!;
    expect(body.style.borderTop).toBe("2px dashed rgba(221, 210, 191, 1)");
    expect(body.style.borderLeft).toBe("2px dashed rgba(221, 210, 191, 1)");
    expect(body.style.background).toBe("rgba(255, 253, 248, 1)");
    const stripe = tableEl.children.find((el) => el.dataset.cellRow === "2" && el.dataset.cellCol === "1")!;
    expect(stripe.style.background).toBe("rgba(247, 242, 232, 1)");
    expect(tableEl.children.some((el) => el.dataset.cellRow === "2" && el.dataset.cellCol === "0")).toBe(false);

    // 圆角图片：border-radius 裁剪 + SVG 轮廓边框 + CSS drop-shadow 投影。
    const roundNode = nodeEl(page, "img-round");
    const roundFrame = roundNode.children[0]!;
    expect(roundFrame.className).toBe("sf-image-frame");
    expect(roundFrame.style.filter).toBe("drop-shadow(2px 6px 8px rgba(27, 39, 38, 0.3))");
    const roundContent = roundFrame.children[0]!;
    expect(roundContent.className).toBe("sf-image");
    expect(roundContent.style.borderRadius).toBe("20px");
    const img = roundContent.children[0]!;
    expect(img.tagName).toBe("img");
    expect(img.src).toBe("blob:test-asset");
    const roundOutline = roundFrame.children[1]!;
    expect(roundOutline.className).toBe("sf-image-outline");
    const roundRectEl = roundOutline.children[0]!;
    expect(roundRectEl.tagName).toBe("rect");
    expect(roundRectEl.getAttribute("rx")).toBe("20");
    expect(roundRectEl.getAttribute("fill")).toBe("none");
    expect(roundRectEl.getAttribute("stroke")).toBe("#ae4229");
    expect(roundRectEl.getAttribute("stroke-width")).toBe("3");

    // 预设路径蒙版 → clip-path: path(...) + SVG <path> 轮廓跟随星形。
    const starNode = nodeEl(page, "img-star");
    const starFrame = starNode.children[0]!;
    const starContent = starFrame.children[0]!;
    expect(starContent.style.clipPath).toMatch(/^path\('M/);
    expect(starContent.style.clipPath).toContain("Z'");
    const starOutline = starFrame.children[1]!;
    const starPath = starOutline.children[0]!;
    expect(starPath.tagName).toBe("path");
    expect(starPath.getAttribute("d")).toMatch(/^M/);
    expect(starPath.getAttribute("stroke")).toBe("#1b2726");
    expect(starPath.getAttribute("stroke-width")).toBe("2");
    expect(starPath.getAttribute("stroke-linejoin")).toBe("round");
  });

  it("keeps Stack/Row/Grid preview layout behavior and container transparency", async () => {
    const scene = await compileElements();
    const page = renderScenePage(scene, 1, { images: {} }) as unknown as StubElement;
    const layer = page.children[1]!;
    expect(layer.children.map((el) => el.dataset.nodeId)).toEqual(["stack-a", "stack-b", "row-group", "row-b", "row-auto", "grid-1", "grid-2", "grid-3"]);
    expect(nodeEl(page, "stack-a").style.top).toBe("40px");
    expect(nodeEl(page, "stack-b").style.top).toBe("110px");
    const rowGroup = nodeEl(page, "row-group");
    expect(rowGroup.className).toContain("sf-group");
    expect(rowGroup.style.left).toBe("50px");
    expect(rowGroup.style.top).toBe("200px");
    expect(nodeEl(page, "row-rect").style.left).toBe("10px");
    expect(nodeEl(page, "row-b").style.left).toBe("190px");
    expect(nodeEl(page, "row-auto").style.left).toBe("370px");
    expect(nodeEl(page, "row-auto").style.width).toBe("280px");
    expect(nodeEl(page, "row-auto").style.height).toBe("100px");
    expect(nodeEl(page, "grid-1").style.left).toBe("50px");
    expect(nodeEl(page, "grid-2").style.left).toBe("205px");
    expect(nodeEl(page, "grid-3").style.left).toBe("50px");
    expect(nodeEl(page, "grid-3").style.top).toBe("392px");
    expect(nodeEl(page, "grid-3").style.width).toBe("145px");
  });

  it("projects direct #RRGGBB fills/strokes through resolved Scene colors into SVG preview attributes", async () => {
    const doc = defineDeck({ title: "Direct hex projection", theme: testTheme }, [
      section("main", {}, [
        defineSlide({ id: "hex" }, [
          rect({ id: "hex-rect", box: [40, 40, 120, 80], fill: "#12AB34", stroke: stroke("#ABCDEF", 2) }),
        ]),
      ]),
    ]);
    const scene = (await compileOrThrow(doc, { assets: new Map(), fonts: await loadThemeFonts(testTheme, new Map()) })).scene;
    expect(scene.pages[0]!.nodes[0]).toMatchObject({
      id: "hex-rect",
      fill: { kind: "solid", color: "#12ab34" },
      stroke: { color: "#abcdef", width: 2 },
    });
    const page = renderScenePage(scene, 0, { images: {} }) as unknown as StubElement;
    const node = nodeEl(page, "hex-rect");
    const svgEl = node.children[0]!;
    const rectEl = svgEl.children.find((el) => el.tagName === "rect")!;
    expect(rectEl.getAttribute("fill")).toBe("#12ab34");
    expect(rectEl.getAttribute("stroke")).toBe("#abcdef");
    expect(rectEl.getAttribute("stroke-width")).toBe("2");
  });
});
