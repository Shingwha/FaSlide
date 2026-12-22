import {
  ellipse,
  line,
  model3D,
  Presentation,
  Section,
  Slide,
  text,
  type BoxInput,
  type ColorValue,
  type Model3DInput,
} from "@faslide/sdk";
import theme from "./theme";
import { callout, footer, header, panel } from "./ui/frame";

type ModelOptions = Omit<Model3DInput, "id" | "src" | "box">;

function model(id: string, src: string, box: BoxInput, options: ModelOptions = {}) {
  return model3D({ id, src, box, ...options });
}

function leader(id: string, from: { x: number; y: number }, to: { x: number; y: number }, color: ColorValue = theme.colors.muted!) {
  return line({ id, from: [from.x, from.y], to: [to.x, to.y], style: { stroke: { color, width: 0.9, opacity: 0.7 } } });
}

function anchor(id: string, point: { x: number; y: number }, color: ColorValue) {
  return ellipse({ id, box: [point.x - 3, point.y - 3, 6, 6], style: { fill: color, stroke: "none" } });
}

function elbowLeader(id: string, from: { x: number; y: number }, elbow: { x: number; y: number }, to: { x: number; y: number }, color: ColorValue) {
  return [
    line({ id: `${id}-a`, from: [from.x, from.y], to: [elbow.x, elbow.y], style: { stroke: { color, width: 0.9, opacity: 0.7 } } }),
    line({ id: `${id}-b`, from: [elbow.x, elbow.y], to: [to.x, to.y], style: { stroke: { color, width: 0.9, opacity: 0.7 } } }),
  ];
}

export function coverSlide(): Slide {
  return Slide({
    id: "cover",
    transition: "fade",
    background: theme.colors.background,
    children: [
      header("cover", "3D MODELING / NATIVE SHAPES", "Objects with character.", "A visual study of industrial design, mechanical detail, material, light, and depth."),
      panel("cover-wrench", 56, 206, 760, 414, "ADJUSTABLE WRENCH / TOOL"),
      model("cover-wrench-model", "./assets/adjustable_wrench.glb", [76, 246, 720, 350], {
        style: { base: theme.modelStyles.hero, color: "source" },
        view: { angle: { yaw: -0.42, pitch: 0.38 }, projection: "perspective" },
        alt: "Detailed adjustable wrench with steel jaws, adjuster, and wooden handle",
        animation: { effect: "fadeIn", duration: 700 },
      }),
      panel("cover-medical", 840, 206, 384, 196, "MEDICAL BOX / STORAGE"),
      model("cover-medical-model", "./assets/medical_box.glb", [856, 242, 352, 140], {
        style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "soft" },
        view: { angle: { yaw: -0.5, pitch: 0.35 }, projection: "perspective" },
      }),
      panel("cover-lamp", 840, 426, 384, 194, "VINTAGE LAMP / LIGHT"),
      model("cover-lamp-model", "./assets/vintage_oil_lamp.glb", [856, 462, 352, 138], {
        style: { base: theme.modelStyles.plain, color: "source", edges: "none", shadow: "soft" },
        view: { angle: { yaw: -0.45, pitch: 0.25 }, projection: "perspective" },
      }),
      footer("cover", "01 / 12", "Real-world objects, rebuilt as crisp editable shapes."),
    ],
  });
}

export function detailSlide(): Slide {
  return Slide({
    id: "detail",
    background: theme.colors.background,
    children: [
      header("detail", "01 / DETAIL", "Detail rewards attention", "Steel jaws, a knurled adjuster, and a worn wooden handle reveal the craft behind a simple tool."),
      panel("detail-solid", 56, 214, 760, 380, "ADJUSTABLE WRENCH / SOLID"),
      panel("detail-xray", 840, 214, 384, 380, "X-RAY / MESH"),
      model("detail-solid-model", "./assets/adjustable_wrench.glb", [76, 250, 720, 308], {
        style: { base: theme.modelStyles.hero, color: "source" },
        view: { angle: { yaw: -0.42, pitch: 0.38 }, projection: "perspective" },
      }),
      model("detail-xray-model", "./assets/adjustable_wrench.glb", [856, 250, 352, 308], {
        style: theme.modelStyles.xray,
        view: { angle: { yaw: 0.65, pitch: 0.22 } },
      }),
      footer("detail", "02 / 12", "Small changes in angle and surface treatment reveal new information."),
    ],
  });
}

