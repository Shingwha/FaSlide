import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseCommandArgs, type FlagSpec } from "./args";
import { buildDeck, checkDeck, runFontsCli, runIconsCli, runRenderCli, runShapesCli, type RenderCliOptions, type RunOutcome } from "./cli";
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
  faslide build <deck-folder|deck.ts> [-o <out.pptx>]  Validate and generate a PPTX (default <deck>/<deck-name>.pptx)
  faslide check <deck-folder|deck.ts> [--json]  Validate without writing a PPTX
  faslide render <deck> [options]               Render every page to PNG through the web renderer
  faslide --version                             Show the CLI version
  faslide update check [--dir <skills-dir>]     Check for CLI and Skill updates
  faslide fonts list                            List built-in font family names
  faslide fonts fetch <family...>               Fetch named fonts into the local cache
  faslide icons list                            List built-in icon names
  faslide shapes list                           List built-in preset shape names
  faslide skill status [--dir <skills-dir>]     Show the installed Skill version and status
  faslide skill install [--dir <skills-dir>]    Install or update the bundled Skill
  faslide skill uninstall [--dir <skills-dir>]  Remove the installed Skill (requires --yes)
  faslide --help                                Show this help

Options:
  -o, --out <path>                              build: output .pptx path; render: output directory (default <deck>/render)
      --name <stem>                             render: output filename prefix (default: deck stem)
      --pages 1,3                               render: only the listed one-based pages
      --scale <n>                               render: screenshot scale factor (default: 1)
      --browser <path>                          render: Chrome/Edge/Chromium executable (or set FASLIDE_BROWSER)
      --json                                    build/check/render: print a machine-readable JSON summary

Notes:
  - The entry deck.ts default-exports a presentation created by definePresentation(...).
  - build validates first; on errors it writes no file, and on success it writes atomically.
  - build never downloads fonts. Use "faslide fonts fetch <family...>" with exact names from "faslide fonts list".
  - Resource lists print one canonical name per line. Use those names directly in the SDK.
  - Shapes are native built-in definitions and require no fetch.
  - render uses a local Chrome/Edge/Chromium (headless) and writes <prefix>-01.png, <prefix>-02.png, ...
`;

const BUILD_FLAGS: readonly FlagSpec[] = [
  { flag: "--out", alias: "-o", type: "string" },
  { flag: "--json", type: "boolean" },
];
const CHECK_FLAGS: readonly FlagSpec[] = [
  { flag: "--json", type: "boolean" },
];

const RENDER_FLAGS: readonly FlagSpec[] = [
  { flag: "--out", alias: "-o", type: "string" },
  { flag: "--name", type: "string" },
  { flag: "--pages", type: "pages" },
  { flag: "--scale", type: "number" },
  { flag: "--browser", type: "string" },
  { flag: "--json", type: "boolean" },
];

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
      const parsed = parseCommandArgs(argv, BUILD_FLAGS);
      const entry = parsed.positionals[0];
      if (!entry) return { exitCode: 1, stdout: "", stderr: `Missing entry file <deck.ts>\n\n${HELP}` };
      const output = parsed.strings["--out"];
      return await buildDeck(entry, { ...(output !== undefined ? { output } : {}), ...(parsed.booleans["--json"] ? { json: true } : {}) });
    }
    if (command === "check") {
      const parsed = parseCommandArgs(argv, CHECK_FLAGS);
      const entry = parsed.positionals[0];
      if (!entry) return { exitCode: 1, stdout: "", stderr: `Missing entry file <deck.ts>\n\n${HELP}` };
      return await checkDeck(entry, parsed.booleans["--json"] ? { json: true } : {});
    }
    if (command === "render") {
      const parsed = parseCommandArgs(argv, RENDER_FLAGS);
      const entry = parsed.positionals[0];
      if (!entry) return { exitCode: 1, stdout: "", stderr: `Missing entry <deck.ts|deck-folder>\n\n${HELP}` };
      const options: RenderCliOptions = {
        ...(parsed.strings["--out"] !== undefined ? { outDir: parsed.strings["--out"] } : {}),
        ...(parsed.strings["--name"] !== undefined ? { name: parsed.strings["--name"] } : {}),
        ...(parsed.pages["--pages"] !== undefined ? { pages: parsed.pages["--pages"] } : {}),
        ...(parsed.numbers["--scale"] !== undefined ? { scale: parsed.numbers["--scale"] } : {}),
        ...(parsed.strings["--browser"] !== undefined ? { browser: parsed.strings["--browser"] } : {}),
        ...(parsed.booleans["--json"] ? { json: true } : {}),
      };
      return await runRenderCli(entry, options);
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
