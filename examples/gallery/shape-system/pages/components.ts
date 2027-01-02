import { path, text, type AuthorChild } from "@faslide/sdk";
import { box, dot, starCommands } from "../lib/draw";
import { renderIcon } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

export function componentsSlide() {
  const cards = [
    { id: "buttons", label: "BUTTONS", title: "Buttons", x: 64, y: 218 },
    { id: "toggles", label: "TOGGLES", title: "Toggles & checks", x: 388, y: 218 },
    { id: "inputs", label: "INPUTS", title: "Fields", x: 712, y: 218 },
    { id: "badges", label: "BADGES", title: "Badges & people", x: 64, y: 604 },
    { id: "progress", label: "PROGRESS", title: "Bars & sliders", x: 388, y: 604 },
    { id: "cards", label: "CARDS", title: "Cards & ratings", x: 712, y: 604 },
  ];

  const nodes: AuthorChild[] = cards.flatMap((card) => [
    box(`comp-card-${card.id}`, card.x, card.y, 304, 366, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 32 }),
    text({ id: `comp-label-${card.id}`, frame: [card.x + 24, card.y + 24, 240, 18], text: card.label, textStyle: { base: theme.textStyles.labelStrong, fontSize: 11, letterSpacing: 1.6 } }),
    text({ id: `comp-title-${card.id}`, frame: [card.x + 24, card.y + 44, 256, 26], text: card.title, textStyle: { fontFamily: theme.fonts.body, fontSize: 16, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),
  ]);

  // 1. buttons
  const bx = 64;
  const by = 218;
  nodes.push(
    box("btn-primary", bx + 52, by + 90, 200, 48, { fill: theme.colors.blue!, radius: 24 }),
    text({ id: "btn-primary-text", frame: [bx + 52, by + 104, 200, 22], text: "Get started", textStyle: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 1.3, color: "#FFFFFF", fontWeight: "bold" }, textAlign: "center" }),
    box("btn-secondary", bx + 52, by + 150, 200, 48, { fill: theme.colors.surface!, stroke: theme.colors.ink!, width: 2, radius: 24 }),
    text({ id: "btn-secondary-text", frame: [bx + 52, by + 164, 200, 22], text: "Learn more", textStyle: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 1.3, color: theme.colors.ink!, fontWeight: "bold" }, textAlign: "center" }),
    box("btn-dark", bx + 52, by + 210, 200, 48, { fill: theme.colors.ink!, radius: 24 }),
    text({ id: "btn-dark-text", frame: [bx + 52, by + 224, 200, 22], text: "Download", textStyle: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 1.3, color: "#FFFFFF", fontWeight: "bold" }, textAlign: "center" }),
    box("btn-icon", bx + 52, by + 278, 44, 44, { fill: theme.colors.blueSoft!, radius: 22 }),
    ...renderIcon("plus", { id: "btn-icon-plus", x: bx + 62, y: by + 288, size: 24, line: theme.colors.blue!, fill: theme.colors.blueSoft!, accent: theme.colors.blue!, accent2: theme.colors.blue! }),
    text({ id: "btn-link", frame: [bx + 110, by + 290, 120, 22], text: "View all", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.3, color: theme.colors.blue!, fontWeight: "bold" } }),
  );

  // 2. toggles & checks
  const tx = 388;
  const ty = 218;
  nodes.push(
    box("toggle-on", tx + 24, ty + 96, 58, 32, { fill: theme.colors.blue!, radius: 16 }),
    dot("toggle-on-knob", tx + 66, ty + 112, 12, 12, theme.colors.surface!),
    text({ id: "toggle-on-label", frame: [tx + 96, ty + 102, 180, 22], text: "Notifications", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink! } }),
    box("toggle-off", tx + 24, ty + 146, 58, 32, { fill: "#DCE3EC", radius: 16 }),
    dot("toggle-off-knob", tx + 40, ty + 162, 12, 12, theme.colors.surface!),
    text({ id: "toggle-off-label", frame: [tx + 96, ty + 152, 180, 22], text: "Auto-play", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.muted! } }),
    box("check-on", tx + 28, ty + 198, 26, 26, { fill: theme.colors.blue!, radius: 8 }),
    path({ id: "check-on-tick", frame: [tx + 34, ty + 205, 14, 12], viewBox: { width: 14, height: 12 }, commands: [{ type: "M", x: 1.5, y: 6 }, { type: "L", x: 5.5, y: 10 }, { type: "L", x: 12.5, y: 2 }], style: { fill: "none", stroke: { color: "#FFFFFF", width: 2.5, linecap: "round", linejoin: "round" } } }),
    text({ id: "check-on-label", frame: [tx + 70, ty + 200, 180, 22], text: "Remember me", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink! } }),
    box("check-off", tx + 28, ty + 238, 26, 26, { fill: theme.colors.surface!, stroke: "#CBD6E6", width: 2, radius: 8 }),
    text({ id: "check-off-label", frame: [tx + 70, ty + 240, 180, 22], text: "Weekly digest", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.muted! } }),
    dot("radio-on-ring", tx + 41, ty + 302, 13, 13, theme.colors.surface!, { stroke: theme.colors.blue!, width: 3 }),
    dot("radio-on-dot", tx + 41, ty + 302, 6, 6, theme.colors.blue!),
    text({ id: "radio-on-label", frame: [tx + 70, ty + 292, 180, 22], text: "Monthly plan", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink! } }),
    dot("radio-off-ring", tx + 41, ty + 336, 13, 13, theme.colors.surface!, { stroke: "#CBD6E6", width: 3 }),
    text({ id: "radio-off-label", frame: [tx + 70, ty + 326, 180, 22], text: "Yearly plan", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.muted! } }),
  );

  // 3. inputs
  const ix = 712;
  const iy = 218;
  nodes.push(
    box("input-search", ix + 24, iy + 92, 256, 46, { fill: theme.colors.tint!, stroke: theme.colors.line!, width: 1.5, radius: 23 }),
    ...renderIcon("search", { id: "input-search-icon", x: ix + 38, y: iy + 105, size: 20, line: theme.colors.muted!, fill: theme.colors.tint!, accent: theme.colors.muted!, accent2: theme.colors.muted! }),
    text({ id: "input-search-text", frame: [ix + 66, iy + 105, 180, 22], text: "Search icons...", textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.muted! } }),
    box("input-email", ix + 24, iy + 154, 256, 54, { fill: theme.colors.surface!, stroke: theme.colors.blue!, width: 2, radius: 16 }),
    text({ id: "input-email-label", frame: [ix + 40, iy + 162, 160, 14], text: "EMAIL", textStyle: { base: theme.textStyles.label, fontSize: 9, color: theme.colors.blue!, letterSpacing: 1.4 } }),
    text({ id: "input-email-text", frame: [ix + 40, iy + 178, 190, 22], text: "hello@faslide.dev", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink! } }),
    ...renderIcon("check", { id: "input-email-check", x: ix + 242, y: iy + 170, size: 22, line: theme.colors.mint!, fill: theme.colors.surface!, accent: theme.colors.mint!, accent2: theme.colors.surface! }),
    box("input-password", ix + 24, iy + 224, 256, 50, { fill: theme.colors.surface!, stroke: "#D6DEE9", width: 2, radius: 16 }),
    text({ id: "input-password-label", frame: [ix + 40, iy + 232, 160, 14], text: "PASSWORD", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }),
    ...Array.from({ length: 7 }, (_, index) => dot(`input-password-dot-${index}`, ix + 44 + index * 12, iy + 258, 3, 3, theme.colors.ink!)),
    box("input-select", ix + 24, iy + 290, 256, 46, { fill: theme.colors.surface!, stroke: "#D6DEE9", width: 2, radius: 16 }),
    text({ id: "input-select-text", frame: [ix + 40, iy + 303, 200, 22], text: "48 × 48 grid", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink! } }),
    path({ id: "input-select-chevron", frame: [ix + 246, iy + 310, 16, 10], viewBox: { width: 16, height: 10 }, commands: [{ type: "M", x: 2, y: 2 }, { type: "L", x: 8, y: 8 }, { type: "L", x: 14, y: 2 }], style: { fill: "none", stroke: { color: theme.colors.muted!, width: 2.2, linecap: "round", linejoin: "round" } } }),
  );

  // 4. badges & people
  const gx = 64;
  const gy = 604;
  nodes.push(
    box("badge-new", gx + 24, gy + 92, 58, 28, { fill: theme.colors.blueSoft!, radius: 14 }),
    text({ id: "badge-new-text", frame: [gx + 24, gy + 99, 58, 16], text: "New", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.2, color: theme.colors.blue!, fontWeight: "bold" }, textAlign: "center" }),
    box("badge-live", gx + 90, gy + 92, 62, 28, { fill: theme.colors.mintSoft!, radius: 14 }),
    dot("badge-live-dot", gx + 104, gy + 106, 3.5, 3.5, theme.colors.mint!),
    text({ id: "badge-live-text", frame: [gx + 112, gy + 99, 40, 16], text: "Live", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.2, color: "#0E9C7A", fontWeight: "bold" } }),
    box("badge-beta", gx + 160, gy + 92, 60, 28, { fill: theme.colors.amberSoft!, radius: 14 }),
    text({ id: "badge-beta-text", frame: [gx + 160, gy + 99, 60, 16], text: "Beta", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.2, color: "#B77A00", fontWeight: "bold" }, textAlign: "center" }),
    box("badge-error", gx + 24, gy + 130, 62, 28, { fill: theme.colors.coralSoft!, radius: 14 }),
    text({ id: "badge-error-text", frame: [gx + 24, gy + 137, 62, 16], text: "Error", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.2, color: theme.colors.coral!, fontWeight: "bold" }, textAlign: "center" }),
    box("badge-version", gx + 94, gy + 130, 62, 28, { fill: theme.colors.tint!, radius: 14 }),
    text({ id: "badge-version-text", frame: [gx + 94, gy + 137, 62, 16], text: "v2.4", textStyle: { fontFamily: theme.fonts.display, fontSize: 11, lineHeight: 1.2, color: theme.colors.ink! }, textAlign: "center" }),
    ...(["blue", "coral", "amber", "mint"] as const).map((tone, index) => dot(`avatar-${index}`, gx + 48 + index * 32, gy + 204, 22, 22, theme.colors[tone]!, { stroke: theme.colors.surface!, width: 4 })),
    ...(["A", "M", "K", "S"] as const).map((letter, index) => text({ id: `avatar-letter-${index}`, frame: [gx + 34 + index * 32, gy + 194, 28, 20], text: letter, textStyle: { fontFamily: theme.fonts.display, fontSize: 14, lineHeight: 1.3, color: "#FFFFFF" }, textAlign: "center" })),
    dot("avatar-more", gx + 176, gy + 204, 22, 22, theme.colors.ink!, { stroke: theme.colors.surface!, width: 4 }),
    text({ id: "avatar-more-text", frame: [gx + 162, gy + 194, 28, 20], text: "+3", textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.3, color: "#FFFFFF" }, textAlign: "center" }),
    text({ id: "avatar-caption", frame: [gx + 24, gy + 236, 240, 18], text: "12 teammates · 3 online", textStyle: theme.textStyles.tiny }),
    box("toast-card", gx + 24, gy + 266, 256, 72, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 20 }),
    box("toast-chip", gx + 40, gy + 282, 40, 40, { fill: theme.colors.blueSoft!, radius: 13 }),
    ...renderIcon("bell", { id: "toast-icon", x: gx + 48, y: gy + 290, size: 24, line: theme.colors.blue!, fill: theme.colors.blueSoft!, accent: theme.colors.coral!, accent2: theme.colors.coral! }),
    text({ id: "toast-title", frame: [gx + 92, gy + 280, 170, 20], text: "New comment", textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),
    text({ id: "toast-sub", frame: [gx + 92, gy + 302, 180, 18], text: "Mia replied to your shot", textStyle: { base: theme.textStyles.tiny, fontSize: 11 } }),
  );

  // 5. progress & sliders
  const px = 388;
  const py = 604;
  const progress: readonly { label: string; pct: string; width: number; color: "blue" | "mint" | "coral" }[] = [
    { label: "Storage", pct: "72%", width: 184, color: "blue" },
    { label: "Upload", pct: "48%", width: 123, color: "mint" },
    { label: "Sync", pct: "24%", width: 61, color: "coral" },
  ];
  nodes.push(...progress.flatMap((entry, index) => {
    const y = py + 92 + index * 52;
    return [
      text({ id: `progress-label-${index}`, frame: [px + 24, y, 180, 20], text: entry.label, textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.ink! } }),
      text({ id: `progress-pct-${index}`, frame: [px + 220, y, 60, 20], text: entry.pct, textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.4, color: theme.colors.muted! }, textAlign: "right" }),
      box(`progress-track-${index}`, px + 24, y + 24, 256, 10, { fill: "#E8EEF6", radius: 5 }),
      box(`progress-fill-${index}`, px + 24, y + 24, entry.width, 10, { fill: theme.colors[entry.color]!, radius: 5 }),
    ];
  }));
  nodes.push(
    text({ id: "slider-label", frame: [px + 24, py + 244, 160, 20], text: "Volume", textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.ink! } }),
    text({ id: "slider-value", frame: [px + 220, py + 244, 60, 20], text: "60", textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.4, color: theme.colors.muted! }, textAlign: "right" }),
    box("slider-track", px + 24, py + 272, 256, 8, { fill: "#E8EEF6", radius: 4 }),
    box("slider-fill", px + 24, py + 272, 154, 8, { fill: theme.colors.ink!, radius: 4 }),
    dot("slider-knob", px + 178, py + 276, 12, 12, theme.colors.surface!, { stroke: theme.colors.blue!, width: 4 }),
    box("segmented", px + 24, py + 304, 256, 44, { fill: theme.colors.tint!, radius: 14 }),
    box("segmented-active", px + 28, py + 308, 80, 36, { fill: theme.colors.ink!, radius: 11 }),
    text({ id: "segmented-a", frame: [px + 28, py + 318, 80, 20], text: "Day", textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: "#FFFFFF", fontWeight: "bold" }, textAlign: "center" }),
    text({ id: "segmented-b", frame: [px + 112, py + 318, 80, 20], text: "Week", textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.muted! }, textAlign: "center" }),
    text({ id: "segmented-c", frame: [px + 196, py + 318, 80, 20], text: "Month", textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.muted! }, textAlign: "center" }),
  );

  // 6. cards & ratings
  const cx = 712;
  const cy = 604;
  nodes.push(
    box("mini-profile", cx + 24, cy + 90, 256, 96, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 22 }),
    dot("mini-profile-avatar", cx + 64, cy + 138, 24, 24, theme.colors.lilac!),
    text({ id: "mini-profile-letter", frame: [cx + 46, cy + 128, 36, 22], text: "M", textStyle: { fontFamily: theme.fonts.display, fontSize: 16, lineHeight: 1.3, color: "#FFFFFF" }, textAlign: "center" }),
    text({ id: "mini-profile-name", frame: [cx + 100, cy + 116, 140, 22], text: "Mia Chen", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),
    text({ id: "mini-profile-sub", frame: [cx + 100, cy + 138, 150, 18], text: "Product designer", textStyle: { base: theme.textStyles.tiny, fontSize: 11 } }),
    box("mini-profile-follow", cx + 208, cy + 122, 56, 28, { fill: theme.colors.blue!, radius: 14 }),
    text({ id: "mini-profile-follow-text", frame: [cx + 208, cy + 129, 56, 16], text: "Follow", textStyle: { fontFamily: theme.fonts.body, fontSize: 10, lineHeight: 1.2, color: "#FFFFFF", fontWeight: "bold" }, textAlign: "center" }),
    box("mini-metric", cx + 24, cy + 202, 122, 98, { fill: theme.colors.ink!, radius: 22 }),
    text({ id: "mini-metric-label", frame: [cx + 42, cy + 218, 100, 14], text: "CONVERSION", textStyle: { base: theme.textStyles.label, fontSize: 9, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),
    text({ id: "mini-metric-value", frame: [cx + 40, cy + 238, 100, 38], text: "98%", textStyle: { fontFamily: theme.fonts.display, fontSize: 30, lineHeight: 1.2, color: "#FFFFFF" } }),
    box("mini-metric-bar", cx + 42, cy + 280, 54, 6, { fill: theme.colors.mint!, radius: 3 }),
    box("mini-rating", cx + 158, cy + 202, 122, 98, { fill: theme.colors.tint!, radius: 22 }),
    text({ id: "mini-rating-label", frame: [cx + 176, cy + 218, 100, 14], text: "RATING", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }),
    ...[0, 1, 2, 3, 4].map((index) => path({
      id: `mini-rating-star-${index}`,
      frame: [cx + 174 + index * 19, cy + 244, 16, 16],
      viewBox: { width: 48, height: 48 },
      commands: starCommands(24, 26, 22, 10, 5),
      style: { fill: index < 4 ? theme.colors.amber! : "#D5DEEA", stroke: "none" },
    })),
    text({ id: "mini-rating-value", frame: [cx + 176, cy + 268, 100, 20], text: "4.8 / 5", textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.4, color: theme.colors.ink! } }),
    box("chip-a", cx + 24, cy + 316, 82, 32, { fill: theme.colors.blueSoft!, radius: 16 }),
    text({ id: "chip-a-text", frame: [cx + 24, cy + 324, 82, 18], text: "Minimal", textStyle: { fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 1.3, color: theme.colors.blue!, fontWeight: "bold" }, textAlign: "center" }),
    box("chip-b", cx + 114, cy + 316, 86, 32, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 16 }),
    text({ id: "chip-b-text", frame: [cx + 114, cy + 324, 86, 18], text: "Rounded", textStyle: { fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 1.3, color: theme.colors.ink! }, textAlign: "center" }),
    box("chip-c", cx + 208, cy + 316, 60, 32, { fill: theme.colors.amberSoft!, radius: 16 }),
    text({ id: "chip-c-text", frame: [cx + 208, cy + 324, 60, 18], text: "Bold", textStyle: { fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 1.3, color: "#B77A00", fontWeight: "bold" }, textAlign: "center" }),
  );

  return shotSlide({
    id: "components",
    index: "09",
    kicker: "08 / UI KIT",
    title: "Buttons, toggles & friends",
    subtitle: "一套干净的界面组件：同一套圆角、描边与间距。",
    notes: "UI kit sheet: buttons, toggles, checkboxes, radios, inputs, badges, avatars, toast, progress bars, slider, segmented control, profile card, metric tile, rating and chips.",
    children: nodes,
  });
}
