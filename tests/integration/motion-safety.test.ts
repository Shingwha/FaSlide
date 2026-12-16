import { coolTestTheme } from "../helpers/theme";

import { describe, expect, it } from "vitest";
import { defineDeck, defineSlide, formulaRun, group, motion, p, roundRect, section, table, cell } from "@faslide/sdk";
import { compileDeck, loadThemeFonts } from "@faslide/compiler";
import { writePptx } from "@faslide/pptx";
import { strFromU8, unzipSync } from "@faslide/core/zip";

async function compile(doc: ReturnType<typeof defineDeck>) {
  return compileDeck(doc, { fonts: await loadThemeFonts(doc.theme, new Map()), assets: new Map() });
}

describe("motion/export safety contracts", () => {
  it("animates a native group and registers its group id in p:timing", async () => {
    const doc = defineDeck({ title: "group motion", theme: coolTestTheme }, [
      section("s", {}, [defineSlide({ id: "p", animations: [motion("badge-group", "zoom", { duration: 400 })] }, [
        group("badge-group", [100, 100, 240, 120], [roundRect({ id: "badge-bg", box: [0, 0, 240, 120], radius: 20, fill: "surface" })]),
      ])]),
    ]);
    const built = await compile(doc);
    expect(built.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const bytes = await writePptx(built.scene, { fonts: await loadThemeFonts(doc.theme, new Map()), images: new Map() });
    const slide = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    const groupId = slide.match(/<p:grpSp><p:nvGrpSpPr><p:cNvPr id="(\d+)" name="badge-group"/)?.[1];
    expect(groupId).toBeTruthy();
    expect(slide).toContain(`<p:spTgt spid="${groupId}"/>`);
    expect(slide).not.toContain(`<p:bldP spid="${groupId}"`);
  });

  it("rejects animating formula-wrapped tables before writing a corrupt PPTX", async () => {
    const doc = defineDeck({ title: "formula target", theme: coolTestTheme }, [
      section("s", {}, [defineSlide({ id: "p", animations: [motion("formula-table", "wipe", { duration: 400 })] }, [
        table([100, 100], [[cell("公式"), cell("结果")], [cell([p(formulaRun("x^2"))]), cell("ok")]], { id: "formula-table", box: [100, 100, 400, 140], headerRows: 1 }),
      ])]),
    ]);
    const built = await compile(doc);
    const error = built.diagnostics.find((d) => d.code === "MOTION_TARGET_UNSUPPORTED" && d.nodeId === "formula-table");
    expect(error?.message).toContain("公式");
    expect(error?.message).toContain("普通元素");
  });

  it("rejects animating a group that contains a formula-bearing descendant", async () => {
    const doc = defineDeck({ title: "group formula target", theme: coolTestTheme }, [
      section("s", {}, [defineSlide({ id: "p", animations: [motion("outer", "fadeIn", { duration: 400 })] }, [
        group("outer", [80, 80, 320, 180], [
          group("formula-badge", [20, 20, 280, 120], [
            roundRect({ id: "badge-bg", box: [0, 0, 280, 120], radius: 16, fill: "surface" }),
            { kind: "formula", id: "inline-formula-child", frame: { x: 20, y: 20, width: 240, height: 80 }, latex: "a^2+b^2=c^2" },
          ]),
        ]),
      ])]),
    ]);
    const built = await compile(doc);
    const error = built.diagnostics.find((d) => d.code === "MOTION_TARGET_UNSUPPORTED" && d.nodeId === "outer");
    expect(error?.message).toContain("子组合");
  });
});
