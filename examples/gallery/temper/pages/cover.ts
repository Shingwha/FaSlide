import { ellipse, equation, rect, roundRect, defineSlide, type Slide, text } from "@faslide/sdk";
import { keyboardNodes } from "../lib/music";
import theme from "../theme";
import { pageSlide } from "../ui/frame";

export function coverSlide(): Slide {
  const disc = { cx: 1000, cy: 300 };
  const keyboard = keyboardNodes({
    id: "cover-keys",
    x: 55,
    y: 556,
    whiteWidth: 78,
    whiteHeight: 92,
    blackWidth: 48,
    blackHeight: 58,
    octaves: 2,
    highlight: [7, 9, 11],
  });
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.ground!,
    notes: "封面：TEMPER / 十二平均律。黑胶唱片与底部键盘上高亮的是 C 大三和弦（C E G）。",
    children: [
      text({ id: "cover-head-label", frame: [56, 30, 700, 20], text: "FASLIDE / MUSIC STUDIES / VOL. 01", textStyle: theme.textStyles.label }),
      text({ id: "cover-head-meta", frame: [924, 30, 300, 20], text: "12 PAGES · 1280 × 720", textStyle: theme.textStyles.labelMuted, textAlign: "right" }),
      rect({ id: "cover-head-rule", frame: [56, 54, 1168, 1.5], style: { fill: theme.colors.line!, stroke: "none" } }),
      text({ id: "cover-kicker", frame: [56, 92, 600, 20], text: "A STUDY IN TWELVE NOTES", textStyle: theme.textStyles.label }),
      text({ id: "cover-title", frame: [50, 114, 640, 170], text: "TEMPER", textStyle: theme.textStyles.hero }),
      text({ id: "cover-cjk", frame: [56, 286, 600, 60], text: "十二平均律", textStyle: { base: theme.textStyles.titleCjk, fontSize: 44 } }),
      text({
        id: "cover-lede",
        frame: [56, 356, 500, 92],
        text: "十二个音，一个八度，无穷无尽的歌。从毕达哥拉斯的五度到 A4 = 440 Hz——把乐理画成看得见的图形。",
        textStyle: theme.textStyles.body,
      }),
      text({ id: "cover-meta-1", frame: [56, 464, 520, 20], text: "12 SEMITONES · 100 CENTS EACH", textStyle: theme.textStyles.label }),
      text({ id: "cover-meta-2", frame: [56, 490, 520, 20], text: "A4 = 440 Hz · ISO 16 / 现代标准音高", textStyle: theme.textStyles.labelCjk }),
      // Vinyl record.
      ellipse({ id: "cover-disc", frame: [disc.cx - 214, disc.cy - 214, 428, 428], style: { fill: "#181A20", stroke: { color: theme.colors.line!, width: 2 } } }),
      ...[202, 188, 174, 160, 146, 132, 118].map((r, index) =>
        ellipse({ id: `cover-groove-${index}`, frame: [disc.cx - r, disc.cy - r, r * 2, r * 2], style: { fill: "none", stroke: { color: "#2B2E37", width: 1.2 } } }),
      ),
      ellipse({ id: "cover-label", frame: [disc.cx - 78, disc.cy - 78, 156, 156], style: { fill: theme.colors.butter!, stroke: { color: theme.colors.ink!, width: 2 } } }),
      ellipse({ id: "cover-label-ring", frame: [disc.cx - 62, disc.cy - 62, 124, 124], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1, opacity: 0.35 } } }),
      text({ id: "cover-label-title", frame: [disc.cx - 70, disc.cy - 46, 140, 44], text: "TEMPER", textStyle: { fontFamily: theme.fonts.display, fontSize: 30, color: theme.colors.ink!, fontWeight: "bold" }, textAlign: "center" }),
      text({ id: "cover-label-sub", frame: [disc.cx - 70, disc.cy - 8, 140, 16], text: "TWELVE-TONE", textStyle: { fontFamily: theme.fonts.label, fontSize: 10, color: theme.colors.ink!, fontWeight: "bold", letterSpacing: 2 }, textAlign: "center" }),
      text({ id: "cover-label-hz", frame: [disc.cx - 70, disc.cy + 12, 140, 16], text: "A4 · 440 Hz", textStyle: { fontFamily: theme.fonts.label, fontSize: 10, color: theme.colors.inkSoft!, letterSpacing: 1.4 }, textAlign: "center" }),
      ellipse({ id: "cover-hole", frame: [disc.cx - 8, disc.cy + 36, 16, 16], style: { fill: theme.colors.ground!, stroke: { color: theme.colors.ink!, width: 1.5 } } }),
      ...keyboard.nodes,
      rect({ id: "cover-foot-rule", frame: [56, 676, 1168, 1.5], style: { fill: theme.colors.line!, stroke: "none" } }),
      text({ id: "cover-foot-left", frame: [56, 686, 640, 18], text: "TEMPER — TWELVE NOTES, ONE OCTAVE", textStyle: theme.textStyles.labelMuted }),
      text({ id: "cover-foot-right", frame: [744, 686, 480, 18], text: "FASLIDE / VOL. 01", textStyle: theme.textStyles.labelMuted, textAlign: "right" }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 02 — Why twelve? The Pythagorean comma                              */
/* ------------------------------------------------------------------ */

export function whyTwelveSlide() {
  const barX = 76;
  const barW = 500;
  const octavesCents = 8400;
  const fifthsCents = 12 * 701.955;
  const zoomStart = 8324;
  const zoomScale = 4.4;
  const octaveMark = barX + (8400 - zoomStart) * zoomScale;
  const fifthEnd = barX + (fifthsCents - zoomStart) * zoomScale;
  return pageSlide({
    id: "why-twelve",
    label: "TEMPER / 01 · WHY TWELVE",
    page: "02 / 12",
    notes: "为什么是十二：纯五度 3:2 叠加 12 次得到 8423.46 音分，比 7 个八度（8400 音分）多出 23.46 音分的毕达哥拉斯音差。十二平均律把八度均分成 12 份，每份 100 音分。",
    children: [
      text({ id: "why-title", frame: [56, 76, 800, 50], text: "为什么是十二个音？", textStyle: theme.textStyles.titleCjk }),
      text({ id: "why-latin", frame: [56, 128, 800, 28], text: "The comma that never closes.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      text({ id: "why-scale-label-1", frame: [56, 188, 520, 18], text: "7 OCTAVES / 七个八度", textStyle: theme.textStyles.labelCjk }),
      rect({ id: "why-bar-octaves", frame: [56, 214, barW + 20, 30], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 } } }),
      ...[1, 2, 3, 4, 5, 6].map((index) =>
        rect({ id: `why-octave-tick-${index}`, frame: [56 + (index * barW) / 7, 214, 1.5, 30], style: { fill: theme.colors.line!, stroke: "none" } }),
      ),
      text({ id: "why-bar-octaves-total", frame: [56 + barW + 28, 220, 120, 20], text: "8,400¢", textStyle: { fontFamily: theme.fonts.label, fontSize: 13, color: theme.colors.paper!, fontWeight: "bold" } }),
      text({ id: "why-scale-label-2", frame: [56, 270, 520, 18], text: "12 FIFTHS / 十二个纯五度", textStyle: theme.textStyles.labelCjk }),
      rect({ id: "why-bar-fifths", frame: [56, 296, (fifthsCents / octavesCents) * barW + 20, 30], style: { fill: theme.colors.butter!, stroke: { color: theme.colors.ink!, width: 1.5 } } }),
      ...Array.from({ length: 11 }, (_, i) => i + 1).map((index) =>
        rect({ id: `why-fifth-tick-${index}`, frame: [56 + (index * 701.955 * barW) / octavesCents, 296, 1.5, 30], style: { fill: { color: "#14130F", opacity: 0.45 }, stroke: "none" } }),
      ),
      text({ id: "why-bar-fifths-total", frame: [56 + (fifthsCents / octavesCents) * barW + 28, 302, 140, 20], text: "8,423.46¢", textStyle: { fontFamily: theme.fonts.label, fontSize: 13, color: theme.colors.butter!, fontWeight: "bold" } }),

      roundRect({ id: "why-zoom-bg", frame: [56, 372, 600, 166], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 }, borderRadius: 14 } }),
      text({ id: "why-zoom-label", frame: [78, 386, 520, 18], text: "ZOOM / 放大最后 100 音分", textStyle: theme.textStyles.labelCjk }),
      rect({ id: "why-zoom-track", frame: [barX, 444, (fifthsCents - zoomStart) * zoomScale, 26], style: { fill: theme.colors.lineSoft!, stroke: { color: theme.colors.line!, width: 1 } } }),
      rect({ id: "why-zoom-gap", frame: [octaveMark, 444, fifthEnd - octaveMark, 26], style: { fill: theme.colors.coral!, stroke: "none" } }),
      rect({ id: "why-zoom-octave-mark", frame: [octaveMark - 1.5, 434, 3, 46], style: { fill: theme.colors.paper!, stroke: "none" } }),
      rect({ id: "why-zoom-fifth-mark", frame: [fifthEnd - 1.5, 434, 3, 46], style: { fill: theme.colors.butter!, stroke: "none" } }),
      text({ id: "why-zoom-gap-label", frame: [octaveMark - 30, 410, 120, 22], text: "23.46¢", textStyle: { fontFamily: theme.fonts.label, fontSize: 14, color: theme.colors.coral!, fontWeight: "bold" }, textAlign: "center" }),
      text({ id: "why-zoom-caption", frame: [78, 482, 566, 20], text: "白色刻度 = 7 个八度（8,400¢）；黄色刻度 = 12 个五度（8,423.46¢）", textStyle: { base: theme.textStyles.caption, fontSize: 12 } }),
      text({ id: "why-zoom-copy", frame: [78, 506, 560, 24], text: "多出来的 23.46 音分，就是毕达哥拉斯音差（Pythagorean comma）。", textStyle: { base: theme.textStyles.small, fontSize: 12.5 } }),

      roundRect({ id: "why-card-octave-bg", frame: [700, 160, 524, 92], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 }, borderRadius: 14 } }),
      text({ id: "why-card-octave-value", frame: [724, 178, 180, 56], text: "2 : 1", textStyle: theme.textStyles.numeral }),
      text({ id: "why-card-octave-label", frame: [900, 180, 300, 18], text: "THE OCTAVE / 八度", textStyle: theme.textStyles.labelCjk }),
      text({ id: "why-card-octave-copy", frame: [900, 204, 300, 36], text: "频率翻倍，听起来仍是同一个音。", textStyle: theme.textStyles.small }),

      roundRect({ id: "why-card-fifth-bg", frame: [700, 266, 524, 92], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 }, borderRadius: 14 } }),
      text({ id: "why-card-fifth-value", frame: [724, 284, 180, 56], text: "3 : 2", textStyle: theme.textStyles.numeral }),
      text({ id: "why-card-fifth-label", frame: [900, 286, 300, 18], text: "THE FIFTH / 纯五度", textStyle: theme.textStyles.labelCjk }),
      text({ id: "why-card-fifth-copy", frame: [900, 310, 300, 36], text: "最协和的非八度音程，毕达哥拉斯用它调音。", textStyle: theme.textStyles.small }),

      roundRect({ id: "why-card-comma-bg", frame: [700, 372, 524, 92], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.coral!, width: 1.5 }, borderRadius: 14 } }),
      text({ id: "why-card-comma-value", frame: [724, 392, 190, 58], text: "23.46¢", textStyle: { ...theme.textStyles.numeral, color: theme.colors.coral!, fontSize: 38 } }),
      text({ id: "why-card-comma-label", frame: [922, 392, 290, 18], text: "THE COMMA / 毕达哥拉斯音差", textStyle: { ...theme.textStyles.labelCjk, color: theme.colors.coral! } }),
      text({ id: "why-card-comma-copy", frame: [922, 416, 290, 44], text: "12 个五度比 7 个八度多出的零头，五度圈永远合不上。", textStyle: theme.textStyles.small }),

      roundRect({ id: "why-card-fix-bg", frame: [700, 478, 524, 132], style: { fill: theme.colors.paper!, stroke: "none", borderRadius: 14 } }),
      text({ id: "why-card-fix-label", frame: [724, 494, 300, 18], text: "THE FIX / 十二平均律", textStyle: theme.textStyles.inkLabel }),
      equation({ id: "why-card-fix-formula", frame: [724, 516, 300, 44], latex: "\\sqrt[12]{2} \\approx 1.059463", fontSize: 22, color: theme.colors.ink!, textAlign: "left" }),
      text({ id: "why-card-fix-copy", frame: [724, 562, 478, 40], text: "把八度均分成 12 份，每份 100 音分；五度变成 700 音分，只比纯五度少 1.96 音分——所有调终于共用一套音。", textStyle: { ...theme.textStyles.inkSmall, color: theme.colors.inkSoft! } }),
    ],
  });
}
