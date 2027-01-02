import { paragraph, roundRect, type AuthorNode, type Size } from "@faslide/sdk";
import theme from "../theme";

export function KpiCard({ id, size, label, value }: { id: string; size: Size; label: string; value: string }): AuthorNode {
  return roundRect({
    id,
    size,
    style: theme.shapeStyles.card,
    textFrame: {
      text: [
        paragraph({ parts: [label], textStyle: theme.textStyles.small }),
        paragraph({ parts: [value], textStyle: theme.textStyles.metric }),
      ],
      verticalAnchor: "middle",
      padding: 20,
    },
  });
}
