// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Scene } from "@faslide/ir";

import { loadSceneFonts, renderScenePage } from "@faslide/scene-web";

vi.mock("../../../packages/scene-web/src/resource-cache", () => ({
  fetchFontBytes: vi.fn(async () => new ArrayBuffer(8)),
}));

class MockFontFace {
  static instances: MockFontFace[] = [];
  readonly family: string;
  readonly weight: string;
  readonly style: string;
  status: FontFaceLoadStatus = "unloaded";

  constructor(family: string, _source: unknown, descriptors: FontFaceDescriptors = {}) {
    this.family = family;
    this.weight = String(descriptors.weight ?? 400);
    this.style = String(descriptors.style ?? "normal");
  }

  async load(): Promise<FontFace> {
    this.status = "loaded";
    return this as unknown as FontFace;
  }
}

function fontScene(hash = "a".repeat(64)): Scene {
  return {
    schema: 2,
    name: "Font isolation",
    size: { width: 1280, height: 720 },
    meta: { title: "Font isolation" },
    fontEmbedding: "subset",
    assets: {
      fonts: {
        body: {
          id: "body",
          family: "Host Serif",
          weight: 400,
          style: "normal",
          format: "ttf",
          source: "test",
          embed: true,
          hash,
        },
      },
      images: {},
    },
    pages: [{
      id: "page",
      index: 0,
      background: [{ kind: "solid", color: "#ffffff" }],
      nodes: [{
        id: "text",
        kind: "shape",
        frame: { x: 20, y: 20, width: 400, height: 80 },
        layer: "content",
        opacity: 1,
        geometry: { kind: "rect" },
        text: {
          role: "body",
          align: "left",
          verticalAlign: "top",
          inset: { top: 0, right: 0, bottom: 0, left: 0 },
          fit: "fixed",
          contentHeight: 24,
          paragraphs: [{
            role: "body",
            align: "left",
            spaceBefore: 0,
            spaceAfter: 0,
            logicalRuns: [],
            lines: [{
              x: 0,
              top: 0,
              width: 200,
              height: 24,
              baseline: 18,
              fontSize: 16,
              spans: [{
                text: "Isolated",
                fontFaceId: "body",
                fontFamily: "Host Serif",
                fontSize: 16,
                fontWeight: 400,
                italic: false,
                underline: false,
                strike: false,
                color: "#111111",
                tracking: 0,
                kerning: false,
                x: 0,
                width: 80,
                glyphs: [],
              }],
            }],
          }],
        },
      }],
    }],
  };
}

describe("scene font isolation", () => {
  beforeEach(() => {
    MockFontFace.instances = [];
    vi.stubGlobal("FontFace", MockFontFace);
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: {
        add: (face: FontFace) => MockFontFace.instances.push(face as unknown as MockFontFace),
        ready: Promise.resolve(),
      } as unknown as FontFaceSet,
    });
  });

  it("registers web fonts under an isolated family instead of the host family", async () => {
    await loadSceneFonts(fontScene(), { fonts: { body: "/fonts/host-serif.ttf" } });

    expect(MockFontFace.instances).toHaveLength(1);
    expect(MockFontFace.instances[0]!.family).not.toBe("Host Serif");
    expect(MockFontFace.instances[0]!.family).toMatch(/^__faslide_scene_/);
  });

  it("renders scene text with the isolated family and keeps the original as fallback", () => {
    const page = renderScenePage(fontScene(), 0, { fonts: { body: "/fonts/host-serif.ttf" } });
    const span = page.querySelector(".sf-span") as HTMLElement;

    expect(span.style.fontFamily).toContain("__faslide_scene_");
    expect(span.style.fontFamily).toContain("Host Serif");
  });
});
