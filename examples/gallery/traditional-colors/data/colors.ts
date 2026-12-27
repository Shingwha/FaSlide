import type { Hex } from "../lib/color";

export interface ColorEntry {
  id: string;
  name: string;
  latin: string;
  hex: Hex;
  note: string;
  quote: { text: string; source: string };
}

export const COLORS: readonly ColorEntry[] = [
  {
    id: "yue-bai",
    name: "月白",
    latin: "MOON WHITE",
    hex: "#D6E4E6",
    note: "如月色般清冷的浅蓝白，旧时多用于衣料与瓷器釉色。",
    quote: { text: "月白风清，如此良夜何！", source: "苏轼《后赤壁赋》" },
  },
  {
    id: "liu-se",
    name: "柳色",
    latin: "WILLOW GREEN",
    hex: "#7FA35B",
    note: "新柳初绽时的嫩绿，带着一点鹅黄的春意。",
    quote: { text: "客舍青青柳色新。", source: "王维《送元二使安西》" },
  },
  {
    id: "cui-se",
    name: "翠色",
    latin: "KINGFISHER GREEN",
    hex: "#357E63",
    note: "如翠鸟羽毛般的浓绿，明净而有光泽。",
    quote: { text: "两个黄鹂鸣翠柳，一行白鹭上青天。", source: "杜甫《绝句》" },
  },
  {
    id: "bi-se",
    name: "碧色",
    latin: "JADE BLUE",
    hex: "#5E9AA0",
    note: "春水般澄澈的青绿色，介于蓝与绿之间。",
    quote: { text: "春水碧于天，画船听雨眠。", source: "韦庄《菩萨蛮》" },
  },
  {
    id: "cang-se",
    name: "苍色",
    latin: "DEEP AZURE",
    hex: "#4F6F7C",
    note: "苍茫天色的深青灰，辽阔而沉静。",
    quote: { text: "天苍苍，野茫茫，风吹草低见牛羊。", source: "《敕勒歌》" },
  },
  {
    id: "dai-se",
    name: "黛色",
    latin: "INDIGO GREY",
    hex: "#3E4A63",
    note: "古代女子画眉所用的青黑颜料，亦指远山之色。",
    quote: { text: "回眸一笑百媚生，六宫粉黛无颜色。", source: "白居易《长恨歌》" },
  },
  {
    id: "xuan-se",
    name: "玄色",
    latin: "INK BLACK",
    hex: "#2E3238",
    note: "黑中带赤的深色，古时多用于袍服与漆器。",
    quote: { text: "天地玄黄，宇宙洪荒。", source: "《千字文》" },
  },
  {
    id: "yan-zhi",
    name: "胭脂",
    latin: "ROUGE",
    hex: "#9E3A4E",
    note: "古代以红蓝花制成的红色妆料，亦指其色。",
    quote: { text: "胭脂泪，相留醉，几时重。", source: "李煜《相见欢》" },
  },
  {
    id: "zhu-hong",
    name: "朱红",
    latin: "VERMILION",
    hex: "#C2402A",
    note: "纯正的朱砂之红，是印章与绘画的传统颜料色。",
    quote: { text: "载玄载黄，我朱孔阳。", source: "《诗经·豳风·七月》" },
  },
  {
    id: "cheng-huang",
    name: "橙黄",
    latin: "AMBER ORANGE",
    hex: "#DE9A3C",
    note: "秋日果实成熟时的暖橙黄，饱满而明亮。",
    quote: { text: "一年好景君须记，最是橙黄橘绿时。", source: "苏轼《赠刘景文》" },
  },
  {
    id: "e-huang",
    name: "鹅黄",
    latin: "GOOSE YELLOW",
    hex: "#EFD58B",
    note: "如初生鹅雏绒毛的嫩黄，明快而柔和。",
    quote: { text: "含风鸭绿粼粼起，弄日鹅黄袅袅垂。", source: "王安石《南浦》" },
  },
  {
    id: "song-hua",
    name: "松花",
    latin: "PINE POLLEN",
    hex: "#D4C77A",
    note: "松树花粉的浅黄，古人以之入酒入茶。",
    quote: { text: "松花酿酒，春水煎茶。", source: "张可久《人月圆·山中书事》" },
  },
];
