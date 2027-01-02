import { originLocator, type DiagnosticLocator, type NodeOrigin } from "@faslide/contracts";

export function nodeDiagnosticLocator(origin: NodeOrigin | undefined, slideId?: string, nodeId?: string): DiagnosticLocator | undefined {
  if (origin) return originLocator(origin);
  if (slideId === undefined && nodeId === undefined) return undefined;
  return {
    ...(slideId !== undefined ? { slideId } : {}),
    ...(nodeId !== undefined ? { nodeId } : {}),
  };
}

export const diagnosticPhase = "compile" as const;
