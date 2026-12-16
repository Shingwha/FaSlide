import { useEffect, useState } from "react";
import { PRESET_SHAPE_NAMES } from "@faslide/sdk";
import { Icon } from "./icons";

const SHAPE_LABELS: Record<string, string> = {
  triangle: "三角形", diamond: "菱形", pentagon: "五边形", hexagon: "六边形", star: "五角星", arrowRight: "右箭头", chevronRight: "右折角", plus: "加号", lightning: "闪电",
  octagon: "八边形", sparkle: "四角星芒", burst: "多角爆炸星", arrowLeft: "左箭头", arrowUp: "上箭头", arrowDown: "下箭头", doubleArrow: "双向箭头", chevronLeft: "左折角", chevronUp: "上折角", chevronDown: "下折角", trapezoid: "梯形", parallelogram: "平行四边形", heart: "爱心", shield: "盾牌", speechBubble: "对话气泡",
};

interface InsertPickerDialogProps {
  kind: "shape" | "icon";
  onPick: (name: string) => void;
  onClose: () => void;
}

/** Picker for the 81 native preset shapes and the Lucide-only SDK vector icon library. */
export function InsertPickerDialog({ kind, onPick, onClose }: InsertPickerDialogProps) {
  const [query, setQuery] = useState("");
  const [libraryNames, setLibraryNames] = useState<string[]>([]);
  const [loadingIcons, setLoadingIcons] = useState(kind === "icon");
  useEffect(() => {
    if (kind !== "icon") return;
    let alive = true;
    import("@faslide/sdk/icons")
      .then((module) => {
        if (!alive) return;
        setLibraryNames([...module.LIBRARY_ICON_NAMES]);
        setLoadingIcons(false);
      })
      .catch(() => { if (alive) setLoadingIcons(false); });
    return () => { alive = false; };
  }, [kind]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const names: string[] = kind === "shape" ? [...PRESET_SHAPE_NAMES] : libraryNames;
  const keyword = query.trim().toLowerCase();
  const filteredNames = keyword
    ? names.filter((name) => name.toLowerCase().includes(keyword) || (kind === "shape" && (SHAPE_LABELS[name] ?? "").toLowerCase().includes(keyword)))
    : names;
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="insert-picker" role="dialog" aria-modal="true" aria-labelledby="insert-picker-title">
        <div className="text-edit-head">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" />{kind === "shape" ? "NATIVE PRESET SHAPES" : "LUCIDE VECTOR ICONS"}</div>
            <h2 id="insert-picker-title">{kind === "shape" ? "插入预置形状" : "插入矢量图标"}</h2>
            <p>{kind === "shape" ? `${names.length} 个原生自定义几何形状，可继续拖动、缩放与修改样式；支持中文标签/英文名搜索。` : `${names.length || "加载中的"} 个 Lucide 原生路径图标；均为可编辑矢量形状，可直接导出 PPTX（不依赖图片或图标字体）。`}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭选择器"><Icon name="x" size={17} /></button>
        </div>
        <label className="insert-picker-search">
          <Icon name="search" size={15} />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={kind === "shape" ? "搜索名称或中文标签，如 star / 星" : "搜索 Lucide 图标名称，如 rocket / chart / user…"} aria-label={kind === "shape" ? "搜索预置形状" : "搜索矢量图标"} autoFocus />
          <span>{filteredNames.length} / {names.length}</span>
          {query ? <button type="button" onClick={() => setQuery("")} aria-label="清除搜索"><Icon name="x" size={13} /></button> : null}
        </label>
        {loadingIcons && kind === "icon" ? (
          <p className="insert-picker-empty">正在加载 Lucide 图标库…</p>
        ) : (
          <div className={`insert-picker-grid ${kind}`}>
            {filteredNames.map((name) => (
              <button type="button" key={name} className="insert-picker-item" onClick={() => onPick(name)} title={kind === "shape" ? `${SHAPE_LABELS[name] ?? name}（${name}）` : `Lucide 图标 ${name}`} data-insert-name={name}>
                <strong>{kind === "shape" ? SHAPE_LABELS[name] ?? name : name}</strong>
                <small>{kind === "shape" ? name : "Lucide · vector"}</small>
              </button>
            ))}
            {!filteredNames.length && !loadingIcons && <p className="insert-picker-empty">没有匹配「{query}」的{kind === "shape" ? "预置形状" : "Lucide 图标"}，试试更短的关键词。</p>}
          </div>
        )}
        <div className="text-edit-foot">
          <span className="new-hint">插入后自动选中并保存；可在右侧修改主题色、描边、阴影与位置。图标与形状均为原生路径，不是图片。</span>
          <div className="new-dialog-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>取消</button></div>
        </div>
      </div>
    </div>
  );
}
