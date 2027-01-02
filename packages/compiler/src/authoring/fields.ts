/**
 * Authoring field feedback: option ownership hints for misplaced keys.
 * Keep this table small and human-authored; allowed-key lists themselves live next to their validators.
 */
const KEY_HINTS: Record<string, string> = {
  spaceAfter: "Paragraph spacing is a paragraph option: pass it to paragraph({ spaceAfter: ... }).",
  spaceBefore: "Paragraph spacing is a paragraph option: pass it to paragraph({ spaceBefore: ... }).",
  list: "Lists are paragraph content: pass list to paragraph({ list: ... }).",
  align: "Use textAlign for horizontal alignment on paragraphs, cells, table columns, text frames and Text nodes.",
  verticalAnchor: "verticalAnchor is a text-frame option: top-level on text(), inside textFrame on shapes, or on a table cell.",
  textAlign: "textAlign is a text layout option, not a text-style field.",
  padding: "padding belongs to the content owner: Text, TextFrame, Cell or Container (or TableStyle). Shape styles no longer take padding.",
  lineHeight: "lineHeight is a textStyle field and cannot be overridden on inline spans.",
  fontWeight: "fontWeight is a textStyle field.",
  fontSize: "fontSize is a textStyle field.",
  fontFamily: "fontFamily is a textStyle field; inside Theme use a font token name.",
  color: "color belongs to textStyle (or a fill/stroke descriptor), not to the owning style object.",
  base: "base references a named style of the same group inside a style patch.",
  textFrame: "Shapes use textFrame as a node field; standalone text() uses top-level text, textStyle, textAlign, verticalAnchor, padding and autoSize.",
  text: "text is the content field of Text or TextFrame; typography belongs in textStyle.",
  textStyle: "Use textStyle for typography; style is only for box or shape appearance.",
  stroke: "Use style.stroke for shape strokes.",
  fill: "Use style.fill for shape fills.",
  frame: "frame is a node positioning field.",
  size: "size is only valid for direct Container children.",
  opacity: "opacity is a node field, not a style field.",
  name: "name is a node label field.",
  id: "id is a node identity field.",
};

export function unknownOptionHint(key: string): string | undefined {
  return KEY_HINTS[key];
}
