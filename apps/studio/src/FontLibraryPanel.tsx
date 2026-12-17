import { useState } from "react";
import { ensureFontLibraryFont } from "./api";
import type { FontLibraryEntryView } from "./types";
import { Icon } from "./icons";

interface FontLibraryPanelProps {
  fonts: FontLibraryEntryView[];
  fontError: string | null;
  onFontUpdated: (font: FontLibraryEntryView) => void;
}

const STATUS_LABEL: Record<string, string> = {
  bundled: "已内置",
  cached: "已缓存",
  downloadable: "待下载",
  missing: "缺失",
};

/** Read-only font inventory. Prewarming only touches the local cache, never project source. */
export function FontLibraryPanel({ fonts, fontError, onFontUpdated }: FontLibraryPanelProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const prewarm = async (file: string) => {
    if (busy) return;
    setBusy(file);
    setError(null);
    try {
      const result = await ensureFontLibraryFont(file);
      onFontUpdated(result.font);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="font-library-panel">
      <p className="font-library-note"><Icon name="info" size={13} />字体字节不随 Studio 分发；需要离线导出时先预热到本机缓存。这里只读取字体库，不会修改项目源码。</p>
      {fontError ? <p className="font-library-error" role="alert"><Icon name="alert" size={13} />{fontError}</p> : null}
      {error ? <p className="font-library-error" role="alert"><Icon name="alert" size={13} />{error}</p> : null}
      {fonts.length === 0 && !fontError ? <p className="font-library-note"><span className="spinner small" />正在读取字体库…</p> : null}
      <div className="font-library-list" aria-label="可用字体库">
        {fonts.map((font) => {
          const ready = font.status === "cached" || font.status === "bundled";
          return (
            <div className="font-library-row" key={font.file}>
              <div className="font-library-meta">
                <strong>{font.family}</strong>
                <code>{font.key} · {font.file}</code>
                <small>{font.category} · {font.usage}</small>
              </div>
              <div className="font-library-actions">
                <span className={`font-status ${font.status ?? "missing"}`}>{STATUS_LABEL[font.status ?? "missing"]}</span>
                <button type="button" className="btn btn-secondary btn-sm" disabled={ready || busy !== null} onClick={() => { void prewarm(font.file); }} aria-label={`预热字体 ${font.family}`}>
                  {busy === font.file ? <span className="spinner small" /> : null}
                  {ready ? "可用" : busy === font.file ? "预热中…" : "预热"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
