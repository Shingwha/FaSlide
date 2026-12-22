import { emuFromPx } from "@faslide/contracts";
import { type Scene } from "@faslide/ir";

import { el, esc, escAttr, NS, xmlHeader } from "./xml";

export interface EmbeddedFontEntry {
  family: string;
  /** Each slot references a font relationship ID; single-face families may fill multiple slots. */
  regular?: string;
  bold?: string;
  italic?: string;
  boldItalic?: string;
}

export interface PackageExtras {
  chartOverrides?: Array<{ path: string; contentType: string }>;
  mediaExts?: Set<string>;
  extraEmbeddings?: boolean;
}

function fallbackFamily(scene: Scene): string {
  const faces = Object.values(scene.assets.fonts);
  return faces.find((face) => face.style === "normal" && face.weight <= 500)?.family ?? faces[0]?.family ?? "Arial";
}

export function buildContentTypes(
  slideCount: number,
  notesSlides: number[],
  fontCount: number,
  extras: PackageExtras = {},
): string {
  const defaults = [
    ['rels', 'application/vnd.openxmlformats-package.relationships+xml'],
    ['xml', 'application/xml'],
    ['png', 'image/png'],
    ['jpeg', 'image/jpeg'],
    ['jpg', 'image/jpeg'],
    ['gif', 'image/gif'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ];
  for (const ext of extras.mediaExts ?? []) {
    if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "gif") continue;
    defaults.push([ext, ext === "svg" ? "image/svg+xml" : "application/octet-stream"]);
  }
  let content = defaults.map(([ext, type]) => el("Default", { Extension: ext, ContentType: type })).join("");
  if (fontCount > 0) content += el("Default", { Extension: "fntdata", ContentType: "application/x-fontdata" });
  const overrides: Array<[string, string]> = [
    ["/ppt/presentation.xml", "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"],
    ["/ppt/slideMasters/slideMaster1.xml", "application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"],
    ["/ppt/slideLayouts/slideLayout1.xml", "application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"],
    ["/ppt/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml"],
    ["/docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml"],
    ["/docProps/app.xml", "application/vnd.openxmlformats-officedocument.extended-properties+xml"],
  ];
  for (let i = 1; i <= slideCount; i++) {
    overrides.push([`/ppt/slides/slide${i}.xml`, "application/vnd.openxmlformats-officedocument.presentationml.slide+xml"]);
  }
  if (notesSlides.length) {
    overrides.push(["/ppt/notesMasters/notesMaster1.xml", "application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"]);
    overrides.push(["/ppt/theme/theme2.xml", "application/vnd.openxmlformats-officedocument.theme+xml"]);
    for (const n of notesSlides) {
      overrides.push([`/ppt/notesSlides/notesSlide${n}.xml`, "application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"]);
    }
  }
  for (const item of extras.chartOverrides ?? []) overrides.push([item.path, item.contentType]);
  for (const [path, type] of overrides) content += el("Override", { PartName: path, ContentType: type });
  return xmlHeader() + el("Types", { xmlns: NS.ct }, content);
}

