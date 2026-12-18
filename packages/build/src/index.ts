import { mkdir, rename, writeFile } from "node:fs/promises";
import { basename, dirname, extname, resolve } from "node:path";
import { compileProject } from "@faslide/compiler";
import { diagnostic, type Diagnostic } from "@faslide/core";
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
    }
  | {
      ok: false;
      diagnostics: Diagnostic[];
    };

function defaultOutput(entry: string, entryPath: string): string {
  if (extname(entry)) return resolve(entry).replace(/\.[^.]+$/, ".pptx");
  return resolve(dirname(entryPath), `${basename(entryPath, extname(entryPath))}.pptx`);
}

async function atomicWrite(path: string, bytes: Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, bytes);
  await rename(temporary, path);
}

export async function buildProject(entry: string, options: BuildOptions = {}): Promise<BuildResult> {
  try {
    const compilation = await compileProject(entry, { allowFontDownload: options.allowFontDownload === true });
    const errors = compilation.diagnostics.filter((item) => item.severity === "error");
    if (errors.length) return { ok: false, diagnostics: compilation.diagnostics };
    if (!compilation.fonts) {
      return {
        ok: false,
        diagnostics: [diagnostic("error", "BUILD_FAILED", "Compilation did not produce loaded fonts.")],
      };
    }
    const bytes = await writePptx(
      { scene: compilation.scene, assets: compilation.assets, fonts: compilation.fonts, meta: compilation.meta },
      { deterministic: options.deterministic ?? true },
    );
    const outputPath = options.output
      ? resolve(options.output)
      : defaultOutput(entry, compilation.source?.entryPath ?? resolve(entry, "deck.ts"));
    await atomicWrite(outputPath, bytes);
    return { ok: true, outputPath, bytes, diagnostics: compilation.diagnostics };
  } catch (error) {
    return {
      ok: false,
      diagnostics: [diagnostic("error", "BUILD_FAILED", error instanceof Error ? error.message : String(error))],
    };
  }
}
