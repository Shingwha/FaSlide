/**
 * Node 侧字体库：读取随包 `assets/fonts/registry.json`（仅元数据与下载源，不含字体字节），
 * 提供查找、可用性探测以及 “`<home>/assets/fonts` 缓存 → url/mirrors 顺序下载并原子落盘”的字节解析。
 *
 * 本包不再随包分发或读取任何字体文件：27 款字体一律按需命中本机缓存或经 URL 下载，
 * 不存在 bundled 特例。参考旧项目 `open-pptd` 的下载语义（注册表结构、镜像回退、原子写入、
 * sfnt 校验），但默认 home 为 `$FASLIDE_HOME` 或 `~/.faslide`，不依赖旧 `~/.open-pptd` 目录。
 */
import { randomBytes } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { concatBytes, dataView, readSfntTables } from "./sfnt";
import type {
  BuiltinFontEntry,
  FontLibraryAvailability,
  FontLibraryDownloadAttempt,
  FontLibraryEntry,
  FontLibraryLocationOptions,
  FontLibraryOptions,
  FontLibraryRef,
  FontLibraryRegistry,
  SystemFontEntry,
} from "./types";

/** 单个下载响应的默认大小上限（64 MiB，与旧字体库单文件上限一致）。 */
export const MAX_FONT_DOWNLOAD_BYTES = 64 * 1024 * 1024;
/** 单个下载源的默认总超时（含响应头与响应体）。 */
export const DEFAULT_FONT_DOWNLOAD_TIMEOUT_MS = 120_000;

const CACHE_SUBDIR = ["assets", "fonts"] as const;
const MODULE_PATH = realpathSync(fileURLToPath(import.meta.url));
/** Locate the registry both from source packages/fonts/src and from the bundled dist/cli entry. */
const REGISTRY_PATH = (() => {
  const dir = dirname(MODULE_PATH);
  const candidates = [
    process.env.FASLIDE_REGISTRY_PATH,
    ...Array.from({ length: 5 }, (_, levels) => resolve(dir, ...Array(levels).fill(".."), "assets/fonts/registry.json")),
    resolve(process.cwd(), "assets/fonts/registry.json"),
  ].filter((item): item is string => Boolean(item));
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]!;
})();

export type FontLibraryErrorCode =
  | "ERR_FONT_NOT_FOUND"
  | "ERR_FONT_SYSTEM_ONLY"
  | "ERR_FONT_CACHE_INVALID"
  | "ERR_FONT_DOWNLOAD_DISABLED"
  | "ERR_FONT_NO_SOURCE"
  | "ERR_FONT_DOWNLOAD_FAILED"
  | "ERR_FONT_CACHE_WRITE";

/** 字体库错误：携带稳定 code、命中的注册项与逐源下载尝试；消息始终包含字体名。 */
export class FontLibraryError extends Error {
  readonly code: FontLibraryErrorCode;
  readonly entry: FontLibraryEntry | null;
  readonly attempts: readonly FontLibraryDownloadAttempt[];

