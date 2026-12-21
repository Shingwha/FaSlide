import { createHash, randomUUID } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { RunOutcome } from "./cli";
import { errorMessage, findInstallRoot, resolveSkillsDir } from "./runtime";
import { compareVersions } from "./version";

export interface SkillInfo {
  name?: string;
  version?: string;
  description?: string;
}

export interface SkillStatus {
  installed: boolean;
  path: string;
  bundledVersion: string;
  installedVersion?: string;
  status: "not-installed" | "current" | "outdated" | "newer" | "modified" | "invalid";
  modified?: boolean;
}

interface BundledSkill {
  source: string;
  info: SkillInfo;
  hash: string;
}

interface SkillArgs {
  action: "status" | "install" | "uninstall";
  dir?: string;
  force: boolean;
  dryRun: boolean;
  yes: boolean;
  json: boolean;
}

function parseFrontmatter(source: string): Record<string, string> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (!match) return {};
  const fields: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    fields[key] = value;
  }
  return fields;
}

function readSkillInfo(root: string): SkillInfo | undefined {
  const file = join(root, "SKILL.md");
  if (!existsSync(file)) return undefined;
  const fields = parseFrontmatter(readFileSync(file, "utf8"));
  return { name: fields.name, version: fields.version, description: fields.description };
}

