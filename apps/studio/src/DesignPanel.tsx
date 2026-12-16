import { useEffect, useState } from "react";
import type { DeckDoc, SlideTransitionType, Theme } from "@faslide/core";
import { atelierTheme, signalTheme } from "@faslide/core";
import { DESIGN_COLOR_GROUPS, readThemeColor } from "./editor";
import { Icon } from "./icons";
import type { FontLibraryEntryView } from "./types";

interface DesignPanelProps {
  doc: DeckDoc;
  scheme: string;
  onThemePreset: (key: "atelier" | "signal") => void;
  onSchemeChange: (scheme: string) => void;
  onColorChange: (path: string, value: string) => void;
  onTypeRoleChange: (role: string, patch: { size?: number; lineHeight?: number; font?: string }) => void;
  fonts: FontLibraryEntryView[];
  fontError: string | null;
  onLibraryFontChange: (role: string, font: FontLibraryEntryView) => Promise<void>;
  transition: "none" | SlideTransitionType;
  onTransitionChange: (transition: "none" | SlideTransitionType) => void;
}

const PREVIEW_THEMES: Array<{ key: "atelier" | "signal"; label: string; theme: Theme; note: string }> = [
  { key: "atelier", label: "Atelier", theme: atelierTheme, note: "暖纸 · 陶土橙 · 衬线标题" },
  { key: "signal", label: "Signal", theme: signalTheme, note: "冷白 · 海军蓝 · 几何粗黑" },
];

