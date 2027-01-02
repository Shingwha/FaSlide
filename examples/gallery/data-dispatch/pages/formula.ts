import { equation, rect, roundRect, text } from "@faslide/sdk";
import { formatNumber } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function formulaSlide() {
  const cards = [
    { id: "year", label: "YEAR / 年", formula: "Y=P/365.2", example: "海王星：59800 ÷ 365.2", result: `${formatNumber(59800 / 365.2, 1)} 地球年`, fill: theme.colors.surface, ink: theme.colors.ink, accent: theme.colors.blue },
    { id: "day", label: "DAY / 天", formula: "D=|R|/24", example: "金星：5832.5 ÷ 24", result: `${formatNumber(5832.5 / 24, 1)} 地球日`, fill: theme.colors.red, ink: theme.colors.white, accent: theme.colors.yellow },
    { id: "size", label: "SIZE / 尺寸", formula: "S=d/12756", example: "木星：142984 ÷ 12756", result: `${formatNumber(142984 / 12756, 1)} 倍地球直径`, fill: theme.colors.ink, ink: theme.colors.surface, accent: theme.colors.yellow },
  ];
  return dispatchSlide({
    id: "formulas",
    index: "08",
    label: "METHOD / 换算公式",
    notes: "三个简单公式把不同单位的原始数据转成可比较指标。",
    children: [
      text({ id: "formula-title", frame: [48, 84, 1000, 54], text: "把事实变成可比较的指标", textStyle: theme.textStyles.title }),
      text({ id: "formula-subtitle", frame: [48, 142, 1080, 28], text: "公式不是装饰：它们让“年、天、直径”拥有共同语言。", textStyle: theme.textStyles.body }),
      ...cards.flatMap((card, index) => {
        const x = 48 + index * 392;
        return [
          rect({ id: `formula-shadow-${card.id}`, frame: [x + 7, 202, 368, 400], style: { fill: theme.colors.ink, stroke: "none" } }),
          roundRect({
            id: `formula-card-${card.id}`,
            frame: [x, 194, 368, 400],
            style: { fill: card.fill, stroke: { color: theme.colors.ink, width: 1.5 }, borderRadius: 0 },
            animation: { effect: "fade", duration: 260, delay: index * 100 },
          }),
          text({ id: `formula-label-${card.id}`, frame: [x + 24, 218, 320, 22], text: card.label, textStyle: { base: theme.textStyles.label, color: card.accent } }),
          equation({ id: `formula-equation-${card.id}`, frame: [x + 24, 270, 320, 84], latex: card.formula, fontSize: 36, color: card.ink }),
          text({ id: `formula-example-${card.id}`, frame: [x + 24, 386, 320, 28], text: card.example, textStyle: { base: theme.textStyles.body, color: card.ink } }),
          rect({ id: `formula-rule-${card.id}`, frame: [x + 24, 432, 320, 1], style: { fill: card.accent, stroke: "none" } }),
          text({ id: `formula-result-${card.id}`, frame: [x + 24, 458, 320, 62], text: card.result, textStyle: { base: theme.textStyles.metric, color: card.accent, fontSize: card.id === "size" ? 34 : 40 } }),
          text({ id: `formula-note-${card.id}`, frame: [x + 24, 540, 320, 36], text: card.id === "day" ? "绝对值用于比较时长；方向另行标注。" : "基于事实表数值进行确定性换算。", textStyle: { base: theme.textStyles.small, color: card.ink } }),
        ];
      }),
    ],
  });
}
