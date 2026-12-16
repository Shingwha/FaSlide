import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Rect } from "@faslide/core";

type Handle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

interface EditorOverlayProps {
  frame: Rect;
  scale: number;
  onCommit: (frame: Rect) => void;
  onPreview?: (frame: Rect | null) => void;
  onDoubleClick?: () => void;
  snapTargets?: Rect[];
  pageSize?: { width: number; height: number };
  groupFrames?: Rect[];
  groupMode?: boolean;
}

interface DragState {
  pointerId: number;
  handle: Handle;
  startX: number;
  startY: number;
  startFrame: Rect;
}

const HANDLES: Array<{ handle: Handle; x: "left" | "center" | "right"; y: "top" | "middle" | "bottom"; cursor: string }> = [
  { handle: "nw", x: "left", y: "top", cursor: "nwse-resize" },
  { handle: "n", x: "center", y: "top", cursor: "ns-resize" },
  { handle: "ne", x: "right", y: "top", cursor: "nesw-resize" },
  { handle: "e", x: "right", y: "middle", cursor: "ew-resize" },
  { handle: "se", x: "right", y: "bottom", cursor: "nwse-resize" },
  { handle: "s", x: "center", y: "bottom", cursor: "ns-resize" },
  { handle: "sw", x: "left", y: "bottom", cursor: "nesw-resize" },
  { handle: "w", x: "left", y: "middle", cursor: "ew-resize" },
];