  constructor(
    code: FontLibraryErrorCode,
    message: string,
    options: { cause?: unknown; entry?: FontLibraryEntry | null; attempts?: readonly FontLibraryDownloadAttempt[] } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "FontLibraryError";
    this.code = code;
    this.entry = options.entry ?? null;
    this.attempts = options.attempts ? [...options.attempts] : [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function assertStringArray(value: unknown, where: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`@faslide/fonts: 字体库注册表 ${where} 必须是字符串数组`);
  }
  return [...(value as string[])];
}

function isSafeFontFileName(name: string): boolean {
  if (name.length === 0 || name === "." || name === "..") return false;
  if (name.includes("/") || name.includes("\\") || name.includes("\0")) return false;
  return /\.(ttf|otf)$/i.test(name);
}

function normalizeRegistryEntry(raw: unknown, index: number): BuiltinFontEntry {
  const where = `fonts[${index}]`;
  if (!isRecord(raw)) throw new Error(`@faslide/fonts: 字体库注册表 ${where} 必须是对象`);
  for (const field of ["key", "family", "file", "url", "license", "category", "style", "usage"] as const) {
    if (!isNonEmptyString(raw[field])) {
      throw new Error(`@faslide/fonts: 字体库注册表 ${where}.${field} 必须是非空字符串`);
    }
  }
  const key = raw.key as string;
  const family = raw.family as string;
  const file = raw.file as string;
  if (!isSafeFontFileName(file)) {
    throw new Error(`@faslide/fonts: 字体库注册表 ${where}.file 非法 "${file}"（只允许 .ttf/.otf 文件名）`);
  }
  if (typeof raw.subset !== "boolean") throw new Error(`@faslide/fonts: 字体库注册表 ${where}.subset 必须是布尔值`);
  for (const field of ["weight", "fsType", "size"] as const) {
    if (typeof raw[field] !== "number" || !Number.isFinite(raw[field])) {
      throw new Error(`@faslide/fonts: 字体库注册表 ${where}.${field} 必须是有限数值`);
    }
  }
  if (typeof raw.italic !== "boolean") throw new Error(`@faslide/fonts: 字体库注册表 ${where}.italic 必须是布尔值`);
  const entry: BuiltinFontEntry = {
    key,
    family,
    file,
    url: raw.url as string,
    mirrors: raw.mirrors === undefined ? [] : assertStringArray(raw.mirrors, `${where}.mirrors`),
    category: raw.category as string,
    style: raw.style as string,
    usage: raw.usage as string,
    license: raw.license as string,
    subset: raw.subset,
    weight: raw.weight as number,
    italic: raw.italic,
    fsType: raw.fsType as number,
    size: raw.size as number,
  };
  if (raw.aliases !== undefined) entry.aliases = assertStringArray(raw.aliases, `${where}.aliases`);
  return entry;
}

function normalizeSystemEntry(raw: unknown, index: number): SystemFontEntry {
  const where = `systemFonts[${index}]`;
  if (!isRecord(raw)) throw new Error(`@faslide/fonts: 字体库注册表 ${where} 必须是对象`);
  for (const field of ["key", "family", "platform", "style", "usage"] as const) {
    if (!isNonEmptyString(raw[field])) {
      throw new Error(`@faslide/fonts: 字体库注册表 ${where}.${field} 必须是非空字符串`);
    }
  }
  return {
    key: raw.key as string,
    family: raw.family as string,
    platform: raw.platform as string,
    style: raw.style as string,
    usage: raw.usage as string,
  };
}

function normalizeRegistry(raw: unknown): FontLibraryRegistry {
  if (!isRecord(raw)) throw new Error("@faslide/fonts: 字体库注册表根节点必须是对象");
  if (typeof raw.version !== "number" || !Number.isFinite(raw.version)) {
    throw new Error("@faslide/fonts: 字体库注册表 version 必须是数值");
  }
  if (!Array.isArray(raw.fonts)) throw new Error("@faslide/fonts: 字体库注册表 fonts 必须是数组");
  if (!Array.isArray(raw.systemFonts)) throw new Error("@faslide/fonts: 字体库注册表 systemFonts 必须是数组");
  const fonts = raw.fonts.map((item, index) => normalizeRegistryEntry(item, index));
  const systemFonts = raw.systemFonts.map((item, index) => normalizeSystemEntry(item, index));
  for (const [label, list] of [
    ["fonts", fonts],
    ["systemFonts", systemFonts],
  ] as const) {
    const keys = new Set<string>();
    const families = new Set<string>();
    for (const entry of list) {
      if (keys.has(entry.key)) throw new Error(`@faslide/fonts: 字体库注册表 ${label} 出现重复 key "${entry.key}"`);
      if (families.has(entry.family)) throw new Error(`@faslide/fonts: 字体库注册表 ${label} 出现重复 family "${entry.family}"`);
      keys.add(entry.key);
      families.add(entry.family);
    }
  }
  const files = new Set<string>();
  for (const entry of fonts) {
    if (files.has(entry.file)) throw new Error(`@faslide/fonts: 字体库注册表 fonts 出现重复 file "${entry.file}"`);
    files.add(entry.file);
  }
  const registry: FontLibraryRegistry = { version: raw.version, fonts, systemFonts };
  if (raw.note !== undefined) {
    if (typeof raw.note !== "string") throw new Error("@faslide/fonts: 字体库注册表 note 必须是字符串");
    registry.note = raw.note;
  }
  return registry;
}

let registryText: string | null = null;

/**
 * 同步读取随包 `assets/fonts/registry.json` 并校验结构。每次返回全新对象，调用方修改不会污染后续读取。
 */
export function loadFontLibraryRegistry(): FontLibraryRegistry {
  if (registryText === null) {
    try {
      registryText = readFileSync(REGISTRY_PATH, "utf8");
    } catch (error) {
      throw new Error(`@faslide/fonts: 无法读取字体库注册表 ${REGISTRY_PATH}`, { cause: error });
    }
  }
  let raw: unknown;
  try {
    raw = JSON.parse(registryText) as unknown;
  } catch (error) {
    throw new Error(`@faslide/fonts: 字体库注册表 ${REGISTRY_PATH} 不是合法 JSON`, { cause: error });
  }
  return normalizeRegistry(raw);
}

/** Type guard：判断注册项是否为字体库的 27 款可缓存/下载字体之一（相对不提供字节的系统参考项）。 */
export function isBuiltinFontEntry(entry: FontLibraryEntry | null | undefined): entry is BuiltinFontEntry {
  return !!entry && typeof (entry as BuiltinFontEntry).file === "string";
}

function basenameOf(file: string): string {
  return file.replace(/\\/g, "/").split("/").pop() ?? "";
}

function refCandidates(ref: FontLibraryRef | null | undefined): string[] {
  if (typeof ref === "string") {
    const trimmed = ref.trim();
    return trimmed ? [trimmed] : [];
  }
  if (!isRecord(ref)) return [];
  const out: string[] = [];
  for (const field of ["family", "key", "file", "alias"] as const) {
    const value = ref[field];
    if (typeof value === "string" && value.trim().length > 0) out.push(value.trim());
  }
  return out;
}

function builtinMatches(entry: BuiltinFontEntry, candidate: string, fold: boolean): boolean {
  const family = fold ? entry.family.toLowerCase() : entry.family;
  const key = fold ? entry.key.toLowerCase() : entry.key;
  const file = fold ? basenameOf(entry.file).toLowerCase() : basenameOf(entry.file);
  const aliases = fold ? (entry.aliases ?? []).map((alias) => alias.toLowerCase()) : (entry.aliases ?? []);
  const value = fold ? candidate.toLowerCase() : candidate;
  const candidateFile = fold ? basenameOf(candidate).toLowerCase() : basenameOf(candidate);
  return family === value || key === value || file === candidateFile || aliases.includes(value);
}

function systemMatches(entry: SystemFontEntry, candidate: string, fold: boolean): boolean {
  const family = fold ? entry.family.toLowerCase() : entry.family;
  const key = fold ? entry.key.toLowerCase() : entry.key;
  const value = fold ? candidate.toLowerCase() : candidate;
  return family === value || key === value;
}

/**
 * 按 family / key / file（取 basename，允许路径前缀）/ alias 查找注册项；先内置 27 款，再 12 款系统参考。
 * 优先精确匹配，未命中时再做大小写不敏感匹配；未知引用返回 undefined。
 */
export function findFontLibraryEntry(
  ref: FontLibraryRef,
  registry: FontLibraryRegistry = loadFontLibraryRegistry(),
): FontLibraryEntry | undefined {
  const candidates = refCandidates(ref);
  if (candidates.length === 0) return undefined;
  for (const fold of [false, true]) {
    for (const candidate of candidates) {
      const hit = registry.fonts.find((entry) => builtinMatches(entry, candidate, fold));
      if (hit) return hit;
      const systemHit = registry.systemFonts.find((entry) => systemMatches(entry, candidate, fold));
      if (systemHit) return systemHit;
    }
  }
  return undefined;
}

/** 默认 FaSlide home：非空 `FASLIDE_HOME` 优先，否则 `~/.faslide`（每次调用时读取环境变量）。 */
export function defaultFontLibraryHome(): string {
  const env = process.env.FASLIDE_HOME;
  if (typeof env === "string" && env.trim().length > 0) return resolve(env.trim());
  return join(homedir(), ".faslide");
}

/** 字体缓存目录：`<home>/assets/fonts`，默认 home 规则见 `defaultFontLibraryHome`。 */
export function fontLibraryCacheDir(options: FontLibraryLocationOptions = {}): string {
  let home: string;
  if (options.home !== undefined) {
    if (typeof options.home !== "string" || options.home.trim().length === 0) {
      throw new TypeError("@faslide/fonts: options.home 必须是非空路径字符串");
    }
    home = resolve(options.home.trim());
  } else {
    home = defaultFontLibraryHome();
  }
  return join(home, ...CACHE_SUBDIR);
}

function downloadSources(entry: BuiltinFontEntry): string[] {
  const seen = new Set<string>();
  const sources: string[] = [];
  for (const raw of [entry.url, ...entry.mirrors]) {
    if (typeof raw !== "string") continue;
    const url = raw.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    sources.push(url);
  }
  return sources;
}

function sfntTag(bytes: Uint8Array): number {
  return dataView(bytes).getUint32(0, false);
}

/** 静态单字体 sfnt：TrueType（glyf）或 OTF/CFF；拒绝 TTC/WOFF/可变字体/缺关键表的损坏数据。 */
function isValidStaticSfnt(bytes: Uint8Array): boolean {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return false;
  const tag = sfntTag(bytes);
  const isTrueType = tag === 0x00010000 || tag === 0x74727565;
  const isCff = tag === 0x4f54544f;
  if (!isTrueType && !isCff) return false;
  try {
    const tables = readSfntTables(bytes);
    if (tables.fvar) return false;
    for (const required of ["head", "hhea", "maxp", "hmtx", "cmap", "name", "OS/2"] as const) {
      if (!tables[required]) return false;
    }
    if (isCff) return !!tables["CFF "] || !!tables.CFF2;
    return !!tables.glyf && !!tables.loca;
  } catch {
    return false;
  }
}

function cacheFileHasStaticMagic(path: string): boolean {
  let fd: number | null = null;
  try {
    fd = openSync(path, "r");
    const head = new Uint8Array(12);
    if (readSync(fd, head, 0, 12, 0) < 12) return false;
    const tag = sfntTag(head);
    return tag === 0x00010000 || tag === 0x74727565 || tag === 0x4f54544f;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
        /* 忽略关闭失败 */
      }
    }
  }
}

