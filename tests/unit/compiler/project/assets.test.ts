import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { DeckDoc } from "@faslide/core";
import { imageSizeAndMime, loadAssets } from "../../../../packages/compiler/src/project/assets";

const GIF = Uint8Array.from(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function deckWithImages(...assets: string[]): DeckDoc {
  return {
    schema: 1,
    meta: { title: "asset test" },
    size: { width: 1280, height: 720 },
    theme: { name: "test", fontFaces: {} },
    sections: [{
      id: "s",
      slides: [{
        id: "p",
        nodes: assets.map((asset, index) => ({ kind: "image" as const, id: `img-${index}`, frame: { x: 0, y: 0, width: 1, height: 1 }, asset, fit: "contain" as const })),
      }],
    }],
  } as unknown as DeckDoc;
}

describe("project image assets", () => {
  it("recognizes GIF dimensions and MIME", () => {
    expect(imageSizeAndMime(GIF)).toEqual({ width: 1, height: 1, mime: "image/gif", ext: "gif" });
  });

  it("reads project-local images and rejects references outside the project directory", () => {
    const root = mkdtempSync(join(tmpdir(), "sf-assets-"));
    dirs.push(root);
    const project = join(root, "project");
    mkdirSync(join(project, "assets"), { recursive: true });
    writeFileSync(join(project, "assets", "inside.gif"), GIF);
    writeFileSync(join(root, "outside.gif"), GIF);
    writeFileSync(join(root, "outside.ttf"), new Uint8Array([0, 1, 0, 0]));
    const loaded = loadAssets(deckWithImages("assets/inside.gif", "../outside.gif", join(root, "outside.gif")), project);
    expect([...loaded.keys()]).toEqual(["assets/inside.gif"]);
  });
});
