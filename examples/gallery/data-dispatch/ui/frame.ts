import { line, defineSlide, type Slide, text, type AuthorChild, type TransitionSpec } from "@faslide/sdk";
import { sourceShort } from "../lib/data";
import theme from "../theme";

export function DispatchHeader({ index, label }: { index: string; label: string }): AuthorChild[] {
  return [
    text({ id: `dispatch-header-${index}`, frame: [48, 28, 980, 22], text: label, textStyle: theme.textStyles.label }),
    text({ id: `dispatch-header-page-${index}`, frame: [1120, 22, 112, 36], text: index, textStyle: { base: theme.textStyles.metric, fontSize: 28, color: theme.colors.muted }, textAlign: "right" }),
    line({ id: `dispatch-header-rule-${index}`, from: [48, 62], to: [1232, 62], style: { stroke: { color: theme.colors.ink, width: 1.5 } } }),
  ];
}

export function DispatchFooter({ index, source = sourceShort }: { index: string; source?: string }): AuthorChild[] {
  return [
    line({ id: `dispatch-footer-rule-${index}`, from: [48, 672], to: [1232, 672], style: { stroke: { color: theme.colors.ink, width: 1.5 } } }),
    text({ id: `dispatch-footer-source-${index}`, frame: [48, 684, 1000, 18], text: source, textStyle: theme.textStyles.code }),
    text({ id: `dispatch-footer-page-${index}`, frame: [1120, 682, 112, 20], text: `${index} / 12`, textStyle: theme.textStyles.code, textAlign: "right" }),
  ];
}

export function dispatchSlide({
  id,
  index,
  label,
  children,
  notes,
  source,
  transition = { effect: "fade" },
}: {
  id: string;
  index: string;
  label: string;
  children: AuthorChild;
  notes?: string;
  source?: string;
  transition?: TransitionSpec;
}): Slide {
  return defineSlide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      ...DispatchHeader({ index, label }),
      ...(Array.isArray(children) ? children : [children]),
      ...DispatchFooter({ index, source }),
    ],
  });
}