export function primitiveGallerySlide(): Slide {
  const items = [
    { id: "cube", label: "CUBE" },
    { id: "sphere", label: "SPHERE" },
    { id: "cylinder", label: "CYLINDER" },
    { id: "cone", label: "CONE" },
    { id: "torus", label: "TORUS" },
    { id: "wedge", label: "WEDGE" },
    { id: "pyramid", label: "PYRAMID" },
  ];
  return Slide({
    id: "primitive-gallery",
    background: theme.colors.background,
    children: [
      header("primitive-gallery", "02 / PRIMITIVES", "The beauty of basic form", "Seven simple volumes, each with its own rhythm, silhouette, and shading."),
      ...items.flatMap((item, index) => {
        const x = 56 + index * 164;
        return [
          panel(`primitive-${index}`, x, 214, 156, 380, item.label),
          model(`primitive-model-${index}`, "./assets/primitives.glb", [x + 10, 250, 136, 292], {
            style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "soft" },
            view: { parts: [item.id], angle: item.id === "torus" ? { yaw: -0.55, pitch: 0.85 } : "iso" },
          }),
        ];
      }),
      footer("primitive-gallery", "03 / 12", "Simple geometry is the foundation of every detailed assembly."),
    ],
  });
}

export function structureSlide(): Slide {
  const labels = [
    { title: "LID", x: 56, y: 250, point: { x: 610, y: 300 }, elbow: { x: 270, y: 262 }, end: { x: 250, y: 262 }, color: theme.colors.accent! },
    { title: "BRASS LATCH", x: 56, y: 370, point: { x: 700, y: 400 }, elbow: { x: 270, y: 382 }, end: { x: 250, y: 382 }, color: theme.colors.amber! },
    { title: "WOOD HANDLE", x: 1000, y: 320, point: { x: 820, y: 370 }, elbow: { x: 950, y: 332 }, end: { x: 990, y: 332 }, color: theme.colors.coral! },
    { title: "OLIVE BODY", x: 1000, y: 500, point: { x: 790, y: 500 }, elbow: { x: 950, y: 512 }, end: { x: 990, y: 512 }, color: theme.colors.muted! },
  ];
  return Slide({
    id: "structure",
    background: theme.colors.background,
    children: [
      header("structure", "03 / STRUCTURE", "A closer look at a medical box", "A lid, latch, handle, and painted metal body form a compact layered object."),
      panel("structure-stage", 300, 206, 624, 414, "MEDICAL BOX / ASSEMBLED"),
      model("structure-medical", "./assets/medical_box.glb", [320, 246, 584, 350], {
        style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "soft" },
        view: { angle: { yaw: -0.5, pitch: 0.35 }, projection: "perspective" },
        alt: "Medical box with lid, brass latch, wooden handle, and olive metal body",
      }),
      ...labels.flatMap((item, index) => [
        anchor(`structure-anchor-${index}`, item.point, item.color),
        ...elbowLeader(`structure-leader-${index}`, item.point, item.elbow, item.end, item.color),
        callout(`structure-callout-${index}`, item.x, item.y, item.title, item.color),
      ]),
      footer("structure", "04 / 12", "Material contrast makes each component easy to read."),
    ],
  });
}

