import { useEffect, useState } from "react";
import type { ArrowType, DeckDoc, DocNode, ImageMaskDef, ImageNodeDef, Rect, Scene, SceneNode, ShapeNodeDef, StrokeDef } from "@faslide/core";
import { Icon } from "./icons";
import { getNode, type ImagePatch, type PageAlignment, type ShapeStylePatch } from "./editor";

export const KIND_LABEL: Record<SceneNode["kind"], string> = { shape: "形状", image: "图片", table: "表格", chart: "图表", formula: "公式", group: "组合" };
const pad2 = (n: number) => String(n).padStart(2, "0");

export function findSceneNode(scene: Scene | null, nodeId: string | null): { pageIndex: number; node: SceneNode } | null {
  if (!scene || !nodeId) return null;
  const visit = (nodes: SceneNode[]): SceneNode | null => {
    for (const node of nodes) {
      if (node.id === nodeId) return node;
      if (node.kind === "group") {
        const nested = visit(node.children);
        if (nested) return nested;
      }
    }
    return null;
  };
  for (let i = 0; i < scene.pages.length; i++) {
    const node = visit(scene.pages[i]!.nodes);
    if (node) return { pageIndex: i, node };
  }
  return null;
}

function collectText(node: SceneNode): string | null {
  if (node.kind === "shape" && node.text) {
    return node.text.paragraphs
      .flatMap((p) => p.lines)
      .map((line) => line.spans.map((span) => span.text).join(""))
      .join(" ")
      .trim();
  }
  return null;
}

function paintLabel(fill: unknown): string {
  if (!fill || typeof fill !== "object") return "无填充";
  const p = fill as { kind?: string; color?: string; opacity?: number; angle?: number; stops?: Array<{ position: number; color: string }> };
  if (p.kind === "solid") return `纯色 · ${p.color ?? ""}${p.opacity !== undefined && p.opacity < 1 ? ` · ${Math.round(p.opacity * 100)}%` : ""}`;
  if (p.kind === "linearGradient") return `线性渐变 · ${p.angle ?? 0}° · ${p.stops?.map((s) => s.color).join(" → ") ?? ""}`;
  return "无填充";
}

const COLOR_ROLE_OPTIONS = [
  "accent.base", "accent.soft", "surface.raised", "surface.subtle", "surface.inverse", "ink.primary", "ink.secondary", "ink.muted", "ink.inverse", "border.subtle", "border.strong",
];
const STROKE_ROLE_OPTIONS = ["border.subtle", "border.strong", "accent.base", "ink.primary", "ink.muted", "ink.inverse"];
const TEXT_ROLE_OPTIONS = ["display", "h1", "h2", "h3", "eyebrow", "lead", "body", "small", "caption", "metric", "tableHeader", "tableBody"];
const ARROW_OPTIONS: Array<{ value: ArrowType; label: string }> = [
  { value: "none", label: "无箭头" }, { value: "triangle", label: "三角 triangle" }, { value: "stealth", label: "燕尾 stealth" },
  { value: "diamond", label: "菱形 diamond" }, { value: "oval", label: "圆点 oval" },
];

/** Patch a shape stroke while keeping authored arrows/opacity that the inspector does not edit. */
function patchShapeStroke(shape: ShapeNodeDef, patch: { color?: string; width?: number; dash?: StrokeDef["dash"]; startArrow?: ArrowType; endArrow?: ArrowType }): StrokeDef {
  const previous = shape.stroke ?? undefined;
  return {
    ...(previous ?? {}),
    color: (patch.color ?? previous?.color ?? "border.subtle") as StrokeDef["color"],
    width: patch.width ?? previous?.width ?? 1,
    dash: patch.dash ?? previous?.dash ?? "solid",
    ...(patch.startArrow !== undefined ? { startArrow: patch.startArrow } : {}),
    ...(patch.endArrow !== undefined ? { endArrow: patch.endArrow } : {}),
  };
}

function NumberField({ label, value, onCommit, min = -100000, max = 100000, step = 1 }: { label: string; value: number; onCommit: (value: number) => void; min?: number; max?: number; step?: number }) {
  const [text, setText] = useState(String(Math.round(value * 100) / 100));
  useEffect(() => {
    setText(String(Math.round(value * 100) / 100));
  }, [value]);
  const commit = () => {
    const parsed = Number(text);
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
      onCommit(Math.round(parsed * 100) / 100);
    } else {
      setText(String(Math.round(value * 100) / 100));
    }
  };
  return (
    <label className="num-field">
      <span>{label}</span>
      <input
        type="number"
        value={text}
        step={step}
        min={min}
        max={max}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            (event.target as HTMLInputElement).blur();
          } else if (event.key === "Escape") {
            setText(String(Math.round(value * 100) / 100));
            (event.target as HTMLInputElement).blur();
          }
        }}
      />
    </label>
  );
}

