import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TINY_DISPLAY_TTF, TINY_TTF } from "./fonts";

/**
 * Seed an isolated FASLIDE_HOME with the fixture fonts so CLI and project tests never read from or
 * write to the developer's real cache, download fonts, or require network access.
 */
export function useTinyFontCache(): () => void {
  const home = mkdtempSync(join(tmpdir(), "faslide-test-home-"));
  const fonts = join(home, "assets", "fonts");
  mkdirSync(fonts, { recursive: true });
  writeFileSync(join(fonts, "MiSans-Regular.ttf"), TINY_TTF);
  writeFileSync(join(fonts, "SourceHanSerifCN.ttf"), TINY_DISPLAY_TTF);
  const previous = process.env.FASLIDE_HOME;
  process.env.FASLIDE_HOME = home;
  return () => {
    if (previous === undefined) delete process.env.FASLIDE_HOME;
    else process.env.FASLIDE_HOME = previous;
    rmSync(home, { recursive: true, force: true });
  };
}
