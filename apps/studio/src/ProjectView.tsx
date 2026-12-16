import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { BackgroundDef, ChartNodeDef, DeckDoc, Diagnostic, DocNode, ImageNodeDef, Rect, Scene, SceneNode, ShapeNodeDef, SlideTransitionType, TableNodeDef } from "@faslide/core";
import { SceneRenderer } from "@faslide/scene-web";
import { ApiError, ensureFontLibraryFont, exportProject, fetchFontLibrary, fetchProject, projectApiBase, projectEventsUrl, projectUrl, recompileProject, saveProjectDocument, triggerDownload, uploadProjectAsset } from "./api";
import type { FontLibraryEntryView, StudioPayload } from "./types";
import { Icon } from "./icons";
import { SceneFrame } from "./SceneFrame";
import { EditorOverlay } from "./EditorOverlay";
import { DesignPanel } from "./DesignPanel";
import { TextEditDialog, type TextEditParagraph, type TextParagraphStyle } from "./TextEditDialog";
import { commonRunMarks } from "./rich-text";
import { TableEditDialog } from "./TableEditDialog";
import { ChartEditDialog } from "./ChartEditDialog";
import { NodeInspector } from "./NodeInspector";
import { InsertPickerDialog } from "./InsertPickerDialog";
import { PresentationMotionController } from "./motion-preview";
import {
  addShapeNode,
  alignNodeToPage,
  addIconNode,
  addPresetShapeNode,
  addSlide,
  alignSelectedNodes,
  addTextNode,
  deleteNode as deleteDocNode,
  deleteDocNodes,
  deleteSlide,
  duplicateNode,
  duplicateSlide,
  distributeSelectedNodes,
  findNodeLocation,
  getNode,
  getShapeText,
  isTopLevelNode,
  moveSlide,
  reorderSlide,
  moveNodeInLayer,
  runsForEditing,
  replaceDocNode,
  setPageColorScheme,
  setNodesFill,
  setNodesOpacity,
  setNodesStyle,
  setTypeRoleLibraryFont,
  setThemePreset,
  updateNodeFrame,
  updateNodeOpacity,
  updateImageNode,
  updateShapeText,
  updateShapeStyle,
  updateShapeParagraphs,
  updateSlideMeta,
  updateSlideTransition,
  updateTypeRole,
  translateDocNodes,
  writeThemeColor,
  type ImagePatch,
  type PageAlignment,
  type ShapeStylePatch,
} from "./editor";

interface ProjectViewProps {
  id: string;
  initialPage?: number;
  initialPresent?: boolean;
  navigate: (url: string, replace?: boolean) => void;
}

type Connection = "connecting" | "online" | "reconnecting";
type InspectorTab = "issues" | "inspect" | "design";
type SaveStatus = "saved" | "saving" | "error" | "conflict";
interface ExportState {
  status: "idle" | "running" | "done" | "error";
  message?: string;
  name?: string;
  bytes?: number;
}