export function resizeFrame(start: Rect, handle: Handle, dx: number, dy: number, keepRatio = false): Rect {
  if (handle === "move") return { x: start.x + dx, y: start.y + dy, width: start.width, height: start.height };
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (handle.includes("w")) left += dx;
  if (handle.includes("e")) right += dx;
  if (handle.includes("n")) top += dy;
  if (handle.includes("s")) bottom += dy;
  const minW = 24;
  const minH = 16;
  if (right - left < minW) {
    if (handle.includes("w")) left = right - minW;
    else right = left + minW;
  }
  if (bottom - top < minH) {
    if (handle.includes("n")) top = bottom - minH;
    else bottom = top + minH;
  }
  if (keepRatio && handle !== "n" && handle !== "s" && handle !== "e" && handle !== "w") {
    const ratio = start.width / Math.max(1, start.height);
    let width = right - left;
    let height = bottom - top;
    if (width / height > ratio) height = width / ratio;
    else width = height * ratio;
    if (handle.includes("w")) left = right - width;
    else right = left + width;
    if (handle.includes("n")) top = bottom - height;
    else bottom = top + height;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Snap a moving frame's left/center/right and top/middle/bottom to page edges/center and peer nodes. */
function snapMoveFrame(frame: Rect, targets: Rect[], pageSize: { width: number; height: number }, threshold: number): { frame: Rect; guideX: number | null; guideY: number | null } {
  const xs = [0, pageSize.width / 2, pageSize.width];
  const ys = [0, pageSize.height / 2, pageSize.height];
  for (const target of targets) {
    xs.push(target.x, target.x + target.width / 2, target.x + target.width);
    ys.push(target.y, target.y + target.height / 2, target.y + target.height);
  }
  const edgesX = [frame.x, frame.x + frame.width / 2, frame.x + frame.width];
  const edgesY = [frame.y, frame.y + frame.height / 2, frame.y + frame.height];
  let bestX: { delta: number; guide: number } | null = null;
  let bestY: { delta: number; guide: number } | null = null;
  for (const guide of xs) {
    for (const edge of edgesX) {
      const delta = guide - edge;
      if (Math.abs(delta) <= threshold && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) bestX = { delta, guide };
    }
  }
  for (const guide of ys) {
    for (const edge of edgesY) {
      const delta = guide - edge;
      if (Math.abs(delta) <= threshold && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) bestY = { delta, guide };
    }
  }
  return {
    frame: { ...frame, x: frame.x + (bestX?.delta ?? 0), y: frame.y + (bestY?.delta ?? 0) },
    guideX: bestX ? Math.round(bestX.guide * 100) / 100 : null,
    guideY: bestY ? Math.round(bestY.guide * 100) / 100 : null,
  };
}

/**
 * Editing overlay in Scene coordinates. It is rendered by SceneFrame inside the same scale
 * transform as the page, but stays a separate DOM layer so keyed Scene updates never conflict
 * with pointer interaction. Committing emits a new doc transaction; the Scene remains the truth.
 */
export function EditorOverlay({ frame, scale, onCommit, onPreview, onDoubleClick, snapTargets, pageSize, groupFrames, groupMode }: EditorOverlayProps) {
  const [draft, setDraft] = useState<Rect | null>(null);
  const [guide, setGuide] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const draftRef = useRef<Rect | null>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    dragRef.current = null;
    draftRef.current = null;
    setDraft(null);
    setGuide({ x: null, y: null });
    onPreview?.(null);
  }, [frame.x, frame.y, frame.width, frame.height]);

  const active = draft ?? frame;

  const begin = (event: ReactPointerEvent<HTMLElement>, handle: Handle) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, handle, startX: event.clientX, startY: event.clientY, startFrame: { ...active } };
    draftRef.current = { ...active };
    setDraft({ ...active });
    onPreview?.({ ...active });
  };

  const move = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.stopPropagation();
    event.preventDefault();
    const dx = (event.clientX - drag.startX) / scale;
    const dy = (event.clientY - drag.startY) / scale;
    let next = resizeFrame(drag.startFrame, drag.handle, dx, dy, event.shiftKey);
    let nextGuide: { x: number | null; y: number | null } = { x: null, y: null };
    if (drag.handle === "move" && !event.altKey && snapTargets?.length && pageSize) {
      const snapped = snapMoveFrame(next, snapTargets, pageSize, 6 / scale);
      next = snapped.frame;
      nextGuide = { x: snapped.guideX, y: snapped.guideY };
    }
    setGuide(nextGuide);
    draftRef.current = next;
    setDraft(next);
    onPreview?.(next);
  };

  const finish = (event: ReactPointerEvent<HTMLElement>, cancel = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.stopPropagation();
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture may already be released */
    }
    dragRef.current = null;
    const final = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    setGuide({ x: null, y: null });
    onPreview?.(null);
    if (!cancel && final) {
      const changed = Math.abs(final.x - drag.startFrame.x) + Math.abs(final.y - drag.startFrame.y) + Math.abs(final.width - drag.startFrame.width) + Math.abs(final.height - drag.startFrame.height) > 0.5;
      if (changed) onCommit(final);
    }
  };

  const handleSize = 10 / scale;
  const borderWidth = 1.6 / scale;

  return (
    <div
      className="editor-overlay"
      data-editor-selection=""
      style={{ left: active.x, top: active.y, width: active.width, height: active.height, borderWidth, touchAction: "none" }}
      onPointerDown={(event) => begin(event, "move")}
      onPointerMove={move}
      onPointerUp={(event) => finish(event)}
      onPointerCancel={(event) => finish(event, true)}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onDoubleClick?.();
      }}
    >
      {groupFrames?.map((groupFrame, index) => (
        <span key={index} className="editor-group-frame" aria-hidden="true" style={{ left: groupFrame.x - active.x, top: groupFrame.y - active.y, width: groupFrame.width, height: groupFrame.height, borderWidth }} />
      ))}
      {guide.x !== null && pageSize ? (
        <span className="editor-guide editor-guide-x" data-editor-guide="x" aria-hidden="true" style={{ left: guide.x - active.x - 0.5 / scale, top: -active.y, width: 1 / scale, height: pageSize.height }} />
      ) : null}
      {guide.y !== null && pageSize ? (
        <span className="editor-guide editor-guide-y" data-editor-guide="y" aria-hidden="true" style={{ top: guide.y - active.y - 0.5 / scale, left: -active.x, height: 1 / scale, width: pageSize.width }} />
      ) : null}
      <span className="editor-overlay-tag" style={{ fontSize: 10 / scale, padding: `${3 / scale}px ${6 / scale}px`, top: -24 / scale }}>
        {Math.round(active.width)} × {Math.round(active.height)}
      </span>
      {!groupMode && HANDLES.map(({ handle, x, y, cursor }) => (
        <span
          key={handle}
          className={`editor-handle editor-handle-${handle}`}
          data-editor-handle={handle}
          style={{
            width: handleSize,
            height: handleSize,
            cursor,
            borderWidth: 1.2 / scale,
            left: x === "left" ? 0 : x === "right" ? "100%" : "50%",
            top: y === "top" ? 0 : y === "bottom" ? "100%" : "50%",
          }}
          onPointerDown={(event) => begin(event, handle)}
          onPointerMove={move}
          onPointerUp={(event) => finish(event)}
          onPointerCancel={(event) => finish(event, true)}
        />
      ))}
    </div>
  );
}