export function toolDetailSlide(): Slide {
  const labels = [
    { title: "STEEL JAWS", x: 56, y: 270, point: { x: 640, y: 350 }, color: theme.colors.muted! },
    { title: "KNURLED ADJUSTER", x: 56, y: 430, point: { x: 700, y: 420 }, color: theme.colors.amber! },
    { title: "WOODEN HANDLE", x: 1000, y: 340, point: { x: 780, y: 400 }, color: theme.colors.coral! },
    { title: "FORGED BODY", x: 1000, y: 500, point: { x: 820, y: 480 }, color: theme.colors.primary! },
  ];
  return Slide({
    id: "tool-detail",
    background: theme.colors.background,
    children: [
      header("tool-detail", "04 / TOOL DETAIL", "Engineered to be explored", "A familiar object becomes a study in shape, texture, and mechanical logic."),
      panel("tool-stage", 300, 206, 624, 414, "ADJUSTABLE WRENCH / DETAIL"),
      model("tool-detail-model", "./assets/adjustable_wrench.glb", [320, 246, 584, 350], {
        style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "ground" },
        view: { angle: { yaw: -0.42, pitch: 0.38 }, projection: "perspective" },
      }),
      ...labels.flatMap((item, index) => [
        leader(`tool-leader-${index}`, item.point, { x: item.x < 500 ? item.x + 180 : item.x - 12, y: item.y + 12 }, item.color),
        callout(`tool-callout-${index}`, item.x, item.y, item.title, item.color),
      ]),
      footer("tool-detail", "05 / 12", "Repetition, contrast, and small accents make mechanical detail feel intentional."),
    ],
  });
}

export function materialsSlide(): Slide {
  const items: { title: string; style: Model3DInput["style"]; note: string }[] = [
    { title: "SOURCE", style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "none" }, note: "Steel + wood" },
    { title: "THEME", style: { base: theme.modelStyles.blueprint, shadow: "none" }, note: "Palette study" },
    { title: "MONO", style: { base: theme.modelStyles.technical, color: "mono", shadow: "none" }, note: "Pure form" },
    { title: "CLAY", style: { base: theme.modelStyles.clay, shadow: "none" }, note: "Soft volume" },
    { title: "X-RAY", style: theme.modelStyles.xray, note: "Technical transparency" },
  ];
  return Slide({
    id: "materials",
    background: theme.colors.background,
    children: [
      header("materials", "05 / MATERIAL STUDIES", "One tool, many surfaces", "Color and finish transform the same object without changing its silhouette."),
      ...items.flatMap((item, index) => {
        const x = 56 + index * 236;
        return [
          panel(`material-${index}`, x, 214, 220, 380, item.title),
          model(`material-model-${index}`, "./assets/medical_box.glb", [x + 12, 250, 196, 282], { style: item.style, view: { angle: { yaw: -0.5, pitch: 0.35 } } }),
          text({ id: `material-note-${index}`, box: [x + 14, 548, 192, 36], text: item.note, style: { base: theme.textStyles.small, color: theme.colors.muted }, textAlign: "center" }),
        ];
      }),
      footer("materials", "06 / 12", "Surface treatment changes the mood while preserving the underlying structure."),
    ],
  });
}

export function edgesSlide(): Slide {
  const items: { title: string; style: Model3DInput["style"]; note: string }[] = [
    { title: "NONE", style: { base: theme.modelStyles.technical, edges: "none", shadow: "none" }, note: "Silhouette only" },
    { title: "FEATURE", style: { base: theme.modelStyles.technical, shadow: "none" }, note: "Structural lines" },
    { title: "ALL", style: { base: theme.modelStyles.technical, edges: "all", shadow: "none" }, note: "Full mesh" },
    { title: "HIDDEN-LINE", style: { base: theme.modelStyles.technical, shadow: "none" }, note: "Depth-aware lines" },
  ];
  return Slide({
    id: "edges",
    background: theme.colors.background,
    children: [
      header("edges", "06 / EDGE LANGUAGE", "Lines describe the object", "From clean silhouettes to full topology, edge treatment controls visual density."),
      ...items.flatMap((item, index) => {
        const x = 56 + index * 296;
        return [
          panel(`edge-${index}`, x, 214, 280, 380, item.title),
          model(`edge-model-${index}`, "./assets/medical_box.glb", [x + 16, 250, 248, 282], { style: item.style, view: { angle: { yaw: -0.5, pitch: 0.35 } } }),
          text({ id: `edge-note-${index}`, box: [x + 18, 548, 244, 36], text: item.note, style: { base: theme.textStyles.small, color: theme.colors.muted }, textAlign: "center" }),
        ];
      }),
      footer("edges", "07 / 12", "A restrained line language keeps detailed objects clear."),
    ],
  });
}

