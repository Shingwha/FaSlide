import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildDeck, runFontsCli, runIconsCli, runRenderCli, runShapesCli, type RenderCliOptions, type RunOutcome } from "./cli";
import { findInstallRoot, getCliVersion } from "./runtime";
import { buildRuntimeSdkFiles } from "./runtime-map";
import { runSkillCli } from "./skill";
import { runUpdateCheck } from "./update";

declare const __FASLIDE_BUNDLE__: boolean;
if (typeof __FASLIDE_BUNDLE__ !== "undefined" && __FASLIDE_BUNDLE__) {
  // Packaged CLI runs with plain node; register tsx only for loading user-authored deck.ts files.
  const runtimeRoot = findInstallRoot(join("packages", "sdk", "src", "index.ts"));
  if (runtimeRoot) {
    // Bare SDK imports in a user's deck resolve to the SDK shipped inside this CLI (repo or installed runtime).
    const { registerHooks } = await import("node:module");
    const sdkFiles = buildRuntimeSdkFiles(runtimeRoot);
    registerHooks({
      resolve(specifier, context, nextResolve) {
        const target = sdkFiles[specifier];
        if (target) return { url: pathToFileURL(join(runtimeRoot, target)).href, shortCircuit: true };
        return nextResolve(specifier, context);
      },
    });
  }
  const { register } = await import("tsx/esm/api");
  register();
}

const CLI_VERSION = getCliVersion();
const HELP = `FaSlide ${CLI_VERSION} · Code-driven native editable PPTX

Usage:
  faslide build <deck.ts> [-o <out.pptx>]        Validate and generate a PPTX (defaults to the entry directory)
  faslide render <deck> [options]               Render every page to PNG through the web renderer
      --out <dir>                               Output directory (default: <deck>/render)
      --name <stem>                             Output filename prefix (default: exported PPT name)
      --pages 1,3                               Render only the listed one-based pages
      --scale <n>                               Screenshot scale factor (default: 1)
      --browser <path>                          Chrome/Edge/Chromium executable (or set FASLIDE_BROWSER)
      --json                                    Print a JSON summary
  faslide --version                             Show the CLI version
  faslide update check [--dir <skills-dir>]     Check for CLI and Skill updates
  faslide fonts list                             List built-in font family names
  faslide fonts fetch <family...>                Fetch named fonts into the local cache
  faslide icons list                             List built-in icon names
  faslide shapes list                            List built-in preset shape names
  faslide skill status [--dir <skills-dir>]      Show the installed Skill version and status
  faslide skill install [--dir <skills-dir>]     Install or update the bundled Skill
  faslide skill uninstall [--dir <skills-dir>]   Remove the installed Skill (requires --yes)
  faslide --help                                 Show this help

Notes:
  - The entry deck.ts default-exports Presentation(...) from the FaSlide SDK.
  - build validates first; on errors it writes no file, and on success it writes atomically.
  - build never downloads fonts. Use "faslide fonts fetch <family...>" with exact names from "faslide fonts list".
  - Resource lists print one canonical name per line. Use those names directly in the SDK.
  - Shapes are native built-in definitions and require no fetch.
  - render uses a local Chrome/Edge/Chromium (headless) and writes <name>-01.png, <name>-02.png, ...
`;

function parseBuildArgs(args: string[]): { entry?: string; output?: string } {
  let entry: string | undefined;
  let output: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "-o" || arg === "--output") {
      const value = args[++i];
      if (!value) throw new Error(`${arg} requires an output path`);
      output = value;
    } else if (arg.startsWith("--output=")) {
      const value = arg.slice("--output=".length);
      if (!value) throw new Error("--output= requires an output path");
      output = value;
    } else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else if (!entry) entry = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  return { entry, output };
}

function parseRenderArgs(args: string[]): { entry?: string; options: RenderCliOptions } {
  const options: RenderCliOptions = {};
  let entry: string | undefined;
  const valueAt = (index: number, flag: string): string => {
    const value = args[index];
    if (!value) throw new Error(`${flag} requires a value`);
    return value;
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--out" || arg === "-o") options.outDir = valueAt(++i, arg);
    else if (arg === "--name") options.name = valueAt(++i, arg);
    else if (arg === "--pages") {
      const pages = valueAt(++i, arg).split(",").map((part) => Number(part.trim()));
      if (pages.some((page) => !Number.isInteger(page) || page < 1)) {
        throw new Error("--pages expects comma-separated page numbers starting at 1, e.g. --pages 1,3");
      }
      options.pages = pages;
    } else if (arg === "--scale") {
      const scale = Number(valueAt(++i, arg));
      if (!Number.isFinite(scale) || scale <= 0) throw new Error("--scale expects a positive number");
      options.scale = scale;
    } else if (arg === "--browser") options.browser = valueAt(++i, arg);
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else if (!entry) entry = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  return { ...(entry ? { entry } : {}), options };
}

async function run(): Promise<RunOutcome> {
  const argv = process.argv.slice(2);
  const command = argv.shift() ?? "help";
  if (command === "help" || command === "--help" || command === "-h") return { exitCode: 0, stdout: HELP, stderr: "" };
  if (command === "--version" || command === "version") {
    if (argv.length) return { exitCode: 1, stdout: "", stderr: `Usage: faslide ${command}\n` };
    return { exitCode: 0, stdout: `FaSlide ${CLI_VERSION}\n`, stderr: "" };
  }
  try {
    if (command === "build") {
      const parsed = parseBuildArgs(argv);
      if (!parsed.entry) return { exitCode: 1, stdout: "", stderr: `Missing entry file <deck.ts>\n\n${HELP}` };
      return buildDeck(parsed.entry, { output: parsed.output });
    }
    if (command === "render") {
      const parsed = parseRenderArgs(argv);
      if (!parsed.entry) return { exitCode: 1, stdout: "", stderr: `Missing entry <deck.ts|deck-folder>\n\n${HELP}` };
      return await runRenderCli(parsed.entry, parsed.options);
    }
    if (command === "fonts") return await runFontsCli(argv);
    if (command === "icons") return await runIconsCli(argv);
    if (command === "shapes") return runShapesCli(argv);
    if (command === "update") return await runUpdateCheck(argv);
    if (command === "skill") return runSkillCli(argv);
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Argument error: ${error instanceof Error ? error.message : String(error)}\n\n${HELP}` };
  }
  return { exitCode: 1, stdout: "", stderr: `Unknown command: ${command}\n\n${HELP}` };
}

const outcome = await run();
if (outcome.stdout) process.stdout.write(outcome.stdout);
if (outcome.stderr) process.stderr.write(outcome.stderr);
process.exitCode = outcome.exitCode;
