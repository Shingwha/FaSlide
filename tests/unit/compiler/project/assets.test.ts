import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { DeckDoc } from "@faslide/core";
import { loadAssets } from "@faslide/compiler";

const GIF = Uint8Array.from(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("project assets", () => {
  it("loads local image metadata and confines references to the project root", () => {
    const root = mkdtempSync(join(tmpdir(), "faslide-assets-"));
    dirs.push(root);
    const project = join(root, "project");
    mkdirSync(join(project, "assets"), { recursive: true });
    writeFileSync(join(project, "assets", "inside.gif"), GIF);
    writeFileSync(join(root, "outside.gif"), GIF);
    const assets = ["assets/inside.gif", "../outside.gif", join(root, "outside.gif")];
    const doc = {
      schema: 1,
      meta: { title: "asset test" },
      size: { width: 1280, height: 720 },
      theme: { name: "test", fontFaces: {} },
      sections: [{
        id: "s",
        slides: [{
          id: "p",
          nodes: assets.map((asset, index) => ({
            kind: "picture",
            id: `img-${index}`,
            frame: { x: 0, y: 0, width: 1, height: 1 },
            asset,
            fit: "contain",
          })),
        }],
      }],
    } as unknown as DeckDoc;

    const loaded = loadAssets(doc, project);
    expect([...loaded.keys()]).toEqual(["assets/inside.gif"]);
    expect(loaded.get("assets/inside.gif")).toMatchObject({
      kind: "image",
      mime: "image/gif",
      width: 1,
      height: 1,
    });
  });
});
