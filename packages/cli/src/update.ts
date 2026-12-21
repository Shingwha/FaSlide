import type { RunOutcome } from "./cli";
import { errorMessage, getCliVersion, resolveSkillsDir } from "./runtime";
import { getSkillStatus, type SkillStatus } from "./skill";
import { compareVersions, getLatestRelease } from "./version";

interface UpdateArgs {
  dir?: string;
  force: boolean;
  json: boolean;
}

function parseUpdateArgs(args: string[]): UpdateArgs {
  const parsed: UpdateArgs = { force: false, json: false };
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
    else if (arg === "--json") parsed.json = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return parsed;
}

function skillNeedsUpdate(status: SkillStatus, latestVersion?: string): boolean {
  if (!status.installed || status.status === "invalid" || status.status === "modified") return true;
  if (status.status === "outdated") return true;
  if (latestVersion && status.installedVersion && compareVersions(status.installedVersion, latestVersion) < 0) return true;
  return false;
}

function skillUpdateReason(status: SkillStatus, latestVersion?: string): string {
  if (!status.installed) return "not installed";
  if (status.status === "invalid") return "invalid metadata";
  if (status.status === "modified") return "local changes detected";
  if (status.status === "outdated") return `${status.installedVersion} → ${status.bundledVersion}`;
  if (latestVersion && status.installedVersion && compareVersions(status.installedVersion, latestVersion) < 0) return `${status.installedVersion} → ${latestVersion}`;
  return "current";
}

export async function runUpdateCheck(args: string[]): Promise<RunOutcome> {
  try {
    const action = args.shift();
    if (action !== "check") throw new Error("Usage: faslide update check [--dir <skills-dir>] [--force] [--json]");
    const options = parseUpdateArgs(args);
    const currentVersion = getCliVersion();
    const skill = getSkillStatus(resolveSkillsDir(options.dir));
    const latest = await getLatestRelease({ force: options.force });
    const latestVersion = latest.release?.version;
    const cliUpdateAvailable = Boolean(latestVersion && compareVersions(currentVersion, latestVersion) < 0);
    const skillUpdateAvailable = skillNeedsUpdate(skill, latestVersion);
    const result = {
      cli: {
        currentVersion,
        latestVersion,
        updateAvailable: cliUpdateAvailable,
        checkStatus: latest.status,
        stale: latest.stale ?? false,
        error: latest.error,
      },
      skill: {
        path: skill.path,
        installedVersion: skill.installedVersion,
        bundledVersion: skill.bundledVersion,
        status: skill.status,
        updateAvailable: skillUpdateAvailable,
      },
    };
    if (options.json) return { exitCode: 0, stdout: JSON.stringify(result, null, 2) + "\n", stderr: "" };

    const lines: string[] = [];
    if (latestVersion) {
      lines.push(`CLI: ${currentVersion} → ${latestVersion} (${cliUpdateAvailable ? "update available" : "current"})`);
      lines.push(`Skill: ${skillUpdateReason(skill, latestVersion)} (${skillUpdateAvailable ? "update available" : "current"})`);
    } else {
      lines.push(`CLI: ${currentVersion} (latest version unknown)`);
      lines.push(`Skill: ${skillUpdateReason(skill)} (bundled ${skill.bundledVersion})`);
      lines.push(`Update check unavailable: ${latest.error ?? "unknown error"}`);
    }
    if (latest.stale) lines.push("Using cached release information.");
    if (cliUpdateAvailable || skillUpdateAvailable) {
      lines.push("");
      lines.push("Update the CLI with the official installer, then run:");
      lines.push("  faslide skill install");
    }
    return { exitCode: 0, stdout: lines.join("\n") + "\n", stderr: "" };
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Update check failed: ${errorMessage(error)}\n` };
  }
}