function describeRef(ref: FontLibraryRef): string {
  if (typeof ref === "string") return ref;
  if (isRecord(ref)) {
    const values = [ref.family, ref.key, ref.file, ref.alias].filter((v): v is string => typeof v === "string" && v.trim() !== "");
    if (values.length > 0) return values.join(" / ");
  }
  return String(ref);
}

function describeEntry(entry: BuiltinFontEntry | SystemFontEntry): string {
  if (isBuiltinFontEntry(entry)) return `${entry.key}（${entry.family}，${entry.file}）`;
  return `${entry.key}（${entry.family}）`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 在目标同目录写临时 `.part` 后 rename，读者只会看到完整旧文件或完整新文件。 */
function writeAtomically(destination: string, bytes: Uint8Array): void {
  const dir = dirname(destination);
  mkdirSync(dir, { recursive: true });
  const temp = join(dir, `.${basename(destination)}.${process.pid}.${randomBytes(6).toString("hex")}.part`);
  try {
    writeFileSync(temp, bytes, { flag: "wx" });
    renameSync(temp, destination);
  } catch (error) {
    try {
      rmSync(temp, { force: true });
    } catch {
      /* 清理失败不覆盖原始错误 */
    }
    throw error;
  }
}

interface DownloadLimits {
  maxBytes: number;
  timeoutMs: number;
}

function resolveLimits(options: FontLibraryOptions): DownloadLimits {
  const maxBytes = options.maxDownloadBytes ?? MAX_FONT_DOWNLOAD_BYTES;
  if (typeof maxBytes !== "number" || !Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new RangeError("@faslide/fonts: maxDownloadBytes 必须是正整数");
  }
  const timeoutMs = options.downloadTimeoutMs ?? DEFAULT_FONT_DOWNLOAD_TIMEOUT_MS;
  if (typeof timeoutMs !== "number" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError("@faslide/fonts: downloadTimeoutMs 必须是有限正数");
  }
  return { maxBytes, timeoutMs };
}

async function readResponseBytes(response: Response, maxBytes: number, controller: AbortController): Promise<Uint8Array> {
  const body = response.body;
  if (body && typeof body.getReader === "function") {
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        controller.abort();
        try {
          await reader.cancel();
        } catch {
          /* 已中止的流取消失败可忽略 */
        }
        throw new Error(`响应超过大小上限（${maxBytes} 字节）`);
      }
      chunks.push(value);
    }
    return concatBytes(chunks);
  }
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length > maxBytes) throw new Error(`响应超过大小上限（${maxBytes} 字节）`);
  return bytes;
}

