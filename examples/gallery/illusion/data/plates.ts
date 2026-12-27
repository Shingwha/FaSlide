export interface PlateMeta {
  no: string;
  zh: string;
  en: string;
  tag: string;
  tagZh: string;
  insight: string;
}

export const PLATES: readonly PlateMeta[] = [
  { no: "01", zh: "彭罗斯三角", en: "Penrose Triangle", tag: "IMPOSSIBLE OBJECT", tagZh: "不可能图形", insight: "局部合理，整体却拼不出来" },
  { no: "02", zh: "缪勒-莱耶", en: "Müller-Lyer", tag: "DEPTH CUES", tagZh: "透视线索", insight: "端点相同，长短感却不同" },
  { no: "03", zh: "艾宾浩斯", en: "Ebbinghaus", tag: "RELATIVE SIZE", tagZh: "相对大小", insight: "大小是比出来的" },
  { no: "04", zh: "咖啡墙", en: "Café Wall", tag: "TILT", tagZh: "倾斜错觉", insight: "水平线也会“变斜”" },
  { no: "05", zh: "卡尼萨三角", en: "Kanizsa Triangle", tag: "ILLUSORY CONTOUR", tagZh: "轮廓补全", insight: "大脑会补上没画的边" },
  { no: "06", zh: "棋盘阴影", en: "Checker Shadow", tag: "LIGHTNESS", tagZh: "亮度恒常", insight: "同一种颜色，一明一暗" },
  { no: "07", zh: "同时对比", en: "Simultaneous Contrast", tag: "LOCAL CONTRAST", tagZh: "局部对比", insight: "亮度看的是周围" },
  { no: "08", zh: "佐尔纳", en: "Zöllner", tag: "ANGLE", tagZh: "角度错觉", insight: "平行线被“扭”歪" },
  { no: "09", zh: "赫尔曼栅格", en: "Hermann Grid", tag: "LATERAL INHIBITION", tagZh: "侧抑制", insight: "余光里的灰点并不存在" },
];
