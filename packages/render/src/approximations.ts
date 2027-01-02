import { diagnostic, PREVIEW_FIDELITY, type Diagnostic } from "@faslide/contracts";
import type { Scene } from "@faslide/ir";

type FidelityKey = keyof typeof PREVIEW_FIDELITY;

function scan(value: unknown, found: Set<FidelityKey>): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) scan(item, found);
    return;
  }
  const record = value as Record<string, unknown>;
  if (record.kind === "pattern") found.add("pattern");
  if (record.glow && typeof record.glow === "object") found.add("glow");
  if (record.kind === "chart") found.add("chart");
  if (record.kind === "chartex") found.add("chartex");
  if (record.kind === "equation") found.add("equation");
  if (record.kind === "radialGradient") {
    const focus = record.focus as { x?: number; y?: number } | undefined;
    if (focus && ((focus.x ?? 0.5) !== 0.5 || (focus.y ?? 0.5) !== 0.5)) found.add("radialFocus");
  }
  for (const child of Object.values(record)) scan(child, found);
}

/** Warn on pages whose browser preview approximates native DrawingML effects (see PREVIEW_FIDELITY). */
export function previewApproximationDiagnostics(scene: Scene, pageIds?: ReadonlySet<string>): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const page of scene.pages) {
    if (pageIds && !pageIds.has(page.id)) continue;
    const found = new Set<FidelityKey>();
    scan(page, found);
    if (!found.size) continue;
    const keys = [...found];
    const labels = keys.map((key) => PREVIEW_FIDELITY[key].label);
    const notes = keys.map((key) => `${PREVIEW_FIDELITY[key].label}: ${PREVIEW_FIDELITY[key].note}`);
    out.push(diagnostic(
      "warning",
      "PREVIEW_APPROXIMATION",
      `Page ${page.id} preview approximates ${labels.join(", ")}.`,
      {
        phase: "render",
        locator: { slideId: page.id, slideNumber: page.index + 1 },
        details: { features: keys.map((key) => PREVIEW_FIDELITY[key].id), labels, notes },
      },
    ));
  }
  return out;
}
