import { describe, expect, it } from "vitest";
import { createStarterDeck } from "@faslide/sdk";
import { setTypeRoleLibraryFont, updateTypeRole } from "../../apps/studio/src/editor";

describe("Studio font library theme edits", () => {
  it("adds a deterministic library face for a role, then prunes it when no longer used", () => {
    const original = createStarterDeck("atelier", "Fonts");
    const applied = setTypeRoleLibraryFont(original, "body", { family: "LXGW WenKai", file: "LXGWWenKai-Regular.ttf", format: "ttf", weight: 400, italic: false });
    const stack = applied.theme.fontStacks[applied.theme.type.body!.font]!;
    expect(stack.latin).toBe("lib.LXGWWenKai-Regular");
    expect(applied.theme.fontFaces[stack.latin]).toMatchObject({ family: "LXGW WenKai", format: "ttf", source: "builtin:LXGWWenKai-Regular.ttf", embed: true });
    const switched = updateTypeRole(applied, "body", { font: "sans" });
    expect(switched.theme.type.body!.font).toBe("sans");
    expect(switched.theme.fontStacks["lib.LXGWWenKai-Regular"]).toBeUndefined();
    expect(switched.theme.fontFaces["lib.LXGWWenKai-Regular"]).toBeUndefined();
  });

  it("reuses existing built-in faces for matching files and records OTF format", () => {
    const original = createStarterDeck("signal", "Fonts");
    const serif = setTypeRoleLibraryFont(original, "body", { family: "Source Han Serif CN", file: "SourceHanSerifCN.ttf", format: "ttf", weight: 400, italic: false });
    expect(serif.theme.type.body!.font).toBe("serif");
    expect(Object.keys(serif.theme.fontFaces).filter((id) => id.startsWith("lib."))).toEqual([]);
    const otf = setTypeRoleLibraryFont(original, "body", { family: "xiaowei", file: "zcoolxiaoweiLOGO.otf", format: "otf", weight: 400, italic: false });
    const stack = otf.theme.fontStacks[otf.theme.type.body!.font]!;
    expect(otf.theme.fontFaces[stack.latin]).toMatchObject({ format: "otf", family: "xiaowei", source: "builtin:zcoolxiaoweiLOGO.otf" });
  });
});
