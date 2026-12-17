/**
 * XML text escaping and entity decoding shared by MathML measurement and lowering.
 *
 * The variants serve distinct call sites: escText escapes text-node content (& < >),
 * esc also handles double quotes, and escAttr covers attribute values (& < ").
 */

/** Escape XML text content (& < >). */
export function escText(value) {
  if (value == null) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Escape XML text content including double quotes (& < > "). */
export function esc(value) {
  if (value == null) return "";
  return escText(value).replace(/"/g, "&quot;");
}

/** Escape attribute values (& < "). */
export function escAttr(value) {
  if (value == null) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

/**
 * Decode known named and numeric entities. Unknown named entities stay verbatim, which
 * preserves non-entity ampersands such as formula column separators. &amp; is decoded last.
 */
export function decodeEntities(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}
