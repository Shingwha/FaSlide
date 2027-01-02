import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { compileProject, deckStem } from "@faslide/compiler";
import { diagnostic, type CapabilityReport, type Diagnostic, type FontEmbeddingReport } from "@faslide/contracts";

import { writePptx } from "@faslide/pptx";

export interface BuildOptions {
  output?: string;
  deterministic?: boolean;
  allowFontDownload?: boolean;
}

export type BuildResult =
  | {
      ok: true;
      outputPath: string;
      bytes: Uint8Array;
      diagnostics: Diagnostic[];
      capabilities: CapabilityReport;
      fontEmbedding: FontEmbeddingReport;
    }
  | {
      ok: false;
      diagnostics: Diagnostic[];
      capabilities?: CapabilityReport;
    };

function defaultOutput(entry: string, entryPath: string): string {
  const rootDir = dirname(entryPath);
  return join(rootDir, `${deckStem(entry, rootDir)}.pptx`);
}

export type CheckResult = {
  ok: boolean;
  diagnostics: Diagnostic[];
  capabilities?: CapabilityReport;
};

/** Compile and validate a project without writing a PPTX. */
export async function checkProject(entry: string, options: { allowFontDownload?: boolean } = {}): Promise<CheckResult> {
  try {
    const compilation = await compileProject(entry, { allowFontDownload: options.allowFontDownload === true });
    const errors = compilation.diagnostics.filter((item) => item.severity === "error");
    return { ok: errors.length === 0, diagnostics: compilation.diagnostics, capabilities: compilation.capabilities };
  } catch (error) {
    return {
      ok: false,
      diagnostics: [diagnostic("error", "CHECK_FAILED", error instanceof Error ? error.message : String(error), { phase: "build" })],
    };
  }
}

async function atomicWrite(path: string, bytes: Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

export async function buildProject(entry: string, options: BuildOptions = {}): Promise<BuildResult> {
  try {
    const compilation = await compileProject(entry, { allowFontDownload: options.allowFontDownload === true });
    const errors = compilation.diagnostics.filter((item) => item.severity === "error");
    if (errors.length) return { ok: false, diagnostics: compilation.diagnostics, capabilities: compilation.capabilities };
    if (!compilation.fonts) {
      return {
        ok: false,
        diagnostics: [diagnostic("error", "BUILD_FAILED", "Compilation did not produce loaded fonts.")],
      };
    }
    const written = await writePptx(
      { scene: compilation.scene, assets: compilation.assets, fonts: compilation.fonts, meta: compilation.meta },
      { deterministic: options.deterministic ?? true },
    );
    const bytes = written.bytes;
    const outputPath = options.output
      ? resolve(options.output)
      : defaultOutput(entry, compilation.source?.entryPath ?? resolve(entry, "deck.ts"));
    try {
      await atomicWrite(outputPath, bytes);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const message = error instanceof Error ? error.message : String(error);
      const lockHint = code === "EPERM" || code === "EACCES" || code === "EBUSY"
        ? " The destination may be open in PowerPoint. Close it and retry."
        : "";
      return {
        ok: false,
        diagnostics: [diagnostic("error", "OUTPUT_WRITE_FAILED", `Could not write ${outputPath}: ${message}${lockHint}`, {
          phase: "build",
          details: { outputPath, code },
        })],
      };
    }
    return { ok: true, outputPath, bytes, diagnostics: compilation.diagnostics, capabilities: compilation.capabilities, fontEmbedding: written.fontEmbedding };
  } catch (error) {
    return {
      ok: false,
      diagnostics: [diagnostic("error", "BUILD_FAILED", error instanceof Error ? error.message : String(error), { phase: "build" })],
    };
  }
}