function cssEscapeId(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/["\\]/g, "\\$&");
}

const SEVERITY_LABEL: Record<string, string> = { error: "错误", warning: "警告", info: "提示" };
const KIND_LABEL: Record<SceneNode["kind"], string> = { shape: "形状", image: "图片", table: "表格", chart: "图表", formula: "公式", group: "组合" };
const pad2 = (n: number) => String(n).padStart(2, "0");
const formatBytes = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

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

function findNode(scene: Scene | null, nodeId: string | null): { pageIndex: number; node: SceneNode } | null {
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

/** Group children are edited as a whole: resolve a nested Scene node id to its top-level group. */
function resolveTopLevelSceneId(scene: Scene | null, rawId: string | null): string | null {
  if (!scene || !rawId) return rawId;
  const contains = (node: SceneNode, target: string): boolean => node.kind === "group" && node.children.some((child) => child.id === target || contains(child, target));
  for (const page of scene.pages) {
    if (page.nodes.some((node) => node.id === rawId)) return rawId;
  }
  for (const page of scene.pages) {
    for (const node of page.nodes) if (contains(node, rawId)) return node.id;
  }
  return rawId;
}

/** Image assets referenced by the managed document (used as the front-end-only image resource library). */
function collectDocumentImageAssets(doc: DeckDoc | null): string[] {
  if (!doc) return [];
  const out = new Set<string>();
  const collectBackground = (background: BackgroundDef | undefined) => {
    for (const layer of background?.layers ?? []) if (layer.kind === "image" && layer.asset) out.add(layer.asset);
  };
  const collectNodes = (nodes: DocNode[]) => {
    for (const node of nodes) {
      if (node.kind === "image") out.add(node.asset);
      else if (node.kind === "stack" || node.kind === "row" || node.kind === "grid" || node.kind === "group") collectNodes(node.children);
    }
  };
  collectBackground(doc.defaults?.background);
  for (const section of doc.sections) {
    collectBackground(section.background);
    for (const slide of section.slides) {
      collectBackground(slide.background);
      collectNodes(slide.nodes);
    }
  }
  return [...out];
}

function paintLabel(fill: unknown): string {
  if (!fill || typeof fill !== "object") return "无填充";
  const p = fill as { kind?: string; color?: string; opacity?: number; angle?: number; stops?: Array<{ position: number; color: string }> };
  if (p.kind === "solid") return `纯色 · ${p.color ?? ""}${p.opacity !== undefined && p.opacity < 1 ? ` · ${Math.round(p.opacity * 100)}%` : ""}`;
  if (p.kind === "linearGradient") return `线性渐变 · ${p.angle ?? 0}° · ${p.stops?.map((s) => s.color).join(" → ") ?? ""}`;
  return "无填充";
}

function IssueList({
  payload,
  onFocus,
}: {
  payload: StudioPayload;
  onFocus: (diagnostic: Diagnostic) => void;
}) {
  const errors = payload.diagnostics.filter((d) => d.severity === "error");
  const warnings = payload.diagnostics.filter((d) => d.severity === "warning");
  const infos = payload.diagnostics.filter((d) => d.severity !== "error" && d.severity !== "warning");
  const pageName = (pageId?: string) => {
    const index = payload.scene?.pages.findIndex((p) => p.id === pageId) ?? -1;
    return index >= 0 ? `第 ${index + 1} 页` : pageId ?? "全稿";
  };
  if (!payload.diagnostics.length) {
    return (
      <div className="issues-empty">
        <div className="success-seal"><Icon name="check" size={22} /></div>
        <h3>全稿预检通过</h3>
        <p>主题角色与对比度、字体和字形、文本排版、表格、图表与资源加载均未发现问题。</p>
        <div className="issues-empty-facts">
          <div><span>Scene 版本</span><strong>r{payload.revision}</strong></div>
          <div><span>检查对象</span><strong>{payload.scene?.pages.length ?? 0} 页</strong></div>
          <div><span>错误 / 警告</span><strong>0 / 0</strong></div>
        </div>
      </div>
    );
  }
  const renderGroup = (label: string, items: Diagnostic[], tone: string) => {
    if (!items.length) return null;
    return (
      <div className={`issue-group ${tone}`}>
        <div className="issue-group-head"><span className="issue-group-dot" /><span>{label}</span><span className="issue-group-count">{items.length}</span></div>
        {items.map((item, i) => (
          <button type="button" className="issue-item" key={`${item.code}-${i}`} onClick={() => onFocus(item)} title="点击定位到对应页面/元素">
            <div className="issue-item-top"><code>{item.code}</code><span className="issue-where">{pageName(item.pageId)}{item.nodeId ? ` · ${item.nodeId}` : ""}</span></div>
            <p>{item.message}</p>
          </button>
        ))}
      </div>
    );
  };
  return (
    <div className="issues-list">
      {payload.ok ? null : <div className="issues-error-note"><Icon name="alert" size={15} /><span>最近一次编译失败。舞台保留上一次成功的 Scene；修复后会自动恢复。</span></div>}
      {renderGroup("错误", errors, "error")}
      {renderGroup("警告", warnings, "warning")}
      {renderGroup("提示", infos, "info")}
    </div>
  );
}



export function ProjectView({ id, initialPage = 0, initialPresent = false, navigate }: ProjectViewProps) {
  const [payload, setPayload] = useState<StudioPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [stageRenderer, setStageRenderer] = useState<SceneRenderer | null>(null);
  const [thumbRenderer, setThumbRenderer] = useState<SceneRenderer | null>(null);
  const stageRef = useRef<SceneRenderer | null>(null);
  const thumbRef = useRef<SceneRenderer | null>(null);
  const [revision, setRevision] = useState(0);
  const [pageIndex, setPageIndex] = useState(Math.max(0, initialPage));
  const [present, setPresent] = useState(initialPresent);
  const [presentNotesOpen, setPresentNotesOpen] = useState(false);
  const [pendingMotions, setPendingMotions] = useState(0);
  const presentRootRef = useRef<HTMLDivElement>(null);
  const motionControllerRef = useRef<PresentationMotionController | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [extraSelectedIds, setExtraSelectedIds] = useState<string[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("issues");
  const [railOpen, setRailOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [exportState, setExportState] = useState<ExportState>({ status: "idle" });
  const [flash, setFlash] = useState(false);
  const [recompiling, setRecompiling] = useState(false);
  const [document, setDocument] = useState<DeckDoc | null>(null);
  const documentRef = useRef<DeckDoc | null>(null);
  const baseHashRef = useRef<string | undefined>(undefined);
  const [undoStack, setUndoStack] = useState<DeckDoc[]>([]);
  const [redoStack, setRedoStack] = useState<DeckDoc[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const pendingSaveDoc = useRef<DeckDoc | null>(null);
  const saveInFlight = useRef(false);
  const conflictRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewElsRef = useRef<HTMLElement[]>([]);
  const marqueeRef = useRef<{ pointerId: number; startX: number; startY: number; pageRect: { left: number; top: number; width: number; height: number } } | null>(null);
  const suppressBlankClickRef = useRef(false);
  const [marquee, setMarquee] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [editingText, setEditingText] = useState<{ nodeId: string; title: string; value: string; paragraphs: TextParagraphStyle[] } | null>(null);
  const [editingTable, setEditingTable] = useState<{ nodeId: string; node: TableNodeDef } | null>(null);
  const [editingChart, setEditingChart] = useState<{ nodeId: string; node: ChartNodeDef } | null>(null);
  const [draggingPage, setDraggingPage] = useState<number | null>(null);
  const [dragOverPage, setDragOverPage] = useState<number | null>(null);
  const [insertPicker, setInsertPicker] = useState<"shape" | "icon" | null>(null);
  const [fontLibrary, setFontLibrary] = useState<FontLibraryEntryView[]>([]);
  const [fontError, setFontError] = useState<string | null>(null);
  const firstPayload = useRef(true);
  const lastRevision = useRef(0);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyPayload = useCallback((data: StudioPayload, options: { skipDocument?: boolean } = {}) => {
    if (data.scene) {
      if (!stageRef.current) {
        const stage = new SceneRenderer(data.scene, data.resources);
        const thumbs = new SceneRenderer(data.scene, data.resources);
        stageRef.current = stage;
        thumbRef.current = thumbs;
        setStageRenderer(stage);
        setThumbRenderer(thumbs);
      } else {
        stageRef.current.update(data.scene, data.resources);
        thumbRef.current?.update(data.scene, data.resources);
      }
      setRevision((v) => v + 1);
      setPageIndex((current) => Math.max(0, Math.min(current, data.scene!.pages.length - 1)));
      setSelectedId((current) => (current && findNode(data.scene, current) ? current : null));
    }
    if (data.document && data.documentHash) {
      const shouldAdopt = !options.skipDocument && !conflictRef.current && !saveInFlight.current && pendingSaveDoc.current === null && (baseHashRef.current === undefined || data.documentHash !== baseHashRef.current);
      if (shouldAdopt) {
        baseHashRef.current = data.documentHash;
        documentRef.current = data.document;
        setDocument(data.document);
        setSaveStatus("saved");
        setSaveError(null);
      } else if (baseHashRef.current === undefined) {
        baseHashRef.current = data.documentHash;
      }
    }
    setPayload(data);
    if (!firstPayload.current && data.revision > lastRevision.current) {
      setFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(false), 1900);
    }
    firstPayload.current = false;
    lastRevision.current = data.revision;
  }, []);

  const flushSave = useCallback(async () => {
    if (saveInFlight.current) return;
    const doc = pendingSaveDoc.current;
    const baseHash = baseHashRef.current;
    if (!doc || !baseHash) return;
    pendingSaveDoc.current = null;
    saveInFlight.current = true;
    try {
      const saved = await saveProjectDocument(id, doc, baseHash);
      conflictRef.current = false;
      if (saved.documentHash) baseHashRef.current = saved.documentHash;
      applyPayload(saved, { skipDocument: true });
      if (!pendingSaveDoc.current) {
        const canonical = saved.document ?? doc;
        documentRef.current = canonical;
        setDocument(canonical);
        setSaveStatus("saved");
        setSaveError(null);
      }
    } catch (error) {
      const api = error as ApiError;
      if (api.code === "DOCUMENT_CONFLICT") {
        pendingSaveDoc.current = null;
        conflictRef.current = true;
        setSaveStatus("conflict");
        setSaveError(`${api.message}。本地草稿仍保留在当前页面，请先下载草稿，或确认放弃后重新加载最新版本。`);
      } else {
        const details = api.diagnostics?.filter((d) => d.severity === "error").slice(0, 2).map((d) => d.message).join("；");
        setSaveStatus("error");
        setSaveError(details ? `${api.message}：${details}` : api.message);
      }
    } finally {
      saveInFlight.current = false;
      if (pendingSaveDoc.current) void flushSave();
    }
  }, [id, applyPayload]);

  const schedulePersist = useCallback(
    (nextDoc: DeckDoc, delay = 0) => {
      pendingSaveDoc.current = nextDoc;
      setSaveStatus("saving");
      setSaveError(null);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveTimer.current = null;
        void flushSave();
      }, delay);
    },
    [flushSave],
  );

  useEffect(() => {
    return () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (pendingSaveDoc.current) void flushSave();
    };
  }, [flushSave]);

  const applyDocument = useCallback(
    (nextDoc: DeckDoc | null, options: { history?: boolean; save?: boolean; delay?: number } = {}) => {
      const current = documentRef.current;
      if (!nextDoc || !current) return;
      if (nextDoc === current) return;
      if (options.history !== false) {
        setUndoStack((stack) => [...stack.slice(-39), current]);
        setRedoStack([]);
      }
      documentRef.current = nextDoc;
      setDocument(nextDoc);
      if (options.save !== false) schedulePersist(nextDoc, options.delay ?? 0);
    },
    [schedulePersist],
  );

  const undoDocument = useCallback(() => {
    if (!undoStack.length || !documentRef.current || !document) return;
    const previous = undoStack[undoStack.length - 1]!;
    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([documentRef.current, ...redoStack].slice(0, 40));
    documentRef.current = previous;
    setDocument(previous);
    schedulePersist(previous, 0);
  }, [document, redoStack, schedulePersist, undoStack]);

  const redoDocument = useCallback(() => {
    if (!redoStack.length || !documentRef.current || !document) return;
    const next = redoStack[0]!;
    setRedoStack(redoStack.slice(1));
    setUndoStack([...undoStack, documentRef.current].slice(-40));
    documentRef.current = next;
    setDocument(next);
    schedulePersist(next, 0);
  }, [document, redoStack, schedulePersist, undoStack]);

  useEffect(() => {
    let cancelled = false;
    conflictRef.current = false;
    setLoadError(null);
    setConnection("connecting");
    fetchProject(id)
      .then((data) => {
        if (!cancelled) applyPayload(data);
      })
      .catch((error: Error) => {
        if (!cancelled) setLoadError(error.message);
      });
    const source = new EventSource(projectEventsUrl(id));
    source.onopen = () => {
      if (!cancelled) setConnection("online");
    };
    source.onerror = () => {
      if (!cancelled) setConnection("reconnecting");
    };
    source.addEventListener("project", (event) => {
      if (cancelled) return;
      try {
        applyPayload(JSON.parse((event as MessageEvent<string>).data) as StudioPayload);
        setConnection("online");
      } catch {
        /* ignore malformed frame; EventSource will stay connected */
      }
    });
    return () => {
      cancelled = true;
      source.close();
      if (flashTimer.current) clearTimeout(flashTimer.current);
      if (exportTimer.current) clearTimeout(exportTimer.current);
    };
  }, [id, applyPayload]);

  useEffect(() => {
    let alive = true;
    fetchFontLibrary()
      .then((res) => { if (alive) setFontLibrary(res.fonts); })
      .catch((error: Error) => { if (alive) setFontError(`字体库加载失败：${error.message}`); });
    return () => { alive = false; };
  }, []);

  const scene = payload?.scene ?? null;
  const pages = scene?.pages ?? [];
  const safePageIndex = pages.length ? Math.max(0, Math.min(pageIndex, pages.length - 1)) : 0;
  const currentPage = pages[safePageIndex] ?? null;
  const editable = payload?.project.mode === "managed" && document !== null;
  const managedScheme = document ? (document.sections.flatMap((s) => s.slides)[safePageIndex]?.colorScheme ?? document.theme.defaultScheme) : (currentPage?.colorScheme ?? "default");
  const pageTransition = (currentPage?.transition ?? "none") as "none" | SlideTransitionType;
  const documentImages = useMemo(() => {
    const resources = payload?.resources.images ?? {};
    return collectDocumentImageAssets(document).map((asset) => ({ asset, url: resources[asset] ?? `${projectApiBase(id)}/image?key=${encodeURIComponent(asset)}` }));
  }, [document, payload?.resources.images, id]);
  const errors = payload?.diagnostics.filter((d) => d.severity === "error") ?? [];
  const warnings = payload?.diagnostics.filter((d) => d.severity === "warning") ?? [];
  const pageIssues = useMemo(() => {
    const map = new Map<string, { errors: number; warnings: number }>();
    for (const d of payload?.diagnostics ?? []) {
      if (!d.pageId) continue;
      const entry = map.get(d.pageId) ?? { errors: 0, warnings: 0 };
      if (d.severity === "error") entry.errors += 1;
      else if (d.severity === "warning") entry.warnings += 1;
      map.set(d.pageId, entry);
    }
    return map;
  }, [payload?.diagnostics]);

  const goPage = useCallback(
    (next: number) => {
      if (!pages.length) return;
      const clamped = Math.max(0, Math.min(next, pages.length - 1));
      if (clamped !== pageIndex) {
        setSelectedId(null);
        setExtraSelectedIds([]);
        setHoveredId(null);
      }
      setPageIndex(clamped);
      window.history.replaceState(null, "", projectUrl(id, clamped, present));
      if (!present) {
        const active = window.document.querySelector<HTMLElement>(`[data-story-page="${clamped}"]`);
        active?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      }
    },
    [id, pageIndex, pages.length, present],
  );

  const advancePresentation = useCallback(() => {
    if (motionControllerRef.current?.next()) return;
    goPage(safePageIndex + 1);
  }, [goPage, safePageIndex]);

  useEffect(() => {
    if (!present || !currentPage || !scene || !presentRootRef.current) {
      setPendingMotions(0);
      return;
    }
    const controller = new PresentationMotionController({
      animations: currentPage.motion?.animations ?? [],
      sceneWidth: scene.size.width,
      sceneHeight: scene.size.height,
      root: presentRootRef.current,
      onPendingChange: setPendingMotions,
    });
    motionControllerRef.current = controller;
    controller.start();
    return () => {
      controller.dispose();
      if (motionControllerRef.current === controller) motionControllerRef.current = null;
      setPendingMotions(0);
    };
  }, [present, currentPage?.id, revision, scene?.size.width, scene?.size.height]);

  const enterPresent = useCallback(() => {
    setPresent(true);
    setSelectedId(null);
    window.history.replaceState(null, "", projectUrl(id, safePageIndex, true));
  }, [id, safePageIndex]);

  const exitPresent = useCallback(() => {
    setPresent(false);
    window.history.replaceState(null, "", projectUrl(id, safePageIndex, false));
  }, [id, safePageIndex]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (present) {
        if (event.key === "Escape") {
          event.preventDefault();
          exitPresent();
        } else if (event.key === "n" || event.key === "N") {
          event.preventDefault();
          setPresentNotesOpen((open) => !open);
        } else if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(event.key)) {
          event.preventDefault();
          advancePresentation();
        } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) {
          event.preventDefault();
          goPage(safePageIndex - 1);
        } else if (event.key === "Home") {
          event.preventDefault();
          goPage(0);
        } else if (event.key === "End") {
          event.preventDefault();
          goPage(pages.length - 1);
        }
      } else if (editable && document) {
        const mod = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (mod && key === "z") {
          event.preventDefault();
          if (event.shiftKey) redoDocument();
          else undoDocument();
          return;
        }
        if (mod && key === "y") {
          event.preventDefault();
          redoDocument();
          return;
        }
        if (mod && key === "s") {
          event.preventDefault();
          if (documentRef.current) {
            pendingSaveDoc.current = documentRef.current;
            setSaveStatus("saving");
            setSaveError(null);
            if (saveTimer.current) clearTimeout(saveTimer.current);
            saveTimer.current = setTimeout(() => {
              saveTimer.current = null;
              void flushSave();
            }, 0);
          }
          return;
        }
        const activeIds = selectedId ? [selectedId, ...extraSelectedIds.filter((id) => isTopLevelNode(document, id))].filter((value, index, all) => all.indexOf(value) === index) : [];
        const movableIds = activeIds.filter((id) => isTopLevelNode(document, id) && currentPage?.nodes.some((node) => node.id === id && node.frame));
        if (movableIds.length && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          const step = event.shiftKey ? 10 : 1;
          const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
          const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
          const next = translateDocNodes(document, movableIds, dx, dy);
          if (next !== document) applyDocument(next, { delay: 80 });
          return;
        }
        if (activeIds.length && (event.key === "Delete" || event.key === "Backspace")) {
          event.preventDefault();
          applyDocument(deleteDocNodes(document, activeIds.filter((id) => isTopLevelNode(document, id))));
          setSelectedId(null);
          setExtraSelectedIds([]);
          return;
        }
        if (selectedId && event.key === "Escape") {
          event.preventDefault();
          setSelectedId(null);
          setExtraSelectedIds([]);
          return;
        }
        if (event.key === "ArrowRight" || event.key === "PageDown") {
          event.preventDefault();
          goPage(safePageIndex + 1);
        } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
          event.preventDefault();
          goPage(safePageIndex - 1);
        }
      } else if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        goPage(safePageIndex + 1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        goPage(safePageIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [present, safePageIndex, pages.length, goPage, advancePresentation, exitPresent, editable, document, selectedId, extraSelectedIds, currentPage, applyDocument, undoDocument, redoDocument, flushSave]);

  const handleSelectNode = useCallback((rawId: string | null, modifiers?: { shiftKey: boolean }) => {
    const nextId = rawId && scene ? resolveTopLevelSceneId(scene, rawId) : rawId;
    if (!nextId && suppressBlankClickRef.current) {
      suppressBlankClickRef.current = false;
      return;
    }
    if (modifiers?.shiftKey && nextId && editable && documentRef.current) {
      const topLevel = isTopLevelNode(documentRef.current, nextId);
      if (topLevel) {
        if (nextId === selectedId) {
          const remaining = extraSelectedIds.filter((id) => id !== nextId);
          setExtraSelectedIds(remaining);
        } else if (extraSelectedIds.includes(nextId)) {
          setExtraSelectedIds(extraSelectedIds.filter((id) => id !== nextId));
        } else if (selectedId && isTopLevelNode(documentRef.current, selectedId)) {
          setExtraSelectedIds([...extraSelectedIds, nextId]);
        } else {
          setSelectedId(nextId);
          setExtraSelectedIds([]);
        }
        setInspectorOpen(true);
        setInspectorTab("inspect");
        return;
      }
    }
    setSelectedId(nextId);
    setExtraSelectedIds([]);
    if (nextId) {
      setInspectorOpen(true);
      setInspectorTab("inspect");
    }
  }, [editable, selectedId, extraSelectedIds, scene]);

  const onStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!editable || present || event.button !== 0 || !documentRef.current || !currentPage || !scene) return;
    const target = event.target as Element | null;
    if (!target || !target.closest(".sf-page") || target.closest(".sf-node, .editor-overlay, .editor-handle, .editor-guide, .marquee-box, button, input, textarea, select")) return;
    const pageEl = event.currentTarget.querySelector<HTMLElement>(".sf-page");
    if (!pageEl) return;
    const rect = pageEl.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
    marqueeRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, pageRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch { /* pointer capture may be unavailable */ }
    setMarquee({ left: 0, top: 0, width: 0, height: 0 });
  };

  const onStagePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = marqueeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    setMarquee({ left: Math.min(drag.startX, event.clientX) - box.left, top: Math.min(drag.startY, event.clientY) - box.top, width: Math.abs(event.clientX - drag.startX), height: Math.abs(event.clientY - drag.startY) });
  };

  const onStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = marqueeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    marqueeRef.current = null;
    setMarquee(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch { /* ignore */ }
    if (!documentRef.current || !currentPage || !scene) return;
    const width = Math.abs(event.clientX - drag.startX);
    const height = Math.abs(event.clientY - drag.startY);
    if (width < 4 || height < 4) return;
    const scale = drag.pageRect.width / Math.max(1, scene.size.width);
    const sx1 = (Math.min(drag.startX, event.clientX) - drag.pageRect.left) / scale;
    const sy1 = (Math.min(drag.startY, event.clientY) - drag.pageRect.top) / scale;
    const sx2 = (Math.max(drag.startX, event.clientX) - drag.pageRect.left) / scale;
    const sy2 = (Math.max(drag.startY, event.clientY) - drag.pageRect.top) / scale;
    const hits = currentPage.nodes.filter((node) => {
      if (!node.frame || (node.layer ?? "content") === "chrome") return false;
      if (!isTopLevelNode(documentRef.current!, node.id)) return false;
      const right = node.frame.x + node.frame.width;
      const bottom = node.frame.y + node.frame.height;
      return node.frame.x < sx2 && right > sx1 && node.frame.y < sy2 && bottom > sy1;
    });
    if (!hits.length) {
      setSelectedId(null);
      setExtraSelectedIds([]);
      return;
    }
    suppressBlankClickRef.current = true;
    window.setTimeout(() => { suppressBlankClickRef.current = false; }, 80);
    setSelectedId(hits[0]!.id);
    setExtraSelectedIds(hits.slice(1).map((node) => node.id));
    setInspectorOpen(true);
    setInspectorTab("inspect");
  };

  const handleHoverNode = useCallback((nextId: string | null) => setHoveredId(nextId), []);

  const handlePreviewFrame = useCallback((sceneNode: SceneNode, preview: Rect | null) => {
    for (const element of previewElsRef.current) {
      element.style.transform = "";
      element.style.transformOrigin = "";
    }
    previewElsRef.current = [];
    if (!preview) return;
    const frame = sceneNode.frame;
    const dx = preview.x - frame.x;
    const dy = preview.y - frame.y;
    const sx = preview.width / Math.max(1, frame.width);
    const sy = preview.height / Math.max(1, frame.height);
    const groupIds = selectedId === sceneNode.id && extraSelectedIds.length ? [sceneNode.id, ...extraSelectedIds] : [sceneNode.id];
    for (const nodeId of groupIds) {
      const element = window.document.querySelector<HTMLElement>(`.stage-viewport .sf-node[data-node-id="${cssEscapeId(nodeId)}"]`);
      if (!element) continue;
      element.style.transformOrigin = "top left";
      element.style.transform = groupIds.length > 1 ? `translate(${dx}px, ${dy}px)` : `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
      previewElsRef.current.push(element);
    }
  }, [selectedId, extraSelectedIds]);

  const commitFrame = (nodeId: string, frame: Rect) => {
    if (!documentRef.current || !isTopLevelNode(documentRef.current, nodeId)) return;
    if (selectedId === nodeId && extraSelectedIds.length) {
      const primary = currentPage?.nodes.find((node) => node.id === nodeId);
      if (primary?.frame) {
        const dx = frame.x - primary.frame.x;
        const dy = frame.y - primary.frame.y;
        const next = translateDocNodes(documentRef.current, [nodeId, ...extraSelectedIds], dx, dy);
        if (next !== documentRef.current) applyDocument(next);
        return;
      }
    }
    applyDocument(updateNodeFrame(documentRef.current, nodeId, frame));
  };

  const openTextEditor = (nodeId: string) => {
    if (!editable || !documentRef.current) return;
    const node = getNode(documentRef.current, nodeId);
    if (!node || node.kind !== "shape") return;
    const value = getShapeText(node);
    if (value === null) return;
    setSelectedId(nodeId);
    const paragraphs: TextParagraphStyle[] = (node.text?.paragraphs ?? []).map((paragraph) => {
      const runs = runsForEditing(paragraph.runs);
      const shared = commonRunMarks(runs);
      return {
        ...(paragraph.role ? { role: paragraph.role } : {}),
        ...(paragraph.align ? { align: paragraph.align } : {}),
        ...(shared.length ? { marks: shared } : {}),
        runs,
      };
    });
    setEditingText({ nodeId, title: node.name ?? node.id ?? "形状文字", value, paragraphs });
  };

  const applyTextEdit = (value: string, paragraphs: TextEditParagraph[]) => {
    if (!editingText || !documentRef.current) return;
    const next = updateShapeParagraphs(documentRef.current, editingText.nodeId, paragraphs.length ? paragraphs : [{ text: value }]);
    applyDocument(next);
    setEditingText(null);
  };

  const openTableEditor = (nodeId: string) => {
    if (!editable || !documentRef.current) return;
    const node = getNode(documentRef.current, nodeId);
    if (!node || node.kind !== "table") return;
    setSelectedId(nodeId);
    setEditingTable({ nodeId, node: structuredClone(node) });
    setEditingChart(null);
    setEditingText(null);
  };

  const openChartEditor = (nodeId: string) => {
    if (!editable || !documentRef.current) return;
    const node = getNode(documentRef.current, nodeId);
    if (!node || node.kind !== "chart") return;
    setSelectedId(nodeId);
    setEditingChart({ nodeId, node: structuredClone(node) });
    setEditingTable(null);
    setEditingText(null);
  };

  const openNodeEditor = (nodeId: string) => {
    if (!editable || !documentRef.current) return;
    const node = getNode(documentRef.current, nodeId);
    if (!node) return;
    if (node.kind === "shape") openTextEditor(nodeId);
    else if (node.kind === "table") openTableEditor(nodeId);
    else if (node.kind === "chart") openChartEditor(nodeId);
  };

  const applyTableEdit = (updated: TableNodeDef) => {
    if (!editingTable || !documentRef.current) return;
    const next = replaceDocNode(documentRef.current, editingTable.nodeId, updated);
    applyDocument(next);
    setEditingTable(null);
    setSelectedId(editingTable.nodeId);
    setInspectorTab("inspect");
  };

  const applyChartEdit = (updated: ChartNodeDef) => {
    if (!editingChart || !documentRef.current) return;
    const next = replaceDocNode(documentRef.current, editingChart.nodeId, updated);
    applyDocument(next);
    setEditingChart(null);
    setSelectedId(editingChart.nodeId);
    setInspectorTab("inspect");
  };

  const handleShapeStyleChange = (nodeId: string, patch: ShapeStylePatch) => {
    if (!documentRef.current || !editable) return;
    const next = updateShapeStyle(documentRef.current, nodeId, patch);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleMoveLayer = (nodeId: string, direction: "forward" | "backward" | "front" | "back") => {
    if (!documentRef.current || !editable) return;
    const next = moveNodeInLayer(documentRef.current, nodeId, direction);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleAlignPage = (nodeId: string, align: PageAlignment) => {
    if (!documentRef.current || !editable || !scene) return;
    const next = alignNodeToPage(documentRef.current, nodeId, align, { width: scene.size.width, height: scene.size.height });
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleAlignSelected = (align: PageAlignment) => {
    if (!documentRef.current || !selectedId) return;
    const ids = [selectedId, ...extraSelectedIds].filter((id) => isTopLevelNode(documentRef.current!, id));
    const next = alignSelectedNodes(documentRef.current, ids, align);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleDistributeSelected = (axis: "horizontal" | "vertical") => {
    if (!documentRef.current || !selectedId) return;
    const ids = [selectedId, ...extraSelectedIds].filter((id) => isTopLevelNode(documentRef.current!, id));
    const next = distributeSelectedNodes(documentRef.current, ids, axis);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleBatchFill = (color: string | null) => {
    if (!documentRef.current || !selectedId) return;
    const ids = [selectedId, ...extraSelectedIds].filter((id) => isTopLevelNode(documentRef.current!, id));
    const next = setNodesFill(documentRef.current, ids, color);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleBatchShapeStyle = (patch: ShapeStylePatch) => {
    if (!documentRef.current || !selectedId) return;
    const ids = [selectedId, ...extraSelectedIds].filter((id) => isTopLevelNode(documentRef.current!, id));
    const next = setNodesStyle(documentRef.current, ids, patch);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleBatchOpacity = (opacity: number | null) => {
    if (!documentRef.current || !selectedId) return;
    const next = setNodesOpacity(documentRef.current, [selectedId, ...extraSelectedIds], opacity);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleOpacityChange = (nodeId: string, opacity: number | null) => {
    if (!documentRef.current || !editable) return;
    const next = updateNodeOpacity(documentRef.current, nodeId, opacity);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleImagePatch = (nodeId: string, patch: ImagePatch) => {
    if (!documentRef.current || !editable) return;
    const next = updateImageNode(documentRef.current, nodeId, patch);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleReplaceImage = async (nodeId: string, file: File) => {
    if (!documentRef.current || !editable) return;
    try {
      const uploaded = await uploadProjectAsset(id, file);
      if (!documentRef.current) return;
      const next = updateImageNode(documentRef.current, nodeId, { asset: uploaded.asset });
      applyDocument(next);
      setInspectorTab("inspect");
      setSelectedId(nodeId);
    } catch (error) {
      const err = error as ApiError;
      setExportState({ status: "error", message: `图片上传未完成：${err.message}` });
    }
  };

  const handleTypeRoleChange = (role: string, patch: { size?: number; lineHeight?: number; font?: string }) => {
    if (!documentRef.current || !editable) return;
    const next = updateTypeRole(documentRef.current, role, patch);
    if (next !== documentRef.current) applyDocument(next, { delay: 180 });
  };

  const handleLibraryFontChange = async (role: string, font: FontLibraryEntryView): Promise<void> => {
    if (!documentRef.current || !editable) return;
    setFontError(null);
    try {
      // Ensure bytes exist before mutating the document so a failed download cannot leave an unresolvable theme face.
      const ensured = await ensureFontLibraryFont(font.file);
      if (!documentRef.current) return;
      const next = setTypeRoleLibraryFont(documentRef.current, role, ensured.font);
      if (next !== documentRef.current) applyDocument(next, { delay: 180 });
    } catch (error) {
      setFontError(`字体「${font.family}」加载失败：${(error as Error).message}`);
    }
  };

  const handleTransitionChange = (transition: "none" | SlideTransitionType) => {
    if (!documentRef.current || !editable) return;
    const next = updateSlideTransition(documentRef.current, safePageIndex, transition);
    if (next !== documentRef.current) applyDocument(next);
  };

  const handleSlideMetaChange = (patch: { name?: string; notes?: string }) => {
    if (!documentRef.current || !editable) return;
    const next = updateSlideMeta(documentRef.current, safePageIndex, patch);
    if (next !== documentRef.current) applyDocument(next, { delay: 120 });
  };

  const insertText = () => {
    if (!documentRef.current || !editable) return;
    const result = addTextNode(documentRef.current, safePageIndex);
    if (!result.nodeId) return;
    applyDocument(result.doc);
    setSelectedId(result.nodeId);
    setInspectorTab("inspect");
    setInspectorOpen(true);
  };

  const insertShape = () => {
    if (!documentRef.current || !editable) return;
    const result = addShapeNode(documentRef.current, safePageIndex);
    if (!result.nodeId) return;
    applyDocument(result.doc);
    setSelectedId(result.nodeId);
    setInspectorTab("inspect");
    setInspectorOpen(true);
  };

  const pickInsertedNode = async (name: string) => {
    if (!documentRef.current || !editable || !insertPicker) return;
    const kind = insertPicker;
    setInsertPicker(null);
    let result: { doc: DeckDoc; nodeId: string };
    if (kind === "shape") {
      result = addPresetShapeNode(documentRef.current, safePageIndex, name as Parameters<typeof addPresetShapeNode>[2]);
    } else {
      const baseDoc = documentRef.current;
      try {
        result = await addIconNode(baseDoc, safePageIndex, name);
      } catch {
        return;
      }
      if (documentRef.current !== baseDoc) return;
    }
    if (!result.nodeId) return;
    applyDocument(result.doc);
    setSelectedId(result.nodeId);
    setInspectorTab("inspect");
    setInspectorOpen(true);
  };

  const removeSelected = () => {
    if (!documentRef.current || !selectedId || !editable) return;
    applyDocument(deleteDocNode(documentRef.current, selectedId));
    setSelectedId(null);
  };

  const copySelected = () => {
    if (!documentRef.current || !selectedId || !editable) return;
    const result = duplicateNode(documentRef.current, selectedId);
    if (!result.nodeId) return;
    applyDocument(result.doc);
    setSelectedId(result.nodeId);
    setInspectorTab("inspect");
  };

  const onAddPage = () => {
    if (!documentRef.current || !editable) return;
    const result = addSlide(documentRef.current);
    applyDocument(result.doc);
    setSelectedId(null);
    setPageIndex(result.pageIndex);
    window.history.replaceState(null, "", projectUrl(id, result.pageIndex, present));
  };

  const onDuplicatePage = () => {
    if (!documentRef.current || !editable) return;
    const result = duplicateSlide(documentRef.current, safePageIndex);
    applyDocument(result.doc);
    setSelectedId(null);
    setPageIndex(result.pageIndex);
    window.history.replaceState(null, "", projectUrl(id, result.pageIndex, present));
  };

  const onDeletePage = () => {
    if (!documentRef.current || !editable || pages.length <= 1) return;
    const result = deleteSlide(documentRef.current, safePageIndex);
    applyDocument(result.doc);
    setSelectedId(null);
    setPageIndex(result.pageIndex);
    window.history.replaceState(null, "", projectUrl(id, result.pageIndex, present));
  };

  const onMovePage = (delta: -1 | 1) => {
    if (!documentRef.current || !editable) return;
    const result = moveSlide(documentRef.current, safePageIndex, delta);
    if (result.doc === documentRef.current) return;
    applyDocument(result.doc);
    setSelectedId(null);
    setPageIndex(result.pageIndex);
    window.history.replaceState(null, "", projectUrl(id, result.pageIndex, present));
  };

  const onReorderPage = (from: number, to: number) => {
    setDraggingPage(null);
    setDragOverPage(null);
    if (!documentRef.current || !editable || from === to) return;
    const result = reorderSlide(documentRef.current, from, to);
    if (result.doc === documentRef.current) return;
    applyDocument(result.doc);
    setSelectedId(null);
    setPageIndex(result.pageIndex);
    window.history.replaceState(null, "", projectUrl(id, result.pageIndex, present));
  };

  const onThemePreset = (key: "atelier" | "signal") => {
    if (!documentRef.current) return;
    applyDocument(setThemePreset(documentRef.current, key), { delay: 180 });
  };

  const onSchemeChange = (scheme: string) => {
    if (!documentRef.current) return;
    applyDocument(setPageColorScheme(documentRef.current, safePageIndex, scheme), { delay: 120 });
  };

  const onColorChange = (path: string, value: string) => {
    if (!documentRef.current) return;
    applyDocument(writeThemeColor(documentRef.current, managedScheme, path, value), { delay: 220 });
  };

  const focusDiagnostic = (diagnostic: Diagnostic) => {
    if (diagnostic.pageId) {
      const index = pages.findIndex((p) => p.id === diagnostic.pageId);
      if (index >= 0) goPage(index);
    }
    if (diagnostic.nodeId) {
      setSelectedId(diagnostic.nodeId);
      setInspectorOpen(true);
    }
  };

  const onRecompile = async () => {
    if (recompiling) return;
    setRecompiling(true);
    try {
      const data = await recompileProject(id);
      applyPayload(data);
    } catch (error) {
      const err = error as ApiError;
      setExportState({ status: "error", message: `重新编译失败：${err.message}` });
    } finally {
      setRecompiling(false);
    }
  };

  const onExport = async () => {
    if (exportState.status === "running") return;
    setExportState({ status: "running" });
    try {
      const result = await exportProject(id);
      triggerDownload(result.downloadUrl);
      setExportState({ status: "done", name: result.name, bytes: result.bytes });
      if (exportTimer.current) clearTimeout(exportTimer.current);
      exportTimer.current = setTimeout(() => setExportState({ status: "idle" }), 6000);
    } catch (error) {
      const err = error as ApiError;
      setExportState({ status: "error", message: err.message });
    }
  };

  const dismissExportError = () => setExportState({ status: "idle" });

  const downloadLocalDraft = () => {
    const draft = documentRef.current;
    if (!draft) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2) + "\n"], { type: "application/json" }));
    triggerDownload(url, "deck.local-draft.json");
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const reloadLatestDocument = async () => {
    if (!window.confirm("重新加载会丢弃当前页面里的本地草稿和撤销记录，确定继续吗？")) return;
    try {
      const latest = await fetchProject(id);
      pendingSaveDoc.current = null;
      conflictRef.current = false;
      baseHashRef.current = latest.documentHash;
      documentRef.current = latest.document ?? null;
      setDocument(latest.document ?? null);
      setUndoStack([]);
      setRedoStack([]);
      applyPayload(latest, { skipDocument: true });
      setSaveStatus("saved");
      setSaveError(null);
    } catch (error) {
      setSaveError(`重新加载最新版本失败：${(error as Error).message}`);
    }
  };

  if (!payload && !loadError) {
    return (
      <div className="loading-screen">
        <div className="loading-brand"><span className="brand-mark" aria-hidden="true"><span /></span><span className="brand-word">FaSlide</span></div>
        <div className="loading-card"><span className="spinner" /><div><strong>正在加载项目</strong><p>编译代码、加载主题与字体，并建立实时连接…</p></div></div>
      </div>
    );
  }

  if (!payload && loadError) {
    return (
      <div className="loading-screen">
        <div className="state-panel state-error compact" role="alert">
          <Icon name="alert" size={20} />
          <div><strong>无法打开项目</strong><p>{loadError}</p></div>
        </div>
        <div className="error-actions"><button className="btn btn-secondary" onClick={() => navigate("/")}>返回 Home</button><button className="btn btn-primary" onClick={() => window.location.reload()}>重试</button></div>
      </div>
    );
  }

  if (!payload) return null;

  if (!currentPage || !stageRenderer || !scene) {
    return (
      <div className="loading-screen">
        <div className="loading-brand"><span className="brand-mark" aria-hidden="true"><span /></span><span className="brand-word">FaSlide</span></div>
        <div className="state-panel state-error compact" role="alert">
          <Icon name="alert" size={20} />
          <div><strong>项目尚未成功编译，无法显示 Scene</strong><p>请先修复以下诊断，然后重新编译。当前项目：{payload.project.title}</p></div>
        </div>
        {payload.diagnostics.length > 0 && (
          <div className="blocking-diagnostics">
            {payload.diagnostics.map((d, i) => (
              <div className={`blocking-diag ${d.severity}`} key={`${d.code}-${i}`}><code>{d.code}</code><p>{d.message}</p></div>
            ))}
          </div>
        )}
        <div className="error-actions">
          <button className="btn btn-secondary" onClick={() => navigate("/")}>返回 Home</button>
          <button className="btn btn-primary" onClick={onRecompile} disabled={recompiling}>{recompiling ? <span className="spinner light" /> : <Icon name="refresh" size={16} />}重新编译</button>
        </div>
      </div>
    );
  }

  if (present) {
    return (
      <div className="present-root" ref={presentRootRef} role="dialog" aria-modal="true" aria-label={`${payload.project.title} 放映`}>
        <div className="present-stage" onClick={() => { if (pendingMotions > 0) advancePresentation(); }}>
          <SceneFrame key={currentPage.id} renderer={stageRenderer} pageId={currentPage.id} sceneWidth={scene.size.width} sceneHeight={scene.size.height} mode="contain" revision={revision} className={`present-transition-${currentPage.transition ?? "none"}`} />
        </div>
        <div className="present-overlay-top">
          <span className="present-brand"><span className="brand-mark tiny" aria-hidden="true"><span /></span>FaSlide</span>
          <div className="present-top-actions">
            <button type="button" className="present-notes-toggle" aria-pressed={presentNotesOpen} onClick={() => setPresentNotesOpen((open) => !open)}><Icon name="file" size={14} />备注 <kbd>N</kbd></button>
            <button type="button" className="present-exit" onClick={exitPresent}><Icon name="collapse" size={15} />退出放映 <kbd>Esc</kbd></button>
          </div>
        </div>
        <div className="present-controls">
          <button type="button" aria-label="上一页" onClick={() => goPage(safePageIndex - 1)} disabled={safePageIndex === 0}><Icon name="chevron-left" size={18} /></button>
          <span className="present-counter"><strong>{pad2(safePageIndex + 1)}</strong><i>/</i>{pad2(pages.length)}</span>
          <button type="button" aria-label="下一页" onClick={advancePresentation} disabled={safePageIndex === pages.length - 1 && pendingMotions === 0}><Icon name="chevron-right" size={18} /></button>
          {pendingMotions > 0 ? <span className="present-motion-pending" role="status">对象动画：还有 {pendingMotions} 步 · 点击画面 / 空格 / → 继续</span> : null}
        </div>
        {presentNotesOpen ? (
          <aside className="present-notes" aria-label="放映演讲者备注">
            <strong>演讲者备注 · {pad2(safePageIndex + 1)} / {pad2(pages.length)}</strong>
            <div>{currentPage.notes?.trim() ? currentPage.notes : "本页没有演讲者备注。"}</div>
          </aside>
        ) : null}
      </div>
    );
  }

  const statusTone = !payload.ok ? "error" : flash ? "fresh" : "ok";
  const statusText = !payload.ok ? "编译失败" : flash ? "已更新" : connection === "online" ? "已同步" : connection === "reconnecting" ? "重连中…" : "连接中…";
  const displayNode = hoveredId ?? selectedId ?? null;
  const selectedKind = selectedId ? findNode(scene, selectedId)?.node.kind : null;
  const selectedName = selectedId ? (findNode(scene, selectedId)?.node.name ?? selectedId) : null;
  const selectedSceneNode = selectedId ? (currentPage?.nodes.find((node) => node.id === selectedId) ?? null) : null;
  const selectedIsTopLevel = selectedId && document ? isTopLevelNode(document, selectedId) : false;
  const extraGroupNodes = extraSelectedIds.map((id) => currentPage?.nodes.find((node) => node.id === id)).filter((node): node is SceneNode => !!node && !!node.frame);
  const hasGroupSelection = !!selectedIsTopLevel && extraGroupNodes.length > 0;
  const saveLabel = saveStatus === "saved" ? "已保存" : saveStatus === "saving" ? "保存中…" : saveStatus === "conflict" ? "版本冲突" : "保存失败";
  const canDeletePage = pages.length > 1;

  return (
    <div className="studio-shell">
      <header className="studio-top">
        <div className="studio-top-left">
          <a className="mini-brand" href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }} aria-label="回到 FaSlide Home">
            <span className="brand-mark small" aria-hidden="true"><span /></span>
            <span className="brand-word">FaSlide</span>
          </a>
          <span className="top-slash">/</span>
          <div className="project-crumb">
            <span className="project-crumb-name" title={payload.project.title}>{payload.project.title}</span>
            <span className={`mode-badge${editable ? " editable" : ""}`}>{editable ? "STUDIO · 可编辑" : "CODE · 只读"}</span>
          </div>
        </div>
        <div className="studio-top-center">
          {editable && (
            <div className={`save-pill ${saveStatus}`} aria-live="polite" title="托管文档自动保存到 deck.doc.json">
              {saveStatus === "saving" ? <span className="spinner small" /> : <span className={`save-dot ${saveStatus}`} />}
              <span>{saveLabel}</span>
            </div>
          )}
          <div className={`sync-pill ${statusTone}`} aria-live="polite">
            <span className={`sync-dot ${statusTone}`} />
            <span>{statusText}</span>
            {flash && payload.ok ? <span className="sync-rev">r{payload.revision}</span> : null}
            {connection === "reconnecting" && payload.ok ? <span className="sync-rev">SSE</span> : null}
          </div>
        </div>
        <div className="studio-top-actions">
          {editable ? (
            <>
              <button type="button" className="icon-btn" onClick={undoDocument} disabled={!undoStack.length} aria-label="撤销" title="撤销 (Ctrl+Z)"><Icon name="undo" size={17} /></button>
              <button type="button" className="icon-btn" onClick={redoDocument} disabled={!redoStack.length} aria-label="重做" title="重做 (Ctrl+Shift+Z)"><Icon name="redo" size={17} /></button>
              <span className="top-action-divider" />
            </>
          ) : null}
          <button type="button" className={`icon-btn${railOpen ? " is-on" : ""}`} onClick={() => setRailOpen((v) => !v)} aria-label={railOpen ? "隐藏大纲栏" : "显示大纲栏"} title={railOpen ? "隐藏大纲栏" : "显示大纲栏"}><Icon name="panel-left" size={18} /></button>
          <button type="button" className="icon-btn" onClick={onRecompile} disabled={recompiling} aria-label="重新编译" title="重新编译"><Icon name={recompiling ? "refresh" : "refresh"} size={17} className={recompiling ? "spin" : ""} /></button>
          <span className="top-action-divider" />
          <button type="button" className="btn btn-secondary btn-sm present-btn" onClick={enterPresent}><Icon name="play" size={14} />放映</button>
          <button type="button" className="btn btn-primary btn-sm export-btn" onClick={onExport} disabled={exportState.status === "running" || !payload.ok} title={payload.ok ? "导出原生可编辑 PPTX" : "修复编译错误后可导出"}>
            {exportState.status === "running" ? <span className="spinner light small" /> : <Icon name="export" size={15} />}
            {exportState.status === "running" ? "导出中…" : "导出 PPTX"}
          </button>
          <button type="button" className={`icon-btn${inspectorOpen ? " is-on" : ""}`} onClick={() => setInspectorOpen((v) => !v)} aria-label={inspectorOpen ? "隐藏检查面板" : "显示检查面板"} title={inspectorOpen ? "隐藏检查面板" : "显示检查面板"}><Icon name="panel-right" size={18} /></button>
        </div>
      </header>

      <div className="studio-body">
        {railOpen && (
          <aside className="rail" aria-label="项目大纲">
            <div className="rail-scroll">
              <div className="rail-kicker">OUTLINE <span>·</span> {editable ? "可编辑" : "只读"}</div>
              <div className="rail-heading"><h2>页面大纲</h2><span className="rail-count">{pages.length} 页</span></div>
              <ol className="outline-list">
                {pages.map((page, i) => {
                  const issues = pageIssues.get(page.id);
                  return (
                    <li key={page.id}>
                      <button type="button" className={`outline-item${i === safePageIndex ? " active" : ""}`} onClick={() => goPage(i)} aria-current={i === safePageIndex ? "page" : undefined}>
                        <span className="outline-index">{pad2(i + 1)}</span>
                        <span className="outline-text"><span className="outline-title">{page.name ?? `第 ${i + 1} 页`}</span><code>{page.id}</code></span>
                        {issues ? <span className={`outline-issue ${issues.errors ? "error" : "warning"}`} title={`${issues.errors} 错误 · ${issues.warnings} 警告`} /> : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {editable && (
                <div className="rail-page-actions" aria-label="页面操作">
                  <button type="button" className="rail-page-main" onClick={onAddPage}><Icon name="plus" size={14} />新建页</button>
                  <button type="button" onClick={() => onMovePage(-1)} disabled={safePageIndex === 0} title="上移当前页" aria-label="上移当前页"><Icon name="chevron-left" size={15} /></button>
                  <button type="button" onClick={() => onMovePage(1)} disabled={safePageIndex === pages.length - 1} title="下移当前页" aria-label="下移当前页"><Icon name="chevron-right" size={15} /></button>
                  <button type="button" onClick={onDuplicatePage} title="复制当前页" aria-label="复制当前页"><Icon name="copy" size={14} /></button>
                  <button type="button" className="danger" onClick={onDeletePage} disabled={!canDeletePage} title="删除当前页" aria-label="删除当前页"><Icon name="trash" size={14} /></button>
                </div>
              )}
              <div className="rail-divider" />
              <div className="rail-kicker">PROJECT</div>
              <dl className="fact-list">
                <div><dt>入口</dt><dd><code>{payload.project.entry}</code></dd></div>
                <div><dt>主题</dt><dd>{payload.theme?.name ?? "—"}</dd></div>
                <div><dt>模式</dt><dd>{editable ? "Studio 托管 · 自动保存" : "代码项目 · 只读实时预览"}</dd></div>
                <div><dt>Scene 版本</dt><dd>revision {payload.revision}</dd></div>
                <div><dt>实时连接</dt><dd><span className={`inline-status ${connection}`} />{connection === "online" ? "SSE 已连接" : connection === "reconnecting" ? "正在重连…" : "连接中…"}</dd></div>
              </dl>
              <div className="rail-divider" />
              <div className="rail-kicker">PIPELINE</div>
              <div className="pipeline-list">
                <div className="pipeline-item"><span className={`pipeline-dot ${editable && saveStatus !== "saved" ? "error" : "done"}`} /><div><strong>{editable ? (saveStatus === "saved" ? "文档已保存" : saveStatus === "saving" ? "正在保存…" : "文档保存异常") : "源码已连接"}</strong><small>{editable ? "修改自动写入 deck.doc.json 并重编译" : "保存文件后自动重新编译"}</small></div></div>
                <div className="pipeline-item"><span className={`pipeline-dot ${payload.ok ? "done" : "error"}`} /><div><strong>Scene {payload.ok ? "已生成" : "编译失败"}</strong><small>{payload.ok ? `${pages.length} 页 · 主题、排版与图表已解析` : "保留上一次成功画面"}</small></div></div>
                <div className="pipeline-item"><span className={`pipeline-dot ${payload.ok ? "ready" : "idle"}`} /><div><strong>PPTX 原生导出</strong><small>{payload.ok ? "随时可导出结构可编辑文件" : "修复诊断后可恢复"}</small></div></div>
              </div>
            </div>
            <div className="rail-bottom">
              <span className="font-note"><Icon name="info" size={13} />预览使用真实 TTF，PowerPoint 字体可能回退</span>
            </div>
          </aside>
        )}

        <main className="stage-column" aria-label="幻灯片实时预览">
          <div className="stage-header">
            <div className="stage-title-group">
              <span className="stage-kicker">PAGE {pad2(safePageIndex + 1)} <i>/</i> {pad2(pages.length)}</span>
              <h1>{currentPage.name ?? `第 ${safePageIndex + 1} 页`}</h1>
            </div>
            <div className="stage-header-right">
              {editable && (
                <div className="editor-tools" aria-label="编辑工具">
                  <button type="button" onClick={insertText} title="添加文本"><Icon name="type" size={14} />文字</button>
                  <button type="button" onClick={() => setInsertPicker("shape")} title="插入预置形状"><Icon name="square" size={14} />形状</button>
                  <button type="button" onClick={() => setInsertPicker("icon")} title="插入矢量图标"><Icon name="spark" size={14} />图标</button>
                  <span className="editor-tools-sep" />
                  <button type="button" onClick={copySelected} disabled={!selectedId} title="复制所选元素" aria-label="复制所选元素"><Icon name="copy" size={14} /></button>
                  <button type="button" onClick={removeSelected} disabled={!selectedId} title="删除所选元素" aria-label="删除所选元素"><Icon name="trash" size={14} /></button>
                </div>
              )}
              <span className="stage-scheme">{payload.theme?.name ?? "Theme"} <i>·</i> {currentPage.colorScheme}</span>
              <span className="stage-dim">{scene.size.width} × {scene.size.height}</span>
            </div>
          </div>

          {!payload.ok && (
            <div className="stage-error-banner" role="alert">
              <span className="banner-icon"><Icon name="alert" size={15} /></span>
              <span><strong>最近一次编译未通过。</strong> 舞台保留上一次成功的画面；{errors.length} 个错误待修复，详情见右侧检查。</span>
            </div>
          )}
          {editable && (saveStatus === "error" || saveStatus === "conflict") && (
            <div className="stage-error-banner save-error-banner" role="alert">
              <span className="banner-icon"><Icon name="alert" size={15} /></span>
              <span><strong>{saveStatus === "conflict" ? "文档版本冲突。" : "本次修改未保存。"}</strong> {saveError ?? "请检查右侧诊断或撤销后重试。"}</span>
              {saveStatus === "conflict" && (
                <div className="save-error-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={downloadLocalDraft}>下载本地草稿</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={reloadLatestDocument}>放弃草稿并重新加载</button>
                </div>
              )}
            </div>
          )}

          <div className="stage-viewport" data-selected-ids={selectedId ? [selectedId, ...extraSelectedIds].join(",") : ""} onPointerDown={onStagePointerDown} onPointerMove={onStagePointerMove} onPointerUp={onStagePointerUp} onPointerCancel={onStagePointerUp} onDoubleClick={(event: ReactMouseEvent<HTMLDivElement>) => {
            if (!editable) return;
            const target = (event.target as Element | null)?.closest?.(".sf-node[data-node-id]") as HTMLElement | null;
            if (target?.dataset.nodeId) {
              const resolved = resolveTopLevelSceneId(scene, target.dataset.nodeId);
              if (resolved) openNodeEditor(resolved);
            }
          }}>
            <SceneFrame
              renderer={stageRenderer}
              pageId={currentPage.id}
              sceneWidth={scene.size.width}
              sceneHeight={scene.size.height}
              mode="contain"
              inspectable
              selectedNodeId={selectedId}
              revision={revision}
              onHoverNode={handleHoverNode}
              onSelectNode={handleSelectNode}
              className="stage-frame"
              renderOverlay={editable && selectedIsTopLevel && selectedSceneNode?.frame ? (scale) => (
                <EditorOverlay
                  key={`${selectedSceneNode.id}-${selectedSceneNode.frame!.x}-${selectedSceneNode.frame!.y}-${selectedSceneNode.frame!.width}-${selectedSceneNode.frame!.height}`}
                  frame={selectedSceneNode.frame!}
                  scale={scale}
                  onCommit={(frame) => commitFrame(selectedSceneNode.id, frame)}
                  onPreview={(frame) => handlePreviewFrame(selectedSceneNode, frame)}
                  onDoubleClick={() => openNodeEditor(selectedSceneNode.id)}
                  snapTargets={(scene.pages[safePageIndex]?.nodes ?? []).filter((node) => node.id !== selectedSceneNode.id && !extraSelectedIds.includes(node.id) && (node.layer ?? "content") !== "chrome").map((node) => node.frame)}
                  pageSize={{ width: scene.size.width, height: scene.size.height }}
                  groupFrames={extraGroupNodes.map((node) => node.frame!)}
                  groupMode={hasGroupSelection || selectedSceneNode.kind === "group"}
                />
              ) : undefined}
            />
            {marquee && <div className="marquee-box" aria-hidden="true" style={{ left: marquee.left, top: marquee.top, width: marquee.width, height: marquee.height }} />}
            {displayNode && (
              <div className="stage-hover-tag" aria-hidden="true">
                <span className="hover-tag-kind">{displayNode === selectedId ? "已选择" : "悬停"}</span>
                <span>{displayNode}</span>
              </div>
            )}
          </div>

          <div className="stage-footer">
            <div className="stage-nav">
              <button type="button" className="icon-btn subtle" onClick={() => goPage(safePageIndex - 1)} disabled={safePageIndex === 0} aria-label="上一页"><Icon name="chevron-left" size={17} /></button>
              <span className="stage-page-count"><strong>{pad2(safePageIndex + 1)}</strong> / {pad2(pages.length)}</span>
              <button type="button" className="icon-btn subtle" onClick={() => goPage(safePageIndex + 1)} disabled={safePageIndex === pages.length - 1} aria-label="下一页"><Icon name="chevron-right" size={17} /></button>
            </div>
            <span className="stage-hint">{extraGroupNodes.length > 0 && selectedName ? <>已选择 <strong>{extraGroupNodes.length + 1} 个元素</strong> · Shift+点击增删 · 拖动/方向键整体移动 · Delete 删除</> : selectedName ? <>已选择 <strong>{selectedName}</strong> · {editable ? "Shift+点击可多选 · 拖动移动 / 手柄缩放 / 双击编辑文字" : "在右侧查看属性"}</> : editable ? "点击选择元素 · Shift+点击多选 · 拖动移动 · 双击文字编辑 · 方向键微调" : "点击画面中的元素进行检视 · ← → 翻页"}</span>
            <div className="stage-footer-right">
              <span className="stage-pill"><span className={`sync-dot ${statusTone}`} />{editable ? "编辑中 · 实时预览" : "实时预览"}</span>
            </div>
          </div>
        </main>

        {inspectorOpen && (
          <aside className="inspector" aria-label="检查与检视">
            <div className="inspector-head">
              <div>
                <div className="rail-kicker">INSPECTOR</div>
                <h2>检查与检视</h2>
              </div>
              <div className="inspector-head-actions">
                <span className={`diag-summary ${errors.length ? "error" : warnings.length ? "warning" : "ok"}`}>{errors.length ? `${errors.length} 错误` : warnings.length ? `${warnings.length} 警告` : "全部通过"}</span>
                <button type="button" className="icon-btn subtle" onClick={() => setInspectorOpen(false)} aria-label="关闭检查面板"><Icon name="x" size={16} /></button>
              </div>
            </div>
            <div className="inspector-tabs" role="tablist" aria-label="检查面板视图">
              <button type="button" role="tab" aria-selected={inspectorTab === "issues"} className={inspectorTab === "issues" ? "active" : ""} onClick={() => setInspectorTab("issues")}>预检诊断{payload.diagnostics.length ? <span>{payload.diagnostics.length}</span> : null}</button>
              <button type="button" role="tab" aria-selected={inspectorTab === "inspect"} className={inspectorTab === "inspect" ? "active" : ""} onClick={() => setInspectorTab("inspect")}>元素检视{selectedKind ? <span className="tab-kind">{KIND_LABEL[selectedKind]}</span> : null}</button>
              {editable && <button type="button" role="tab" aria-selected={inspectorTab === "design"} className={inspectorTab === "design" ? "active" : ""} onClick={() => setInspectorTab("design")}>设计</button>}
            </div>
            <div className="inspector-scroll">
              {inspectorTab === "issues" ? (
                <IssueList payload={payload} onFocus={focusDiagnostic} />
              ) : inspectorTab === "design" && editable && document ? (
                <DesignPanel doc={document} scheme={managedScheme} onThemePreset={onThemePreset} onSchemeChange={onSchemeChange} onColorChange={onColorChange} onTypeRoleChange={handleTypeRoleChange} fonts={fontLibrary} fontError={fontError} onLibraryFontChange={handleLibraryFontChange} transition={pageTransition} onTransitionChange={handleTransitionChange} />
              ) : (
                <NodeInspector
                  scene={scene}
                  doc={document}
                  nodeId={selectedId}
                  hoveredId={hoveredId}
                  currentPageIndex={safePageIndex}
                  onSelectPage={(i) => { goPage(i); }}
                  editable={editable}
                  isTopLevel={!!selectedIsTopLevel}
                  onFrameCommit={commitFrame}
                  onShapeStyleChange={handleShapeStyleChange}
                  onOpenTable={openTableEditor}
                  onOpenChart={openChartEditor}
                  onMoveLayer={handleMoveLayer}
                  onReplaceImage={handleReplaceImage}
                  onImagePatch={handleImagePatch}
                  onSlideMetaChange={handleSlideMetaChange}
                  onAlignPage={handleAlignPage}
                  multiCount={extraGroupNodes.length}
                  onAlignSelected={handleAlignSelected}
                  onDistributeSelected={handleDistributeSelected}
                  availableImages={documentImages}
                  onBatchFill={handleBatchFill}
                  onBatchShapeStyle={handleBatchShapeStyle}
                  onBatchOpacity={handleBatchOpacity}
                  onOpacityChange={handleOpacityChange}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      <section className="storyboard" aria-label="故事板">
        <div className="storyboard-label">
          <span className="rail-kicker">STORYBOARD</span>
          <strong>故事板</strong>
          <small>{pages.length} 页 · 实时缩略图</small>
        </div>
        <div className="storyboard-track">
          {pages.map((page, i) => {
            const aspect = scene.size.width / scene.size.height;
            const w = Math.min(136, 76 * aspect);
            const h = w / aspect;
            const issues = pageIssues.get(page.id);
            return (
              <button
                type="button"
                key={page.id}
                data-story-page={i}
                draggable={editable}
                className={`story-item${i === safePageIndex ? " active" : ""}${draggingPage === i ? " is-dragging" : ""}${dragOverPage === i && draggingPage !== null && draggingPage !== i ? " is-drag-over" : ""}`}
                onClick={() => goPage(i)}
                aria-label={`转到第 ${i + 1} 页：${page.name ?? ""}`}
                aria-current={i === safePageIndex ? "page" : undefined}
                onDragStart={(event) => {
                  if (!editable) return;
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(i));
                  setDraggingPage(i);
                  setDragOverPage(i);
                }}
                onDragOver={(event) => {
                  if (!editable || draggingPage === null) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (dragOverPage !== i) setDragOverPage(i);
                }}
                onDragLeave={() => { if (dragOverPage === i) setDragOverPage(null); }}
                onDrop={(event) => {
                  if (!editable) return;
                  event.preventDefault();
                  const raw = event.dataTransfer.getData("text/plain");
                  const from = raw !== "" && Number.isInteger(Number(raw)) ? Number(raw) : draggingPage;
                  if (from !== null && from !== undefined) onReorderPage(from, i);
                }}
                onDragEnd={() => { setDraggingPage(null); setDragOverPage(null); }}
              >
                <span className="story-thumb" style={{ width: w, height: h }}>
                  {thumbRenderer ? <SceneFrame renderer={thumbRenderer} pageId={page.id} sceneWidth={scene.size.width} sceneHeight={scene.size.height} mode="width" /> : null}
                  {issues ? <i className={`story-issue ${issues.errors ? "error" : "warning"}`} /> : null}
                </span>
                <span className="story-caption"><span className="story-number">{pad2(i + 1)}</span><span className="story-name">{page.name ?? `第 ${i + 1} 页`}</span></span>
              </button>
            );
          })}
          {editable && (
            <button type="button" className="story-add" onClick={onAddPage} aria-label="新建页面" title="新建页面">
              <span className="story-add-icon"><Icon name="plus" size={18} /></span>
              <span className="story-add-label">新建页</span>
            </button>
          )}
        </div>
      </section>

      {exportState.status === "done" && (
        <div className="toast toast-success" role="status">
          <span className="toast-icon"><Icon name="check" size={15} /></span>
          <div><strong>已导出原生 PPTX</strong><span>{exportState.name} · {exportState.bytes ? formatBytes(exportState.bytes) : ""} · {pages.length} 页</span></div>
        </div>
      )}
      {exportState.status === "error" && (
        <div className="toast toast-error" role="alert">
          <span className="toast-icon"><Icon name="alert" size={15} /></span>
          <div><strong>导出未完成</strong><span>{exportState.message}</span></div>
          <button type="button" className="toast-close" onClick={dismissExportError} aria-label="关闭提示"><Icon name="x" size={14} /></button>
        </div>
      )}
      {editingText && <TextEditDialog key={editingText.nodeId} title={editingText.title} initial={editingText.value} initialParagraphs={editingText.paragraphs} availableMarks={Object.keys(document?.theme.marks ?? {})} onCancel={() => setEditingText(null)} onApply={applyTextEdit} />}
      {editingTable && <TableEditDialog key={editingTable.nodeId} node={editingTable.node} onCancel={() => setEditingTable(null)} onApply={applyTableEdit} />}
      {editingChart && <ChartEditDialog key={editingChart.nodeId} node={editingChart.node} onCancel={() => setEditingChart(null)} onApply={applyChartEdit} />}
      {insertPicker && <InsertPickerDialog kind={insertPicker} onPick={pickInsertedNode} onClose={() => setInsertPicker(null)} />}
    </div>
  );
}
