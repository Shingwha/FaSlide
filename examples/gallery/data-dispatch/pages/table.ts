import { cell, table, text } from "@faslide/sdk";
import { formatNumber, planets } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function tableSlide() {
  const rows = [
    ["行星", "直径 km", "自转 h", "公转 d", "距离 10⁶ km", "均温 °C", "卫星"],
    ...planets.map((planet) => [
      `${planet.zh} ${planet.name}`,
      formatNumber(planet.diameterKm),
      formatNumber(planet.rotationHours, 1),
      formatNumber(planet.orbitalDays, 1),
      formatNumber(planet.distanceMillionKm, 1),
      formatNumber(planet.meanTempC),
      String(planet.moons),
    ]),
  ];
  return dispatchSlide({
    id: "planet-table",
    index: "07",
    label: "THE DATA / 原始事实表",
    notes: "完整数据表。负自转周期表示逆行自转。所有数字来自 NASA NSSDCA。",
    children: [
      text({ id: "table-title", frame: [48, 84, 1000, 54], text: "一张表，装下八颗行星", textStyle: theme.textStyles.title }),
      text({ id: "table-subtitle", frame: [48, 142, 1080, 28], text: "把直径、自转、公转、距离、温度与卫星数量放在一起比较。", textStyle: theme.textStyles.body }),
      table({
        id: "planet-data-table",
        frame: [48, 194, 1152, 420],
        columns: [200, 150, 150, 150, 190, 160, 152],
        style: theme.tableStyles.report,
        headerRows: 1,
        rowHeights: [44, 47, 47, 47, 47, 47, 47, 47, 47],
        rows: rows.map((row, rowIndex) => row.map((value, columnIndex) => cell({
          text: value,
          textAlign: columnIndex === 0 ? "left" : "right",
          textStyle: {
            fontSize: rowIndex === 0 ? 12 : 13,
            fontWeight: rowIndex === 0 ? "bold" : "normal",
            color: rowIndex === 0 ? theme.colors.white : theme.colors.ink,
          },
        }))),
      }),
      text({ id: "table-note", frame: [48, 632, 1152, 22], text: "注：自转周期为恒星自转周期；金星与天王星为负值，表示逆行。卫星数量会随新发现更新。", textStyle: theme.textStyles.code }),
    ],
  });
}
