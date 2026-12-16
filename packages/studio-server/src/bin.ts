import { buildDeck, runFontsCli, type RunOutcome } from "./cli";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { startStudioServer } from "@faslide/studio-server";

/** Locate the repository/runtime root containing a known relative marker file. */
function findInstallRoot(marker: string): string | undefined {
  const here = dirname(fileURLToPath(import.meta.url));
  for (let levels = 0; levels <= 4; levels++) {
    const candidate = resolve(here, ...Array(levels).fill(".."));
    if (existsSync(join(candidate, marker))) return candidate;
  }
  return undefined;
}

declare const __FASLIDE_BUNDLE__: boolean;
if (typeof __FASLIDE_BUNDLE__ !== "undefined" && __FASLIDE_BUNDLE__) {
  // Packaged CLI runs with plain node; register tsx only for loading user-authored deck.ts files.
  const runtimeRoot = findInstallRoot(join("packages", "sdk", "src", "index.ts"));
  if (runtimeRoot) {
    // Bare SDK imports in a user's deck resolve to the SDK shipped inside this CLI (repo or installed runtime).
    const { registerHooks } = await import("node:module");
    const sdkFiles: Record<string, string> = {
      "@faslide/sdk": "packages/sdk/src/index.ts",
      "@faslide/sdk/icons": "packages/sdk/src/icons-api.ts",
      "@faslide/core": "packages/core/src/index.ts",
      "@faslide/core/zip": "packages/core/src/zip.ts",
    };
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

const HELP = `FaSlide 0.1 · 用代码制作原生可编辑 PPTX

用法:
  faslide build <deck.ts> [-o <out.pptx>]  校验并生成 PPTX（默认输出到入口同目录）
  faslide studio [dir] [--port <n>] [--no-open]   打开本地预览与编辑工作台
  faslide fonts [name...]                  查看字体缓存，或按 key / family / file 预热字体
  faslide skill install [--dir <skills目录>] 把内置 SKILL 安装到 Agent 目录（默认 ~/.agents/skills）
  faslide --help                           显示本帮助

说明:
  - 入口 deck.ts 默认导出 faslide SDK 的 defineDeck(...)。
  - build 先校验；发现错误时不写文件，通过后原子写出。
  - studio 仅监听 127.0.0.1；默认自动打开浏览器，按 Ctrl+C 退出。
  - fonts 不带参数时只读查看状态；带名称时按需下载到用户字体缓存。
`;

function openBrowser(url: string): void {
  try {
    if (process.platform === "win32") {
      spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    } else if (process.platform === "darwin") {
      spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    } else {
      spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
    }
  } catch (error) {
    process.stderr.write(`无法自动打开浏览器：${(error as Error).message}\n`);
  }
}

interface StudioOptions {
  dir?: string;
  port: number;
  noOpen: boolean;
}

function parseBuildArgs(args: string[]): { entry?: string; output?: string } {
  let entry: string | undefined;
  let output: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "-o" || arg === "--output") {
      const value = args[++i];
      if (!value) throw new Error(`${arg} 需要一个输出路径`);
      output = value;
    } else if (arg.startsWith("--output=")) {
      output = arg.slice("--output=".length);
      if (!output) throw new Error("--output= 需要一个输出路径");
    } else if (arg.startsWith("-")) throw new Error(`未知选项：${arg}`);
    else if (!entry) entry = arg;
    else throw new Error(`多余的参数：${arg}`);
  }
  return { entry, output };
}

function parseStudioArgs(args: string[]): StudioOptions {
  const options: StudioOptions = { port: 0, noOpen: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--port") {
      const value = args[++i];
      if (!value || !Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > 65535) throw new Error("--port 需要 0–65535 的整数");
      options.port = Number(value);
    } else if (arg === "--no-open") options.noOpen = true;
    else if (arg.startsWith("-")) throw new Error(`未知选项：${arg}`);
    else if (!options.dir) options.dir = arg;
    else throw new Error(`多余的参数：${arg}`);
  }
  return options;
}

function parseFontsArgs(args: string[]): string[] {
  for (const arg of args) if (arg.startsWith("-")) throw new Error(`未知选项：${arg}`);
  return args;
}

