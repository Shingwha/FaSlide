/**
 * Emit the animated verification deck under dist/tmp/motion-verify for real desktop PowerPoint
 * acceptance (scripts/verify-pptx.ps1 + COM read-back of TimeLine.MainSequence / transitions).
 *
 * Run: npx tsx tests/manual/motion-powerpoint.ts [outDir]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildMotionDeck, compileToPptx } from "../helpers/motion-fixtures";

const outDir = resolve(process.argv[2] ?? "dist/tmp/motion-verify");
mkdirSync(outDir, { recursive: true });
const built = await compileToPptx(buildMotionDeck());
const errors = built.diagnostics.filter((item) => item.severity === "error");
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
const outPath = resolve(outDir, "motion-sample.pptx");
writeFileSync(outPath, built.bytes);
writeFileSync(resolve(outDir, "scene.json"), JSON.stringify(built.scene, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      outPath,
      bytes: built.bytes.length,
      pages: built.scene.pages.length,
      transitions: built.scene.pages.map((page) => page.transition),
      animationsPerPage: built.scene.pages.map((page) => page.motion?.animations.length ?? 0),
      warnings: built.diagnostics.map((item) => `${item.code}: ${item.message}`),
    },
    null,
    2,
  ),
);
