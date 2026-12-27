import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { DeckDoc } from "@faslide/ir";

import { loadAssets } from "@faslide/compiler";

const GIF = Uint8Array.from(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("project assets", () => {
  it("loads static SVG metadata from viewBox or physical units", () => {
    const root = mkdtempSync(join(tmpdir(), "faslide-assets-svg-"));
    dirs.push(root);
    const project = join(root, "project");
    mkdirSync(join(project, "assets"), { recursive: true });
    writeFileSync(join(project, "assets", "vector.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><path d="M0 0h320v180H0z" fill="#123456"/></svg>');
    writeFileSync(join(project, "assets", "physical.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="2in" height="1in"><circle cx="48" cy="48" r="40"/></svg>');
    const doc = imageDoc(["assets/vector.svg", "assets/physical.svg"]);

    const loaded = loadAssets(doc, project);
    expect(loaded.get("assets/vector.svg")).toMatchObject({ kind: "image", mime: "image/svg+xml", width: 320, height: 180 });
    expect(loaded.get("assets/physical.svg")).toMatchObject({ kind: "image", mime: "image/svg+xml", width: 192, height: 96 });
  });

  it("rejects malformed, active, and externally referential SVG assets", () => {
    const root = mkdtempSync(join(tmpdir(), "faslide-assets-svg-unsafe-"));
    dirs.push(root);
    const project = join(root, "project");
    mkdirSync(join(project, "assets"), { recursive: true });
    const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">${body}</svg>`;
    writeFileSync(join(project, "assets", "script.svg"), svg('<script>alert(1)</script>'));
    writeFileSync(join(project, "assets", "external.svg"), svg('<use href="https://example.com/sprite.svg#icon"/>'));
    writeFileSync(join(project, "assets", "style.svg"), svg('<style>@import "https://example.com/theme.css";</style>'));
    writeFileSync(join(project, "assets", "doctype.svg"), '<!DOCTYPE svg [<!ENTITY x "boom">]><svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><text>&x;</text></svg>');
    writeFileSync(join(project, "assets", "broken.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path d="M0 0"></svg>');
    const doc = imageDoc(["assets/script.svg", "assets/external.svg", "assets/style.svg", "assets/doctype.svg", "assets/broken.svg"]);

    expect([...loadAssets(doc, project).keys()]).toEqual([]);
  });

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

  function imageDoc(assets: string[]): DeckDoc {
    return {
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
  }
});
