/**
 * Optional higher-level components built only on the public SDK.
 * They never read a deck theme implicitly: appearance/text styles are passed explicitly.
 */
import {
  paragraph,
  rect,
  roundRect,
  text,
  defineSurfaceStyle,
  stroke,
  type AuthorNode,
  type BoxInput,
  type ColorValue,
  type Paragraph,
  type PaintValue,
  type TextStyleLike,
  type SurfaceStyleLike,
} from "@faslide/sdk";

export interface MetricCardProps {
  id?: string;
  box?: BoxInput;
  label: string;
  value: string;
  detail?: string;
  appearance?: SurfaceStyleLike;
  fill?: PaintValue;
  radius?: number;
  labelStyle?: TextStyleLike;
  valueStyle?: TextStyleLike;
  detailStyle?: TextStyleLike;
  labelColor?: ColorValue;
  valueColor?: ColorValue;
  detailColor?: ColorValue;
}

/** A native rounded Shape carrying its label/value/detail as editable paragraphs. */
export function metricCard(props: MetricCardProps) {
  const paragraphs: Paragraph[] = [
    paragraph({ parts: [props.label], ...(props.labelStyle ? { style: props.labelStyle } : {}), ...(props.labelColor ? { color: props.labelColor } : {}) }),
    paragraph({ parts: [props.value], ...(props.valueStyle ? { style: props.valueStyle } : {}), ...(props.valueColor ? { color: props.valueColor } : {}) }),
  ];
  if (props.detail) paragraphs.push(paragraph({ parts: [props.detail], ...(props.detailStyle ? { style: props.detailStyle } : {}), ...(props.detailColor ? { color: props.detailColor } : {}) }));
  return roundRect({
    ...(props.id ? { id: props.id } : {}),
    ...(props.box ? { box: props.box } : {}),
    appearance: props.appearance ?? defineSurfaceStyle({ fill: props.fill ?? "#FFFFFF", stroke: stroke("#D7DDE8", 1) }),
    ...(props.radius !== undefined ? { radius: props.radius } : {}),
    text: paragraphs,
    verticalAlign: "middle",
    inset: { top: 20, right: 20, bottom: 18, left: 20 },
  });
}

export interface FooterProps {
  box?: BoxInput;
  text: string;
  page?: number;
  total?: number;
  style?: TextStyleLike;
  color?: ColorValue;
  ruleColor?: ColorValue;
}

/** Minimal footer made from native text/rule shapes. Spread into a slide's children. */
export function footer(props: FooterProps): AuthorNode[] {
  const frame = props.box
    ? (Array.isArray(props.box) ? { x: props.box[0], y: props.box[1], width: props.box[2], height: props.box[3] } : props.box)
    : { x: 72, y: 648, width: 1136, height: 32 };
  const color = props.color ?? "#52606D";
  const nodes: AuthorNode[] = [
    rect({ box: [frame.x, frame.y, frame.width, 1], fill: props.ruleColor ?? "#D7DDE8", opacity: 0.35, id: "footer-rule" }),
    text({
      id: "footer-text",
      text: props.text,
      box: [frame.x, frame.y + 12, frame.width - 100, 24],
      ...(props.style ? { style: props.style } : {}),
      color,
      verticalAlign: "middle",
    }),
  ];
  if (props.page !== undefined) {
    const label = props.total ? `${String(props.page).padStart(2, "0")} / ${String(props.total).padStart(2, "0")}` : String(props.page).padStart(2, "0");
    nodes.push(text({
      id: "footer-page",
      text: label,
      box: [frame.x + frame.width - 120, frame.y + 12, 120, 24],
      ...(props.style ? { style: props.style } : {}),
      color,
      align: "end",
      verticalAlign: "middle",
    }));
  }
  return nodes;
}