function TypeRoleRow({ role, theme, fonts, onTypeRoleChange, onLibraryFontChange }: { role: string; theme: Theme; fonts: FontLibraryEntryView[]; onTypeRoleChange: DesignPanelProps["onTypeRoleChange"]; onLibraryFontChange: DesignPanelProps["onLibraryFontChange"] }) {
  const style = theme.type[role]!;
  const stack = theme.fontStacks[style.font];
  const currentFace = stack ? theme.fontFaces[stack.latin] : undefined;
  const currentFile = currentFace?.source.startsWith("builtin:") ? currentFace.source.slice("builtin:".length) : "";
  const libraryFiles = new Set(fonts.map((font) => font.file));
  const extraStacks = Object.keys(theme.fontStacks).filter((name) => {
    if (name.startsWith("lib.")) return false;
    const face = theme.fontFaces[theme.fontStacks[name]!.latin];
    return face && !(face.source.startsWith("builtin:") && libraryFiles.has(face.source.slice("builtin:".length)));
  });
  const [applying, setApplying] = useState(false);
  const [size, setSize] = useState(String(style.size));
  const [lineHeight, setLineHeight] = useState(String(style.lineHeight));
  useEffect(() => {
    setSize(String(style.size));
    setLineHeight(String(style.lineHeight));
  }, [style.size, style.lineHeight, style.font]);
  const commit = () => {
    const nextSize = Number(size);
    const nextLineHeight = Number(lineHeight);
    const patch: { size?: number; lineHeight?: number } = {};
    if (Number.isFinite(nextSize) && nextSize >= 8 && nextSize <= 160 && Math.abs(nextSize - style.size) > 0.001) patch.size = nextSize;
    if (Number.isFinite(nextLineHeight) && nextLineHeight >= 0.8 && nextLineHeight <= 3.2 && Math.abs(nextLineHeight - style.lineHeight) > 0.001) patch.lineHeight = nextLineHeight;
    if (Object.keys(patch).length) onTypeRoleChange(role, patch);
    else {
      setSize(String(style.size));
      setLineHeight(String(style.lineHeight));
    }
  };
  const changeFont = async (value: string) => {
    if (value.startsWith("lib:")) {
      const font = fonts.find((item) => item.file === value.slice("lib:".length));
      if (!font || font.file === currentFile) return;
      setApplying(true);
      try {
        await onLibraryFontChange(role, font);
      } finally {
        setApplying(false);
      }
    } else {
      onTypeRoleChange(role, { font: value });
    }
  };
  return (
    <div className="design-type-row editable">
      <span className="design-type-sample" style={{ fontFamily: `"${stack?.latin ?? "sans-serif"}"`, fontSize: Math.min(22, Math.max(12, style.size * 0.34)) }}>Aa 字</span>
      <div className="design-type-controls">
        <div className="design-type-top"><strong>{role}</strong>
          <select value={currentFile ? `lib:${currentFile}` : style.font} disabled={applying} onChange={(event) => { void changeFont(event.target.value); }} aria-label={`${role} 字体`}>
            {extraStacks.map((name) => <option key={name} value={name}>{name}</option>)}
            {fonts.map((font) => (
              <option key={font.file} value={`lib:${font.file}`}>
                {font.key}{font.key !== font.family ? ` · ${font.family}` : ""}{font.status === "downloadable" ? "（首次使用下载）" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="design-type-numbers">
          <label>字号<input type="number" min={8} max={160} step={0.5} value={size} onChange={(event) => setSize(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} /></label>
          <label>行高<input type="number" min={0.8} max={3.2} step={0.02} value={lineHeight} onChange={(event) => setLineHeight(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} /></label>
        </div>
      </div>
    </div>
  );
}

export function DesignPanel({ doc, scheme, onThemePreset, onSchemeChange, onColorChange, onTypeRoleChange, fonts, fontError, onLibraryFontChange, transition, onTransitionChange }: DesignPanelProps) {
  const theme = doc.theme;
  const activeThemeKey = theme.name.toLowerCase().includes("signal") ? "signal" : "atelier";
  const schemes = Object.keys(theme.colors);
  const roleSamples = ["display", "h1", "h2", "h3", "body", "lead", "small", "caption"].filter((role) => theme.type[role]);

  return (
    <div className="design-panel">
      <div className="design-block">
        <div className="inspect-section-title">主题预设<span>切换会替换整套字色角色</span></div>
        <div className="design-theme-grid">
          {PREVIEW_THEMES.map((preset) => {
            const preview = preset.theme.colors[preset.theme.defaultScheme]!;
            return (
              <button
                key={preset.key}
                type="button"
                className={`design-theme-card${activeThemeKey === preset.key ? " active" : ""}`}
                onClick={() => onThemePreset(preset.key)}
                aria-pressed={activeThemeKey === preset.key}
              >
                <span className="design-theme-swatches" aria-hidden="true">
                  <i style={{ background: preview.surface.canvas }} />
                  <i style={{ background: preview.ink.primary }} />
                  <i style={{ background: preview.accent.base }} />
                  <i style={{ background: preview.accent.soft }} />
                </span>
                <strong>{preset.label}</strong>
                <small>{preset.note}</small>
                {activeThemeKey === preset.key ? <span className="design-theme-check"><Icon name="check" size={11} /></span> : null}
              </button>
            );
          })}
        </div>
        <div className="design-transition-row">
          <label htmlFor="design-transition-select">页面切换效果</label>
          <select id="design-transition-select" aria-label="页面切换效果" value={transition} onChange={(event) => onTransitionChange(event.target.value as "none" | SlideTransitionType)}>
            <option value="none">无切换</option>
            <option value="fade">淡入淡出 · fade</option>
            <option value="push">推入 · push</option>
            <option value="wipe">擦除 · wipe</option>
            <option value="cover">覆盖 · cover</option>
            <option value="dissolve">溶解 · dissolve</option>
            <option value="zoom">缩放 · zoom</option>
          </select>
          <small>Studio 放映实时播放；导出为原生 PPTX p:transition</small>
        </div>
      </div>

      <div className="design-block">
        <div className="inspect-section-title">当前页配色方案<span>{theme.name}</span></div>
        <div className="design-segment" role="radiogroup" aria-label="配色方案">
          {schemes.map((name) => (
            <button key={name} type="button" role="radio" aria-checked={name === scheme} className={name === scheme ? "active" : ""} onClick={() => onSchemeChange(name)}>
              {name}
            </button>
          ))}
        </div>
      </div>

      {DESIGN_COLOR_GROUPS.map((group) => (
        <div className="design-block" key={group.title}>
          <div className="inspect-section-title">{group.title}<span>{scheme}</span></div>
          <div className="design-color-list">
            {group.items.map((item) => {
              const value = readThemeColor(theme, scheme, item.path);
              return (
                <label className="design-color-row" key={item.path}>
                  <span className="design-color-sample" style={{ background: value }}>
                    <input type="color" value={value} onChange={(event) => onColorChange(item.path, event.target.value)} aria-label={`${item.label}颜色`} />
                  </span>
                  <span className="design-color-label"><strong>{item.label}</strong><code>{item.path}</code></span>
                  <code className="design-color-hex">{value.toUpperCase()}</code>
                </label>
              );
            })}
          </div>
        </div>
      ))}

      <div className="design-block">
        <div className="inspect-section-title">文字角色<span>字号 / 行高 / 字体库</span></div>
        <div className="design-type-list">
          {roleSamples.map((role) => <TypeRoleRow key={`${role}-${theme.name}`} role={role} theme={theme} fonts={fonts} onTypeRoleChange={onTypeRoleChange} onLibraryFontChange={onLibraryFontChange} />)}
        </div>
        {fontError ? <p className="design-note font-error" role="alert"><Icon name="alert" size={13} />{fontError}</p> : null}
        <p className="design-note"><Icon name="info" size={13} />内置字体库与旧版一致共 {fonts.length} 款；未随包字体首次选择时下载到本机缓存，离线时需预置缓存。修改即时预检，对比度或排版错误会阻止写盘。</p>
      </div>
    </div>
  );
}