async function downloadFromSource(source: string, fetchImpl: typeof fetch, limits: DownloadLimits): Promise<Uint8Array> {
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    throw new Error(`下载源 URL 不合法：${source}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`下载源只支持 http/https：${source}`);
  }
  const controller = new AbortController();
  let timedOut: Error | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let rejectOnTimeout: ((reason: Error) => void) | undefined;
  const timeout = new Promise<never>((_, reject) => {
    rejectOnTimeout = reject;
  });
  timer = setTimeout(() => {
    timedOut = new Error(`下载超时（超过 ${limits.timeoutMs}ms）`);
    controller.abort(timedOut);
    rejectOnTimeout?.(timedOut);
  }, limits.timeoutMs);
  try {
    const response = await Promise.race([
      Promise.resolve().then(() => fetchImpl(url.href, { signal: controller.signal, redirect: "follow" })),
      timeout,
    ]);
    if (!response || typeof response !== "object") throw new Error("fetch 返回值不是 Response");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`);
    }
    const headers = response.headers;
    const encoding = headers?.get?.("content-encoding")?.toLowerCase();
    const lengthHeader = headers?.get?.("content-length");
    let declared: number | null = null;
    if ((!encoding || encoding === "identity") && typeof lengthHeader === "string" && lengthHeader.trim() !== "") {
      const parsed = Number(lengthHeader);
      if (Number.isFinite(parsed) && parsed >= 0) declared = parsed;
    }
    if (declared !== null && declared > limits.maxBytes) {
      controller.abort();
      throw new Error(`Content-Length ${declared} 字节超过大小上限 ${limits.maxBytes} 字节`);
    }
    const bytes = await Promise.race([readResponseBytes(response, limits.maxBytes, controller), timeout]);
    if (declared !== null && bytes.length !== declared) {
      throw new Error(`传输不完整（收到 ${bytes.length}/${declared} 字节）`);
    }
    if (!isValidStaticSfnt(bytes)) {
      throw new Error("响应不是受支持的静态 TTF/OTF 字体");
    }
    return bytes;
  } catch (error) {
    if (timedOut) throw timedOut;
    throw error;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * 探测字体可用性（同步、只读、不联网）：
 * - 缓存 `<home>/assets/fonts/<file>` 存在且长度/魔数合法 → `cached`；
 * - 否则注册表有下载源 → `downloadable`（27 款冷缓存初始均为此状态，需经 URL 下载）；
 * - 系统参考字体、未知引用或无下载源 → `missing`。
 *
 * 不再检查仓库或发布包内的 `assets/fonts/<file>`：本包不随附任何字体字节。
 */
export function libraryFontAvailability(
  ref: FontLibraryRef,
  options: FontLibraryLocationOptions = {},
): FontLibraryAvailability {
  const entry = findFontLibraryEntry(ref);
  if (!entry) {
    return { status: "missing", entry: null, file: null, path: null, cachePath: null, sources: [], downloadable: false };
  }
  if (!isBuiltinFontEntry(entry)) {
    return { status: "missing", entry, file: null, path: null, cachePath: null, sources: [], downloadable: false };
  }
  const sources = downloadSources(entry);
  const downloadable = sources.length > 0;
  const cachePath = join(fontLibraryCacheDir(options), entry.file);
  if (cacheFileHasStaticMagic(cachePath)) {
    return { status: "cached", entry, file: entry.file, path: cachePath, cachePath, sources, downloadable };
  }
  return {
    status: downloadable ? "downloadable" : "missing",
    entry,
    file: entry.file,
    path: null,
    cachePath,
    sources,
    downloadable,
  };
}

/**
 * 解析字体字节：缓存 → 顺序下载 `url`/`mirrors` 并原子写入缓存。全部 27 款走同一路径，
 * 不读取也不回退到任何随包/仓库字体文件。
 *
 * - 系统字体仅声明不嵌入，抛出 `ERR_FONT_SYSTEM_ONLY`；未知引用抛出 `ERR_FONT_NOT_FOUND`。
 * - 下载失败不会静默回退到其他字体；全部下载源失败时抛出带字体名和逐源原因的
 *   `FontLibraryError`，且不留下半写缓存文件。
 * - 缓存命中但文件损坏时会在允许下载的情况下尝试重新下载修复；禁用下载时报告明确错误。
 */
export async function resolveLibraryFontBytes(
  ref: FontLibraryRef,
  options: FontLibraryOptions = {},
): Promise<Uint8Array> {
  const entry = findFontLibraryEntry(ref);
  if (!entry) {
    throw new FontLibraryError("ERR_FONT_NOT_FOUND", `@faslide/fonts: 字体库未找到字体「${describeRef(ref)}」`);
  }
  if (!isBuiltinFontEntry(entry)) {
    throw new FontLibraryError(
      "ERR_FONT_SYSTEM_ONLY",
      `@faslide/fonts: 系统字体「${describeEntry(entry)}」仅声明不嵌入，没有可读取的字体字节`,
      { entry },
    );
  }
  const label = describeEntry(entry);

  // 1. 只查缓存；损坏缓存不直接返回，允许时用完整下载修复。
  const cachePath = join(fontLibraryCacheDir(options), entry.file);
  let cacheProblem: string | null = null;
  try {
    const cached = new Uint8Array(readFileSync(cachePath));
    if (isValidStaticSfnt(cached)) return cached;
    cacheProblem = `缓存文件损坏（${cachePath}）`;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new FontLibraryError(
        "ERR_FONT_CACHE_INVALID",
        `@faslide/fonts: 读取字体「${label}」缓存失败（${cachePath}）：${errorMessage(error)}`,
        { cause: error, entry },
      );
    }
  }

  // 2. 缺失或需修复时允许网络则顺序尝试 url → mirrors。
  const sources = downloadSources(entry);
  if (options.allowDownload === false) {
    const extra = cacheProblem ? `；${cacheProblem}且已禁用下载` : "；当前未缓存，且已禁用下载";
    throw new FontLibraryError(
      cacheProblem ? "ERR_FONT_CACHE_INVALID" : "ERR_FONT_DOWNLOAD_DISABLED",
      `@faslide/fonts: 字体「${label}」无法解析${extra}`,
      { entry },
    );
  }
  if (sources.length === 0) {
    throw new FontLibraryError(
      "ERR_FONT_NO_SOURCE",
      `@faslide/fonts: 字体「${label}」未缓存，且注册表没有下载源`,
      { entry },
    );
  }
  const limits = resolveLimits(options);
  const fetchImpl = options.fetch ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new FontLibraryError(
      "ERR_FONT_DOWNLOAD_FAILED",
      `@faslide/fonts: 字体「${label}」下载失败：当前环境没有可用的 fetch`,
      { entry },
    );
  }
  const attempts: FontLibraryDownloadAttempt[] = [];
  for (const source of sources) {
    let bytes: Uint8Array;
    try {
      bytes = await downloadFromSource(source, fetchImpl, limits);
    } catch (error) {
      attempts.push({ url: source, ok: false, error: errorMessage(error) });
      continue;
    }
    try {
      writeAtomically(cachePath, bytes);
    } catch (error) {
      throw new FontLibraryError(
        "ERR_FONT_CACHE_WRITE",
        `@faslide/fonts: 字体「${label}」已从 ${source} 下载，但写入缓存失败（${cachePath}）：${errorMessage(error)}`,
        { cause: error, entry, attempts: [...attempts, { url: source, ok: true }] },
      );
    }
    return bytes;
  }
  const details = attempts.map((attempt, index) => `源${index + 1} ${attempt.url}：${attempt.error ?? "失败"}`).join("；");
  throw new FontLibraryError(
    "ERR_FONT_DOWNLOAD_FAILED",
    `@faslide/fonts: 字体「${label}」下载失败${cacheProblem ? `（${cacheProblem}）` : ""}：${details}`,
    { entry, attempts },
  );
}
