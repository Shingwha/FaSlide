/**
 * 图表数值轴：与 PowerPoint 自动缩放观感对齐的近似算法（图表整体按近似处理）。
 * 目标约 10 格、步长取 1/2/2.5/5/10 × 10^n、非显式上界时留 5% 余量。
 */

export interface ChartDomain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = 10 ** exp;
  const fraction = raw / base;
  const candidates = [1, 2, 2.5, 5, 10];
  const pick = candidates.find((candidate) => fraction <= candidate + 1e-9) ?? 10;
  return pick * base;
}

export function niceChartDomain(
  values: readonly number[],
  axis: { min?: number; max?: number } | undefined,
  includeZero: boolean,
): ChartDomain {
  const finite = values.filter((value) => Number.isFinite(value));
  const dataMin = finite.length ? Math.min(...finite) : 0;
  const dataMax = finite.length ? Math.max(...finite) : 1;
  let lower = axis?.min ?? (includeZero ? Math.min(0, dataMin) : dataMin);
  let upper = axis?.max ?? (includeZero ? Math.max(0, dataMax) : dataMax);
  if (axis?.max == null && upper > lower) upper += (upper - lower) * 0.05;
  if (!(upper > lower)) {
    const pad = Math.abs(lower) > 0 ? Math.abs(lower) * 0.1 : 1;
    if (axis?.min == null) lower -= pad;
    if (axis?.max == null) upper += pad;
    if (!(upper > lower)) upper = lower + 1;
  }
  let step = niceStep((upper - lower) / 10);
  if (axis?.min == null) lower = Math.floor(lower / step + 1e-9) * step;
  if (axis?.max == null) upper = Math.ceil(upper / step - 1e-9) * step;
  if (!(upper > lower)) upper = lower + step;
  step = niceStep((upper - lower) / 10);
  const ticks: number[] = [];
  const start = Math.ceil(lower / step - 1e-9) * step;
  for (let value = start; value <= upper + step * 1e-7; value += step) {
    const rounded = Number(value.toPrecision(12));
    if (rounded >= lower - 1e-9) ticks.push(rounded);
  }
  if (!ticks.length) ticks.push(lower, upper);
  return { min: lower, max: upper, step, ticks };
}
