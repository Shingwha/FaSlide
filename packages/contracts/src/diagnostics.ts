export type DiagnosticSeverity = "error" | "warning" | "info";
export type DiagnosticPhase = "authoring" | "compile" | "render" | "build";

/** File position for a diagnostic. Best-effort: only available for bundled project builds. */
export interface SourceLocation {
  file: string;
  line: number;
  column: number;
  symbol?: string;
}

/**
 * Provenance of an authored node. Assigned once during normalization and kept on
 * normalized document nodes only; it never enters Scene or page hashes.
 */
export interface NodeOrigin {
  slideId: string;
  /** One-based slide number across the deck. */
  slideNumber: number;
  sectionId: string;
  /** Zero-based slide index inside its section. */
  sectionSlideIndex: number;
  /** Authoring path such as `sections[0].slides[1].children[2]`. */
  path: string;
  nodeId: string;
  /** Depth-first order of the node inside its slide. */
  nodeOrder: number;
  name?: string;
}

export interface DiagnosticLocator {
  slideId?: string;
  /** One-based slide number across the deck. */
  slideNumber?: number;
  sectionId?: string;
  /** Zero-based slide index inside its section. */
  sectionSlideIndex?: number;
  /** Authoring path relative to the serialized Presentation. */
  path?: string;
  nodeId?: string;
  /** Depth-first order of the node inside its slide. */
  nodeOrder?: number;
  name?: string;
  source?: SourceLocation;
}

export function originLocator(origin: NodeOrigin): DiagnosticLocator {
  return {
    slideId: origin.slideId,
    slideNumber: origin.slideNumber,
    sectionId: origin.sectionId,
    sectionSlideIndex: origin.sectionSlideIndex,
    path: origin.path,
    nodeId: origin.nodeId,
    nodeOrder: origin.nodeOrder,
    ...(origin.name !== undefined ? { name: origin.name } : {}),
  };
}

/** JSON-safe description of a value; `undefined` and non-finite numbers stay explicit. */
export type ReceivedValue =
  | { type: "undefined" }
  | { type: "null" }
  | { type: "boolean"; value: boolean }
  | { type: "number"; value: number | "NaN" | "Infinity" | "-Infinity" }
  | { type: "string"; value: string }
  | { type: "array"; length: number; items: ReceivedValue[] }
  | { type: "object"; keys: string[]; preview: string }
  | { type: "other"; preview: string };

function describeItem(value: unknown, depth: number, seen: Set<unknown>): ReceivedValue {
  if (value === undefined) return { type: "undefined" };
  if (value === null) return { type: "null" };
  if (typeof value === "boolean") return { type: "boolean", value };
  if (typeof value === "number") {
    if (Number.isNaN(value)) return { type: "number", value: "NaN" };
    if (value === Number.POSITIVE_INFINITY) return { type: "number", value: "Infinity" };
    if (value === Number.NEGATIVE_INFINITY) return { type: "number", value: "-Infinity" };
    return { type: "number", value };
  }
  if (typeof value === "string") return { type: "string", value: value.length > 200 ? `${value.slice(0, 197)}...` : value };
  if (typeof value !== "object") return { type: "other", preview: String(value) };
  if (seen.has(value)) return { type: "other", preview: "[Circular]" };
  seen.add(value);
  if (Array.isArray(value)) {
    const items = depth >= 2 ? [] : value.slice(0, 8).map((item) => describeItem(item, depth + 1, seen));
    seen.delete(value);
    return { type: "array", length: value.length, items };
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  let preview: string;
  try { preview = JSON.stringify(value) ?? "{}"; } catch { preview = "[Unserializable]"; }
  if (preview.length > 200) preview = `${preview.slice(0, 197)}...`;
  seen.delete(value);
  return { type: "object", keys: depth >= 1 ? [] : keys.slice(0, 12), preview };
}

export function describeValue(value: unknown): ReceivedValue {
  return describeItem(value, 0, new Set());
}

export function formatReceived(value: ReceivedValue): string {
  switch (value.type) {
    case "undefined": return "undefined";
    case "null": return "null";
    case "boolean": return String(value.value);
    case "number": return String(value.value);
    case "string": return JSON.stringify(value.value);
    case "array": return `array(${value.length})${value.items.length ? ` [${value.items.map(formatReceived).join(", ")}${value.length > value.items.length ? ", ..." : ""}]` : ""}`;
    case "object": return value.preview;
    case "other": return value.preview;
  }
}

export interface Diagnostic {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  phase?: DiagnosticPhase;
  locator?: DiagnosticLocator;
  received?: ReceivedValue;
  expected?: string;
  hint?: string;
  details?: Record<string, unknown>;
}

export interface DiagnosticInput {
  phase?: DiagnosticPhase;
  locator?: DiagnosticLocator;
  received?: unknown;
  expected?: string;
  hint?: string;
  details?: Record<string, unknown>;
}

export function diagnostic(
  severity: DiagnosticSeverity,
  code: string,
  message: string,
  input: DiagnosticInput = {},
): Diagnostic {
  return {
    code,
    severity,
    message,
    ...(input.phase ? { phase: input.phase } : {}),
    ...(input.locator ? { locator: input.locator } : {}),
    ...(Object.prototype.hasOwnProperty.call(input, "received") ? { received: describeValue(input.received) } : {}),
    ...(input.expected !== undefined ? { expected: input.expected } : {}),
    ...(input.hint !== undefined ? { hint: input.hint } : {}),
    ...(input.details ? { details: input.details } : {}),
  };
}

export function hasErrors(diagnostics: readonly Diagnostic[]): boolean {
  return diagnostics.some((item) => item.severity === "error");
}

const SEVERITY_ORDER: Record<DiagnosticSeverity, number> = { error: 0, warning: 1, info: 2 };

export function sortDiagnostics(items: Diagnostic[]): Diagnostic[] {
  return [...items].sort((a, b) => {
    const slideA = a.locator?.slideNumber ?? -1;
    const slideB = b.locator?.slideNumber ?? -1;
    if (slideA !== slideB) return slideA - slideB;
    const orderA = a.locator?.nodeOrder ?? -1;
    const orderB = b.locator?.nodeOrder ?? -1;
    if (orderA !== orderB) return orderA - orderB;
    if (a.severity !== b.severity) return SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    return a.code.localeCompare(b.code) || a.message.localeCompare(b.message);
  });
}
