import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { SceneRenderer } from "@faslide/scene-web";

interface SceneFrameProps {
  renderer: SceneRenderer;
  pageId: string;
  sceneWidth: number;
  sceneHeight: number;
  mode?: "contain" | "width";
  padding?: number;
  className?: string;
  inspectable?: boolean;
  selectedNodeId?: string | null;
  revision?: number;
  onHoverNode?: (nodeId: string | null) => void;
  onSelectNode?: (nodeId: string | null, modifiers?: { shiftKey: boolean }) => void;
  ariaLabel?: string;
  renderOverlay?: (scale: number) => ReactNode;
}

function escapeSelector(id: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(id);
  return id.replace(/["\\]/g, "\\$&");
}

/**
 * Imperative Scene DOM mounted inside a React layout shell. The page itself is owned by
 * @faslide/scene-web and reused keyed across updates; React never re-renders slide internals.
 */
export function SceneFrame(props: SceneFrameProps) {
  const {
    renderer,
    pageId,
    sceneWidth,
    sceneHeight,
    mode = "contain",
    padding = 0,
    className = "",
    inspectable = false,
    selectedNodeId = null,
    revision = 0,
    onHoverNode,
    onSelectNode,
    ariaLabel,
    renderOverlay,
  } = props;
  const outerRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    const update = () => {
      const cw = outer.clientWidth;
      if (!cw) return;
      if (mode === "width") {
        setScale(Math.max(0.02, cw / sceneWidth));
      } else {
        const ch = outer.clientHeight;
        const availW = Math.max(10, cw - padding * 2);
        const availH = Math.max(10, ch - padding * 2);
        setScale(Math.max(0.02, Math.min(availW / sceneWidth, availH / sceneHeight)));
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [mode, padding, sceneWidth, sceneHeight]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let el: HTMLElement;
    try {
      el = renderer.getPage(pageId);
    } catch {
      return;
    }
    if (el.parentElement !== host) host.replaceChildren(el);
  }, [renderer, pageId]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.querySelectorAll(".sf-node.is-selected").forEach((el) => el.classList.remove("is-selected"));
    if (selectedNodeId) {
      const target = host.querySelector(`.sf-node[data-node-id="${escapeSelector(selectedNodeId)}"]`);
      target?.classList.add("is-selected");
    }
  }, [selectedNodeId, renderer, pageId, revision]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !inspectable) return;
    const nodeFrom = (event: Event): HTMLElement | null => {
      const target = event.target as Element | null;
      return (target?.closest?.(".sf-node") as HTMLElement | null) ?? null;
    };
    const onOver = (event: Event) => onHoverNode?.(nodeFrom(event)?.dataset.nodeId ?? null);
    const onOut = (event: Event) => {
      const related = (event as MouseEvent).relatedTarget as Element | null;
      if (related?.closest?.(".sf-node")) return;
      onHoverNode?.(null);
    };
    const onClick = (event: Event) => onSelectNode?.(nodeFrom(event)?.dataset.nodeId ?? null, { shiftKey: (event as MouseEvent).shiftKey });
    host.addEventListener("mouseover", onOver);
    host.addEventListener("mouseout", onOut);
    host.addEventListener("click", onClick);
    return () => {
      host.removeEventListener("mouseover", onOver);
      host.removeEventListener("mouseout", onOut);
      host.removeEventListener("click", onClick);
    };
  }, [inspectable, onHoverNode, onSelectNode, renderer, pageId]);

  const boxWidth = sceneWidth * scale;
  const boxHeight = sceneHeight * scale;

  return (
    <div ref={outerRef} className={`scene-frame scene-frame--${mode} ${className}`} aria-label={ariaLabel}>
      <div className="scene-frame-box" style={{ width: boxWidth, height: boxHeight }}>
        <div
          ref={hostRef}
          className={`scene-frame-host${inspectable ? " is-inspectable" : ""}`}
          style={{ width: sceneWidth, height: sceneHeight, transform: `scale(${scale})` }}
        />
        {renderOverlay ? (
          <div className="scene-frame-overlay" style={{ width: sceneWidth, height: sceneHeight, transform: `scale(${scale})` }}>
            {renderOverlay(scale)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
