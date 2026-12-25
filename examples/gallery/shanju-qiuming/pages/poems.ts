import type { Slide } from "@faslide/sdk";
import {
  afterRainScene,
  autumnDuskScene,
  bambooWashersScene,
  fadingSpringScene,
  lotusBoatScene,
  moonPinesScene,
  springStonesScene,
  wandererScene,
} from "../lib/scenes";
import { poemSlide } from "../ui/frame";

export function poemSlides(): Slide[] {
  return [
    poemSlide({
      id: "line-01",
      index: "01",
      line: "空山新雨后",
      gloss: "新雨洗过空山，山色清透，万籁俱寂。",
      sealChar: "雨",
      scene: afterRainScene(),
      notes: "空山新雨后 — 点击后雨丝淡出，留下被新雨洗过的空山与溪石。",
    }),
    poemSlide({
      id: "line-02",
      index: "02",
      line: "天气晚来秋",
      gloss: "暮色四合，凉意渐起，秋天已经来了。",
      sealChar: "秋",
      scene: autumnDuskScene(),
      notes: "天气晚来秋 — 点击后秋叶从枝头飘落，远处是暖色的暮霭与山居小屋。",
    }),
    poemSlide({
      id: "line-03",
      index: "03",
      line: "明月松间照",
      gloss: "明月升起，穿过松枝，把清辉洒向山林。",
      sealChar: "月",
      scene: moonPinesScene(),
      notes: "明月松间照 — 点击后松树淡入，月光穿过松枝，与前景松枝叠在月轮上。",
    }),
    poemSlide({
      id: "line-04",
      index: "04",
      line: "清泉石上流",
      gloss: "清泉漫过山石，叮咚流向远方。",
      sealChar: "泉",
      scene: springStonesScene(),
      notes: "清泉石上流 — 点击后水纹线条依次出现，清泉从山石间流向画面下方。",
    }),
    poemSlide({
      id: "line-05",
      index: "05",
      line: "竹喧归浣女",
      gloss: "竹林沙沙作响，洗衣的姑娘结伴归来。",
      sealChar: "竹",
      scene: bambooWashersScene(),
      notes: "竹喧归浣女 — 点击后竹叶飘落，三位浣女背着竹篮沿小径归来。",
    }),
    poemSlide({
      id: "line-06",
      index: "06",
      line: "莲动下渔舟",
      gloss: "莲叶轻摇，一叶渔舟顺流而下。",
      sealChar: "莲",
      scene: lotusBoatScene(),
      notes: "莲动下渔舟 — 点击后渔舟自右向左缓缓滑过荷塘。",
    }),
    poemSlide({
      id: "line-07",
      index: "07",
      line: "随意春芳歇",
      gloss: "任凭春天的芳菲凋谢，山居的秋意自有其美。",
      sealChar: "芳",
      scene: fadingSpringScene(),
      notes: "随意春芳歇 — 点击后花瓣从枝头飘落，画面留白，春芳渐歇。",
    }),
    poemSlide({
      id: "line-08",
      index: "08",
      line: "王孙自可留",
      gloss: "这样的山中，值得留下；诗人反用典故，写下归隐之志。",
      sealChar: "留",
      scene: wandererScene(),
      notes: "王孙自可留 — 点击后诗人身影淡入，立于松下山居之前。",
    }),
  ];
}