export interface NodeInspectorProps {
  scene: Scene | null;
  doc: DeckDoc | null;
  nodeId: string | null;
  hoveredId: string | null;
  currentPageIndex: number;
  onSelectPage: (index: number) => void;
  editable: boolean;
  isTopLevel: boolean;
  onFrameCommit: (nodeId: string, frame: Rect) => void;
  onShapeStyleChange: (nodeId: string, patch: ShapeStylePatch) => void;
  onOpenTable: (nodeId: string) => void;
  onOpenChart: (nodeId: string) => void;
  onMoveLayer: (nodeId: string, direction: "forward" | "backward" | "front" | "back") => void;
  onReplaceImage: (nodeId: string, file: File) => void;
  onImagePatch: (nodeId: string, patch: ImagePatch) => void;
  onSlideMetaChange: (patch: { name?: string; notes?: string }) => void;
  onAlignPage: (nodeId: string, align: PageAlignment) => void;
  multiCount: number;
  onAlignSelected: (align: PageAlignment) => void;
  onDistributeSelected: (axis: "horizontal" | "vertical") => void;
  availableImages?: Array<{ asset: string; url: string }>;
  onBatchFill: (color: string | null) => void;
  onBatchShapeStyle: (patch: ShapeStylePatch) => void;
  onBatchOpacity: (opacity: number | null) => void;
  onOpacityChange: (nodeId: string, opacity: number | null) => void;
}

function PageMetaEditor({ page, onCommit }: { page: { id: string; name?: string; notes?: string }; onCommit: (patch: { name?: string; notes?: string }) => void }) {
  const [name, setName] = useState(page.name ?? "");
  const [notes, setNotes] = useState(page.notes ?? "");
  useEffect(() => { setName(page.name ?? ""); setNotes(page.notes ?? ""); }, [page.id, page.name, page.notes]);
  const commitName = () => { if (name !== (page.name ?? "")) onCommit({ name }); };
  const commitNotes = () => { if (notes !== (page.notes ?? "")) onCommit({ notes }); };
  return (
    <div className="page-meta-editor">
      <label>页面名称<input type="text" value={name} maxLength={120} placeholder="未命名页面" onChange={(event) => setName(event.target.value)} onBlur={commitName} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} /></label>
      <label>演讲者备注（导出到原生 notesSlide）<textarea rows={4} value={notes} placeholder="为这一页写下演讲提示…" onChange={(event) => setNotes(event.target.value)} onBlur={commitNotes} /></label>
      <span className="page-meta-hint">失去焦点或 Enter 自动保存并重编译</span>
    </div>
  );
}