export function explodedSlide(): Slide {
  const labels = [
    { title: "LID", x: 1016, y: 250, point: { x: 720, y: 290 }, color: theme.colors.accent! },
    { title: "LATCH + RINGS", x: 1016, y: 360, point: { x: 750, y: 370 }, color: theme.colors.amber! },
    { title: "HANDLE", x: 1016, y: 470, point: { x: 780, y: 420 }, color: theme.colors.coral! },
    { title: "BODY", x: 1016, y: 560, point: { x: 800, y: 520 }, color: theme.colors.primary! },
  ];
  return Slide({
    id: "exploded",
    background: theme.colors.background,
    children: [
      header("exploded", "07 / EXPLODED VIEW", "Separate to understand", "An exploded medical box reveals how the lid, latch, rings, handle, and body fit together."),
      panel("exploded-stage", 56, 206, 900, 414, "MEDICAL BOX / EXPLODED"),
      model("exploded-medical", "./assets/medical_box.glb", [76, 246, 860, 350], {
        style: { base: theme.modelStyles.technical, color: "source", shadow: "soft" },
        view: { angle: { yaw: -0.5, pitch: 0.35 }, explode: 1 },
      }),
      ...labels.flatMap((item, index) => [
        leader(`exploded-leader-${index}`, item.point, { x: item.x - 12, y: item.y + 12 }, item.color),
        callout(`exploded-callout-${index}`, item.x, item.y, item.title, item.color),
      ]),
      footer("exploded", "08 / 12", "Explosion turns an assembly into a readable map of components."),
    ],
  });
}

export function xraySlide(): Slide {
  return Slide({
    id: "xray",
    background: theme.colors.background,
    children: [
      header("xray", "08 / X-RAY", "See beneath the surface", "Transparent volumes expose internal structure and overlapping components."),
      panel("xray-ammo", 56, 214, 560, 380, "AMMO BOX / INTERNAL STRUCTURE"),
      panel("xray-lamp", 664, 214, 560, 380, "OIL LAMP / LAYERS"),
      model("xray-ammo-model", "./assets/ammo_box.glb", [72, 250, 528, 300], {
        style: theme.modelStyles.xray,
        view: { angle: { yaw: -0.5, pitch: 0.35 }, explode: 0.25 },
      }),
      model("xray-lamp-model", "./assets/vintage_oil_lamp.glb", [680, 250, 528, 300], {
        style: theme.modelStyles.xray,
        view: { angle: { yaw: -0.45, pitch: 0.25 }, explode: 0.35 },
      }),
      footer("xray", "09 / 12", "Transparency turns hidden construction into a clear visual story."),
    ],
  });
}

export function cameraLightingSlide(): Slide {
  const items: { title: string; style: Model3DInput["style"]; view: Model3DInput["view"]; note: string }[] = [
    { title: "FLAT", style: { base: theme.modelStyles.plain, color: "source", lighting: "flat", edges: "feature", shadow: "none" }, view: { angle: "front" }, note: "Front · soft contrast" },
    { title: "STUDIO", style: { base: theme.modelStyles.plain, color: "source", edges: "none", shadow: "soft" }, view: { angle: "iso" }, note: "Iso · balanced light" },
    { title: "DRAMATIC", style: { base: theme.modelStyles.hero, color: "source", edges: "feature" }, view: { angle: "side" }, note: "Side · deep shadows" },
    { title: "PERSPECTIVE", style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "none" }, view: { angle: { yaw: -0.45, pitch: 0.35 }, projection: "perspective" }, note: "Custom · depth" },
  ];
  return Slide({
    id: "camera-lighting",
    background: theme.colors.background,
    children: [
      header("camera-lighting", "09 / CAMERA + LIGHT", "A new angle changes everything", "Viewpoint and lighting reshape the same vintage oil lamp."),
      ...items.flatMap((item, index) => {
        const x = 56 + index * 296;
        return [
          panel(`camera-${index}`, x, 214, 280, 380, item.title),
          model(`camera-model-${index}`, "./assets/vintage_oil_lamp.glb", [x + 16, 250, 248, 282], { style: item.style, view: item.view }),
          text({ id: `camera-note-${index}`, box: [x + 18, 548, 244, 36], text: item.note, style: { base: theme.textStyles.small, color: theme.colors.muted }, textAlign: "center" }),
        ];
      }),
      footer("camera-lighting", "10 / 12", "Light describes volume; camera describes space."),
    ],
  });
}

