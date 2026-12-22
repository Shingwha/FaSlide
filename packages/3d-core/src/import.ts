import { invalidGeometry, Model3DError, unsupportedFormat } from "./errors";
import { parseGlb } from "./glb";
import { parseObj } from "./obj";
import { parseStl } from "./stl";
import type { ModelFormat, Scene3D } from "./types";

const EXTENSIONS: Record<string, ModelFormat> = { glb: "glb", obj: "obj", stl: "stl" };

export function detectModelFormat(src: string, bytes: Uint8Array): ModelFormat {
  const extension = EXTENSIONS[src.toLowerCase().match(/\.([^.]+)$/)?.[1] ?? ""];
  if (!extension) throw unsupportedFormat(`Unsupported model format: ${src}`);
  if (extension === "glb") {
    if (bytes.byteLength < 4 || bytes[0] !== 0x67 || bytes[1] !== 0x6c || bytes[2] !== 0x54 || bytes[3] !== 0x46) {
      throw unsupportedFormat("GLB content does not have a valid GLB header.");
    }
  } else {
    const text = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.byteLength, 65536)));
    if (extension === "obj" && !/^\s*(?:v|o|g)\s+/m.test(text)) throw unsupportedFormat("OBJ content has no geometry records.");
    if (extension === "stl" && !/^\s*solid\b/m.test(text) && !(bytes.byteLength >= 84 && 84 + new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(80, true) * 50 <= bytes.byteLength)) {
      throw unsupportedFormat("STL content is neither binary nor ASCII STL.");
    }
  }
  return extension;
}

export function parseModelAsset(src: string, bytes: Uint8Array): Scene3D {
  const format = detectModelFormat(src, bytes);
  try {
    if (format === "glb") return parseGlb(bytes);
    if (format === "obj") return parseObj(new TextDecoder().decode(bytes));
    return parseStl(bytes);
  } catch (error) {
    if (error instanceof Model3DError) throw error;
    throw invalidGeometry(`Could not parse ${format.toUpperCase()} model: ${error instanceof Error ? error.message : String(error)}`);
  }
}
