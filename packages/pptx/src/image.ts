import { PptxUnsupportedError } from "./errors";
import { escAttr } from "./xml";

const SVG_BLIP_URI = "{96DAC541-7B7A-43D3-8B79-37D633B846F1}";
const SVG_NS = "http://schemas.microsoft.com/office/drawing/2016/SVG/main";

export const IMAGE_CONTENT_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
} as const;

const MIME_TO_EXTENSION: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

export function imageExtension(mime: string | undefined): string {
  const extension = mime ? MIME_TO_EXTENSION[mime] : undefined;
  if (!extension) {
    throw new PptxUnsupportedError(`不支持的图片格式（mime=${mime ?? "未提供"}）；仅支持 PNG/JPEG/GIF/SVG`);
  }
  return extension;
}

export function imageBlipXml(relId: string, mime: string | undefined, opacity: number): string {
  const alpha = opacity < 0.9995 ? `<a:alphaModFix amt="${Math.round(Math.max(0, opacity) * 100000)}"/>` : "";
  if (mime === "image/svg+xml") {
    return (
      `<a:blip>${alpha}<a:extLst><a:ext uri="${SVG_BLIP_URI}">` +
      `<asvg:svgBlip xmlns:asvg="${SVG_NS}" r:embed="${escAttr(relId)}"/>` +
      `</a:ext></a:extLst></a:blip>`
    );
  }
  return `<a:blip r:embed="${escAttr(relId)}">${alpha}</a:blip>`;
}