export function buildRootRels(): string {
  return (
    xmlHeader() +
    `<Relationships xmlns="${NS.rel}">` +
    `<Relationship Id="rId1" Type="${NS.r}/officeDocument" Target="ppt/presentation.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
    `<Relationship Id="rId3" Type="${NS.r}/extended-properties" Target="docProps/app.xml"/>` +
    `</Relationships>`
  );
}

export function buildCoreProps(title: string, creator: string, modified: string): string {
  return (
    xmlHeader() +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
    `xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ` +
    `xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<dc:title>${esc(title)}</dc:title><dc:creator>${esc(creator)}</dc:creator>` +
    `<cp:lastModifiedBy>${esc(creator)}</cp:lastModifiedBy>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${esc(modified)}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${esc(modified)}</dcterms:modified>` +
    `</cp:coreProperties>`
  );
}

export function buildAppProps(scene: Scene, notesCount: number): string {
  const n = scene.pages.length;
  const titles = scene.pages.map((p) => `<vt:lpstr>${esc(p.name ?? scene.name ?? "幻灯片")}</vt:lpstr>`).join("");
  return (
    xmlHeader() +
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ` +
    `xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">` +
    `<Application>FaSlide</Application><PresentationFormat>幻灯片</PresentationFormat>` +
    `<Slides>${n}</Slides><Notes>${notesCount}</Notes><HiddenSlides>0</HiddenSlides><MMClips>0</MMClips>` +
    `<ScaleCrop>false</ScaleCrop>` +
    `<HeadingPairs><vt:vector size="4" baseType="variant"><vt:variant><vt:lpstr>主题</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4></vt:variant>` +
    `<vt:variant><vt:lpstr>幻灯片标题</vt:lpstr></vt:variant><vt:variant><vt:i4>${n}</vt:i4></vt:variant></vt:vector></HeadingPairs>` +
    `<TitlesOfParts><vt:vector size="${n + 1}" baseType="lpstr"><vt:lpstr>FaSlide</vt:lpstr>${titles}</vt:vector></TitlesOfParts>` +
    `<Company></Company><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0000</AppVersion>` +
    `</Properties>`
  );
}

export function embeddedFontsXml(entries: EmbeddedFontEntry[]): string {
  if (!entries.length) return "";
  return (
    `<p:embeddedFontLst>` +
    entries
      .map((entry) => {
        let slots = "";
        if (entry.regular) slots += `<p:regular r:id="${escAttr(entry.regular)}"/>`;
        if (entry.bold) slots += `<p:bold r:id="${escAttr(entry.bold)}"/>`;
        if (entry.italic) slots += `<p:italic r:id="${escAttr(entry.italic)}"/>`;
        if (entry.boldItalic) slots += `<p:boldItalic r:id="${escAttr(entry.boldItalic)}"/>`;
        return `<p:embeddedFont><p:font typeface="${escAttr(entry.family)}"/>${slots}</p:embeddedFont>`;
      })
      .join("") +
    `</p:embeddedFontLst>`
  );
}

export function buildPresentation(
  scene: Scene,
  notesSlides: number[],
  embedded: EmbeddedFontEntry[],
  flags: { subsetMode: boolean },
): string {
  const f = fallbackFamily(scene);
  const fontAttrs = embedded.length ? ` embedTrueTypeFonts="1"${flags.subsetMode ? ' saveSubsetFonts="1"' : ""}` : "";
  const sldIds = scene.pages.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join("");
  const notesLst = notesSlides.length ? `<p:notesMasterIdLst><p:notesMasterId r:id="rIdNotesMaster"/></p:notesMasterIdLst>` : "";
  return (
    xmlHeader() +
    `<p:presentation xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"${fontAttrs}>` +
    `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
    notesLst +
    `<p:sldIdLst>${sldIds}</p:sldIdLst>` +
    `<p:sldSz cx="${emuFromPx(scene.size.width)}" cy="${emuFromPx(scene.size.height)}"/>` +
    `<p:notesSz cx="6858000" cy="9144000"/>` +
    embeddedFontsXml(embedded) +
    `<p:defaultTextStyle><a:defPPr><a:defRPr lang="zh-CN"><a:latin typeface="${escAttr(f)}"/><a:ea typeface="${escAttr(f)}"/><a:cs typeface="${escAttr(f)}"/></a:defRPr></a:defPPr></p:defaultTextStyle>` +
    `</p:presentation>`
  );
}

export function buildPresentationRels(
  slideCount: number,
  fontRels: Array<{ id: string; target: string }>,
  hasNotes: boolean,
): string {
  const rels = [
    `<Relationship Id="rId1" Type="${NS.r}/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
  ];
  for (let i = 0; i < slideCount; i++) {
    rels.push(`<Relationship Id="rId${i + 2}" Type="${NS.r}/slide" Target="slides/slide${i + 1}.xml"/>`);
  }
  if (hasNotes) rels.push(`<Relationship Id="rIdNotesMaster" Type="${NS.r}/notesMaster" Target="notesMasters/notesMaster1.xml"/>`);
  for (const font of fontRels) rels.push(`<Relationship Id="${escAttr(font.id)}" Type="${NS.r}/font" Target="${escAttr(font.target)}"/>`);
  return xmlHeader() + `<Relationships xmlns="${NS.rel}">${rels.join("")}</Relationships>`;
}