function hashDirectory(root: string): string {
  const hash = createHash("sha256");
  const walk = (dir: string, base = ""): void => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const full = join(dir, entry.name);
      const relative = base ? `${base}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, relative);
      else if (entry.isFile()) {
        hash.update(relative);
        hash.update("\0");
        hash.update(readFileSync(full));
        hash.update("\0");
      }
    }
  };
  walk(root);
  return hash.digest("hex");
}

function bundledSkill(): BundledSkill {
  const root = findInstallRoot(join("skill", "faslide", "SKILL.md"));
  if (!root) throw new Error("Bundled skill/faslide was not found in this installation; reinstall the full FaSlide CLI");
  const source = join(root, "skill", "faslide");
  const info = readSkillInfo(source);
  if (!info?.name || info.name !== "faslide" || !info.version) throw new Error("Bundled skill metadata is invalid");
  return { source, info, hash: hashDirectory(source) };
}

export function getSkillStatus(skillsDir: string): SkillStatus {
  const bundled = bundledSkill();
  const path = join(skillsDir, "faslide");
  const installed = readSkillInfo(path);
  if (!existsSync(path) || !installed) {
    return { installed: false, path, bundledVersion: bundled.info.version!, status: "not-installed" };
  }
  if (installed.name !== "faslide" || !installed.version) {
    return { installed: true, path, bundledVersion: bundled.info.version!, installedVersion: installed.version, status: "invalid" };
  }
  const comparison = compareVersions(installed.version, bundled.info.version!);
  const modified = comparison === 0 && hashDirectory(path) !== bundled.hash;
  const status = comparison > 0 ? "newer" : comparison < 0 ? "outdated" : modified ? "modified" : "current";
  return { installed: true, path, bundledVersion: bundled.info.version!, installedVersion: installed.version, status, modified };
}

function parseSkillArgs(args: string[]): SkillArgs {
  const action = args.shift();
  if (action !== "status" && action !== "install" && action !== "uninstall") {
    throw new Error("Usage: faslide skill status | install | uninstall [--dir <skills-dir>] [--force] [--dry-run] [--yes] [--json]");
  }
  const parsed: SkillArgs = { action, force: false, dryRun: false, yes: false, json: false };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!;
    if (arg === "--dir") {
      const value = args[++index];
      if (!value) throw new Error("--dir requires a skills directory");
      parsed.dir = value;
    } else if (arg.startsWith("--dir=")) {
      const value = arg.slice("--dir=".length);
      if (!value) throw new Error("--dir requires a skills directory");
      parsed.dir = value;
    } else if (arg === "--force") parsed.force = true;
    else if (arg === "--dry-run") parsed.dryRun = true;
    else if (arg === "--yes") parsed.yes = true;
    else if (arg === "--json") parsed.json = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return parsed;
}

function jsonOutcome(value: unknown): RunOutcome {
  return { exitCode: 0, stdout: JSON.stringify(value, null, 2) + "\n", stderr: "" };
}

function statusText(status: SkillStatus): string {
  switch (status.status) {
    case "not-installed": return "not installed";
    case "current": return "current";
    case "outdated": return `${status.installedVersion} → ${status.bundledVersion} (update available)`;
    case "newer": return `${status.installedVersion} (newer than bundled ${status.bundledVersion})`;
    case "modified": return `${status.installedVersion} (local changes detected)`;
    case "invalid": return "invalid metadata";
  }
}

function installSkill(options: SkillArgs): RunOutcome {
  const skillsDir = resolveSkillsDir(options.dir);
  const status = getSkillStatus(skillsDir);
  const bundled = bundledSkill();
  if (status.status === "current") {
    return options.json
      ? jsonOutcome({ action: "install", changed: false, status })
      : { exitCode: 0, stdout: `✓ FaSlide skill ${status.bundledVersion} is already current: ${status.path}\n`, stderr: "" };
  }
  if (status.status === "newer" && !options.force) throw new Error(`Installed skill ${status.installedVersion} is newer than bundled ${status.bundledVersion}; use --force to downgrade`);
  if (status.status === "modified" && !options.force) throw new Error(`Installed skill ${status.installedVersion} has local changes; use --force to replace it`);
  if (status.status === "invalid" && !options.force) throw new Error("Installed skill metadata is invalid; use --force to replace it");

  const replacing = status.installed;
  const changed = true;
  if (options.dryRun) {
    return options.json
      ? jsonOutcome({ action: "install", changed, dryRun: true, status, path: status.path })
      : { exitCode: 0, stdout: `Would ${replacing ? "update" : "install"} FaSlide skill ${status.bundledVersion}: ${status.path}\n`, stderr: "" };
  }

  mkdirSync(skillsDir, { recursive: true });
  const staged = join(skillsDir, `.faslide-install-${randomUUID()}`);
  const backup = join(skillsDir, `.faslide-backup-${randomUUID()}`);
  cpSync(bundled.source, staged, { recursive: true });
  if (existsSync(status.path)) renameSync(status.path, backup);
  try {
    renameSync(staged, status.path);
    if (existsSync(backup)) rmSync(backup, { recursive: true, force: true });
  } catch (error) {
    if (existsSync(status.path)) rmSync(status.path, { recursive: true, force: true });
    if (existsSync(backup)) renameSync(backup, status.path);
    if (existsSync(staged)) rmSync(staged, { recursive: true, force: true });
    throw error;
  }
  const result = { action: "install", changed, version: status.bundledVersion, path: status.path };
  return options.json
    ? jsonOutcome(result)
    : { exitCode: 0, stdout: `✓ FaSlide skill ${replacing ? "updated" : "installed"} (${status.bundledVersion}): ${status.path}\n`, stderr: "" };
}

function uninstallSkill(options: SkillArgs): RunOutcome {
  const skillsDir = resolveSkillsDir(options.dir);
  const path = join(skillsDir, "faslide");
  if (!existsSync(path)) {
    return options.json
      ? jsonOutcome({ action: "uninstall", changed: false, path })
      : { exitCode: 0, stdout: `FaSlide skill is not installed: ${path}\n`, stderr: "" };
  }
  const info = readSkillInfo(path);
  if (info?.name !== "faslide" && !options.force) throw new Error(`Refusing to remove a non-FaSlide skill at ${path}; use --force to override`);
  if (!options.yes || options.dryRun) {
    return options.json
      ? jsonOutcome({ action: "uninstall", changed: false, dryRun: true, path })
      : { exitCode: 0, stdout: `Would remove FaSlide skill: ${path}\nRe-run with --yes to confirm.\n`, stderr: "" };
  }
  rmSync(path, { recursive: true, force: true });
  return options.json
    ? jsonOutcome({ action: "uninstall", changed: true, path })
    : { exitCode: 0, stdout: `✓ FaSlide skill uninstalled: ${path}\n`, stderr: "" };
}

export function runSkillCli(args: string[]): RunOutcome {
  try {
    const options = parseSkillArgs(args);
    if (options.action === "status") {
      const status = getSkillStatus(resolveSkillsDir(options.dir));
      return options.json
        ? jsonOutcome(status)
        : { exitCode: 0, stdout: `Skill: ${statusText(status)}\nPath: ${status.path}\nBundled version: ${status.bundledVersion}\n`, stderr: "" };
    }
    return options.action === "install" ? installSkill(options) : uninstallSkill(options);
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Skill operation failed: ${errorMessage(error)}\n` };
  }
}