function ImageInspector({ node, onReplaceImage, onImagePatch, availableImages }: { node: ImageNodeDef & { id: string }; onReplaceImage: (nodeId: string, file: File) => void; onImagePatch: (nodeId: string, patch: ImagePatch) => void; availableImages?: Array<{ asset: string; url: string }> }) {
  const [alt, setAlt] = useState(node.alt ?? "");
  const [crop, setCrop] = useState({
    left: String(node.crop?.left ?? 0),
    top: String(node.crop?.top ?? 0),
    right: String(node.crop?.right ?? 0),
    bottom: String(node.crop?.bottom ?? 0),
  });
  useEffect(() => {
    setCrop({ left: String(node.crop?.left ?? 0), top: String(node.crop?.top ?? 0), right: String(node.crop?.right ?? 0), bottom: String(node.crop?.bottom ?? 0) });
  }, [node.crop?.left, node.crop?.top, node.crop?.right, node.crop?.bottom]);
  useEffect(() => { setAlt(node.alt ?? ""); }, [node.alt]);
  const applyCrop = () => {
    const values = { left: Number(crop.left) || 0, top: Number(crop.top) || 0, right: Number(crop.right) || 0, bottom: Number(crop.bottom) || 0 };
    const empty = Object.values(values).every((v) => v === 0);
    onImagePatch(node.id, { crop: empty ? null : values });
  };
  const maskKind = node.mask?.kind ?? "rect";
  const maskRadius = node.mask?.kind === "roundRect" ? node.mask.radius : 24;
  const setMaskKind = (value: string) => {
    if (value === "rect") onImagePatch(node.id, { mask: null });
    else if (value === "ellipse") onImagePatch(node.id, { mask: { kind: "ellipse" } });
    else if (value === "roundRect") onImagePatch(node.id, { mask: { kind: "roundRect", radius: maskRadius } });
  };
  const borderRole = node.border?.color ?? "none";
  const borderWidth = node.border?.width ?? 1;
  const borderDash = node.border?.dash ?? "solid";
  const borderOptions = Array.from(new Set([...STROKE_ROLE_OPTIONS, ...(borderRole !== "none" ? [borderRole] : [])]));
  const updateBorder = (patch: { color?: string; width?: number; dash?: "solid" | "dash" | "dot" }) => {
    const color = patch.color ?? node.border?.color;
    if (!color || color === "none") {
      onImagePatch(node.id, { border: null });
      return;
    }
    onImagePatch(node.id, { border: { ...(node.border ?? {}), color, width: patch.width ?? borderWidth, dash: patch.dash ?? borderDash } });
  };
  const shadowRole = node.shadow == null ? "none" : typeof node.shadow === "string" ? node.shadow : "__custom__";
  return (
    <div className="image-editor">
      <dl className="prop-list">
        <div><dt>资源</dt><dd><code>{node.asset}</code></dd></div>
        <div><dt>适配</dt><dd>{node.fit === "contain" ? "contain · 完整显示" : "cover · 填充裁切"}</dd></div>
        <div><dt>遮罩</dt><dd>{maskKind === "rect" ? "矩形（默认）" : maskKind === "roundRect" ? `圆角矩形 · r ${maskRadius}px` : maskKind === "ellipse" ? "椭圆 / 圆形" : "自定义路径"}</dd></div>
      </dl>
      <label className="image-alt-field">替代文本（无障碍与 SEO）
        <input type="text" value={alt} maxLength={240} placeholder="描述图片传达的信息…" onChange={(event) => setAlt(event.target.value)} onBlur={() => { if (alt !== (node.alt ?? "")) onImagePatch(node.id, { alt }); }} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} />
      </label>
      <div className="image-fit-toggle" role="group" aria-label="图片适配方式">
        <button type="button" className={node.fit !== "contain" ? "active" : ""} onClick={() => onImagePatch(node.id, { fit: "cover" })} title="填满 frame，超出部分按裁剪比例裁切">cover · 填充裁切</button>
        <button type="button" className={node.fit === "contain" ? "active" : ""} onClick={() => onImagePatch(node.id, { fit: "contain" })} title="完整显示图片，不足处留白">contain · 完整显示</button>
      </div>
      {availableImages && availableImages.length > 1 ? (
        <div className="image-asset-library">
          <div className="inspect-section-title">项目图片资源<span>{availableImages.length} 张 · 点击快速替换</span></div>
          <div className="image-asset-grid">
            {availableImages.map((image) => (
              <button
                type="button"
                key={image.asset}
                className={`image-asset-item${image.asset === node.asset ? " active" : ""}`}
                title={image.asset}
                aria-label={`使用图片资源 ${image.asset}`}
                aria-pressed={image.asset === node.asset}
                onClick={() => { if (image.asset !== node.asset) onImagePatch(node.id, { asset: image.asset }); }}
              >
                <img src={image.url} alt={image.asset} />
                <small>{image.asset.split("/").pop()}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="style-editor image-style-editor">
        <div className="style-row">
          <label htmlFor={`image-mask-${node.id}`}>蒙版形状</label>
          <select id={`image-mask-${node.id}`} aria-label="图片蒙版形状" value={maskKind} onChange={(event) => setMaskKind(event.target.value)}>
            {maskKind === "path" ? <option value="path">自定义路径（保持）</option> : null}
            <option value="rect">矩形 rect</option>
            <option value="roundRect">圆角矩形 roundRect</option>
            <option value="ellipse">椭圆 / 圆形 ellipse</option>
          </select>
          {maskKind === "roundRect" ? (
            <label className="style-inline-num">圆角<input type="number" min={0} max={400} step={1} defaultValue={Math.round(maskRadius)} key={`image-radius-${node.id}-${maskRadius}`} onBlur={(event) => { const value = Math.max(0, Math.min(400, Number(event.target.value) || 0)); if (value !== maskRadius) onImagePatch(node.id, { mask: { kind: "roundRect", radius: value } }); }} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} /></label>
          ) : null}
        </div>
        <div className="style-row">
          <label htmlFor={`image-border-${node.id}`}>边框</label>
          <select id={`image-border-${node.id}`} aria-label="图片边框颜色" value={borderRole} onChange={(event) => updateBorder({ color: event.target.value })}>
            <option value="none">无边框</option>
            {borderOptions.map((role) => <option key={role} value={role}>{role}</option>)}
          </select>
          {borderRole !== "none" ? <label className="style-inline-num">宽<input type="number" min={0.5} max={24} step={0.5} aria-label="图片边框宽度" defaultValue={borderWidth} key={`image-border-width-${node.id}-${borderWidth}`} onBlur={(event) => { const value = Math.max(0.5, Math.min(24, Number(event.target.value) || 1)); if (value !== borderWidth) updateBorder({ width: value }); }} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} /></label> : null}
        </div>
        {borderRole !== "none" ? (
          <div className="style-row">
            <label htmlFor={`image-border-dash-${node.id}`}>边框线型</label>
            <select id={`image-border-dash-${node.id}`} aria-label="图片边框线型" value={borderDash} onChange={(event) => updateBorder({ dash: event.target.value as "solid" | "dash" | "dot" })}>
              <option value="solid">实线 solid</option><option value="dash">虚线 dash</option><option value="dot">点线 dot</option>
            </select>
          </div>
        ) : null}
        <div className="style-row">
          <label htmlFor={`image-shadow-${node.id}`}>阴影</label>
          <select id={`image-shadow-${node.id}`} aria-label="图片阴影" value={shadowRole} onChange={(event) => { const value = event.target.value; if (value !== "__custom__") onImagePatch(node.id, { shadow: value === "none" ? null : value }); }}>
            <option value="none">无阴影</option><option value="soft">柔和 soft</option><option value="lifted">抬升 lifted</option>
            {shadowRole !== "none" && shadowRole !== "soft" && shadowRole !== "lifted" ? <option value={shadowRole} disabled>{shadowRole === "__custom__" ? "自定义阴影（保持）" : `${shadowRole}（自定义 token）`}</option> : null}
          </select>
        </div>
      </div>
      <label className="btn btn-secondary btn-sm image-replace-btn">
        <Icon name="copy" size={14} />替换图片（PNG / JPEG / GIF）
        <input
          type="file"
          accept="image/png,image/jpeg,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && node.id) onReplaceImage(node.id, file);
            event.target.value = "";
          }}
        />
      </label>
      <div className="inspect-section-title" style={{ marginTop: 12 }}>裁剪比例<span>0–0.45 · 支持四边独立裁切</span></div>
      <div className="crop-grid">
        {(["left", "top", "right", "bottom"] as const).map((side) => (
          <label key={side}><span>{{ left: "左 L", top: "上 T", right: "右 R", bottom: "下 B" }[side]}</span>
            <input type="number" min={0} max={0.45} step={0.01} value={crop[side]} onChange={(event) => setCrop({ ...crop, [side]: event.target.value })} />
          </label>
        ))}
      </div>
      <button type="button" className="btn btn-secondary btn-sm image-crop-apply" onClick={applyCrop}><Icon name="check" size={13} />应用裁剪</button>
    </div>
  );
}

