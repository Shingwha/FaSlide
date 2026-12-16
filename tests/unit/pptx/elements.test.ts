import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { describe, expect, it } from "vitest";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { emuFromPx } from "@faslide/core";
import {
  atelierTheme,
  cell,
  defineDeck,
  defineSlide,
  ellipse,
  group,
  image,
  line,
  presetShape,
  rect,
  roundRect,
  section,
  solid,
  stack,
  row,
  grid,
  stroke,
  table,
  tableBorder,
  textBody,
} from "@faslide/sdk";
import { compileDeck, loadAssets, loadThemeFonts } from "@faslide/compiler";
import { writePptx, PptxUnsupportedError } from "../../../packages/pptx/src";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SMOKE_DIR = resolve(ROOT, "tests/fixtures/projects/smoke");
const PNG = "assets/abstract-orbit.png";

function elementsDeck() {
  return defineDeck({ title: "W4 原生元素验收", author: "FaSlide", language: "zh-CN", theme: atelierTheme }, [
    section("main", {}, [
      defineSlide({ id: "elements", notes: "形状/组合/表格/图片样式验收" }, [
        presetShape("flowDecision", { id: "decision", box: [180, 42, 140, 90], fill: "accent.soft", stroke: stroke("border.strong", 1) }),
        presetShape("cloudCallout", { id: "cloud", box: [340, 40, 170, 120] }),
        line({ id: "arrow-flat", from: [80, 96], to: [280, 96], stroke: stroke("ink.primary", 1), startArrow: "oval", endArrow: "stealth" }),
        line({ id: "arrow-diag", from: [840, 160], to: [560, 70], stroke: stroke("accent.base", 3, { dash: "dash" }), startArrow: "diamond", endArrow: "triangle" }),
        group(
          "g-outer",
          [80, 200, 520, 200],
          [
            roundRect({
              id: "group-card",
              box: [0, 0, 230, 110],
              radius: 16,
              fill: "surface.raised",
              stroke: stroke("border.subtle", 1),
              shadow: "soft",
              text: textBody("组合内卡片", { role: "h3", inset: 16, verticalAlign: "middle" }),
            }),
            group(
              "g-inner",
              [260, 10, 220, 120],
              [
                ellipse({ id: "group-dot", box: [10, 20, 60, 60], fill: "accent.base" }),
                image(PNG, { id: "group-image", box: [90, 10, 100, 100], fit: "cover", shape: "circle", border: stroke("surface.raised", 3) }),
              ],
              { name: "内层组合" },
            ),
            line({ id: "group-line", from: [20, 150], to: [220, 150], stroke: stroke("accent.base", 2), endArrow: "triangle" }),
          ],
          { name: "外层组合" },
        ),
        table(
          [190, 170, 150],
          [
            [
              cell("指标", { borders: { top: { color: "accent.base", width: 3, dash: "dot" }, left: { color: "border.strong", width: 4 }, right: null, bottom: null }, padding: { top: 10, right: 14, bottom: 12, left: 14 } }),
              cell("本期"),
              cell("同比"),
            ],
            [cell("营业收入", { rowSpan: 2 }), cell("4.82"), cell("+14.2%")],
            [cell("0.61"), cell("+38.6%")],
            [cell("经营利润", { colSpan: 2 }), cell("+23.5%")],
          ],
          {
            id: "styled-table",
            box: [640, 200, 510, 10],
            headerRows: 1,
            border: tableBorder("border.strong", 2, "dash"),
            padding: 8,
            headerFill: solid("accent.base"),
            bodyFill: solid("surface.raised"),
            stripeFill: solid("surface.subtle"),
            name: "增强原生表格",
          },
        ),
        image(PNG, {
          id: "img-rounded",
          box: [80, 460, 220, 160],
          fit: "cover",
          radius: 24,
          border: stroke("accent.base", 3),
          shadow: { color: "ink.primary", blur: 16, offsetX: 3, offsetY: 6, opacity: 0.28 },
          alt: "圆角图片",
        }),
        image(PNG, { id: "img-star", box: [340, 460, 160, 160], fit: "cover", shape: "star8", border: stroke("border.strong", 2) }),
        image(PNG, {
          id: "img-custom",
          box: [540, 460, 160, 130],
          fit: "cover",
          mask: { kind: "path", viewBox: { width: 100, height: 100 }, commands: [{ type: "M", x: 50, y: 0 }, { type: "L", x: 100, y: 100 }, { type: "L", x: 0, y: 100 }, { type: "Z" }] },
          border: stroke("ink.primary", 1, { dash: "dot" }),
        }),
      ]),
      defineSlide({ id: "layout", name: "布局容器" }, [
        stack({ id: "stk", box: [80, 70, 420, 190], gap: 14 }, [
          roundRect({ id: "stack-a", box: [0, 0, 420, 80], radius: 16, fill: "surface.raised", stroke: stroke("border.subtle", 1), text: textBody("Stack 子卡片", { role: "h3", inset: 16, verticalAlign: "middle" }) }),
          rect({ id: "stack-b", box: [0, 0, 420, 50], fill: "accent.soft" }),
        ]),
        row({ id: "rw", box: [80, 310, 1040, 150], gap: 20 }, [
          group("row-group", [0, 0, 280, 150], [rect({ id: "row-group-rect", box: [10, 10, 260, 130], fill: "accent.soft" })], { name: "行内组合" }),
          roundRect({ id: "row-b", box: [0, 0, 300, 150], radius: 18, fill: "surface.raised", stroke: stroke("border.subtle", 1), text: textBody("Row 固定宽", { role: "h3", inset: 20, verticalAlign: "middle" }) }),
          rect({ id: "row-auto", fill: "accent.base" }),
        ]),
        grid({ id: "gr", box: [80, 510, 1040, 160], columns: 3, columnGap: 24, rowGap: 12 }, [
          rect({ id: "grid-1", box: [0, 0, 300, 70], fill: "accent.soft" }),
          rect({ id: "grid-2", box: [0, 0, 300, 70], fill: "surface.subtle" }),
          rect({ id: "grid-3", box: [0, 0, 300, 70], fill: "accent.soft" }),
          rect({ id: "grid-4", box: [0, 0, 300, 70], fill: "surface.subtle" }),
          rect({ id: "grid-5", box: [0, 0, 300, 70], fill: "accent.soft" }),
        ]),
      ]),
    ]),
  ]);
}