function parseSkillArgs(args: string[]): { dir: string } {
  const rest = [...args];
  const action = rest.shift();
  if (action !== "install") throw new Error("用法：faslide skill install [--dir <skills目录>]");
  let dir: string | undefined;
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (arg === "--dir") {
      const value = rest[++i];
      if (!value) throw new Error("--dir 需要一个 skills 目录");
      dir = value;
    } else if (arg.startsWith("--dir=")) {
      dir = arg.slice("--dir=".length);
      if (!dir) throw new Error("--dir= 需要一个 skills 目录");
    } else if (arg.startsWith("-")) throw new Error(`未知选项：${arg}`);
    else throw new Error(`多余的参数：${arg}`);
  }
  const home = homedir();
  let target = dir ?? join(home, ".agents", "skills");
  if (target === "~") target = home;
  else if (target.startsWith("~/") || target.startsWith("~\\")) target = join(home, target.slice(2));
  else if (dir !== undefined) target = resolve(target);
  return { dir: target };
}

function runSkillInstall(options: { dir: string }): RunOutcome {
  try {
    const root = findInstallRoot(join("skill", "faslide", "SKILL.md"));
    if (!root) throw new Error("当前安装中找不到内置 skill/faslide；请重新安装完整的 FaSlide CLI");
    const source = join(root, "skill", "faslide");
    mkdirSync(options.dir, { recursive: true });
    const destination = join(options.dir, "faslide");
    const suffix = `${process.pid}-${Date.now()}`;
    const staged = join(options.dir, `.faslide-install-${suffix}`);
    const backup = join(options.dir, `.faslide-backup-${suffix}`);
    cpSync(source, staged, { recursive: true });
    if (existsSync(destination)) renameSync(destination, backup);
    try {
      renameSync(staged, destination);
      if (existsSync(backup)) rmSync(backup, { recursive: true, force: true });
    } catch (error) {
      if (existsSync(destination)) rmSync(destination, { recursive: true, force: true });
      if (existsSync(backup)) renameSync(backup, destination);
      if (existsSync(staged)) rmSync(staged, { recursive: true, force: true });
      throw error;
    }
    return { exitCode: 0, stdout: `✓ FaSlide Skill 已安装：${destination}\n`, stderr: "" };
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Skill 安装失败：${error instanceof Error ? error.message : String(error)}\n` };
  }
}

async function run(): Promise<RunOutcome> {
  const argv = process.argv.slice(2);
  const command = argv.shift() ?? "help";
  if (command === "help" || command === "--help" || command === "-h") return { exitCode: 0, stdout: HELP, stderr: "" };
  try {
    if (command === "build") {
      const parsed = parseBuildArgs(argv);
      if (!parsed.entry) return { exitCode: 1, stdout: "", stderr: `缺少入口文件 <deck.ts>\n\n${HELP}` };
      return buildDeck(parsed.entry, { output: parsed.output });
    }
    if (command === "studio") return runStudio(parseStudioArgs(argv));
    if (command === "fonts") {
      const names = parseFontsArgs(argv);
      return runFontsCli(names.length ? ["ensure", ...names] : ["list"]);
    }
    if (command === "skill") return runSkillInstall(parseSkillArgs(argv));
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `参数错误：${error instanceof Error ? error.message : String(error)}\n\n${HELP}` };
  }
  return { exitCode: 1, stdout: "", stderr: `未知命令：${command}\n\n${HELP}` };
}

async function runStudio(options: StudioOptions): Promise<RunOutcome> {
  let studio;
  try {
    studio = await startStudioServer({ projectDir: options.dir, port: options.port });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: 1, stdout: "", stderr: `Studio 启动失败：${message}\n` };
  }
  process.stderr.write(`FaSlide Studio 已启动：${studio.url}\n按 Ctrl+C 停止。\n`);
  if (!options.noOpen) openBrowser(studio.url);
  await new Promise<void>((resolveStop) => {
    const stop = () => resolveStop();
    process.once("SIGINT", stop);
    process.on("SIGTERM", stop);
    studio.server.once("close", stop);
  });
  await studio.close().catch(() => undefined);
  return { exitCode: 0, stdout: "", stderr: "" };
}

const outcome = await run();
if (outcome.stdout) process.stdout.write(outcome.stdout);
if (outcome.stderr) process.stderr.write(outcome.stderr);
process.exitCode = outcome.exitCode;