/** Scene-backed inspector with editable frame/style controls for managed documents. */
export function NodeInspector({ scene, doc, nodeId, hoveredId, currentPageIndex, onSelectPage, editable, isTopLevel, onFrameCommit, onShapeStyleChange, onOpenTable, onOpenChart, onMoveLayer, onReplaceImage, onImagePatch, onSlideMetaChange, onAlignPage, multiCount, onAlignSelected, onDistributeSelected, availableImages, onBatchFill, onBatchShapeStyle, onBatchOpacity, onOpacityChange }: NodeInspectorProps) {
  const activeId = nodeId ?? hoveredId;
  const found = findSceneNode(scene, activeId);
  if (!scene) return <div className="inspect-empty"><p>当前还没有可检视的 Scene。</p></div>;
  if (!found) {
    const page = scene.pages[currentPageIndex] ?? scene.pages[0];
    if (!page) return <div className="inspect-empty"><p>当前还没有页面。</p></div>;
    return (
      <div className="inspect-empty">
        <div className="inspect-empty-icon"><Icon name="monitor" size={22} /></div>
        <h3>{editable ? "选择元素开始编辑" : "从舞台开始检视"}</h3>
        <p>{editable ? "点击舞台上的文字、形状、表格或图表选中它；拖动手柄调整位置尺寸，双击编辑内容。" : "把光标悬停在画面上查看元素；点击后在这里查看它的几何、样式与文本属性。"}</p>
        <div className="inspect-section">
          <div className="inspect-section-title">页面信息</div>
          <dl className="prop-list">
            <div><dt>页面</dt><dd>{page.name ?? "未命名页面"}</dd></div>
            <div><dt>ID</dt><dd><code>{page.id}</code></dd></div>
            <div><dt>配色方案</dt><dd>{page.colorScheme}</dd></div>
            <div><dt>元素数量</dt><dd>{page.nodes.length} 个</dd></div>
            <div><dt>画布尺寸</dt><dd>{scene.size.width} × {scene.size.height} px</dd></div>
          </dl>
          {editable && <PageMetaEditor page={{ id: page.id, name: page.name, notes: (doc ? doc.sections.flatMap((s) => s.slides)[currentPageIndex]?.notes : undefined) }} onCommit={onSlideMetaChange} />}
        </div>
        <div className="inspect-section">
          <div className="inspect-section-title">页面大纲</div>
          <div className="inspect-mini-pages">
            {scene.pages.map((p, i) => (
              <button type="button" key={p.id} className={`inspect-mini-page${p.id === page.id ? " active" : ""}`} onClick={() => onSelectPage(i)}>
                <span>{pad2(i + 1)}</span><em>{p.name ?? "未命名页面"}</em>
              </button>
            ))}
          </div>
        </div>
        <div className="readonly-foot"><Icon name="info" size={14} /><span>{editable ? "修改会自动保存到 deck.doc.json 并重新编译 Scene；代码项目保持只读。" : "当前为只读实时预览；编辑能力将在后续阶段接入同一份 Scene。"}</span></div>
      </div>
    );
  }
  const { node, pageIndex } = found;
  const text = collectText(node);
  const selected = nodeId === activeId;
  const docNode: DocNode | null = editable && selected && doc && activeId ? getNode(doc, activeId) : null;
  const shapeDoc = docNode?.kind === "shape" ? (docNode as ShapeNodeDef) : null;
  const canEditFrame = editable && selected && isTopLevel && !!docNode?.frame && docNode.kind !== "group";
  const docFrame = docNode?.frame ?? null;
  const rawFill = shapeDoc?.fill as unknown;
  const fillRole = rawFill == null ? "none" : typeof rawFill === "string" ? rawFill : (rawFill as { kind?: string; color?: string }).kind === "solid" ? (rawFill as { color?: string }).color ?? "none" : "__advanced__";
  const fillOptions = Array.from(new Set([...COLOR_ROLE_OPTIONS, ...(fillRole !== "none" && fillRole !== "__advanced__" ? [fillRole] : [])]));
  const strokeRole = shapeDoc?.stroke?.color ?? "none";
  const strokeOptions = Array.from(new Set([...STROKE_ROLE_OPTIONS, ...(strokeRole !== "none" ? [strokeRole] : [])]));
  const strokeWidth = shapeDoc?.stroke?.width ?? 1;
  const strokeDash = shapeDoc?.stroke?.dash ?? "solid";
  const shadowRole = shapeDoc?.shadow == null ? "none" : typeof shapeDoc.shadow === "string" ? shapeDoc.shadow : "__custom__";
  const geometryKind = shapeDoc?.geometry.kind ?? null;
  const radius = shapeDoc?.geometry.kind === "roundRect" ? shapeDoc.geometry.radius : 24;
  const currentTextRole = shapeDoc?.text ? (shapeDoc.text.paragraphs[0]?.role ?? shapeDoc.text.role ?? "body") : "body";
  const textRoleOptions = Array.from(new Set([...TEXT_ROLE_OPTIONS, currentTextRole]));
  return (
    <div className="node-inspect">
      <div className="node-inspect-head">
        <div className="kind-seal">{KIND_LABEL[node.kind]}</div>
        <div><h3>{node.name ?? node.id}</h3><code>{node.id}</code></div>
      </div>
      {docNode?.kind === "table" && editable && selected && (
        <button type="button" className="btn btn-secondary btn-sm inspector-edit-btn" onClick={() => onOpenTable(node.id)}><Icon name="layers" size={14} />编辑表格单元格与行列</button>
      )}
      {docNode?.kind === "chart" && editable && selected && (
        <button type="button" className="btn btn-secondary btn-sm inspector-edit-btn" onClick={() => onOpenChart(node.id)}><Icon name="layers" size={14} />编辑图表数据与系列</button>
      )}
      <div className="inspect-section">
        <div className="inspect-section-title">几何与图层{canEditFrame ? <span>可直接输入</span> : null}</div>
        {canEditFrame && docFrame ? (
          <div className="geometry-edit-grid">
            <NumberField label="X" value={docFrame.x} onCommit={(value) => onFrameCommit(node.id, { ...docFrame, x: value })} />
            <NumberField label="Y" value={docFrame.y} onCommit={(value) => onFrameCommit(node.id, { ...docFrame, y: value })} />
            <NumberField label="W" value={docFrame.width} min={4} onCommit={(value) => onFrameCommit(node.id, { ...docFrame, width: value })} />
            <NumberField label="H" value={docFrame.height} min={4} onCommit={(value) => onFrameCommit(node.id, { ...docFrame, height: value })} />
          </div>
        ) : (
          <div className="geometry-grid">
            <div><span>X</span><strong>{Math.round(node.frame.x * 100) / 100}</strong></div>
            <div><span>Y</span><strong>{Math.round(node.frame.y * 100) / 100}</strong></div>
            <div><span>W</span><strong>{Math.round(node.frame.width * 100) / 100}</strong></div>
            <div><span>H</span><strong>{Math.round(node.frame.height * 100) / 100}</strong></div>
          </div>
        )}
        <dl className="prop-list">
          <div><dt>所在页</dt><dd><button type="button" className="inline-link" onClick={() => onSelectPage(pageIndex)}>第 {pageIndex + 1} 页{scene.pages[pageIndex]?.name ? ` · ${scene.pages[pageIndex]!.name}` : ""}</button></dd></div>
          <div><dt>图层</dt><dd>{node.layer ?? "content"}</dd></div>
          <div><dt>不透明度</dt><dd>
            {editable && selected && docNode && (docNode.kind === "shape" || docNode.kind === "image") ? (
              <select className="opacity-select" aria-label="选中元素不透明度" value={String(node.opacity ?? 1)} onChange={(event) => onOpacityChange(node.id, Number(event.target.value))}>
                {!["1", "0.9", "0.75", "0.6", "0.4", "0.2"].includes(String(node.opacity ?? 1)) ? <option value={String(node.opacity ?? 1)}>{Math.round((node.opacity ?? 1) * 100)}%</option> : null}
                <option value="1">100%</option>
                <option value="0.9">90%</option>
                <option value="0.75">75%</option>
                <option value="0.6">60%</option>
                <option value="0.4">40%</option>
                <option value="0.2">20%</option>
              </select>
            ) : `${Math.round((node.opacity ?? 1) * 100)}%`}
          </dd></div>
          {node.tags?.length ? <div><dt>标签</dt><dd>{node.tags.join(" · ")}</dd></div> : null}
        </dl>
        {editable && selected && docNode ? (
          <div className="layer-actions" aria-label="图层顺序">
            <button type="button" onClick={() => onMoveLayer(node.id, "back")} title="移到最底层">置底</button>
            <button type="button" onClick={() => onMoveLayer(node.id, "backward")} title="下移一层">下移一层</button>
            <button type="button" onClick={() => onMoveLayer(node.id, "forward")} title="上移一层">上移一层</button>
            <button type="button" onClick={() => onMoveLayer(node.id, "front")} title="移到最顶层">置顶</button>
          </div>
        ) : null}
        {editable && selected && multiCount > 0 ? (
          <div className="multi-edit-panel">
            <div className="multi-edit-head"><strong>已多选 {multiCount + 1} 个元素</strong><span>Shift+点击继续增删</span></div>
            <div className="multi-edit-label">相对彼此对齐</div>
            <div className="align-actions multi-align-actions" aria-label="选中元素相互对齐">
              {([["left", "左对齐"], ["hcenter", "水平居中"], ["right", "右对齐"], ["top", "顶对齐"], ["vcenter", "垂直居中"], ["bottom", "底对齐"]] as Array<[PageAlignment, string]>).map(([key, label]) => (
                <button type="button" key={key} data-multi-align={key} onClick={() => onAlignSelected(key)} title={`选中元素相互${label}`}>{label}</button>
              ))}
            </div>
            <div className="multi-edit-label">等距分布（≥3 个，首尾锚定）</div>
            <div className="multi-distribute-actions">
              <button type="button" data-distribute="horizontal" disabled={multiCount + 1 < 3} onClick={() => onDistributeSelected("horizontal")} title="水平方向等距分布选中元素">水平等距</button>
              <button type="button" data-distribute="vertical" disabled={multiCount + 1 < 3} onClick={() => onDistributeSelected("vertical")} title="垂直方向等距分布选中元素">垂直等距</button>
            </div>
            <div className="multi-edit-label">批量填充（仅作用于选中的 Shape）</div>
            <div className="multi-batch-fill">
              <select
                aria-label="批量设置选中 Shape 填充"
                defaultValue=""
                onChange={(event) => { const val = event.target.value; event.target.value = ""; if (val === "__none__") onBatchFill(null); else if (val) onBatchFill(val); }}
              >
                <option value="">选择主题填充…</option>
                <option value="accent.soft">accent.soft · 强调柔和</option>
                <option value="accent.base">accent.base · 强调主色</option>
                <option value="surface.raised">surface.raised · 表面</option>
                <option value="surface.subtle">surface.subtle · 柔和表面</option>
                <option value="__none__">无填充</option>
              </select>
              <select
                aria-label="批量设置选中 Shape 描边"
                defaultValue=""
                onChange={(event) => { const val = event.target.value; event.target.value = ""; if (val === "__none__") onBatchShapeStyle({ stroke: null }); else if (val) { const [color, width] = val.split("|"); onBatchShapeStyle({ stroke: { color: color as never, width: Number(width), dash: "solid" } }); } }}
              >
                <option value="">选择主题描边…</option>
                <option value="border.subtle|1">border.subtle · 1px</option>
                <option value="border.strong|1.5">border.strong · 1.5px</option>
                <option value="accent.base|2">accent.base · 2px</option>
                <option value="__none__">无描边</option>
              </select>
              <select
                aria-label="批量设置选中 Shape 阴影"
                defaultValue=""
                onChange={(event) => { const val = event.target.value; event.target.value = ""; if (val === "__none__") onBatchShapeStyle({ shadow: null }); else if (val) onBatchShapeStyle({ shadow: val }); }}
              >
                <option value="">选择阴影…</option>
                <option value="soft">soft · 柔和</option>
                <option value="lifted">lifted · 浮起</option>
                <option value="__none__">无阴影</option>
              </select>
              <select
                aria-label="批量设置选中元素不透明度"
                defaultValue=""
                onChange={(event) => { const val = event.target.value; event.target.value = ""; if (val === "__reset__") onBatchOpacity(null); else if (val) onBatchOpacity(Number(val)); }}
              >
                <option value="">批量不透明度（Shape / 图片）…</option>
                <option value="1">100%</option>
                <option value="0.85">85%</option>
                <option value="0.65">65%</option>
                <option value="0.4">40%</option>
                <option value="__reset__">恢复默认</option>
              </select>
            </div>
          </div>
        ) : null}
        {editable && selected && isTopLevel && docNode?.frame ? (
          <div className="align-actions" aria-label="对齐到页面">
            {([["left", "左"], ["hcenter", "水平居中"], ["right", "右"], ["top", "顶"], ["vcenter", "垂直居中"], ["bottom", "底"]] as Array<[PageAlignment, string]>).map(([key, label]) => (
              <button type="button" key={key} data-align={key} onClick={() => onAlignPage(node.id, key)} title={`对齐到页面：${label}`}>{label}</button>
            ))}
          </div>
        ) : null}
      </div>
      {node.kind === "shape" ? (
        <>
          <div className="inspect-section">
            <div className="inspect-section-title">形状与样式{shapeDoc ? <span>主题语义角色</span> : null}</div>
            {shapeDoc ? (
              <div className="style-editor">
                <div className="style-row">
                  <label htmlFor={`style-geom-${node.id}`}>几何</label>
                  <select id={`style-geom-${node.id}`} value={geometryKind ?? "rect"} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "roundRect") onShapeStyleChange(node.id, { geometry: { kind: "roundRect", radius } });
                    else if (value === "ellipse") onShapeStyleChange(node.id, { geometry: { kind: "ellipse" } });
                    else if (value === "rect") onShapeStyleChange(node.id, { geometry: { kind: "rect" } });
                  }}>
                    {geometryKind === "path" ? <option value="path" disabled>自定义路径</option> : null}
                    {geometryKind === "line" ? <option value="line">原生线条 line</option> : null}
                    <option value="rect">矩形 rect</option>
                    <option value="roundRect">圆角矩形 roundRect</option>
                    <option value="ellipse">椭圆 ellipse</option>
                  </select>
                  {geometryKind === "roundRect" ? (
                    <label className="style-inline-num">圆角<input type="number" min={0} max={200} step={1} defaultValue={Math.round(radius)} key={`radius-${node.id}-${radius}`} onBlur={(event) => {
                      const value = Math.max(0, Math.min(200, Number(event.target.value) || 0));
                      if (value !== radius) onShapeStyleChange(node.id, { geometry: { kind: "roundRect", radius: value } });
                    }} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} /></label>
                  ) : null}
                </div>
                <div className="style-row">
                  <label htmlFor={`style-fill-${node.id}`}>填充</label>
                  <select id={`style-fill-${node.id}`} value={fillRole} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "__advanced__") return;
                    onShapeStyleChange(node.id, { fill: value === "none" ? null : { kind: "solid", color: value } });
                  }}>
                    <option value="none">无填充</option>
                    {fillRole === "__advanced__" ? <option value="__advanced__" disabled>渐变 / 复杂填充</option> : null}
                    {fillOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                </div>
                <div className="style-row">
                  <label htmlFor={`style-stroke-${node.id}`}>描边</label>
                  <select id={`style-stroke-${node.id}`} value={strokeRole} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "none") onShapeStyleChange(node.id, { stroke: null });
                    else onShapeStyleChange(node.id, { stroke: patchShapeStroke(shapeDoc, { color: value }) });
                  }}>
                    <option value="none">无描边</option>
                    {strokeOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                  <label className="style-inline-num">宽<input type="number" min={0.5} max={12} step={0.5} value={strokeRole === "none" ? 1 : strokeWidth} disabled={strokeRole === "none"} onChange={(event) => {
                    const width = Math.max(0.5, Math.min(12, Number(event.target.value) || 1));
                    if (strokeRole !== "none") onShapeStyleChange(node.id, { stroke: patchShapeStroke(shapeDoc, { width }) });
                  }} /></label>
                </div>
                {geometryKind === "line" ? (
                  <div className="style-row line-arrow-row">
                    <label htmlFor={`style-start-arrow-${node.id}`}>起点箭头</label>
                    <select id={`style-start-arrow-${node.id}`} aria-label="线条起点箭头" value={shapeDoc.stroke?.startArrow ?? "none"} onChange={(event) => onShapeStyleChange(node.id, { stroke: patchShapeStroke(shapeDoc, { startArrow: event.target.value as ArrowType }) })}>
                      {ARROW_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                    <label htmlFor={`style-end-arrow-${node.id}`}>终点箭头</label>
                    <select id={`style-end-arrow-${node.id}`} aria-label="线条终点箭头" value={shapeDoc.stroke?.endArrow ?? "none"} onChange={(event) => onShapeStyleChange(node.id, { stroke: patchShapeStroke(shapeDoc, { endArrow: event.target.value as ArrowType }) })}>
                      {ARROW_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </div>
                ) : null}
                <div className="style-row">
                  <label htmlFor={`style-shadow-${node.id}`}>阴影</label>
                  <select id={`style-shadow-${node.id}`} value={shadowRole} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "__custom__") return;
                    onShapeStyleChange(node.id, { shadow: value === "none" ? null : value });
                  }}>
                    <option value="none">无阴影</option>
                    <option value="soft">柔和 soft</option>
                    <option value="lifted">抬升 lifted</option>
                    {shadowRole === "__custom__" ? <option value="__custom__" disabled>自定义阴影</option> : null}
                  </select>
                  {strokeRole !== "none" ? (
                    <label className="style-inline-num">线型<select value={strokeDash} onChange={(event) => {
                    const dash = event.target.value as "solid" | "dash" | "dot";
                      onShapeStyleChange(node.id, { stroke: patchShapeStroke(shapeDoc, { dash }) });
                    }}><option value="solid">实线</option><option value="dash">虚线</option><option value="dot">点线</option></select></label>
                  ) : null}
                </div>
                {shapeDoc.text ? (
                  <div className="style-row">
                    <label htmlFor={`style-role-${node.id}`}>文字角色</label>
                    <select id={`style-role-${node.id}`} value={currentTextRole} onChange={(event) => onShapeStyleChange(node.id, { textRole: event.target.value })}>
                      {textRoleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                  </div>
                ) : null}
              </div>
            ) : (
              <dl className="prop-list">
                <div><dt>几何</dt><dd>{node.geometry.kind}{node.geometry.kind === "roundRect" ? ` · r ${node.geometry.radius}` : ""}</dd></div>
                <div><dt>填充</dt><dd><span className="paint-swatch" style={{ background: node.fill?.kind === "solid" ? node.fill.color : undefined }} />{paintLabel(node.fill)}</dd></div>
                <div><dt>描边</dt><dd>{node.stroke ? `${node.stroke.width}px · ${node.stroke.color}${node.stroke.dash ? ` · ${node.stroke.dash}` : ""}${node.stroke.startArrow && node.stroke.startArrow !== "none" ? ` · 起点 ${node.stroke.startArrow}` : ""}${node.stroke.endArrow && node.stroke.endArrow !== "none" ? ` · 终点 ${node.stroke.endArrow}` : ""}` : "无描边"}</dd></div>
                <div><dt>阴影</dt><dd>{node.shadow ? `${node.shadow.color} · 偏移 ${node.shadow.offsetX}, ${node.shadow.offsetY}` : "无阴影"}</dd></div>
              </dl>
            )}
          </div>
          {text ? (
            <div className="inspect-section">
              <div className="inspect-section-title">文本内容<span>{node.text?.paragraphs.length ?? 0} 段{shapeDoc && selected ? " · 双击舞台编辑" : ""}</span></div>
              <blockquote className="text-excerpt">{text.length > 240 ? `${text.slice(0, 240)}…` : text}</blockquote>
            </div>
          ) : null}
        </>
      ) : null}
      {node.kind === "image" ? (
        <div className="inspect-section">
          <div className="inspect-section-title">图片</div>
          {editable && selected && docNode?.kind === "image" ? (
            <ImageInspector key={docNode.id ?? node.id} node={{ ...docNode, id: node.id }} onReplaceImage={onReplaceImage} onImagePatch={onImagePatch} availableImages={availableImages} />
          ) : (
            <dl className="prop-list">
              <div><dt>资源</dt><dd><code>{node.asset}</code></dd></div>
              <div><dt>适配</dt><dd>{node.fit === "contain" ? "contain" : "cover"}</dd></div>
              <div><dt>替代文本</dt><dd>{node.alt || "—"}</dd></div>
              <div><dt>裁切</dt><dd>{node.crop ? `L ${node.crop.left.toFixed(2)} · T ${node.crop.top.toFixed(2)} · R ${node.crop.right.toFixed(2)} · B ${node.crop.bottom.toFixed(2)}` : "无"}</dd></div>
              <div><dt>蒙版</dt><dd>{node.mask ? node.mask.kind === "roundRect" ? `roundRect · r ${node.mask.radius}px` : node.mask.kind : "rect（默认）"}</dd></div>
              <div><dt>边框</dt><dd>{node.border ? `${node.border.width}px · ${node.border.color}${node.border.dash ? ` · ${node.border.dash}` : ""}` : "无"}</dd></div>
              <div><dt>阴影</dt><dd>{node.shadow ? `${node.shadow.color} · 偏移 ${node.shadow.offsetX}, ${node.shadow.offsetY}` : "无"}</dd></div>
            </dl>
          )}
        </div>
      ) : null}
      {node.kind === "table" ? (
        <div className="inspect-section">
          <div className="inspect-section-title">原生表格{editable && selected ? <span>双击舞台编辑单元格</span> : null}</div>
          <dl className="prop-list">
            <div><dt>行列</dt><dd>{node.rowHeights.length} 行 × {node.columnWidths.length} 列</dd></div>
            <div><dt>单元格</dt><dd>{node.cells.length} 个</dd></div>
            <div><dt>边框</dt><dd>{node.borderWidth}px · {node.borderColor}</dd></div>
            <div><dt>行高</dt><dd>{node.rowHeights.map((h) => Math.round(h)).join(" / ")} px</dd></div>
            {docNode?.kind === "table" ? <div><dt>斑马纹</dt><dd>{docNode.stripeRows === false ? "关闭" : "启用"}{docNode.stripeFill ? ` · ${paintLabel(docNode.stripeFill)}` : ""}</dd></div> : null}
            {docNode?.kind === "table" ? <div><dt>表头 / 表体</dt><dd>{docNode.headerRows ?? 0} 行表头 · {docNode.headerFill ? paintLabel(docNode.headerFill) : "继承主题"} / {docNode.bodyFill ? paintLabel(docNode.bodyFill) : "继承主题"}</dd></div> : null}
            {docNode?.kind === "table" ? <div><dt>默认边框</dt><dd>{docNode.border === null ? "无边框" : docNode.border ? `${docNode.border.color ?? "继承主题"} · ${docNode.border.width ?? 1}px · ${docNode.border.dash ?? "solid"}` : "继承主题"}</dd></div> : null}
          </dl>
        </div>
      ) : null}
      {node.kind === "chart" ? (
        <div className="inspect-section">
          <div className="inspect-section-title">原生图表{editable && selected ? <span>双击舞台编辑数据</span> : null}</div>
          <dl className="prop-list">
            <div><dt>类型</dt><dd>{node.chart.type}</dd></div>
            <div><dt>标题</dt><dd>{node.chart.title ?? "—"}</dd></div>
            <div><dt>分类</dt><dd>{node.chart.categories.join(" · ")}</dd></div>
            <div><dt>系列</dt><dd>{node.chart.series.map((s) => s.name).join(" · ")}</dd></div>
          </dl>
        </div>
      ) : null}
      {node.kind === "group" ? (
        <div className="inspect-section group-inspect">
          <div className="inspect-section-title">原生组合<span>{node.children.length} 个直接子元素 · 只读</span></div>
          <dl className="prop-list">
            {node.children.map((child) => <div key={child.id}><dt>{KIND_LABEL[child.kind]}</dt><dd>{child.name ?? child.id} <code>{child.id}</code></dd></div>)}
          </dl>
          <p className="group-inspect-hint">组合作为一个整体选择、拖动与方向键微调；子元素保持相对局部坐标，不支持在 Studio 中单独拆解编辑。</p>
        </div>
      ) : null}
      <div className="readonly-foot"><Icon name="info" size={14} /><span>{editable && selected ? (docNode?.kind === "group" ? "原生组合只读：可整体选择、拖动与微调，移动后即时自动保存并重编译。" : isTopLevel ? "修改即时自动保存并重编译；上方样式按主题语义角色解析。" : "该元素属于布局容器：可编辑文字/表格/图表，位置由容器排版决定。") : "只读检视 · 属性来自已解析的 Scene，而不是 DOM 估算。"}</span></div>
    </div>
  );
}