async function build(doc = elementsDeck()) {
  const assets = loadAssets(doc, SMOKE_DIR);
  const fonts = await loadThemeFonts(doc.theme, assets);
  const result = await compileDeck(doc, { assets, fonts });
  const errors = result.diagnostics.filter((d) => d.severity === "error");
  if (errors.length) throw new Error(errors.map((e) => e.message).join("\n"));
  const bytes = await writePptx(result.scene, { fonts, images: assets }, { deterministic: true });
  return { bytes, zip: unzipSync(bytes), scene: result.scene };
}

function byName(xml: string, tag: string, name: string): string {
  const start = xml.indexOf(`name="${name}"`);
  if (start < 0) throw new Error(`未找到 ${name}`);
  const openStart = xml.lastIndexOf(`<${tag}`, start);
  const close = `</${tag}>`;
  const end = xml.indexOf(close, start);
  if (openStart < 0 || end < 0) throw new Error(`无法截取 ${name}`);
  return xml.slice(openStart, end + close.length);
}

function picByName(xml: string, name: string): string {
  const start = xml.indexOf(`name="${name}"`);
  if (start < 0) throw new Error(`未找到图片 ${name}`);
  const open = xml.lastIndexOf("<p:pic>", start);
  const end = xml.indexOf("</p:pic>", start);
  return xml.slice(open, end + "</p:pic>".length);
}

