import { describe, expect, it } from "vitest";
import { createStarterDeck } from "@faslide/sdk";
import { setTypeRoleLibraryFont, updateTypeRole } from "../../apps/studio/src/editor";

describe("Studio font library theme edits", () => {
  it("adds a deterministic library face for a role, then prunes it when no longer used", () => {
    const original = createStarterDeck("Fonts");
    expect(Object.keys(original.theme.fontFaces)).toEqual(["lib.MiSans-Regular"]);
    expect(Object.keys(original.theme.fontStacks).sort()).toEqual(["body", "emphasis", "heading", "mono"]);
    const applied = setTypeRoleLibraryFont(original, "body", { family: "LXGW WenKai", file: "LXGWWenKai-Regular.ttf", format: "ttf", weight: 400, italic: false });
    const stack = applied.theme.fontStacks[applied.theme.type.body!.font]!;
    expect(stack.latin).toBe("lib.LXGWWenKai-Regular");
    expect(applied.theme.fontFaces[stack.latin]).toMatchObject({ family: "LXGW WenKai", format: "ttf", source: "builtin:LXGWWenKai-Regular.ttf", embed: true });
    expect(applied.theme.type.lead!.font).toBe("body");
    const switched = updateTypeRole(applied, "body", { font: "body" });
    expect(switched.theme.type.body!.font).toBe("body");
    expect(switched.theme.fontStacks["lib.LXGWWenKai-Regular"]).toBeUndefined();
    expect(switched.theme.fontFaces["lib.LXGWWenKai-Regular"]).toBeUndefined();
  });

  it("reuses existing built-in faces for matching files and records OTF format", () => {
    const original = createStarterDeck("Fonts");
    const serif = setTypeRoleLibraryFont(original, "display", { family: "Source Han Serif CN", file: "SourceHanSerifCN.ttf", format: "ttf", weight: 400, italic: false });
    expect(serif.theme.type.display!.font).toBe("lib.SourceHanSerifCN");
    const reused = setTypeRoleLibraryFont(serif, "h1", { family: "Source Han Serif CN", file: "SourceHanSerifCN.ttf", format: "ttf", weight: 400, italic: false });
    expect(reused.theme.type.h1!.font).toBe("lib.SourceHanSerifCN");
    expect(Object.keys(reused.theme.fontFaces).filter((id) => id.startsWith("lib.")).sort()).toEqual(["lib.MiSans-Regular", "lib.SourceHanSerifCN"]);
    const otf = setTypeRoleLibraryFont(original, "body", { family: "xiaowei", file: "zcoolxiaoweiLOGO.otf", format: "otf", weight: 400, italic: false });
    const stack = otf.theme.fontStacks[otf.theme.type.body!.font]!;
    expect(otf.theme.fontFaces[stack.latin]).toMatchObject({ format: "otf", family: "xiaowei", source: "builtin:zcoolxiaoweiLOGO.otf" });
  });
});
