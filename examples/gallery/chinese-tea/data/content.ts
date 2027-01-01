import type { HexColor } from "@faslide/sdk";

export interface TeaType {
  id: string;
  name: string;
  en: string;
  oxidation: string;
  craft: string;
  flavor: string;
  colors: readonly [HexColor, HexColor, HexColor];
  offset: number;
}

/** 六大茶类：按常见发酵程度由轻到重排列；分类依据 GB/T 30766—2014。 */
export const teaTypes: readonly TeaType[] = [
  { id: "green", name: "绿茶", en: "GREEN TEA", oxidation: "不发酵", craft: "杀青 · 揉捻 · 干燥", flavor: "清鲜 · 豆香 · 嫩香", colors: ["#E4EDBD", "#B9CB7E", "#90A75B"], offset: 8 },
  { id: "white", name: "白茶", en: "WHITE TEA", oxidation: "微发酵", craft: "萎凋 · 干燥", flavor: "清甜 · 毫香 · 鲜爽", colors: ["#FBF3DC", "#E7D6AC", "#C9B37E"], offset: 4 },
  { id: "yellow", name: "黄茶", en: "YELLOW TEA", oxidation: "轻发酵", craft: "杀青 · 闷黄 · 干燥", flavor: "甜醇 · 嫩香 · 柔和", colors: ["#F8E6AD", "#E9C96B", "#CDA247"], offset: 0 },
  { id: "oolong", name: "乌龙茶", en: "OOLONG TEA", oxidation: "半发酵", craft: "萎凋 · 做青 · 杀青", flavor: "花香 · 果香 · 焙火香", colors: ["#F0BF70", "#D59043", "#A8672F"], offset: -4 },
  { id: "black", name: "红茶", en: "BLACK TEA", oxidation: "全发酵", craft: "萎凋 · 揉捻 · 发酵", flavor: "蜜甜 · 花果 · 红亮", colors: ["#E58D60", "#C05839", "#943228"], offset: -8 },
  { id: "dark", name: "黑茶", en: "DARK TEA", oxidation: "后发酵", craft: "杀青 · 渥堆 · 干燥", flavor: "陈香 · 木质 · 醇厚", colors: ["#A9805D", "#7A523A", "#523324"], offset: -12 },
];

export interface HistoryBeat {
  era: string;
  stage: string;
  when: string;
  desc: string;
}

export const historyBeats: readonly HistoryBeat[] = [
  { era: "唐", stage: "煎煮", when: "约公元 8 世纪", desc: "饼茶碾末，入釜煎煮。陆羽《茶经》把用水、用火与器物，写成一套完整的茶事。" },
  { era: "宋", stage: "点茶", when: "茶末 · 注汤击拂", desc: "茶末入盏，以汤瓶注水、茶筅击拂。点茶与斗茶，成为宋人日常里的风雅与竞技。" },
  { era: "明清", stage: "撮泡", when: "散茶 · 沸水冲泡", desc: "散茶入器，以沸水冲泡。撮泡法让茶的形、色、香、味被更直接地看见。" },
  { era: "今", stage: "非遗", when: "2022 · 人类非遗代表作名录", desc: "中国传统制茶技艺及其相关习俗，被列入联合国教科文组织人类非物质文化遗产代表作名录。" },
];

export interface TeaRegion {
  id: string;
  index: string;
  name: string;
  provinces: string;
  teas: string;
  note: string;
}

export const teaRegions: readonly TeaRegion[] = [
  { id: "jiangnan", index: "01", name: "江南茶区", provinces: "浙江 · 湖南 · 江西 · 皖南 · 苏南", teas: "西湖龙井 · 洞庭碧螺春", note: "温润多雨，名优绿茶云集" },
  { id: "jiangbei", index: "02", name: "江北茶区", provinces: "河南 · 陕西 · 甘肃 · 山东 · 皖北", teas: "信阳毛尖 · 崂山绿茶", note: "最北茶区，滋味鲜爽清扬" },
  { id: "huanan", index: "03", name: "华南茶区", provinces: "闽南 · 粤中南 · 桂南 · 海南", teas: "安溪铁观音 · 凤凰单丛", note: "高温多雨，乌龙与红茶飘香" },
  { id: "xinan", index: "04", name: "西南茶区", provinces: "云南 · 贵州 · 四川 · 重庆 · 西藏东南", teas: "普洱茶 · 蒙顶甘露", note: "高原云雾，古茶资源丰厚" },
];

export interface TeaWare {
  index: string;
  name: string;
  desc: string;
}

export const teaWares: readonly TeaWare[] = [
  { index: "01", name: "主泡器", desc: "盖碗或小壶，决定茶与水相遇的节奏。" },
  { index: "02", name: "公道杯", desc: "先入公道，再分小杯，让每杯浓淡一致。" },
  { index: "03", name: "品茗杯", desc: "小杯聚香；浅色釉面，更便于观汤色。" },
  { index: "04", name: "茶荷与茶则", desc: "量茶、赏形，让干茶在入水前醒一醒。" },
];

export const tastingSteps = [
  { index: "01", name: "观色", desc: "看茶汤是否清澈明亮，读一读它的深浅与光泽。" },
  { index: "02", name: "闻香", desc: "先闻热香，再等杯温下降，捕捉层次与余韵。" },
  { index: "03", name: "品味", desc: "小口啜饮，让茶汤在口中展开：厚度、回甘与生津。" },
  { index: "04", name: "看叶底", desc: "展开冲泡后的茶叶，看嫩度、色泽与匀整度。" },
] as const;