function txStyleFont(f: string, size = 1800): string {
  return `<a:defRPr sz="${size}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="${escAttr(f)}"/><a:ea typeface="${escAttr(f)}"/><a:cs typeface="${escAttr(f)}"/></a:defRPr>`;
}

export function buildSlideMaster(family: string): string {
  return (
    xmlHeader() +
    `<p:sldMaster xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}">` +
    `<p:cSld><p:bg><p:bgPr><a:solidFill><a:sysClr val="window" lastClr="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>` +
    `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>` +
    `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>` +
    `<p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="4400" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="${escAttr(family)}"/><a:ea typeface="${escAttr(family)}"/><a:cs typeface="${escAttr(family)}"/></a:defRPr></a:lvl1pPr></p:titleStyle>` +
    `<p:bodyStyle><a:lvl1pPr>${txStyleFont(family)}</a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr>${txStyleFont(family)}</a:lvl1pPr></p:otherStyle></p:txStyles>` +
    `</p:sldMaster>`
  );
}

export function buildSlideMasterRels(): string {
  return (
    xmlHeader() +
    `<Relationships xmlns="${NS.rel}">` +
    `<Relationship Id="rId1" Type="${NS.r}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>` +
    `<Relationship Id="rId2" Type="${NS.r}/theme" Target="../theme/theme1.xml"/>` +
    `</Relationships>`
  );
}

export function buildSlideLayout(): string {
  return (
    xmlHeader() +
    `<p:sldLayout xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}" type="blank" preserve="1">` +
    `<p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>` +
    `<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`
  );
}

export function buildSlideLayoutRels(): string {
  return (
    xmlHeader() +
    `<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="${NS.r}/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`
  );
}

export function buildThemeXml(family: string): string {
  const clr = (name: string, hex: string) => `<a:${name}><a:srgbClr val="${hex}"/></a:${name}>`;
  const clrScheme =
    `<a:clrScheme name="FaSlide">` +
    `<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>` +
    clr("dk2", "1B2726") + clr("lt2", "F7F2E8") + clr("accent1", "AE4229") + clr("accent2", "145EC7") +
    clr("accent3", "2B6B78") + clr("accent4", "B56A28") + clr("accent5", "6A5B8E") + clr("accent6", "6B8738") +
    clr("hlink", "0563C1") + clr("folHlink", "954F72") + `</a:clrScheme>`;
  const fontScheme =
    `<a:fontScheme name="FaSlide"><a:majorFont><a:latin typeface="${escAttr(family)}"/><a:ea typeface="${escAttr(family)}"/><a:cs typeface=""/></a:majorFont>` +
    `<a:minorFont><a:latin typeface="${escAttr(family)}"/><a:ea typeface="${escAttr(family)}"/><a:cs typeface=""/></a:minorFont></a:fontScheme>`;
  const fmtScheme =
    `<a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="50000"/><a:satMod val="300000"/></a:schemeClr></a:gs><a:gs pos="35000"><a:schemeClr val="phClr"><a:tint val="37000"/><a:satMod val="300000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:tint val="15000"/><a:satMod val="350000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="16200000" scaled="1"/></a:gradFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:shade val="51000"/><a:satMod val="130000"/></a:schemeClr></a:gs><a:gs pos="80000"><a:schemeClr val="phClr"><a:shade val="93000"/><a:satMod val="130000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="94000"/><a:satMod val="135000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="16200000" scaled="0"/></a:gradFill></a:fillStyleLst>` +
    `<a:lnStyleLst><a:ln w="9525" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"><a:shade val="95000"/><a:satMod val="105000"/></a:schemeClr></a:solidFill><a:prstDash val="solid"/></a:ln><a:ln w="19050" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln><a:ln w="28575" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln></a:lnStyleLst>` +
    `<a:effectStyleLst><a:effectStyle><a:effectLst><a:outerShdw blurRad="40000" dist="20000" dir="5400000" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="38000"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>` +
    `<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:tint val="95000"/><a:satMod val="170000"/></a:schemeClr></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="93000"/><a:satMod val="150000"/><a:shade val="98000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:tint val="98000"/><a:satMod val="130000"/><a:shade val="90000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="63000"/><a:satMod val="120000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill></a:bgFillStyleLst></a:fmtScheme>`;
  return (
    xmlHeader() +
    `<a:theme xmlns:a="${NS.a}" name="FaSlide"><a:themeElements>${clrScheme}${fontScheme}${fmtScheme}</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`
  );
}

