import { useEffect, useMemo, useState } from "react";
import type { ChartNodeDef, ChartSeriesDef, ChartSpecDef, ChartYAxisDef } from "@faslide/core";
import { Icon } from "./icons";

interface ChartEditDialogProps {
  node: ChartNodeDef;
  onCancel: () => void;
  onApply: (node: ChartNodeDef) => void;
}

interface SeriesDraft {
  name: string;
  values: string;
  color?: string;
  /** 以下通道仅编辑对应图表类型；未涉及字段随原始系列保留。 */
  xValues: string;
  sizeValues: string;
  openValues: string;
  highValues: string;
  lowValues: string;
  /** 原始系列对象：保留字段书写顺序与所有本表单不编辑的字段（含未来新增字段）。 */
  base?: ChartSeriesDef;
  /** 作者文档里本编辑器不认识的其他系列字段，原样写回。 */
  extra?: Record<string, unknown>;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function parseList(text: string): string[] {
  return text.split(/[\n,，]+/).map((item) => item.trim()).filter(Boolean);
}

function parseNumbers(text: string): { values: number[] } | { error: string } {
  const tokens = text.split(/[\n,，\s]+/).map((item) => item.trim()).filter(Boolean);
  if (!tokens.length) return { error: "数值不能为空" };
  const values: number[] = [];
  for (const token of tokens) {
    const value = Number(token);
    if (!Number.isFinite(value)) return { error: `无法解析数值「${token}」` };
    values.push(value);
  }
  return { values };
}

function parseOptionalNumbers(text: string | undefined, label: string): { values?: number[] } | { error: string } {
  const raw = (text ?? "").trim();
  if (!raw) return {};
  const parsed = parseNumbers(raw);
  if ("error" in parsed) return { error: `${label}：${parsed.error}` };
  return { values: parsed.values };
}

const CHANNEL_KEYS = ["xValues", "sizeValues", "openValues", "highValues", "lowValues"] as const;
const KNOWN_SERIES_KEYS = new Set(["name", "values", "color", ...CHANNEL_KEYS]);

function draftFromSeries(item: ChartSeriesDef): SeriesDraft {
  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(item)) if (!KNOWN_SERIES_KEYS.has(key)) extra[key] = clone(value);
  return {
    name: item.name,
    values: item.values.join(", "),
    ...(item.color ? { color: item.color } : {}),
    xValues: item.xValues?.join(", ") ?? "",
    sizeValues: item.sizeValues?.join(", ") ?? "",
    openValues: item.openValues?.join(", ") ?? "",
    highValues: item.highValues?.join(", ") ?? "",
    lowValues: item.lowValues?.join(", ") ?? "",
    base: clone(item),
    ...(Object.keys(extra).length ? { extra } : {}),
  };
}

const CHART_TYPES: Array<{ value: ChartSpecDef["type"]; label: string }> = [
  { value: "column", label: "柱形图 column" },
  { value: "bar", label: "条形图 bar" },
  { value: "line", label: "折线图 line" },
  { value: "area", label: "面积图 area" },
  { value: "pie", label: "饼图 pie" },
  { value: "doughnut", label: "环形图 doughnut" },
  { value: "scatter", label: "散点图 scatter" },
  { value: "bubble", label: "气泡图 bubble" },
  { value: "radar", label: "雷达图 radar" },
  { value: "candlestick", label: "股价图 candlestick" },
];

const RADAR_STYLES: Array<{ value: NonNullable<ChartSpecDef["radarStyle"]>; label: string }> = [
  { value: "standard", label: "标准折线 standard" },
  { value: "marker", label: "折线 + 数据点 marker（默认）" },
  { value: "filled", label: "填充多边形 filled" },
];

