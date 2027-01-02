import { ellipse, rect, roundRect, text } from "@faslide/sdk";
import { formatNumber, orbitalYears, planets, rotationDays } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function atlasSlide() {
  return dispatchSlide({
    id: "solar-atlas",
    index: "11",
    label: "ATLAS / 太阳系全景",
    notes: "八颗行星名片：用一天、一年和平均温度三个指标快速认识每颗行星。",
    children: [
      text({ id: "atlas-title", frame: [48, 84, 1000, 54], text: "八颗行星，八张名片", textStyle: theme.textStyles.title }),
      text({ id: "atlas-subtitle", frame: [48, 142, 1080, 28], text: "一天、一年、平均温度——三个数字快速认识一颗行星。", textStyle: theme.textStyles.body }),
      ...planets.map((planet, index) => {
        const column = index % 4;
        const row = Math.floor(index / 4);
        const x = 48 + column * 296;
        const y = 194 + row * 214;
        const retrograde = planet.rotationHours < 0 ? " · RETROGRADE" : "";
        return [
          rect({ id: `atlas-shadow-${planet.id}`, frame: [x + 6, y + 6, 272, 190], style: { fill: theme.colors.ink, stroke: "none" } }),
          roundRect({
            id: `atlas-card-${planet.id}`,
            frame: [x, y, 272, 190],
            style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 1.5 }, borderRadius: 0 },
          }),
          rect({ id: `atlas-bar-${planet.id}`, frame: [x, y, 272, 7], style: { fill: planet.color, stroke: "none" } }),
          ellipse({ id: `atlas-dot-${planet.id}`, frame: [x + 228, y + 22, 18, 18], style: { fill: planet.color, stroke: { color: theme.colors.ink, width: 1 } } }),
          text({ id: `atlas-name-${planet.id}`, frame: [x + 18, y + 20, 200, 30], text: `${planet.zh} ${planet.name}`, textStyle: { base: theme.textStyles.body, fontSize: 20, fontWeight: "bold" } }),
          text({ id: `atlas-en-${planet.id}`, frame: [x + 18, y + 52, 220, 18], text: `${planet.name.toUpperCase()}${retrograde}`, textStyle: { base: theme.textStyles.code, fontSize: 10, color: planet.color } }),
          text({ id: `atlas-day-label-${planet.id}`, frame: [x + 18, y + 86, 54, 22], text: "一天", textStyle: theme.textStyles.small }),
          text({ id: `atlas-day-${planet.id}`, frame: [x + 78, y + 82, 164, 26], text: `${formatNumber(rotationDays(planet.rotationHours), 1)} 地球日`, textStyle: { base: theme.textStyles.body, fontSize: 15, fontWeight: "bold" } }),
          text({ id: `atlas-year-label-${planet.id}`, frame: [x + 18, y + 118, 54, 22], text: "一年", textStyle: theme.textStyles.small }),
          text({ id: `atlas-year-${planet.id}`, frame: [x + 78, y + 114, 164, 26], text: `${formatNumber(orbitalYears(planet.orbitalDays), 1)} 地球年`, textStyle: { base: theme.textStyles.body, fontSize: 15, fontWeight: "bold" } }),
          text({ id: `atlas-temp-label-${planet.id}`, frame: [x + 18, y + 150, 54, 22], text: "均温", textStyle: theme.textStyles.small }),
          text({ id: `atlas-temp-${planet.id}`, frame: [x + 78, y + 146, 164, 26], text: `${formatNumber(planet.meanTempC)}°C`, textStyle: { base: theme.textStyles.body, fontSize: 15, fontWeight: "bold", color: planet.color } }),
        ];
      }),
      text({ id: "atlas-note", frame: [48, 636, 1152, 20], text: "单位：一天 = 地球日，一年 = 地球年；平均温度采用 NASA 事实表数值。", textStyle: theme.textStyles.code }),
    ],
  });
}
