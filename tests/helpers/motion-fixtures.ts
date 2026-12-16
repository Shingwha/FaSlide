import type { ColorRole, CompileResult, DeckDoc, Scene } from "@faslide/core";
import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { compileDeck, loadThemeFonts } from "@faslide/compiler";
import { writePptx } from "@faslide/pptx";
import { animate, atelierTheme, defineDeck, motion, roundRect, section, slide, type BoxInput } from "@faslide/sdk";

function block(id: string, box: BoxInput, fill: ColorRole = "accent.base") {
  return roundRect({ id, box, radius: 16, fill, name: id });
}

/**
 * Comprehensive fixture used by unit tests and by the real-PowerPoint verification script.
 * Covers all six transitions, every supported effect family and the three start conditions.
 */
export function buildMotionDeck(): DeckDoc {
  return defineDeck({ title: "FaSlide 动效核验", theme: atelierTheme, language: "zh-CN", author: "FaSlide" }, [
    section("motion", { title: "Motion 核验" }, [
      slide(
        { id: "intro", name: "入场与切换", transition: "fade" },
        [
          block("title", [72, 56, 700, 96], "surface.inverse"),
          block("subtitle", [72, 172, 520, 52], "accent.soft"),
          block("card-left", [72, 270, 320, 200], "accent.base"),
          block("card-mid", [480, 270, 320, 200], "surface.subtle"),
          block("card-right", [888, 270, 320, 200], "ink.secondary"),
          block("badge", [960, 72, 220, 100], "accent.base"),
        ],
        [
          motion("title", "fadeIn", { duration: 600 }),
          motion("subtitle", "appear", { start: "withPrevious", delay: 200 }),
          animate("card-left", "flyIn", { start: "afterPrevious", from: "left", duration: 600, delay: 100 }),
          animate("card-mid", "flyIn", { start: "withPrevious", from: "bottom", duration: 600, delay: 100 }),
          motion("card-right", "wipe", { start: "afterPrevious", direction: "right", duration: 700 }),
          motion("badge", "zoom", { start: "onClick", duration: 500 }),
        ],
      ),
      slide(
        { id: "emphasis-exit", name: "强调与退出", transition: "push" },
        [
          block("pulse-box", [72, 96, 260, 150], "accent.base"),
          block("grow-box", [380, 96, 260, 150], "accent.soft"),
          block("spin-box", [688, 96, 260, 150], "surface.inverse"),
          block("fade-out-box", [72, 320, 260, 150], "accent.base"),
          block("fly-out-box", [380, 320, 260, 150], "accent.soft"),
          block("wipe-out-box", [688, 320, 260, 150], "surface.inverse"),
          block("zoom-out-box", [72, 520, 260, 120], "ink.secondary"),
          block("disappear-box", [380, 520, 260, 120], "accent.base"),
        ],
        [
          motion("pulse-box", "pulse", { duration: 400, scale: 1.12 }),
          motion("grow-box", "grow", { start: "afterPrevious", delay: 100, duration: 800, scale: 1.25 }),
          motion("spin-box", "spin", { start: "withPrevious", delay: 50, duration: 500, degrees: 180 }),
          motion("fade-out-box", "fadeOut", { start: "onClick", duration: 500 }),
          motion("fly-out-box", "flyOut", { start: "withPrevious", to: "right", duration: 500 }),
          motion("wipe-out-box", "wipeOut", { start: "afterPrevious", direction: "up", duration: 450 }),
          motion("zoom-out-box", "zoomOut", { start: "onClick", duration: 500 }),
          motion("disappear-box", "disappear", { start: "withPrevious" }),
        ],
      ),
      slide(
        { id: "paths", name: "运动路径", transition: "dissolve" },
        [
          block("mover-line", [100, 220, 180, 90], "accent.base"),
          block("mover-curve", [100, 420, 180, 90], "accent.soft"),
        ],
        [
          motion("mover-line", "motionPath", { duration: 1200, path: { segments: [{ type: "L", x: 0.5, y: 0 }] } }),
          motion("mover-curve", "motionPath", {
            start: "afterPrevious",
            duration: 1500,
            path: {
              origin: { x: 0, y: 0 },
              segments: [
                { type: "C", c1x: 0.1, c1y: -0.15, c2x: 0.3, c2y: -0.15, x: 0.4, y: 0 },
                { type: "L", x: 0.45, y: 0.1 },
              ],
            },
          }),
        ],
      ),
      slide(
        { id: "auto-start", name: "自动播放", transition: "wipe" },
        [
          block("auto-title", [72, 72, 560, 110], "surface.inverse"),
          block("auto-lead", [72, 240, 680, 80], "accent.soft"),
          block("auto-note", [72, 360, 600, 100], "accent.base"),
        ],
        [
          motion("auto-title", "fadeIn", { start: "afterPrevious", duration: 500 }),
          animate("auto-lead", "flyIn", { start: "afterPrevious", from: "right", duration: 500 }),
          motion("auto-note", "pulse", { start: "withPrevious", duration: 300, scale: 1.06 }),
        ],
      ),
      slide(
        { id: "directions", name: "方向变体", transition: "cover" },
        [
          block("fly-top", [72, 220, 180, 100], "accent.base"),
          block("fly-right", [300, 220, 180, 100], "accent.soft"),
          block("wipe-up", [540, 220, 180, 100], "surface.inverse"),
          block("wipe-down", [780, 220, 180, 100], "accent.base"),
          block("wipe-left", [1020, 220, 180, 100], "accent.soft"),
          block("fly-out-top", [300, 440, 180, 100], "surface.inverse"),
          block("fly-out-left", [540, 440, 180, 100], "accent.base"),
        ],
        [
          animate("fly-top", "flyIn", { from: "top", duration: 400 }),
          animate("fly-right", "flyIn", { start: "withPrevious", from: "right", duration: 400 }),
          motion("wipe-up", "wipe", { start: "withPrevious", direction: "up", duration: 400 }),
          motion("wipe-down", "wipe", { start: "withPrevious", direction: "down", duration: 400 }),
          motion("wipe-left", "wipe", { start: "withPrevious", direction: "left", duration: 400 }),
          animate("fly-out-top", "flyOut", { start: "onClick", to: "top", duration: 400 }),
          animate("fly-out-left", "flyOut", { start: "withPrevious", to: "left", duration: 400 }),
        ],
      ),
      slide(
        { id: "zoom-page", name: "缩放切换", transition: "zoom" },
        [
          block("grow-default", [180, 200, 280, 180], "accent.base"),
          block("fly-bottom", [620, 200, 280, 180], "accent.soft"),
          block("exit-bottom", [620, 440, 280, 140], "surface.inverse"),
        ],
        [
          motion("grow-default", "grow"),
          animate("fly-bottom", "flyIn", { start: "afterPrevious", duration: 500 }),
          animate("exit-bottom", "flyOut", { start: "onClick", to: "bottom", duration: 500 }),
        ],
      ),
    ]),
  ]);
}

export interface BuiltMotionFixture extends CompileResult {
  bytes: Uint8Array;
  zip: Record<string, Uint8Array>;
  slideXml: (slideIndex1Based: number) => string;
}

/** Compile and write the deck to memory (no files), returning the package and per-slide XML accessors. */
export async function compileToPptx(doc: DeckDoc): Promise<BuiltMotionFixture> {
  const assets = new Map();
  const fonts = await loadThemeFonts(doc.theme, assets);
  const result = await compileDeck(doc, { assets, fonts });
  const bytes = await writePptx(result.scene, { fonts, images: assets }, { deterministic: true, embedFonts: false });
  const zip = unzipSync(bytes) as Record<string, Uint8Array>;
  return {
    ...result,
    bytes,
    zip,
    slideXml: (slideIndex1Based: number) => {
      const part = zip[`ppt/slides/slide${slideIndex1Based}.xml`];
      if (!part) throw new Error(`missing slide${slideIndex1Based}.xml`);
      return strFromU8(part);
    },
  };
}

export async function compileOnly(doc: DeckDoc): Promise<CompileResult & { scene: Scene }> {
  const assets = new Map();
  const fonts = await loadThemeFonts(doc.theme, assets);
  return compileDeck(doc, { assets, fonts });
}