export function buildNotesMaster(): string {
  const ph = (id: number, name: string, phXml: string, body: string, extra = "") =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${phXml}</p:nvPr></p:nvSpPr>` +
    `<p:spPr>${extra}</p:spPr>` +
    `<p:txBody><a:bodyPr vert="horz" lIns="91440" tIns="45720" rIns="91440" bIns="45720" rtlCol="0"/><a:lstStyle/>${body || '<a:p><a:endParaRPr lang="zh-CN" altLang="en-US"/></a:p>'}</p:txBody></p:sp>`;
  const xfrm = (x: number, y: number, w: number, h: number) =>
    `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
  const lvl = (n: number, marL: number) =>
    `<a:lvl${n}pPr marL="${marL}" algn="l" defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:defRPr sz="1200" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${n}pPr>`;
  const levels = [0, 457200, 914400, 1371600, 1828800, 2286000, 2743200, 3200400, 3657600].map((m, i) => lvl(i + 1, m)).join("");
  return (
    xmlHeader() +
    `<p:notesMaster xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}">` +
    `<p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
    ph(2, "页眉占位符 1", '<p:ph type="hdr" sz="quarter"/>', "", xfrm(0, 0, 2971800, 458788)) +
    ph(3, "日期占位符 2", '<p:ph type="dt" idx="1"/>', "", xfrm(3884613, 0, 2971800, 458788)) +
    ph(4, "幻灯片图像占位符 3", '<p:ph type="sldImg" idx="2"/>', "", xfrm(685800, 1143000, 5486400, 3086100) + '<a:noFill/><a:ln w="12700"><a:solidFill><a:prstClr val="black"/></a:solidFill></a:ln>') +
    ph(5, "备注占位符 4", '<p:ph type="body" sz="quarter" idx="3"/>', '<a:p><a:pPr lvl="0"/><a:endParaRPr lang="zh-CN" altLang="en-US"/></a:p>', xfrm(685800, 4400550, 5486400, 3600450)) +
    ph(6, "页脚占位符 5", '<p:ph type="ftr" sz="quarter" idx="4"/>', "", xfrm(0, 8685213, 2971800, 458787)) +
    ph(7, "灯片编号占位符 6", '<p:ph type="sldNum" sz="quarter" idx="5"/>', "", xfrm(3884613, 8685213, 2971800, 458787)) +
    `</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:notesStyle>${levels}</p:notesStyle></p:notesMaster>`
  );
}

export function buildNotesMasterRels(): string {
  return xmlHeader() + `<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="${NS.r}/theme" Target="../theme/theme2.xml"/></Relationships>`;
}
