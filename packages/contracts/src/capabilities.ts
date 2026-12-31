export type SupportLevel = "native" | "approximation" | "unsupported";

export interface Capability {
  id: string;
  level: SupportLevel;
  minimumPowerPoint?: string;
  fallback?: string;
  note?: string;
}

export interface CapabilityUsage {
  id: string;
  level: SupportLevel;
  pageId?: string;
  nodeId?: string;
  minimumPowerPoint?: string;
  fallback?: string;
  note?: string;
}

export interface CapabilityReport {
  items: CapabilityUsage[];
}

export type FontEmbeddingMode = "none" | "subset" | "full";

export interface FontEmbeddingFaceReport {
  faceId: string;
  family: string;
  used: boolean;
  embedded: boolean;
  bytes?: number;
  subset?: boolean;
  reason?: string;
}

export interface FontEmbeddingReport {
  mode: FontEmbeddingMode;
  faces: FontEmbeddingFaceReport[];
}

export const CAPABILITIES = {
  equation: { id: "equation", level: "native", note: "Native OMML with Cambria Math." },
  chart: { id: "chart.classic", level: "native" },
  equationCustomFont: { id: "equation.customFont", level: "unsupported", note: "PowerPoint normalizes native equations to Cambria Math." },
  scatter: { id: "chart.scatter", level: "native" },
  bubble: { id: "chart.bubble", level: "native" },
  waterfall: { id: "chart.waterfall", level: "approximation", note: "Exported as a stacked-column approximation." },
  treemap: { id: "chart.treemap", level: "native", minimumPowerPoint: "2016", fallback: "image" },
  sunburst: { id: "chart.sunburst", level: "native", minimumPowerPoint: "2016", fallback: "image" },
  svgImage: { id: "image.svg", level: "native", minimumPowerPoint: "2019", note: "SVG-only embedding; no raster fallback." },
  objectAnimation: { id: "animation.object", level: "native" },
  slideTransition: { id: "animation.transition", level: "native" },
  morphTransition: { id: "transition.morph", level: "native", minimumPowerPoint: "2019", fallback: "fade" },
  fontEmbedding: { id: "font.embedding", level: "native" },
} as const satisfies Record<string, Capability>;

export type CapabilityId = keyof typeof CAPABILITIES;
