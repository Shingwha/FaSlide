import { diagnostic, type Diagnostic } from "@faslide/contracts";
import type { Scene } from "@faslide/ir";

interface Approximations {
  pattern: boolean;
  glow: boolean;
}

function scan(value: unknown): Approximations {
  if (!value || typeof value !== "object") return { pattern: false, glow: false };
  if (Array.isArray(value)) {
    let pattern = false;
    let glow = false;
    for (const item of value) {
      const nested = scan(item);
      pattern ||= nested.pattern;
      glow ||= nested.glow;
    }
    return { pattern, glow };
  }
  const record = value as Record<string, unknown>;
  let pattern = record.kind === "pattern";
  let glow = !!record.glow && typeof record.glow === "object";
  for (const child of Object.values(record)) {
    const nested = scan(child);
    pattern ||= nested.pattern;
    glow ||= nested.glow;
  }
  return { pattern, glow };
}

/** Warn on pages whose browser preview approximates native DrawingML effects. */
export function previewApproximationDiagnostics(scene: Scene, pageIds?: ReadonlySet<string>): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const page of scene.pages) {
    if (pageIds && !pageIds.has(page.id)) continue;
    const { pattern, glow } = scan(page.nodes);
    if (!pattern && !glow) continue;
    const features = [glow ? "glow" : null, pattern ? "pattern fill" : null].filter(Boolean).join(" and ");
    out.push(diagnostic(
      "warning",
      "PREVIEW_APPROXIMATION",
      `Page ${page.id} uses ${features}; the PNG preview approximates these effects and may differ from PowerPoint.`,
      { pageId: page.id },
    ));
  }
  return out;
}
