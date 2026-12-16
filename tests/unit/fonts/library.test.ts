import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  FontLibraryError,
  defaultFontLibraryHome,
  findFontLibraryEntry,
  fontLibraryCacheDir,
  isBuiltinFontEntry,
  libraryFontAvailability,
  loadFontLibraryRegistry,
  resolveLibraryFontBytes,
} from "../../../packages/fonts/src/index";
import type { FontLibraryEntry } from "../../../packages/fonts/src/index";
import { FONT_ASSETS_DIR, REPO_ROOT, TINY_TTF, sha256Hex } from "./helpers";

// 全部下载/缓存测试只使用内存生成的 1332 字节微型 TTF、临时 home 与注入 fetch：
// 不读取真实大字体、不访问网络，也不触碰真实用户目录。
const VALID_TTF = TINY_TTF;
const VALID_TTF_SHA = sha256Hex(VALID_TTF);
const tempHomes: string[] = [];

function makeTempHome(): string {
  const dir = mkdtempSync(join(tmpdir(), "sf-fonts-library-"));
  tempHomes.push(dir);
  return dir;
}

function cachePathFor(home: string, file: string): string {
  return join(home, "assets", "fonts", file);
}

function putCache(home: string, file: string, bytes: Uint8Array | string): string {
  const target = cachePathFor(home, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, bytes);
  return target;
}

function expectedHref(raw: string): string {
  return new URL(raw).href;
}

function builtinEntry(ref: string): FontLibraryEntry & { file: string; url: string; mirrors: string[] } {
  const entry = findFontLibraryEntry(ref);
  if (!entry || !isBuiltinFontEntry(entry)) throw new Error(`registry entry missing: ${ref}`);
  return entry;
}

function smiley(): { primary: string; mirror: string } {
  const entry = builtinEntry("得意黑");
  return { primary: expectedHref(entry.url), mirror: expectedHref(entry.mirrors[0]!) };
}

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;

function fakeFetch(handler: Handler): { fetch: typeof fetch; calls: string[] } {
  const calls: string[] = [];
  const impl: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push(url);
    return await handler(url, init);
  };
  return { fetch: impl, calls };
}

