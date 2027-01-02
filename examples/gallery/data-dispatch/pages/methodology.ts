import { paragraph, rect, span, text } from "@faslide/sdk";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

const NOTES = [
  { id: "rotation", index: "01", title: "恒星自转 ≠ 太阳日", copy: "事实表给出的是相对恒星的自转周期，不等于地球日常感受的日出到日出。" },
  { id: "temperature", index: "02", title: "平均温度 ≠ 最高温度", copy: "图表使用平均温度。水星与金星的极端高低温不在这张图中。" },
  { id: "moons", index: "03", title: "卫星数量会更新", copy: "新发现与命名会改变已确认卫星数量，本稿保留访问日快照。" },
  { id: "rounding", index: "04", title: "单位与四舍五入", copy: "距离以百万公里计，公转额外换算为地球年；显示值经过四舍五入。" },
];

export function methodologySlide() {
  return dispatchSlide({
    id: "methodology",
    index: "10",
    label: "METHOD / 读表约定",
    notes: "读表约定：恒星自转、平均温度、卫星数量快照、单位与四舍五入。",
    children: [
      text({ id: "method-title", frame: [48, 84, 1000, 54], text: "读表之前，先约定四件事", textStyle: theme.textStyles.title }),
      text({ id: "method-subtitle", frame: [48, 142, 1080, 28], text: "好的数据故事，不只给结论，也说明边界。", textStyle: theme.textStyles.body }),
      ...NOTES.flatMap((note, index) => {
        const x = index % 2 === 0 ? 48 : 632;
        const y = index < 2 ? 194 : 404;
        return [
          rect({ id: `method-panel-${note.id}`, frame: [x, y, 568, 184], style: { fill: index === 0 ? theme.colors.ink : theme.colors.surface, stroke: { color: theme.colors.ink, width: 1.5 } } }),
          text({ id: `method-index-${note.id}`, frame: [x + 22, y + 18, 70, 40], text: note.index, textStyle: { base: theme.textStyles.metric, color: index === 0 ? theme.colors.yellow : theme.colors.red, fontSize: 32 } }),
          text({ id: `method-title-${note.id}`, frame: [x + 100, y + 20, 440, 34], text: note.title, textStyle: { base: theme.textStyles.body, fontSize: 20, fontWeight: "bold", color: index === 0 ? theme.colors.surface : theme.colors.ink } }),
          text({
            id: `method-copy-${note.id}`,
            frame: [x + 100, y + 66, 440, 92],
            text: [paragraph({ parts: [span(note.copy, { color: index === 0 ? theme.colors.surface : theme.colors.muted })], textStyle: { base: theme.textStyles.body, fontSize: 15 } })],
          }),
        ];
      }),
      text({ id: "method-footer-note", frame: [48, 620, 1152, 28], text: "本示例使用公开事实表快照，不包含实时遥测、预测或未披露的推算。", textStyle: theme.textStyles.code }),
    ],
  });
}
