import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCliVersion } from "../../packages/cli/src/runtime";
import { runSkillCli } from "../../packages/cli/src/skill";
import { runUpdateCheck } from "../../packages/cli/src/update";
import { compareVersions } from "../../packages/cli/src/version";

const temporaryDirectories: string[] = [];
const originalCliHome = process.env.FASLIDE_CLI_HOME;

function temporaryDirectory(): string {
  const dir = mkdtempSync(join(tmpdir(), "faslide-lifecycle-"));
  temporaryDirectories.push(dir);
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  if (originalCliHome === undefined) delete process.env.FASLIDE_CLI_HOME;
  else process.env.FASLIDE_CLI_HOME = originalCliHome;
  for (const dir of temporaryDirectories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("CLI lifecycle", () => {
  it("reports the package version and matching Skill metadata", () => {
    const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf8")) as { version: string };
    const skill = readFileSync(resolve("skill/faslide/SKILL.md"), "utf8");
    const version = /^version:\s*(.+)$/m.exec(skill)?.[1]?.trim();
    const cli = spawnSync(process.execPath, [resolve("dist/cli/faslide.mjs"), "--version"], { encoding: "utf8" });
    expect(getCliVersion()).toBe(pkg.version);
    expect(version).toBe(pkg.version);
    expect(cli.status, cli.stderr).toBe(0);
    expect(cli.stdout).toContain(`FaSlide ${pkg.version}`);
  });

  it("installs, reports, and uninstalls the Skill atomically", () => {
    const dir = temporaryDirectory();
    expect(runSkillCli(["status", "--dir", dir, "--json"]).stdout).toContain('"status": "not-installed"');
    const installed = runSkillCli(["install", "--dir", dir, "--json"]);
    expect(installed.exitCode, installed.stderr).toBe(0);
    expect(JSON.parse(installed.stdout)).toMatchObject({ action: "install", changed: true, version: "0.1.2" });
    expect(runSkillCli(["status", "--dir", dir, "--json"]).stdout).toContain('"status": "current"');
    expect(runSkillCli(["install", "--dir", dir]).stdout).toContain("already current");
    expect(runSkillCli(["uninstall", "--dir", dir]).stdout).toContain("Re-run with --yes");
    expect(existsSync(join(dir, "faslide"))).toBe(true);
    expect(runSkillCli(["uninstall", "--dir", dir, "--yes"]).exitCode).toBe(0);
    expect(existsSync(join(dir, "faslide"))).toBe(false);
  });

  it("protects local changes and newer Skill versions unless forced", () => {
    const dir = temporaryDirectory();
    expect(runSkillCli(["install", "--dir", dir]).exitCode).toBe(0);
    const skillFile = join(dir, "faslide", "SKILL.md");
    writeFileSync(skillFile, readFileSync(skillFile, "utf8") + "\nLocal note.\n");
    expect(runSkillCli(["status", "--dir", dir, "--json"]).stdout).toContain('"status": "modified"');
    expect(runSkillCli(["install", "--dir", dir]).exitCode).toBe(1);
    expect(runSkillCli(["install", "--dir", dir, "--force"]).exitCode).toBe(0);

    writeFileSync(skillFile, readFileSync(skillFile, "utf8").replace(/^version:.*$/m, "version: 9.0.0"));
    expect(runSkillCli(["status", "--dir", dir, "--json"]).stdout).toContain('"status": "newer"');
    expect(runSkillCli(["install", "--dir", dir]).exitCode).toBe(1);
    expect(runSkillCli(["install", "--dir", dir, "--force"]).exitCode).toBe(0);
  });

  it("checks Release updates without blocking when offline", async () => {
    const dir = temporaryDirectory();
    process.env.FASLIDE_CLI_HOME = join(dir, "cli");
    const skillsDir = join(dir, "skills");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      url: "https://github.com/Shingwha/FaSlide/releases/tag/v0.2.0",
    } as Response);
    const available = await runUpdateCheck(["check", "--dir", skillsDir, "--force", "--json"]);
    expect(available.exitCode, available.stderr).toBe(0);
    expect(JSON.parse(available.stdout)).toMatchObject({
      cli: { currentVersion: "0.1.2", latestVersion: "0.2.0", updateAvailable: true, checkStatus: "ok" },
      skill: { status: "not-installed", updateAvailable: true },
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fetchSpy.mockRejectedValue(new Error("offline"));
    const offline = await runUpdateCheck(["check", "--dir", skillsDir, "--force", "--json"]);
    expect(offline.exitCode, offline.stderr).toBe(0);
    expect(JSON.parse(offline.stdout)).toMatchObject({ cli: { checkStatus: "cached", stale: true } });

    process.env.FASLIDE_CLI_HOME = join(dir, "cli-offline");
    const coldOffline = await runUpdateCheck(["check", "--dir", skillsDir, "--force", "--json"]);
    expect(coldOffline.exitCode, coldOffline.stderr).toBe(0);
    expect(JSON.parse(coldOffline.stdout)).toMatchObject({ cli: { checkStatus: "unknown" } });
  });

  it("compares stable and prerelease semantic versions", () => {
    expect(compareVersions("0.10.0", "0.2.0")).toBeGreaterThan(0);
    expect(compareVersions("0.1.0", "0.1.0")).toBe(0);
    expect(compareVersions("0.1.0-rc.1", "0.1.0")).toBeLessThan(0);
    expect(compareVersions("0.1.0-rc.2", "0.1.0-rc.1")).toBeGreaterThan(0);
  });
});