/** Native chart spec editor: type/title/categories/series/channels/labels/legend/axis. Saving recompiles ChartML + xlsx. */
export function ChartEditDialog({ node, onCancel, onApply }: ChartEditDialogProps) {
  const initial = node.spec;
  const [type, setType] = useState<ChartSpecDef["type"]>(initial.type);
  const [title, setTitle] = useState(initial.title ?? "");
  const [categoriesText, setCategoriesText] = useState(initial.categories.join("\n"));
  const [series, setSeries] = useState<SeriesDraft[]>(() => initial.series.map(draftFromSeries));
  const [showLegend, setShowLegend] = useState(initial.showLegend ?? true);
  const [showDataLabels, setShowDataLabels] = useState(initial.showDataLabels ?? false);
  const [legendPosition, setLegendPosition] = useState<NonNullable<ChartSpecDef["legendPosition"]>>(initial.legendPosition ?? "bottom");
  const [axisMin, setAxisMin] = useState(initial.yAxis?.min !== undefined ? String(initial.yAxis.min) : "");
  const [axisMax, setAxisMax] = useState(initial.yAxis?.max !== undefined ? String(initial.yAxis.max) : "");
  const [numberFormat, setNumberFormat] = useState<NonNullable<ChartYAxisDef["numberFormat"]>>(initial.yAxis?.numberFormat ?? "number");
  const [radarStyle, setRadarStyle] = useState<NonNullable<ChartSpecDef["radarStyle"]>>(initial.radarStyle ?? "marker");
  const [axisTouched, setAxisTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(() => parseList(categoriesText), [categoriesText]);
  const isPie = type === "pie" || type === "doughnut";
  const isScatter = type === "scatter" || type === "bubble";
  const isBubble = type === "bubble";
  const isCandlestick = type === "candlestick";
  const isRadar = type === "radar";

  const updateSeries = (index: number, patch: Partial<SeriesDraft>) => {
    setSeries((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const addSeries = () => {
    if (isPie) return;
    const count = categories.length || 3;
    const zeros = Array.from({ length: count }, () => "0").join(", ");
    const ascending = Array.from({ length: count }, (_, i) => String(i + 1)).join(", ");
    setSeries((current) => [
      ...current,
      {
        name: `系列 ${current.length + 1}`,
        values: zeros,
        xValues: isScatter || isBubble ? ascending : "",
        sizeValues: isBubble ? Array.from({ length: count }, () => "10").join(", ") : "",
        openValues: isCandlestick ? zeros : "",
        highValues: isCandlestick ? zeros : "",
        lowValues: isCandlestick ? zeros : "",
      },
    ]);
  };

  const removeSeries = (index: number) => {
    if (series.length <= 1) return;
    setSeries((current) => current.filter((_, i) => i !== index));
  };

  const fail = (message: string) => { setError(message); };

  const apply = () => {
    if (!categories.length) return fail("至少需要一个分类。");
    if (!series.length) return fail("至少需要一个系列。");
    if (isPie && series.length !== 1) return fail("饼图/环形图只支持一个系列，请删除多余系列。");

    const resolvedSeries: ChartSeriesDef[] = [];
    let ohlcCount = 0;
    let hlcCount = 0;
    for (let i = 0; i < series.length; i++) {
      const item = series[i]!;
      const name = item.name.trim();
      if (!name) return fail(`系列 ${i + 1} 的名称不能为空。`);
      const parsed = parseNumbers(item.values);
      if ("error" in parsed) return fail(`系列「${name}」：${parsed.error}`);
      if (parsed.values.length !== categories.length) {
        return fail(`系列「${name}」有 ${parsed.values.length} 个数值，但分类有 ${categories.length} 个；请保持一一对应。`);
      }
      const resolved: ChartSeriesDef = {
        ...(item.base ? clone(item.base) : item.extra ? clone(item.extra) : {}),
        name,
        values: parsed.values,
        ...(item.color ? { color: item.color as ChartSeriesDef["color"] } : {}),
      };

      if (isScatter) {
        const x = parseOptionalNumbers(item.xValues, "X 数值");
        if ("error" in x) return fail(`系列「${name}」：${x.error}`);
        if (!x.values) return fail(`系列「${name}」缺少 X 数值；散点/气泡图需要与 Y 数值等长的 X 通道。`);
        if (x.values.length !== categories.length) return fail(`系列「${name}」的 X 数值有 ${x.values.length} 个，应与分类/Y 数值一样为 ${categories.length} 个。`);
        resolved.xValues = x.values;
      }
      if (isBubble) {
        const size = parseOptionalNumbers(item.sizeValues, "气泡大小");
        if ("error" in size) return fail(`系列「${name}」：${size.error}`);
        if (!size.values) return fail(`系列「${name}」缺少气泡大小（sizeValues）；每个点需要一个非负面积原始值。`);
        if (size.values.length !== categories.length) return fail(`系列「${name}」的气泡大小有 ${size.values.length} 个，应与分类/Y 数值一样为 ${categories.length} 个。`);
        if (size.values.some((value) => value < 0)) return fail(`系列「${name}」：气泡大小不能为负数。`);
        resolved.sizeValues = size.values;
      }
      if (isCandlestick) {
        const open = parseOptionalNumbers(item.openValues, "开盘价");
        if ("error" in open) return fail(`系列「${name}」：${open.error}`);
        const high = parseOptionalNumbers(item.highValues, "最高价");
        if ("error" in high) return fail(`系列「${name}」：${high.error}`);
        const low = parseOptionalNumbers(item.lowValues, "最低价");
        if ("error" in low) return fail(`系列「${name}」：${low.error}`);
        if (!high.values || !low.values) return fail(`系列「${name}」：股价图必须填写最高价 high 与最低价 low（开盘价 open 可留空表示 HLC）。`);
        if (high.values.length !== categories.length || low.values.length !== categories.length) return fail(`系列「${name}」的最高价/最低价必须与分类/收盘价等长（${categories.length} 个）。`);
        if (open.values && open.values.length !== categories.length) return fail(`系列「${name}」的开盘价必须与分类/收盘价等长（${categories.length} 个）。`);
        if (open.values) ohlcCount += 1;
        else hlcCount += 1;
        for (let point = 0; point < categories.length; point++) {
          const close = parsed.values[point]!;
          const hi = high.values[point]!;
          const lo = low.values[point]!;
          const op = open.values?.[point];
          if (hi < lo) return fail(`系列「${name}」第 ${point + 1} 个点：最高价不能低于最低价。`);
          if (hi < Math.max(op ?? close, close)) return fail(`系列「${name}」第 ${point + 1} 个点：最高价必须不低于开盘价/收盘价。`);
          if (lo > Math.min(op ?? close, close)) return fail(`系列「${name}」第 ${point + 1} 个点：最低价必须不高于开盘价/收盘价。`);
        }
        resolved.highValues = high.values;
        resolved.lowValues = low.values;
        if (open.values) resolved.openValues = open.values;
        else delete resolved.openValues;
      }
      resolvedSeries.push(resolved);
    }
    if (isCandlestick && ohlcCount > 0 && hlcCount > 0) {
      return fail("股价图多系列不能混用 OHLC（填写开盘价）与 HLC（开盘价留空）模式，请统一。");
    }

    // Preserve author fields the form does not edit (future/new kernel fields) by starting from the original spec.
    const next: ChartSpecDef = {
      ...clone(initial),
      type,
      categories,
      series: resolvedSeries,
    };
    if (title.trim()) next.title = title.trim();
    else delete next.title;
    // Only write optional/defaulted fields when the author had them or the editor value actually differs,
    // so applying an untouched new-type chart is a lossless roundtrip (no spurious defaults injected).
    const initialLegendPosition = initial.legendPosition ?? "bottom";
    if (legendPosition !== initialLegendPosition || initial.legendPosition !== undefined) next.legendPosition = legendPosition;
    else delete next.legendPosition;
    if (showLegend !== (initial.showLegend ?? true) || initial.showLegend !== undefined) next.showLegend = showLegend;
    else delete next.showLegend;
    if (showDataLabels !== (initial.showDataLabels ?? false) || initial.showDataLabels !== undefined) next.showDataLabels = showDataLabels;
    else delete next.showDataLabels;
    if (isRadar && (radarStyle !== (initial.radarStyle ?? "marker") || initial.radarStyle !== undefined)) next.radarStyle = radarStyle;
    if (!isPie && (initial.yAxis !== undefined || axisTouched)) {
      const yAxis: ChartYAxisDef = { ...(initial.yAxis ? clone(initial.yAxis) : {}) };
      yAxis.numberFormat = numberFormat;
      if (axisMin.trim()) {
        const min = Number(axisMin);
        if (!Number.isFinite(min)) return fail("Y 轴最小值必须是数字。");
        yAxis.min = min;
      } else delete yAxis.min;
      if (axisMax.trim()) {
        const max = Number(axisMax);
        if (!Number.isFinite(max)) return fail("Y 轴最大值必须是数字。");
        yAxis.max = max;
      } else delete yAxis.max;
      if (yAxis.min === undefined && yAxis.max === undefined && yAxis.title === undefined && yAxis.numberFormat === "number" && initial.yAxis === undefined) {
        delete next.yAxis;
      } else {
        if (yAxis.min !== undefined && yAxis.max !== undefined && yAxis.max <= yAxis.min) return fail("Y 轴最大值必须大于最小值。");
        next.yAxis = yAxis;
      }
    }
    onApply({ ...clone(node), spec: next });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      } else if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        apply();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const channelHint = isScatter
    ? "X 数值与 Y 数值一一对应；气泡大小按原始面积值填写（非负）。"
    : isCandlestick
      ? "数值列为收盘价 close；最高价/最低价必填，开盘价留空表示 HLC 模式。"
      : isRadar
        ? "每个分类是一个雷达轴；支持多系列叠加。"
        : null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="chart-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="chart-edit-title">
        <div className="text-edit-head">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" />EDIT CHART</div>
            <h2 id="chart-edit-title">编辑图表</h2>
            <p>{node.name ?? node.id} · 原生 ChartML + 内嵌 xlsx，保存后由内核重新解析与输出</p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="关闭图表编辑"><Icon name="x" size={17} /></button>
        </div>
        <div className="chart-edit-scroll">
          <div className="chart-form-grid">
            <label className="chart-field"><span>图表类型</span>
              <select aria-label="图表类型" value={type} onChange={(event) => { setType(event.target.value as ChartSpecDef["type"]); setError(null); }}>
                {CHART_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="chart-field"><span>图表标题</span>
              <input type="text" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="留空则不显示标题" />
            </label>
            <label className="chart-field chart-span-2"><span>分类（每行一个，或逗号分隔）</span>
              <textarea value={categoriesText} onChange={(event) => setCategoriesText(event.target.value)} rows={3} spellCheck={false} />
            </label>
            <div className="chart-checks chart-span-2">
              <label><input type="checkbox" checked={showLegend} onChange={(event) => setShowLegend(event.target.checked)} />显示图例</label>
              <label><input type="checkbox" checked={showDataLabels} onChange={(event) => setShowDataLabels(event.target.checked)} />显示数据标签</label>
              <label>图例位置
                <select value={legendPosition} onChange={(event) => setLegendPosition(event.target.value as NonNullable<ChartSpecDef["legendPosition"]>)}>
                  <option value="bottom">底部</option><option value="top">顶部</option><option value="right">右侧</option>
                </select>
              </label>
              {isRadar ? (
                <label>雷达样式
                  <select aria-label="雷达图样式" value={radarStyle} onChange={(event) => setRadarStyle(event.target.value as NonNullable<ChartSpecDef["radarStyle"]>)}>
                    {RADAR_STYLES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
              ) : null}
            </div>
            {!isPie && (
              <>
                <label className="chart-field"><span>Y 轴最小值（留空自动）</span><input type="number" aria-label="Y 轴最小值" value={axisMin} onChange={(event) => { setAxisTouched(true); setAxisMin(event.target.value); }} placeholder="自动" step="any" /></label>
                <label className="chart-field"><span>Y 轴最大值（留空自动）</span><input type="number" aria-label="Y 轴最大值" value={axisMax} onChange={(event) => { setAxisTouched(true); setAxisMax(event.target.value); }} placeholder="自动" step="any" /></label>
                <label className="chart-field"><span>数值格式</span>
                  <select aria-label="数值格式" value={numberFormat} onChange={(event) => { setAxisTouched(true); setNumberFormat(event.target.value as NonNullable<ChartYAxisDef["numberFormat"]>); }}>
                    <option value="number">数字 number</option><option value="integer">整数 integer</option><option value="percent">百分比 percent</option>
                  </select>
                </label>
              </>
            )}
          </div>
          {channelHint ? <p className="chart-channel-hint" role="note"><Icon name="info" size={13} /><span>{channelHint}</span></p> : null}
          <div className="chart-series-head">
            <div className="inspect-section-title">数据系列<span>{categories.length} 个分类</span></div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addSeries} disabled={isPie || series.length >= 6}><Icon name="plus" size={13} />添加系列</button>
          </div>
          <div className="chart-series-list">
            {series.map((item, index) => (
              <div className="chart-series-card" key={index} data-series-index={index}>
                <div className="chart-series-top">
                  <span className="chart-series-index">系列 {index + 1}</span>
                  <button type="button" className="icon-btn subtle" onClick={() => removeSeries(index)} disabled={series.length <= 1} title="删除系列" aria-label={`删除系列 ${index + 1}`}><Icon name="trash" size={14} /></button>
                </div>
                <div className="chart-series-fields">
                  <label className="chart-field"><span>系列名称</span><input type="text" aria-label={`系列 ${index + 1} 名称`} value={item.name} onChange={(event) => updateSeries(index, { name: event.target.value })} /></label>
                  <label className="chart-field"><span>{isCandlestick ? "收盘价 close（逗号/空格分隔，与分类一一对应）" : "数值（逗号/空格分隔，与分类一一对应）"}</span><input type="text" className="chart-values-input" aria-label={`系列 ${index + 1} 数值`} value={item.values} onChange={(event) => updateSeries(index, { values: event.target.value })} spellCheck={false} /></label>
                  {isScatter ? (
                    <label className="chart-field"><span>X 数值（与 Y 数值一一对应）</span><input type="text" className="chart-xvalues-input" aria-label={`系列 ${index + 1} X 数值`} value={item.xValues} onChange={(event) => updateSeries(index, { xValues: event.target.value })} spellCheck={false} placeholder="例如 1, 2, 3, 4" /></label>
                  ) : null}
                  {isBubble ? (
                    <label className="chart-field"><span>气泡大小（非负原始面积值，与 Y 数值一一对应）</span><input type="text" className="chart-sizevalues-input" aria-label={`系列 ${index + 1} 气泡大小`} value={item.sizeValues} onChange={(event) => updateSeries(index, { sizeValues: event.target.value })} spellCheck={false} placeholder="例如 10, 25, 40, 100" /></label>
                  ) : null}
                  {isCandlestick ? (
                    <div className="chart-channel-grid">
                      <label className="chart-field"><span>开盘价 open（留空 = HLC）</span><input type="text" className="chart-open-input" aria-label={`系列 ${index + 1} 开盘价`} value={item.openValues} onChange={(event) => updateSeries(index, { openValues: event.target.value })} spellCheck={false} /></label>
                      <label className="chart-field"><span>最高价 high（必填）</span><input type="text" className="chart-high-input" aria-label={`系列 ${index + 1} 最高价`} value={item.highValues} onChange={(event) => updateSeries(index, { highValues: event.target.value })} spellCheck={false} /></label>
                      <label className="chart-field"><span>最低价 low（必填）</span><input type="text" className="chart-low-input" aria-label={`系列 ${index + 1} 最低价`} value={item.lowValues} onChange={(event) => updateSeries(index, { lowValues: event.target.value })} spellCheck={false} /></label>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          {error && <div className="new-error" role="alert"><Icon name="alert" size={15} /><span>{error}</span></div>}
        </div>
        <div className="text-edit-foot">
          <span className="new-hint">支持 column / bar / line / area / pie / doughnut / scatter / bubble / radar / candlestick 十类原生图表；扩展类型的新通道随表单编辑并保留其余字段。<kbd>Ctrl</kbd> + <kbd>Enter</kbd> 应用，<kbd>Esc</kbd> 取消。</span>
          <div className="new-dialog-actions">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>取消</button>
            <button type="button" className="btn btn-primary chart-apply-btn" onClick={apply}><Icon name="check" size={15} />应用图表修改</button>
          </div>
        </div>
      </div>
    </div>
  );
}
