import { describe, expect, it } from "vitest";
import { emuFromPx } from "@faslide/core";
import { chartFrameXml } from "../../../../packages/compiler/src/charts/index";
import { A_NS, C_NS, CHART_URI, P_NS, R_NS } from "../../../../packages/compiler/src/charts/xml";
import { sceneChart } from "./helpers/fixtures";
import { descendants, must, opt, parseXml, path } from "./helpers/xml";

describe("chartFrameXml · p:graphicFrame 片段", () => {
  it("标准结构：nvGraphicFramePr → xfrm → graphic；命名空间齐全、可独立解析", () => {
    const node = sceneChart({ name: "Revenue chart" });
    const xml = chartFrameXml(node, { shapeId: 7, relId: "rId3" });
    expect(xml.startsWith("<p:graphicFrame")).toBe(true);
    expect(xml.startsWith("<?xml")).toBe(false);
    const root = parseXml(xml);
    expect(root.name).toBe("p:graphicFrame");
    expect(root.attrs["xmlns:p"]).toBe(P_NS);
    expect(root.attrs["xmlns:a"]).toBe(A_NS);
    expect(root.children.map((item) => item.name)).toEqual(["p:nvGraphicFramePr", "p:xfrm", "a:graphic"]);

    const nv = must(root, "p:nvGraphicFramePr");
    expect(nv.children.map((item) => item.name)).toEqual(["p:cNvPr", "p:cNvGraphicFramePr", "p:nvPr"]);
    const cNvPr = must(nv, "p:cNvPr");
    expect(cNvPr.attrs).toEqual({ id: "7", name: "Revenue chart" });
    expect(cNvPr.children).toHaveLength(0);
    const locks = path(nv, "p:cNvGraphicFramePr", "a:graphicFrameLocks");
    expect(locks.attrs).toEqual({ noGrp: "1" });
    expect(must(nv, "p:nvPr").children).toEqual([]);

    const graphic = must(root, "a:graphic");
    expect(graphic.children.map((item) => item.name)).toEqual(["a:graphicData"]);
    const graphicData = must(graphic, "a:graphicData");
    expect(graphicData.attrs.uri).toBe(CHART_URI);
    expect(graphicData.attrs.uri).toBe("http://schemas.openxmlformats.org/drawingml/2006/chart");
    expect(graphicData.children.map((item) => item.name)).toEqual(["c:chart"]);
    const chart = must(graphicData, "c:chart");
    expect(chart.attrs).toEqual({
      "xmlns:c": C_NS,
      "xmlns:r": R_NS,
      "r:id": "rId3",
    });
    expect(chart.children).toHaveLength(0);
  });

  it("frame 逻辑 px × 9525 直接写入 p:xfrm 下的 a:off/a:ext（不能多包一层 a:xfrm）", () => {
    const frame = { x: 64, y: 120.5, width: 640.5, height: 360 };
    const node = sceneChart({ frame });
    const root = parseXml(chartFrameXml(node, { shapeId: 2, relId: "rId1" }));
    const xfrm = must(root, "p:xfrm");
    expect(xfrm.children.map((item) => item.name)).toEqual(["a:off", "a:ext"]);
    const off = must(xfrm, "a:off");
    const ext = must(xfrm, "a:ext");
    expect(off.attrs).toEqual({ x: String(emuFromPx(frame.x)), y: String(emuFromPx(frame.y)) });
    expect(ext.attrs).toEqual({ cx: String(emuFromPx(frame.width)), cy: String(emuFromPx(frame.height)) });
    expect(off.attrs.x).toBe("609600");
    expect(off.attrs.y).toBe(String(Math.round(120.5 * 9525)));
    expect(ext.attrs.cx).toBe(String(Math.round(640.5 * 9525)));
    expect(ext.attrs.cy).toBe("3429000");
    expect(descendants(root, "a:xfrm")).toHaveLength(0);
  });

  it("name 取 node.name ?? node.id；缺省 name 用 id；支持零点/负坐标与精确小数取整", () => {
    const named = sceneChart({ id: "chart-42", frame: { x: -10, y: 0, width: 0.5, height: 33.333 } });
    delete named.name;
    const noName = named;
    expect("name" in noName).toBe(false);
    const root = parseXml(chartFrameXml(noName, { shapeId: 1, relId: "rId1" }));
    expect(must(must(root, "p:nvGraphicFramePr"), "p:cNvPr").attrs).toEqual({ id: "1", name: "chart-42" });
    const off = path(root, "p:xfrm", "a:off");
    const ext = path(root, "p:xfrm", "a:ext");
    expect(off.attrs).toEqual({ x: String(Math.round(-10 * 9525)), y: "0" });
    expect(ext.attrs).toEqual({ cx: String(Math.round(0.5 * 9525)), cy: String(Math.round(33.333 * 9525)) });
    // 空字符串 name 不被 ?? 回退（显式命名优先）
    const emptyName = sceneChart({ id: "chart-empty", name: "" });
    expect(must(must(parseXml(chartFrameXml(emptyName, { shapeId: 1, relId: "rId1" })), "p:nvGraphicFramePr"), "p:cNvPr").attrs.name).toBe("");
  });

  it("属性转义：name 与 relId 中的 & < > 引号被编码，解析后还原", () => {
    const name = `R&D <"Q1"> 'chart' 中文`;
    const node = sceneChart({ name });
    const xml = chartFrameXml(node, { shapeId: 12, relId: "rId&1" });
    expect(xml).toContain("R&amp;D &lt;&quot;Q1&quot;&gt; &apos;chart&apos; 中文");
    expect(xml).toContain('r:id="rId&amp;1"');
    const root = parseXml(xml);
    expect(must(must(root, "p:nvGraphicFramePr"), "p:cNvPr").attrs.name).toBe(name);
    expect(path(root, "a:graphic", "a:graphicData", "c:chart").attrs["r:id"]).toBe("rId&1");
  });

  it("opacity !== 1 一律抛错（不静默忽略）；opacity 1 正常", () => {
    for (const opacity of [0, 0.5, 0.999, 1.001, Number.NaN, undefined as unknown as number]) {
      const node = sceneChart({ opacity });
      expect(() => chartFrameXml(node, { shapeId: 3, relId: "rId1" })).toThrow(/opacity/);
    }
    expect(() => chartFrameXml(sceneChart({ opacity: 1 }), { shapeId: 3, relId: "rId1" })).not.toThrow();
  });

  it("非法 shapeId/relId/节点类型/frame 抛清晰错误", () => {
    const node = sceneChart();
    expect(() => chartFrameXml(node, { shapeId: 0, relId: "rId1" })).toThrow(RangeError);
    expect(() => chartFrameXml(node, { shapeId: 1.2, relId: "rId1" })).toThrow(RangeError);
    expect(() => chartFrameXml(node, { shapeId: 1, relId: "" })).toThrow(/relId/);
    expect(() => chartFrameXml({ ...node, kind: "shape" as never }, { shapeId: 1, relId: "rId1" })).toThrow(/kind="chart"/);
    expect(() => chartFrameXml({ ...node, frame: { x: Number.NaN, y: 0, width: 10, height: 10 } }, { shapeId: 1, relId: "rId1" })).toThrow(/frame/);
  });

  it("不修改输入节点，输出确定性：相同输入两次字符串完全一致", () => {
    const node = sceneChart();
    const snapshot = JSON.stringify(node);
    const a = chartFrameXml(node, { shapeId: 5, relId: "rId2" });
    const b = chartFrameXml(node, { shapeId: 5, relId: "rId2" });
    expect(a).toBe(b);
    expect(JSON.stringify(node)).toBe(snapshot);
    expect(opt(parseXml(a), "p:graphicFrame")).toBeUndefined();
  });
});
