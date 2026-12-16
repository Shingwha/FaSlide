import type { ResolvedChartSpec } from "@faslide/core";

/**
 * 解析阶段附在 ResolvedChartSpec 上的非枚举内部元数据：只服务于饼图逐点配色，
 * 不改变 core 的公共形状（Object.keys / JSON / toEqual 均不可见）。
 * 如果调用方手工构造 ResolvedChartSpec 或深拷贝丢失元数据，写层会从 series[0].color
 * 派生确定性的逐点色板。
 */
export interface PiePaletteMeta {
  /** 每个扇区对应的主题分类色（已规范化为小写 #rrggbb），长度等于 categories 数。 */
  readonly palette: readonly string[];
  /** true 表示作者显式指定了 series[0].color（整张饼图使用该色）。 */
  readonly explicit: boolean;
}

export const PIE_PALETTE_META: unique symbol = Symbol("faslide.charts.piePalette");

export type ChartWithPieMeta = ResolvedChartSpec & {
  readonly [PIE_PALETTE_META]?: PiePaletteMeta;
};

/**
 * 气泡图写出/工作簿共享的面积归一值：全局最大 size → 100，其余按面积线性缩放；
 * 正的极小值至少为 2，零保持 0。保留三位小数，保证 ChartML 缓存与 xlsx 单元格一致。
 */
export function bubbleAreaSizes(sizeSeries: ReadonlyArray<readonly number[] | undefined>): number[][] {
  let max = 0;
  for (const sizes of sizeSeries) {
    for (const value of sizes ?? []) if (Number.isFinite(value) && value > max) max = value;
  }
  return sizeSeries.map((sizes) =>
    (sizes ?? []).map((value) => {
      if (!Number.isFinite(value) || value <= 0 || max <= 0) return 0;
      return Math.max(2, Math.round((100 * value / max) * 1000) / 1000);
    }),
  );
}

/** 扩展经典图表各系列在 Sheet1 中占用的 0-based 列号（A=0，分类固定为 A）。 */
export interface ExtendedSeriesColumns {
  x?: number;
  y?: number;
  size?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
}

export function extendedColumnLayout(
  chart: Pick<ResolvedChartSpec, "type" | "series">,
): ExtendedSeriesColumns[] | null {
  if (chart.type === "scatter" || chart.type === "bubble") {
    let next = 1;
    return chart.series.map(() => {
      const columns: ExtendedSeriesColumns = { x: next++, y: next++ };
      if (chart.type === "bubble") columns.size = next++;
      return columns;
    });
  }
  if (chart.type === "candlestick") {
    let next = 1;
    return chart.series.map((series) => {
      const columns: ExtendedSeriesColumns = {};
      if (series.openValues) columns.open = next++;
      columns.high = next++;
      columns.low = next++;
      columns.close = next++;
      return columns;
    });
  }
  return null;
}