describe("native PPTX output: lines, presets, groups, table styles, image styles", () => {
  it("writes deterministic native connectors, groups and styled pictures/tables", async () => {
    const first = await build();
    const second = await build();
    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true);
    const { zip } = first;
    const slide1 = strFromU8(zip["ppt/slides/slide1.xml"]!);
    const slide2 = strFromU8(zip["ppt/slides/slide2.xml"]!);
    const rels1 = strFromU8(zip["ppt/slides/_rels/slide1.xml.rels"]!);

    // 原生直线连接符 + 起止箭头端点。
    const flat = byName(slide1, "p:cxnSp", "arrow-flat");
    expect(flat).toContain('<a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom>');
    expect(flat).toContain(`<a:off x="${emuFromPx(80)}" y="${emuFromPx(96)}"/><a:ext cx="${emuFromPx(200)}" cy="${emuFromPx(1)}"/>`);
    expect(flat).toContain('<a:headEnd type="oval" w="med" len="med"/>');
    expect(flat).toContain('<a:tailEnd type="stealth" w="med" len="med"/>');
    const diag = byName(slide1, "p:cxnSp", "arrow-diag");
    expect(diag).toContain('<a:xfrm flipH="1" flipV="1"><a:off');
    expect(diag).toContain('flipH="1"');
    expect(diag).toContain('flipV="1"');
    expect(diag).toContain('<a:headEnd type="diamond" w="med" len="med"/>');
    expect(diag).toContain('<a:tailEnd type="triangle" w="med" len="med"/>');
    expect(diag).toContain('<a:prstDash val="dash"/>');
    expect(diag).toContain(`<a:ext cx="${emuFromPx(280)}" cy="${emuFromPx(90)}"/>`);
    expect(slide1).not.toContain("custGeom\" fill=\"none\"");

    // 预置形状为原生自定义几何（不是图片）。
    const decision = byName(slide1, "p:sp", "preset:flowDecision");
    expect(decision).toContain("<a:custGeom>");
    expect(decision).toContain("<a:solidFill>");
    const cloud = byName(slide1, "p:sp", "preset:cloudCallout");
    expect(cloud).toContain("<a:custGeom>");

    // 原生组合：外层 + 内层嵌套 p:grpSp，局部坐标通过 chOff/chExt 映射。
    expect(slide1.match(/<p:grpSp>/g)?.length).toBe(2);
    const outerOrder = ['name="外层组合"', 'name="group-card"', 'name="内层组合"', 'name="group-dot"', 'name="group-image"', 'name="group-line"'].map((token) => slide1.indexOf(token));
    expect(outerOrder.every((index) => index >= 0)).toBe(true);
    expect([...outerOrder].sort((a, b) => a - b)).toEqual(outerOrder);
    const outerXfrm = `<a:off x="${emuFromPx(80)}" y="${emuFromPx(200)}"/><a:ext cx="${emuFromPx(520)}" cy="${emuFromPx(200)}"/><a:chOff x="0" y="0"/><a:chExt cx="${emuFromPx(520)}" cy="${emuFromPx(200)}"/>`;
    expect(slide1).toContain(`<p:grpSpPr><a:xfrm>${outerXfrm}</a:xfrm></p:grpSpPr>`);
    const innerXfrm = `<a:off x="${emuFromPx(260)}" y="${emuFromPx(10)}"/><a:ext cx="${emuFromPx(220)}" cy="${emuFromPx(120)}"/><a:chOff x="0" y="0"/><a:chExt cx="${emuFromPx(220)}" cy="${emuFromPx(120)}"/>`;
    expect(slide1).toContain(`<p:grpSpPr><a:xfrm>${innerXfrm}</a:xfrm></p:grpSpPr>`);
    const card = byName(slide1, "p:sp", "group-card");
    expect(card).toContain(`<a:off x="0" y="0"/><a:ext cx="${emuFromPx(230)}" cy="${emuFromPx(110)}"/>`);
    expect(card).toContain("<a:t>组合内卡片</a:t>");
    const groupLine = byName(slide1, "p:cxnSp", "group-line");
    expect(groupLine).toContain(`<a:off x="${emuFromPx(20)}" y="${emuFromPx(150)}"/>`);
    expect(groupLine).toContain('<a:tailEnd type="triangle" w="med" len="med"/>');

    // 增强原生表格：四边独立颜色/宽度/线型、padding margin、表头/条纹显式填充、合并占位。
    const tbl = byName(slide1, "p:graphicFrame", "增强原生表格");
    expect(tbl).toContain("<a:tbl>");
    expect(tbl).toContain("指标");
    expect(tbl).toContain("营业收入");
    const headCell = /<a:tc>[\s\S]*?指标[\s\S]*?<\/a:tc>/.exec(tbl)![0];
    expect(headCell).toContain(`<a:lnL w="${emuFromPx(4)}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:srgbClr val="B8A98F"/></a:solidFill><a:prstDash val="solid"/><a:round/></a:lnL>`);
    expect(headCell).toContain(`<a:lnT w="${emuFromPx(3)}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:srgbClr val="AE4229"/></a:solidFill><a:prstDash val="sysDot"/><a:round/></a:lnT>`);
    expect(headCell).toContain("<a:lnR><a:noFill/></a:lnR>");
    expect(headCell).toContain("<a:lnB><a:noFill/></a:lnB>");
    expect(headCell).toContain(`marL="${emuFromPx(14)}" marR="${emuFromPx(14)}" marT="${emuFromPx(10)}" marB="${emuFromPx(12)}"`);
    expect(headCell).toContain('<a:lnB><a:noFill/></a:lnB><a:solidFill><a:srgbClr val="AE4229"/></a:solidFill></a:tcPr>');
    const bodyCell = /<a:tc>[\s\S]*?4\.82[\s\S]*?<\/a:tc>/.exec(tbl)![0];
    expect(bodyCell).toContain(`<a:lnL w="${emuFromPx(2)}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:srgbClr val="B8A98F"/></a:solidFill><a:prstDash val="dash"/><a:round/></a:lnL>`);
    expect(bodyCell).toContain(`marL="${emuFromPx(8)}" marR="${emuFromPx(8)}" marT="${emuFromPx(8)}" marB="${emuFromPx(8)}"`);
    expect(bodyCell).toContain('</a:lnB><a:solidFill><a:srgbClr val="FFFDF8"/></a:solidFill></a:tcPr>');
    const stripeCell = /<a:tc>[\s\S]*?0\.61[\s\S]*?<\/a:tc>/.exec(tbl)![0];
    // 第 3 行（行索引 2）为第二条表体行 → 使用 stripeFill。
    expect(stripeCell).toContain('</a:lnB><a:solidFill><a:srgbClr val="EFE6D6"/></a:solidFill></a:tcPr>');
    expect(tbl).toContain('rowSpan="2"');
    expect(tbl).toContain('gridSpan="2"');
    expect(tbl).toContain('hMerge="1"');
    expect(tbl).toContain('vMerge="1"');

    // 图片：原生几何蒙版（prstGeom / custGeom）、边框 a:ln、阴影 effectLst、alt descr。
    expect(slide1.match(/<p:pic>/g)?.length).toBe(4);
    expect(rels1).toContain("../media/image1.png");
    const rounded = picByName(slide1, "img-rounded");
    expect(rounded).toContain('descr="圆角图片"');
    expect(rounded).toContain('<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 15000"/></a:avLst></a:prstGeom>');
    expect(rounded).toContain(`<a:ln w="${emuFromPx(3)}" cap="flat"><a:solidFill><a:srgbClr val="AE4229"/></a:solidFill>`);
    expect(rounded).toContain('<a:outerShdw blurRad="' + emuFromPx(16) + '"');
    expect(rounded).toContain("<p:blipFill>");
    const groupedPic = picByName(slide1, "group-image");
    expect(groupedPic).toContain('<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>');
    expect(groupedPic).toContain(`<a:ln w="${emuFromPx(3)}" cap="flat">`);
    const star = picByName(slide1, "img-star");
    expect(star).toContain("<a:custGeom>");
    expect(star).toContain(`<a:ln w="${emuFromPx(2)}" cap="flat"><a:solidFill><a:srgbClr val="B8A98F"/></a:solidFill>`);
    const custom = picByName(slide1, "img-custom");
    expect(custom).toContain("<a:custGeom>");
    expect(custom).toContain('<a:prstDash val="sysDot"/>');
    // 组内图片的 xfrm 为组局部坐标（90,10）。
    expect(groupedPic).toContain(`<a:off x="${emuFromPx(90)}" y="${emuFromPx(10)}"/>`);
  });

  it("keeps Stack/Row/Grid transparent while emitting native positioned children and groups", async () => {
    const { zip } = await build();
    const slide = strFromU8(zip["ppt/slides/slide2.xml"]!);
    for (const containerId of ['name="stk"', 'name="rw"', 'name="gr"']) expect(slide).not.toContain(containerId);
    // Stack：子项纵向堆叠（y = 70, 70+80+14）。
    const stackA = byName(slide, "p:sp", "stack-a");
    expect(stackA).toContain(`<a:off x="${emuFromPx(80)}" y="${emuFromPx(70)}"/><a:ext cx="${emuFromPx(420)}" cy="${emuFromPx(80)}"/>`);
    expect(stackA).toContain("<a:t>Stack 子卡片</a:t>");
    const stackB = byName(slide, "p:sp", "stack-b");
    expect(stackB).toContain(`<a:off x="${emuFromPx(80)}" y="${emuFromPx(164)}"/><a:ext cx="${emuFromPx(420)}" cy="${emuFromPx(50)}"/>`);
    // Row：固定宽 + 自动瓜分剩余宽 + 默认 stretch 高；组保持原生 p:grpSp。
    expect(slide.match(/<p:grpSp>/g)?.length).toBe(1);
    expect(slide).toContain(`<a:off x="${emuFromPx(80)}" y="${emuFromPx(310)}"/><a:ext cx="${emuFromPx(280)}" cy="${emuFromPx(150)}"/><a:chOff x="0" y="0"/><a:chExt cx="${emuFromPx(280)}" cy="${emuFromPx(150)}"/>`);
    const rowGroupChild = byName(slide, "p:sp", "row-group-rect");
    expect(rowGroupChild).toContain(`<a:off x="${emuFromPx(10)}" y="${emuFromPx(10)}"/>`);
    const rowB = byName(slide, "p:sp", "row-b");
    expect(rowB).toContain(`<a:off x="${emuFromPx(380)}" y="${emuFromPx(310)}"/><a:ext cx="${emuFromPx(300)}" cy="${emuFromPx(150)}"/>`);
    const rowAuto = byName(slide, "p:sp", "row-auto");
    expect(rowAuto).toContain(`<a:off x="${emuFromPx(700)}" y="${emuFromPx(310)}"/><a:ext cx="${emuFromPx(420)}" cy="${emuFromPx(150)}"/>`);
    // Grid：3 列等分 + 列/行间距 + 同行等高。
    const colW = (1040 - 24 * 2) / 3;
    const g1 = byName(slide, "p:sp", "grid-1");
    expect(g1).toContain(`<a:off x="${emuFromPx(80)}" y="${emuFromPx(510)}"/><a:ext cx="${emuFromPx(colW)}" cy="${emuFromPx(70)}"/>`);
    const g2 = byName(slide, "p:sp", "grid-2");
    expect(g2).toContain(`<a:off x="${emuFromPx(80 + colW + 24)}" y="${emuFromPx(510)}"/><a:ext cx="${emuFromPx(colW)}" cy="${emuFromPx(70)}"/>`);
    const g5 = byName(slide, "p:sp", "grid-5");
    expect(g5).toContain(`<a:off x="${emuFromPx(80 + colW + 24)}" y="${emuFromPx(510 + 70 + 12)}"/><a:ext cx="${emuFromPx(colW)}" cy="${emuFromPx(70)}"/>`);
  });

  it("rejects unsupported group opacity on native tables/charts instead of faking alpha", async () => {
    const doc = defineDeck({ title: "Group opacity guard", theme: atelierTheme }, [
      section("main", {}, [
        defineSlide({ id: "p" }, [
          group("fade", [40, 40, 420, 160], [table([100, 100], [[cell("A"), cell("B")]], { id: "inner-table", box: [0, 0, 300, 100] })], { opacity: 0.5 }),
        ]),
      ]),
    ]);
    const assets = loadAssets(doc, SMOKE_DIR);
    const fonts = await loadThemeFonts(doc.theme, assets);
    const result = await compileDeck(doc, { assets, fonts });
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    await expect(writePptx(result.scene, { fonts, images: assets })).rejects.toBeInstanceOf(PptxUnsupportedError);
  });
});