afterEach(() => {
  for (const dir of tempHomes.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("字体库注册表 loadFontLibraryRegistry / findFontLibraryEntry", () => {
  it("读取随包元数据注册表的 27 款字体与 12 款系统参考，仓库不再随附任何字体二进制", () => {
    const registry = loadFontLibraryRegistry();
    expect(registry.version).toBe(2);
    expect(registry.fonts).toHaveLength(27);
    expect(registry.systemFonts).toHaveLength(12);
    expect(new Set(registry.fonts.map((f) => f.key)).size).toBe(27);
    expect(new Set(registry.fonts.map((f) => f.family)).size).toBe(27);
    expect(new Set(registry.fonts.map((f) => f.file)).size).toBe(27);
    expect(new Set(registry.systemFonts.map((f) => f.family)).size).toBe(12);

    for (const font of registry.fonts) {
      expect(font.key.length).toBeGreaterThan(0);
      expect(font.family.length).toBeGreaterThan(0);
      expect(font.file).toMatch(/\.(ttf|otf)$/i);
      expect(font.url).toMatch(/^https:\/\//);
      expect(font.mirrors.length).toBeGreaterThanOrEqual(1);
      expect(font.license.length).toBeGreaterThan(0);
      expect(["sans", "serif", "handwriting", "display", "pixel"]).toContain(font.category);
      expect(font.style.length).toBeGreaterThan(0);
      expect(font.usage.length).toBeGreaterThan(0);
      expect(typeof font.subset).toBe("boolean");
      expect(typeof font.weight).toBe("number");
      expect(typeof font.italic).toBe("boolean");
      expect(typeof font.fsType).toBe("number");
      expect(font.size).toBeGreaterThan(0);
    }
    expect(registry.fonts.find((f) => f.file === "zcoolxiaoweiLOGO.otf")).toMatchObject({
      key: "站酷小薇LOGO体",
      family: "xiaowei",
      subset: true,
      fsType: 8,
      size: 4062520,
    });
    expect(registry.fonts.find((f) => f.file === "zcoolqingkehuangyou.ttf")?.aliases).toEqual(["zcoolqingkehuangyouti"]);
    expect(registry.fonts.filter((f) => f.file.toLowerCase().endsWith(".otf"))).toHaveLength(1);

    // 仓库 assets/fonts 只保留 registry.json 与许可说明；此前随包的三个 TTF 均不再存在。
    expect(readdirSync(FONT_ASSETS_DIR).sort()).toEqual(["LICENSES.md", "registry.json"]);
    for (const [file, family] of [
      ["AlimamaShuHeiTi-Bold.ttf", "Alimama ShuHeiTi"],
      ["LXGWXinXiHei.ttf", "LXGW Neo XiHei"],
      ["SourceHanSerifCN.ttf", "Source Han Serif CN"],
    ] as const) {
      expect(existsSync(join(FONT_ASSETS_DIR, file))).toBe(false);
      expect(registry.fonts.find((f) => f.file === file)?.family).toBe(family);
    }
    // 27 款在空缓存下全部是 downloadable，没有任何 bundled 特例。
    const coldHome = makeTempHome();
    for (const font of registry.fonts) {
      expect(libraryFontAvailability(font.file, { home: coldHome }).status, font.file).toBe("downloadable");
    }
    expect(VALID_TTF.length).toBeGreaterThan(1024);

    const second = loadFontLibraryRegistry();
    expect(second).not.toBe(registry);
    second.fonts[0]!.key = "被调用方修改";
    second.fonts.pop();
    expect(loadFontLibraryRegistry().fonts).toHaveLength(27);
    expect(loadFontLibraryRegistry().fonts[0]!.key).toBe("得意黑");
  });

  it("按 family / key / file（取 basename）/ alias 查找，并覆盖系统字体与大小写回退", () => {
    expect(findFontLibraryEntry("得意黑")).toMatchObject({ family: "Smiley Sans", file: "SmileySans-Oblique.ttf" });
    expect(findFontLibraryEntry("Smiley Sans")).toMatchObject({ file: "SmileySans-Oblique.ttf" });
    expect(findFontLibraryEntry("SmileySans-Oblique.ttf")?.key).toBe("得意黑");
    expect(findFontLibraryEntry("fonts/SmileySans-Oblique.ttf")?.family).toBe("Smiley Sans");
    expect(findFontLibraryEntry("C:\\fonts\\SmileySans-Oblique.ttf")?.key).toBe("得意黑");
    expect(findFontLibraryEntry({ file: "zcoolxiaoweiLOGO.otf" })).toMatchObject({ key: "站酷小薇LOGO体", family: "xiaowei" });
    expect(findFontLibraryEntry({ family: "ZCOOL QingKe HuangYou" })?.key).toBe("站酷庆科黄油体");
    expect(findFontLibraryEntry("zcoolqingkehuangyouti")).toMatchObject({ key: "站酷庆科黄油体", family: "ZCOOL QingKe HuangYou" });
    expect(findFontLibraryEntry({ alias: "zcoolqingkehuangyouti" })?.key).toBe("站酷庆科黄油体");
    expect(findFontLibraryEntry("CODA-REGULAR.TTF")?.family).toBe("Coda");
    expect(findFontLibraryEntry("xIaOwEi")).toMatchObject({ file: "zcoolxiaoweiLOGO.otf" });

    const system = findFontLibraryEntry("微软雅黑");
    expect(system).toMatchObject({ key: "微软雅黑", family: "Microsoft YaHei" });
    expect(isBuiltinFontEntry(system)).toBe(false);
    expect(findFontLibraryEntry("Microsoft YaHei")?.key).toBe("微软雅黑");
    expect(findFontLibraryEntry("pingfang sc")?.key).toBe("苹方");
    expect(findFontLibraryEntry("不存在的字体")).toBeUndefined();
    expect(findFontLibraryEntry("")).toBeUndefined();
    expect(findFontLibraryEntry(null as unknown as string)).toBeUndefined();
  });
});

describe("字体库可用性与路径 libraryFontAvailability / home", () => {
  it("只区分 cached / downloadable / missing，并返回路径与元数据", () => {
    const home = makeTempHome();
    expect(fontLibraryCacheDir({ home })).toBe(join(home, "assets", "fonts"));
    expect(REPO_ROOT).not.toBe(home);

    // 三个原先随包的 TTF 现在与其余 24 款完全同路：空缓存 → downloadable，缓存命中才 cached。
    for (const [key, file] of [
      ["阿里妈妈数黑体", "AlimamaShuHeiTi-Bold.ttf"],
      ["霞鹜新晰黑", "LXGWXinXiHei.ttf"],
      ["思源宋体", "SourceHanSerifCN.ttf"],
    ] as const) {
      const cold = libraryFontAvailability(key, { home });
      expect(cold.status, key).toBe("downloadable");
      expect(cold.entry, key).toMatchObject({ key, file });
      expect(cold.file, key).toBe(file);
      expect(cold.path, key).toBeNull();
      expect(cold.cachePath, key).toBe(cachePathFor(home, file));
      expect(cold.sources.length, key).toBeGreaterThanOrEqual(2);
      expect(cold.downloadable, key).toBe(true);
      // 与仓库无关：即使 home 位于仓库内部，冷缓存也不会被仓库元数据当作字体字节。
      const coldElsewhere = libraryFontAvailability(key, { home });
      expect(coldElsewhere.status).toBe("downloadable");
      expect(["bundled", "cached"]).not.toContain(cold.status);
    }

    const alimama = libraryFontAvailability("阿里妈妈数黑体", { home });
    expect(alimama.entry).toMatchObject({ key: "阿里妈妈数黑体", file: "AlimamaShuHeiTi-Bold.ttf" });
    expect(alimama.sources).toHaveLength(2);
    putCache(home, "AlimamaShuHeiTi-Bold.ttf", "corrupt-ish");
    expect(libraryFontAvailability("阿里妈妈数黑体", { home }).status).toBe("downloadable");

    const downloadable = libraryFontAvailability("得意黑", { home });
    expect(downloadable.status).toBe("downloadable");
    expect(downloadable.entry).toMatchObject({ key: "得意黑", family: "Smiley Sans" });
    expect(downloadable.file).toBe("SmileySans-Oblique.ttf");
    expect(downloadable.path).toBeNull();
    expect(downloadable.cachePath).toBe(cachePathFor(home, "SmileySans-Oblique.ttf"));
    expect(downloadable.sources).toEqual([
      "https://raw.githubusercontent.com/jaywcjlove/free-font/main/docs/fonts/其他字体/得意黑.ttf",
      "https://cdn.jsdelivr.net/gh/jaywcjlove/free-font@main/docs/fonts/其他字体/得意黑.ttf",
    ]);
    expect(downloadable.downloadable).toBe(true);

    const otf = libraryFontAvailability("站酷小薇LOGO体", { home });
    expect(otf.status).toBe("downloadable");
    expect(otf.file).toBe("zcoolxiaoweiLOGO.otf");
    expect(otf.cachePath).toBe(cachePathFor(home, "zcoolxiaoweiLOGO.otf"));

    const cachedPath = putCache(home, "SmileySans-Oblique.ttf", VALID_TTF);
    const cached = libraryFontAvailability("得意黑", { home });
    expect(cached.status).toBe("cached");
    expect(cached.path).toBe(cachedPath);
    expect(cached.cachePath).toBe(cachedPath);
    expect(cached.entry).toMatchObject({ family: "Smiley Sans" });

    // 损坏缓存（魔数不合法）不冒充 cached，按注册表源报告 downloadable。
    putCache(home, "SmileySans-Oblique.ttf", "not a font at all");
    expect(libraryFontAvailability("得意黑", { home }).status).toBe("downloadable");

    const system = libraryFontAvailability("微软雅黑", { home });
    expect(system.status).toBe("missing");
    expect(system.entry).toMatchObject({ key: "微软雅黑", family: "Microsoft YaHei" });
    expect(system.file).toBeNull();
    expect(system.path).toBeNull();
    expect(system.cachePath).toBeNull();
    expect(system.sources).toEqual([]);
    expect(system.downloadable).toBe(false);

    const unknown = libraryFontAvailability("不存在字体", { home });
    expect(unknown).toEqual({ status: "missing", entry: null, file: null, path: null, cachePath: null, sources: [], downloadable: false });
  });

  it("默认 home 读取 FASLIDE_HOME，否则仍为 ~/.faslide；显式 home 优先且不写真实用户目录", () => {
    const previous = process.env.FASLIDE_HOME;
    try {
      const envHome = makeTempHome();
      process.env.FASLIDE_HOME = envHome;
      expect(defaultFontLibraryHome()).toBe(resolve(envHome));
      expect(fontLibraryCacheDir()).toBe(join(resolve(envHome), "assets", "fonts"));
      expect(libraryFontAvailability("得意黑").cachePath).toBe(cachePathFor(resolve(envHome), "SmileySans-Oblique.ttf"));
      expect(existsSync(envHome)).toBe(true);
      expect(readdirSync(envHome)).toEqual([]); // 只读探测不会创建缓存目录或下载字体

      const explicitHome = makeTempHome();
      expect(fontLibraryCacheDir({ home: explicitHome })).toBe(join(explicitHome, "assets", "fonts"));
      expect(defaultFontLibraryHome()).toBe(resolve(envHome));

      delete process.env.FASLIDE_HOME;
      expect(defaultFontLibraryHome()).toBe(join(homedir(), ".faslide"));
      expect(fontLibraryCacheDir()).toBe(join(homedir(), ".faslide", "assets", "fonts"));

      process.env.FASLIDE_HOME = "   ";
      expect(defaultFontLibraryHome()).toBe(join(homedir(), ".faslide"));
      expect(() => fontLibraryCacheDir({ home: " " })).toThrow(/home/);
    } finally {
      if (previous === undefined) delete process.env.FASLIDE_HOME;
      else process.env.FASLIDE_HOME = previous;
    }
  });
});

describe("字体字节解析 resolveLibraryFontBytes — 仅缓存 → 下载", () => {
  it("全部 27 款在冷缓存下都经注册表 URL 下载、完整校验并原子写入临时 home", async () => {
    const home = makeTempHome();
    const registry = loadFontLibraryRegistry();
    for (const entry of registry.fonts) {
      const primary = expectedHref(entry.url);
      const { fetch, calls } = fakeFetch((url) => {
        if (url === primary) return new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200, headers: { "content-type": "font/ttf" } });
        throw new Error(`意外 URL ${url}`);
      });
      const target = cachePathFor(home, entry.file);
      expect(existsSync(target), entry.file).toBe(false);
      expect(libraryFontAvailability(entry.file, { home }).status, entry.file).toBe("downloadable");

      const bytes = await resolveLibraryFontBytes(entry.file, { home, fetch });
      expect(bytes, entry.file).toBeInstanceOf(Uint8Array);
      expect(sha256Hex(bytes), entry.file).toBe(VALID_TTF_SHA);
      expect(calls, entry.file).toEqual([primary]);
      expect(sha256Hex(new Uint8Array(readFileSync(target))), entry.file).toBe(VALID_TTF_SHA);
      expect(libraryFontAvailability(entry.file, { home }), entry.file).toMatchObject({ status: "cached", path: target, cachePath: target });
    }
    // 27 个缓存文件全部落在临时 home 的 assets/fonts 下，没有残留 .part。
    expect(readdirSync(cachePathFor(home, ""))).toHaveLength(27);
    expect(readdirSync(cachePathFor(home, "")).every((name) => !name.startsWith(".") && !name.endsWith(".part"))).toBe(true);
  });

  it("缓存命中优先于网络，不调用 fetch，返回独立字节副本", async () => {
    const home = makeTempHome();
    const cachedPath = putCache(home, "SmileySans-Oblique.ttf", VALID_TTF);
    const { fetch, calls } = fakeFetch(() => {
      throw new Error("缓存命中时不应联网");
    });
    const bytes = await resolveLibraryFontBytes("得意黑", { home, fetch });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(sha256Hex(bytes)).toBe(VALID_TTF_SHA);
    expect(calls).toEqual([]);
    expect(sha256Hex(new Uint8Array(readFileSync(cachedPath)))).toBe(VALID_TTF_SHA);
    expect(libraryFontAvailability("得意黑", { home }).status).toBe("cached");

    const originalFirst = bytes[0]!;
    bytes[0] = (originalFirst + 1) & 0xff;
    const again = await resolveLibraryFontBytes("得意黑", { home, fetch });
    expect(again[0]).toBe(originalFirst);
    expect(sha256Hex(again)).toBe(VALID_TTF_SHA);
    expect(calls).toEqual([]);
    expect(sha256Hex(new Uint8Array(readFileSync(cachedPath)))).toBe(VALID_TTF_SHA);
  });

  it("主源失败时顺序回退镜像，原子落盘，之后命中缓存不再联网", async () => {
    const home = makeTempHome();
    const { primary, mirror } = smiley();
    const { fetch, calls } = fakeFetch((url) => {
      if (url === primary) return new Response("bad gateway", { status: 502, statusText: "Bad Gateway" });
      if (url === mirror) return new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200, headers: { "content-type": "font/ttf" } });
      throw new Error(`意外 URL ${url}`);
    });
    const bytes = await resolveLibraryFontBytes("得意黑", { home, fetch });
    expect(sha256Hex(bytes)).toBe(VALID_TTF_SHA);
    expect(calls).toEqual([primary, mirror]);
    const cachePath = cachePathFor(home, "SmileySans-Oblique.ttf");
    expect(sha256Hex(new Uint8Array(readFileSync(cachePath)))).toBe(VALID_TTF_SHA);
    expect(readdirSync(dirname(cachePath))).toEqual(["SmileySans-Oblique.ttf"]); // 无残留 .part
    expect(libraryFontAvailability("得意黑", { home })).toMatchObject({ status: "cached", path: cachePath });

    const again = await resolveLibraryFontBytes("得意黑", { home, fetch });
    expect(sha256Hex(again)).toBe(VALID_TTF_SHA);
    expect(calls).toHaveLength(2);
  });

  it("响应体非法或下载超时都按源失败处理并继续回退", async () => {
    const home = makeTempHome();
    const { primary, mirror } = smiley();
    const badPayload = fakeFetch((url) => {
      if (url === primary) return new Response("<html>not a font</html>", { status: 200 });
      if (url === mirror) return new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200 });
      throw new Error(`意外 URL ${url}`);
    });
    const bytes = await resolveLibraryFontBytes("得意黑", { home, fetch: badPayload.fetch });
    expect(sha256Hex(bytes)).toBe(VALID_TTF_SHA);
    expect(badPayload.calls).toEqual([primary, mirror]);
    rmSync(join(home, "assets"), { recursive: true, force: true });

    const slow = fakeFetch((url, init) => {
      if (url === primary) {
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        });
      }
      if (url === mirror) return new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200 });
      throw new Error(`意外 URL ${url}`);
    });
    const recovered = await resolveLibraryFontBytes("得意黑", { home, fetch: slow.fetch, downloadTimeoutMs: 25 });
    expect(sha256Hex(recovered)).toBe(VALID_TTF_SHA);
    expect(slow.calls).toEqual([primary, mirror]);
  });

  it("损坏缓存可被下载修复；禁用下载时明确报错而不返回坏字节", async () => {
    const home = makeTempHome();
    const cachePath = putCache(home, "SmileySans-Oblique.ttf", "not a font");
    const { primary } = smiley();
    const { fetch, calls } = fakeFetch((url) => {
      if (url === primary) return new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200 });
      throw new Error(`意外 URL ${url}`);
    });
    await expect(resolveLibraryFontBytes("得意黑", { home, fetch, allowDownload: false })).rejects.toMatchObject({
      name: "FontLibraryError",
      code: "ERR_FONT_CACHE_INVALID",
    });
    const repaired = await resolveLibraryFontBytes("得意黑", { home, fetch });
    expect(sha256Hex(repaired)).toBe(VALID_TTF_SHA);
    expect(calls).toEqual([primary]);
    expect(sha256Hex(new Uint8Array(readFileSync(cachePath)))).toBe(VALID_TTF_SHA);
    expect(libraryFontAvailability("得意黑", { home }).status).toBe("cached");
  });

  it("所有下载源失败时抛出带字体名与逐源原因的错误，不静默替换也不留下缓存", async () => {
    const home = makeTempHome();
    const entry = builtinEntry("Coda");
    const primary = expectedHref(entry.url);
    const mirror = expectedHref(entry.mirrors[0]!);
    const { fetch, calls } = fakeFetch((url) => {
      if (url === primary) return new Response("unavailable", { status: 503, statusText: "Service Unavailable" });
      if (url === mirror) throw new TypeError("fetch failed: ECONNRESET");
      throw new Error(`意外 URL ${url}`);
    });
    let caught: unknown;
    try {
      await resolveLibraryFontBytes("Coda", { home, fetch });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(FontLibraryError);
    const error = caught as FontLibraryError;
    expect(error.code).toBe("ERR_FONT_DOWNLOAD_FAILED");
    expect(error.message).toContain("Coda");
    expect(error.message).toContain("Coda-Regular.ttf");
    expect(error.message).toContain(primary);
    expect(error.message).toContain(mirror);
    expect(error.message).not.toMatch(/随包/);
    expect(error.attempts).toHaveLength(2);
    expect(error.attempts.every((attempt) => !attempt.ok && typeof attempt.error === "string")).toBe(true);
    expect(error.attempts[0]!.error).toMatch(/HTTP 503/);
    expect(error.attempts[1]!.error).toMatch(/ECONNRESET/);
    expect(calls).toEqual([primary, mirror]);
    expect(existsSync(cachePathFor(home, "Coda-Regular.ttf"))).toBe(false);
    expect(existsSync(join(home, "assets"))).toBe(false);
  });

  it("未知引用、系统字体、禁用下载与全部源超时都有带字体名的明确错误", async () => {
    const home = makeTempHome();
    const never = fakeFetch(() => {
      throw new Error("不应调用 fetch");
    });
    await expect(resolveLibraryFontBytes("不存在字体甲", { home, fetch: never.fetch })).rejects.toMatchObject({
      name: "FontLibraryError",
      code: "ERR_FONT_NOT_FOUND",
    });
    await expect(resolveLibraryFontBytes("不存在字体甲", { home, fetch: never.fetch })).rejects.toThrow(/不存在字体甲/);
    await expect(resolveLibraryFontBytes("微软雅黑", { home, fetch: never.fetch })).rejects.toMatchObject({
      name: "FontLibraryError",
      code: "ERR_FONT_SYSTEM_ONLY",
    });
    await expect(resolveLibraryFontBytes("微软雅黑", { home, fetch: never.fetch })).rejects.toThrow(/微软雅黑/);
    await expect(
      resolveLibraryFontBytes("Coda", { home, fetch: never.fetch, allowDownload: false }),
    ).rejects.toMatchObject({ code: "ERR_FONT_DOWNLOAD_DISABLED" });
    await expect(resolveLibraryFontBytes("Coda", { home, fetch: never.fetch, allowDownload: false })).rejects.toThrow(/Coda/);
    await expect(resolveLibraryFontBytes("Coda", { home, fetch: never.fetch, allowDownload: false })).rejects.toThrow(/未缓存/);
    expect(never.calls).toEqual([]);

    const entry = builtinEntry("Coda");
    const hanging = fakeFetch(() => new Promise<Response>(() => {
      // 即使注入的 fetch 不监听 signal，超时也必须结束等待并给出原因。
    }));
    let caught: unknown;
    try {
      await resolveLibraryFontBytes("Coda", { home, fetch: hanging.fetch, downloadTimeoutMs: 20 });
    } catch (error) {
      caught = error;
    }
    const error = caught as FontLibraryError;
    expect(error).toBeInstanceOf(FontLibraryError);
    expect(error.code).toBe("ERR_FONT_DOWNLOAD_FAILED");
    expect(error.message).toContain("Coda");
    expect(error.attempts).toHaveLength(2);
    expect(error.attempts.every((attempt) => /超时/.test(attempt.error ?? ""))).toBe(true);
    expect(hanging.calls).toEqual([expectedHref(entry.url), expectedHref(entry.mirrors[0]!)]);
  });

  it("下载大小上限同时阻止 Content-Length 超限与流式超限，并报告明确原因", async () => {
    const home = makeTempHome();
    const entry = builtinEntry("Coda");
    const declared = fakeFetch(
      () =>
        new Response(VALID_TTF.slice().buffer as ArrayBuffer, {
          status: 200,
          headers: { "content-length": String(VALID_TTF.length), "content-encoding": "identity" },
        }),
    );
    let caught: unknown;
    try {
      await resolveLibraryFontBytes("Coda", { home, fetch: declared.fetch, maxDownloadBytes: 1024 });
    } catch (error) {
      caught = error;
    }
    let error = caught as FontLibraryError;
    expect(error).toBeInstanceOf(FontLibraryError);
    expect(error.code).toBe("ERR_FONT_DOWNLOAD_FAILED");
    expect(error.message).toContain("Coda");
    expect(error.attempts).toHaveLength(2);
    expect(error.attempts.every((attempt) => /超过大小上限|大小上限/.test(attempt.error ?? ""))).toBe(true);
    expect(declared.calls).toEqual([expectedHref(entry.url), expectedHref(entry.mirrors[0]!)]);

    const streamed = fakeFetch(() => new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200 }));
    caught = undefined;
    try {
      await resolveLibraryFontBytes("Coda", { home, fetch: streamed.fetch, maxDownloadBytes: 1024 });
    } catch (err) {
      caught = err;
    }
    error = caught as FontLibraryError;
    expect(error).toBeInstanceOf(FontLibraryError);
    expect(error.attempts).toHaveLength(2);
    expect(error.attempts.every((attempt) => /超过大小上限|大小上限/.test(attempt.error ?? ""))).toBe(true);
    expect(existsSync(cachePathFor(home, "Coda-Regular.ttf"))).toBe(false);
  });

  it("拒绝非法下载限制参数，且并发的首次解析不会留下半写文件", async () => {
    const home = makeTempHome();
    const { primary } = smiley();
    const { fetch, calls } = fakeFetch((url) => {
      if (url === primary) return new Response(VALID_TTF.slice().buffer as ArrayBuffer, { status: 200 });
      throw new Error(`意外 URL ${url}`);
    });
    await expect(resolveLibraryFontBytes("得意黑", { home, fetch, maxDownloadBytes: 0 })).rejects.toThrow(/maxDownloadBytes/);
    await expect(resolveLibraryFontBytes("得意黑", { home, fetch, downloadTimeoutMs: -1 })).rejects.toThrow(/downloadTimeoutMs/);
    expect(calls).toEqual([]);

    const [first, second] = await Promise.all([
      resolveLibraryFontBytes("得意黑", { home, fetch }),
      resolveLibraryFontBytes("得意黑", { home, fetch }),
    ]);
    expect(sha256Hex(first)).toBe(VALID_TTF_SHA);
    expect(sha256Hex(second)).toBe(VALID_TTF_SHA);
    const cacheDir = dirname(cachePathFor(home, "SmileySans-Oblique.ttf"));
    expect(readdirSync(cacheDir)).toEqual(["SmileySans-Oblique.ttf"]);
    expect(sha256Hex(new Uint8Array(readFileSync(join(cacheDir, "SmileySans-Oblique.ttf"))))).toBe(VALID_TTF_SHA);
  });
});