export function topologySlide(): Slide {
  return Slide({
    id: "topology",
    background: theme.colors.background,
    children: [
      header("topology", "10 / SURFACE + TOPOLOGY", "Surface, mesh, and structure", "Landscapes, lattices, and wireframes reveal different layers of geometric detail."),
      panel("topology-landscape", 56, 214, 560, 380, "LANDSCAPE / SHADED"),
      panel("topology-lattice", 640, 214, 296, 380, "LATTICE / MESH"),
      panel("topology-terrain", 960, 214, 264, 380, "TERRAIN / WIRE"),
      model("topology-landscape-model", "./assets/landscape.glb", [72, 250, 528, 300], {
        style: theme.modelStyles.landscape,
        view: { angle: { yaw: -0.5, pitch: 0.55 } },
      }),
      model("topology-lattice-model", "./assets/lattice.obj", [654, 250, 268, 300], {
        style: { base: theme.modelStyles.technical, color: "source", edges: "none", shadow: "soft" },
        view: { angle: "iso" },
      }),
      model("topology-terrain-model", "./assets/terrain.stl", [974, 250, 236, 300], {
        style: { base: theme.modelStyles.xray, edges: "all", atmosphere: "none" },
        view: { angle: { yaw: -0.5, pitch: 0.55 } },
      }),
      footer("topology", "11 / 12", "Each layer adds information without sacrificing clarity."),
    ],
  });
}

export function finaleSlide(): Slide {
  return Slide({
    id: "finale",
    background: theme.colors.background,
    children: [
      header("finale", "11 / FINAL COMPOSITION", "Objects become a collection", "Tools, storage, and lighting share one visual language."),
      panel("finale-wrench", 56, 206, 424, 414, "TOOL"),
      panel("finale-medical", 504, 206, 352, 414, "STORAGE"),
      panel("finale-ammo", 880, 206, 344, 414, "FIELD CASE"),
      model("finale-wrench-model", "./assets/adjustable_wrench.glb", [72, 246, 392, 350], {
        style: { base: theme.modelStyles.hero, color: "source" },
        view: { angle: { yaw: -0.42, pitch: 0.38 }, projection: "perspective" },
      }),
      model("finale-medical-model", "./assets/medical_box.glb", [516, 246, 328, 350], {
        style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "soft" },
        view: { angle: { yaw: -0.5, pitch: 0.35 } },
      }),
      model("finale-ammo-model", "./assets/ammo_box.glb", [892, 246, 320, 350], {
        style: { base: theme.modelStyles.plain, color: "source", edges: "feature", shadow: "soft" },
        view: { angle: { yaw: -0.5, pitch: 0.35 }, explode: 0.15 },
      }),
      footer("finale", "12 / 12", "From a single plane to a complex, editable 3D story."),
    ],
  });
}

export function example() {
  return Presentation({
    title: "3D Modeling / Native Shapes",
    author: "FaSlide",
    language: "en-US",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [Section({
      id: "3d-modeling",
      title: "3D Modeling / Native Shapes",
      slides: [
        coverSlide(),
        detailSlide(),
        primitiveGallerySlide(),
        structureSlide(),
        toolDetailSlide(),
        materialsSlide(),
        edgesSlide(),
        explodedSlide(),
        xraySlide(),
        cameraLightingSlide(),
        topologySlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default example();
