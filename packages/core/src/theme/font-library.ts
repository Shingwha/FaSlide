/**
 * Static metadata for the built-in registered font library (mirrors assets/fonts/registry.json).
 * Core is environment-agnostic and cannot read files at runtime, so defineTheme resolves font
 * role names against this table. Font bytes are NOT bundled: compiler loads `builtin:<file>`
 * lazily from the local font cache or the library download sources.
 * Keep in sync with assets/fonts/registry.json (covered by tests/unit/compiler/theme/theme.test.ts).
 */
export interface BuiltinFontMeta {
  /** Registry key (may be localized, e.g. "思源宋体"). */
  key: string;
  /** Registered embeddable family name. */
  family: string;
  /** Font file basename; also the builtin:<file> source suffix. */
  file: string;
  weight: number;
  italic: boolean;
  aliases?: readonly string[];
}

export const BUILTIN_FONT_METADATA: readonly BuiltinFontMeta[] = [
  { key: "得意黑", family: "Smiley Sans", file: "SmileySans-Oblique.ttf", weight: 400, italic: true },
  { key: "MiSans", family: "MiSans", file: "MiSans-Regular.ttf", weight: 330, italic: false },
  { key: "思源宋体", family: "Source Han Serif CN", file: "SourceHanSerifCN.ttf", weight: 400, italic: false },
  { key: "飞波正点体", family: "Feibo Zheng Dots", file: "FeiboZhengDots.ttf", weight: 400, italic: false },
  { key: "阿里妈妈刀隶体", family: "Alimama DaoLiTi", file: "AlimamaDaoLiTi.ttf", weight: 400, italic: false },
  { key: "阿里妈妈东方大楷", family: "Alimama DongFangDaKai", file: "AlimamaDongFangDaKai.ttf", weight: 400, italic: false },
  { key: "阿里妈妈数黑体", family: "Alimama ShuHeiTi", file: "AlimamaShuHeiTi-Bold.ttf", weight: 700, italic: false },
  { key: "站酷文艺体", family: "zcoolwenyiti", file: "zcoolwenyiti.ttf", weight: 400, italic: false },
  { key: "ZCOOL KuaiLe", family: "HappyZcool-2016", file: "HappyZcool2016.ttf", weight: 400, italic: false },
  { key: "站酷小薇LOGO体", family: "xiaowei", file: "zcoolxiaoweiLOGO.otf", weight: 400, italic: false },
  { key: "站酷庆科黄油体", family: "ZCOOL QingKe HuangYou", file: "zcoolqingkehuangyou.ttf", weight: 400, italic: false, aliases: ["zcoolqingkehuangyouti"] },
  { key: "精品点阵体", family: "BoutiqueBitmap9x9 1.9", file: "BoutiqueBitmap9x9.ttf", weight: 400, italic: false },
  { key: "LXGW Bright", family: "LXGW WenKai", file: "LXGWWenKai-Regular.ttf", weight: 400, italic: false },
  { key: "霞鹜緻宋", family: "LXGW ZhiSong MN", file: "LXGWZhiSongMN.ttf", weight: 400, italic: false },
  { key: "霞鹜铭心宋", family: "LXGW Heart Serif MN", file: "LXGWMingXinSong.ttf", weight: 400, italic: false },
  { key: "霞鹜新晰黑", family: "LXGW Neo XiHei", file: "LXGWXinXiHei.ttf", weight: 400, italic: false },
  { key: "霞鹜臻楷", family: "LXGW ZhenKai", file: "LXGWZhenKai.ttf", weight: 400, italic: false },
  { key: "寒蝉点阵体", family: "寒蝉点阵体", file: "HanchanDianzhen16.ttf", weight: 400, italic: false },
  { key: "Liter", family: "Liter", file: "Liter-Regular.ttf", weight: 400, italic: false },
  { key: "HedvigLettersSans", family: "Hedvig Letters Sans", file: "HedvigLettersSans-Regular.ttf", weight: 400, italic: false },
  { key: "Oranienbaum", family: "Oranienbaum", file: "Oranienbaum-Regular.ttf", weight: 400, italic: false },
  { key: "QuattrocentoSans", family: "Quattrocento Sans", file: "QuattrocentoSans-Regular.ttf", weight: 400, italic: false },
  { key: "SortsMillGoudy", family: "Sorts Mill Goudy", file: "SortsMillGoudy-Regular.ttf", weight: 400, italic: false },
  { key: "Unna", family: "Unna", file: "Unna-Regular.ttf", weight: 400, italic: false },
  { key: "Coda", family: "Coda", file: "Coda-Regular.ttf", weight: 400, italic: false },
  { key: "Jersey15", family: "Jersey 15", file: "Jersey15-Regular.ttf", weight: 400, italic: false },
  { key: "Jersey20Charted", family: "Jersey 20 Charted", file: "Jersey20Charted-Regular.ttf", weight: 400, italic: false },
] as const;

export const DEFAULT_THEME_FONT_FAMILY = "MiSans";
export const THEME_FONT_ROLES = ["heading", "body", "emphasis", "mono"] as const;
export type ThemeFontRole = (typeof THEME_FONT_ROLES)[number];

function basenameOf(file: string): string {
  return file.replace(/\\/g, "/").split("/").pop() ?? "";
}

/** Resolve a theme font reference (family, registry key, file basename with optional path, alias or builtin:<file>) to metadata. */
export function findBuiltinFontMeta(ref: string): BuiltinFontMeta | undefined {
  if (typeof ref !== "string") return undefined;
  let candidate = ref.trim();
  if (!candidate) return undefined;
  if (candidate.startsWith("builtin:")) candidate = candidate.slice("builtin:".length).trim();
  const fileCandidate = basenameOf(candidate).toLowerCase();
  const matches = (entry: BuiltinFontMeta, fold: boolean): boolean => {
    const value = fold ? candidate.toLowerCase() : candidate;
    const family = fold ? entry.family.toLowerCase() : entry.family;
    const key = fold ? entry.key.toLowerCase() : entry.key;
    const file = fold ? entry.file.toLowerCase() : entry.file;
    const aliases = entry.aliases ?? [];
    return family === value || key === value || file === value || file === fileCandidate || aliases.some((alias) => (fold ? alias.toLowerCase() : alias) === value);
  };
  for (const fold of [false, true]) {
    const hit = BUILTIN_FONT_METADATA.find((entry) => matches(entry, fold));
    if (hit) return hit;
  }
  return undefined;
}

export function builtinFontFormat(entry: BuiltinFontMeta): "ttf" | "otf" {
  return /\.otf$/i.test(entry.file) ? "otf" : "ttf";
}
