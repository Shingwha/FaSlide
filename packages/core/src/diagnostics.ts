export type DiagnosticSeverity = "error" | "warning" | "info";

export interface Diagnostic {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  pageId?: string;
  nodeId?: string;
  elementId?: string;
  details?: Record<string, unknown>;
}

export function diagnostic(
  severity: DiagnosticSeverity,
  code: string,
  message: string,
  where: { pageId?: string; nodeId?: string; details?: Record<string, unknown> } = {},
): Diagnostic {
  return {
    code,
    severity,
    message,
    ...(where.pageId ? { pageId: where.pageId } : {}),
    ...(where.nodeId ? { nodeId: where.nodeId } : {}),
    ...(where.details ? { details: where.details } : {}),
  };
}

export function hasErrors(diagnostics: readonly Diagnostic[]): boolean {
  return diagnostics.some((item) => item.severity === "error");
}

export function sortDiagnostics(items: Diagnostic[]): Diagnostic[] {
  return [...items].sort((a, b) => {
    const pageA = a.pageId ?? "";
    const pageB = b.pageId ?? "";
    if (pageA !== pageB) return pageA.localeCompare(pageB);
    const nodeA = a.nodeId ?? "";
    const nodeB = b.nodeId ?? "";
    if (nodeA !== nodeB) return nodeA.localeCompare(nodeB);
    if (a.severity !== b.severity) return a.severity.localeCompare(b.severity);
    return a.code.localeCompare(b.code) || a.message.localeCompare(b.message);
  });
}
