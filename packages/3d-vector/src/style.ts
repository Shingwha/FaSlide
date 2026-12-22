import { Model3DError } from "@faslide/3d-core";
import type {
  Model3DAdvancedSettings,
  Model3DStyleInput,
  ResolvedModel3DRenderSettings,
  ResolvedModel3DStyle,
} from "@faslide/sdk";

export type Model3DStyleOptions = Model3DStyleInput & { advanced?: Model3DAdvancedSettings };

const DEFAULT_PALETTE = ["#2563EB", "#0D9488", "#7C3AED", "#D97706", "#E11D48"];

function defaults(): ResolvedModel3DRenderSettings {
  return {
    material: { shadeSteps: 8, backfaceCull: false, opacity: 1 },
    lighting: {
      key: { x: -0.45, y: 0.82, z: 0.55 },
      fill: { x: 0.7, y: 0.25, z: 0.4 },
      rim: { x: 0.1, y: 0.35, z: -0.9 },
      ambient: 0.28,
      keyIntensity: 0.62,
      fillIntensity: 0.18,
      rimIntensity: 0.12,
      specular: 0.08,
      shininess: 28,
    },
    edges: {
      color: "#0B0B0B",
      width: 0.8,
      opacity: 0.58,
      featureAngle: 0.35,
      hiddenLines: false,
      silhouette: true,
      depthWeight: 0.35,
    },
    shadow: {
      color: "#000000",
      opacity: 0,
      offsetX: 7,
      offsetY: 10,
      layers: 0,
      spread: 1.5,
      ground: { enabled: false, opacity: 0, layers: 0, scale: 1 },
    },
    atmosphere: { color: "#FFFFFF", density: 0 },
  };
}

function mergeAdvanced(base: ResolvedModel3DRenderSettings, patch: Model3DAdvancedSettings | undefined): void {
  if (!patch) return;
  const merge = <T extends object>(target: T, source: Partial<T> | undefined): void => {
    if (!source) return;
    for (const [key, value] of Object.entries(source)) {
      if (value === undefined) continue;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        merge((target as Record<string, unknown>)[key] as Record<string, unknown>, value as Record<string, unknown>);
      } else {
        (target as Record<string, unknown>)[key] = value;
      }
    }
  };
  merge(base as unknown as Record<string, unknown>, patch as Record<string, unknown>);
}

function validate(settings: ResolvedModel3DRenderSettings): void {
  const numbers = [
    settings.material.shadeSteps, settings.material.opacity,
    settings.lighting.ambient, settings.lighting.keyIntensity, settings.lighting.fillIntensity,
    settings.lighting.rimIntensity, settings.lighting.specular, settings.lighting.shininess,
    settings.edges.width, settings.edges.opacity, settings.edges.featureAngle, settings.edges.depthWeight,
    settings.shadow.opacity, settings.shadow.offsetX, settings.shadow.offsetY, settings.shadow.layers,
    settings.shadow.spread, settings.shadow.ground.opacity, settings.shadow.ground.layers, settings.shadow.ground.scale,
    settings.atmosphere.density,
  ];
  if (!numbers.every(Number.isFinite) || settings.material.shadeSteps < 1 || settings.material.opacity < 0 || settings.material.opacity > 1) {
    throw new Model3DError("MODEL_STYLE_INVALID", "3D style settings contain invalid numeric values.");
  }
  for (const color of [settings.edges.color, settings.shadow.color, settings.atmosphere.color]) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Model3DError("MODEL_STYLE_INVALID", `Invalid 3D style color: ${color}`);
  }
}

export function resolveModel3DStyle(input: Model3DStyleOptions = {}): ResolvedModel3DStyle {
  const settings = defaults();
  const color = input.color ?? "source";
  const surface = input.surface ?? "solid";
  const edges = input.edges ?? "none";
  const lighting = input.lighting ?? "studio";
  const shadow = input.shadow ?? "none";
  const atmosphere = input.atmosphere ?? "none";

  if (surface === "xray") {
    settings.material.opacity = 0.22;
    settings.material.backfaceCull = false;
  }
  if (edges === "none") {
    settings.edges.width = 0;
    settings.edges.opacity = 0;
  } else if (edges === "all") {
    settings.edges.hiddenLines = false;
    settings.edges.silhouette = false;
  }
  if (lighting === "flat") {
    Object.assign(settings.lighting, { ambient: 0.85, keyIntensity: 0, fillIntensity: 0, rimIntensity: 0, specular: 0 });
  } else if (lighting === "dramatic") {
    Object.assign(settings.lighting, { ambient: 0.2, keyIntensity: 0.72, fillIntensity: 0.12, rimIntensity: 0.28, specular: 0.18, shininess: 42 });
  }
  if (shadow === "soft") {
    Object.assign(settings.shadow, { opacity: 0.06, layers: 3, spread: 1.5 });
  } else if (shadow === "ground") {
    Object.assign(settings.shadow, { opacity: 0.08, layers: 4, spread: 1.8 });
    Object.assign(settings.shadow.ground, { enabled: true, opacity: 0.06, layers: 4, scale: 1.05 });
  }
  if (atmosphere === "mist") settings.atmosphere.density = 0.1;

  mergeAdvanced(settings, input.advanced);
  validate(settings);
  const palette = (input.palette ?? DEFAULT_PALETTE).map((value) => {
    if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
      throw new Model3DError("MODEL_STYLE_INVALID", "3D style palettes must contain #RRGGBB colors.");
    }
    return value.toLowerCase();
  });
  if (!palette.length) throw new Model3DError("MODEL_STYLE_INVALID", "3D style palette must not be empty.");
  return {
    ...settings,
    color: { mode: color, palette },
    surface: { mode: surface },
    edges: { ...settings.edges, mode: edges },
    lighting: { ...settings.lighting, preset: lighting },
    shadow: { ...settings.shadow, preset: shadow },
    atmosphere: { ...settings.atmosphere, preset: atmosphere },
  };
}
