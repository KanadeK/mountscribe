import { ProjectError } from "./errors.mjs";

const HEADER_MM = 20;
const FOOTER_MM = 20;
const MINIMUM_TEMPLATE_WIDTH_MM = 120;
const PAGE_MARGIN_MM = 10;
const PAGE_OVERLAP_MM = 5;
const MAX_PAGE_COUNT = 256;

const PAPER = {
  a4: { widthMm: 210, heightMm: 297 },
  letter: { widthMm: 215.9, heightMm: 279.4 },
};

export function formatNumber(value) {
  const rounded = Math.round(value * 1e6) / 1e6;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function polyline(points, attributes) {
  if (points.length === 0) {
    return "";
  }
  const coordinates = points
    .map(([x, y]) => `${formatNumber(x)},${formatNumber(y)}`)
    .join(" ");
  return `<polygon points="${coordinates}" ${attributes}/>`;
}

function templateElements(geometry) {
  const lines = [];
  const width = formatNumber(geometry.widthMm);
  const height = formatNumber(geometry.heightMm);
  const guideY = formatNumber(geometry.guideYmm);
  lines.push(`<rect x="0.25" y="0.25" width="${formatNumber(geometry.widthMm - 0.5)}" height="${formatNumber(geometry.heightMm - 0.5)}" class="edge"/>`);
  lines.push(`<text x="10" y="9" class="title">${escapeXml(geometry.projectName)}</text>`);
  lines.push(`<text x="10" y="15" class="note">${escapeXml(geometry.orientationLabel)}</text>`);
  lines.push(`<line x1="5" y1="${guideY}" x2="${formatNumber(geometry.widthMm - 5)}" y2="${guideY}" class="guide"/>`);
  lines.push(`<text x="10" y="${formatNumber(geometry.guideYmm - 2)}" class="note">LEVEL / CENTRE GUIDE</text>`);
  if (geometry.outlineTemplateMm !== null) {
    lines.push(polyline(geometry.outlineTemplateMm, 'class="outline"'));
  }
  for (const hole of geometry.holes) {
    const [x, y] = hole.templateMm;
    const cx = formatNumber(x);
    const cy = formatNumber(y);
    lines.push(`<circle cx="${cx}" cy="${cy}" r="${formatNumber(hole.diameterMm / 2)}" class="hole"/>`);
    lines.push(`<line x1="${formatNumber(x - 4)}" y1="${cy}" x2="${formatNumber(x + 4)}" y2="${cy}" class="cross"/>`);
    lines.push(`<line x1="${cx}" y1="${formatNumber(y - 4)}" x2="${cx}" y2="${formatNumber(y + 4)}" class="cross"/>`);
    lines.push(`<text x="${formatNumber(x + 5)}" y="${formatNumber(y - 3)}" class="label">${escapeXml(hole.id)} · Ø${formatNumber(hole.diameterMm)} mm</text>`);
  }
  const calibrationY = geometry.heightMm - 9;
  lines.push(`<line x1="10" y1="${formatNumber(calibrationY)}" x2="110" y2="${formatNumber(calibrationY)}" class="calibration"/>`);
  lines.push(`<line x1="10" y1="${formatNumber(calibrationY - 2)}" x2="10" y2="${formatNumber(calibrationY + 2)}" class="calibration"/>`);
  lines.push(`<line x1="110" y1="${formatNumber(calibrationY - 2)}" x2="110" y2="${formatNumber(calibrationY + 2)}" class="calibration"/>`);
  lines.push(`<text x="10" y="${formatNumber(calibrationY - 3)}" class="note">100 mm print check — measure before marking</text>`);
  lines.push(`<text x="${formatNumber(geometry.widthMm - 10)}" y="${formatNumber(geometry.heightMm - 5)}" text-anchor="end" class="note">Print at 100% · ${width} × ${height} mm</text>`);
  return lines.join("\n  ");
}

function style() {
  return `<style>
    .edge,.outline,.hole,.cross,.guide,.calibration{fill:none;stroke:#111;vector-effect:non-scaling-stroke}
    .edge{stroke-width:.25}.outline{stroke-width:.35;stroke-dasharray:3 2}.hole{stroke-width:.45}.cross{stroke-width:.25}
    .guide{stroke-width:.25;stroke-dasharray:8 3}.calibration{stroke-width:.5}.title{font:700 5px system-ui,sans-serif}
    .label{font:3.5px system-ui,sans-serif}.note{font:3px system-ui,sans-serif;fill:#222}
  </style>`;
}

export function layoutTemplate(mapped) {
  const bodyWidth = mapped.bounds.maxX - mapped.bounds.minX + mapped.paddingMm * 2;
  const bodyHeight = mapped.bounds.maxY - mapped.bounds.minY + mapped.paddingMm * 2;
  const widthMm = Math.max(bodyWidth, MINIMUM_TEMPLATE_WIDTH_MM);
  const extraX = (widthMm - bodyWidth) / 2;
  const contentX = mapped.paddingMm + extraX - mapped.bounds.minX;
  const contentY = HEADER_MM + mapped.paddingMm - mapped.bounds.minY;
  const holes = mapped.holes.map((hole) => ({
    ...hole,
    templateMm: [hole.wallMm[0] + contentX, hole.wallMm[1] + contentY],
  }));
  const outlineTemplateMm =
    mapped.outlineWallMm === null
      ? null
      : mapped.outlineWallMm.map(([x, y]) => [x + contentX, y + contentY]);
  return {
    projectName: mapped.projectName,
    orientationLabel: mapped.orientationLabel,
    widthMm,
    heightMm: HEADER_MM + bodyHeight + FOOTER_MM,
    guideYmm: HEADER_MM + bodyHeight / 2,
    holes,
    outlineTemplateMm,
  };
}

export function renderFullTemplateSvg(geometry) {
  const title = escapeXml(`${geometry.projectName} drilling template`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${formatNumber(geometry.widthMm)}mm" height="${formatNumber(geometry.heightMm)}mm" viewBox="0 0 ${formatNumber(geometry.widthMm)} ${formatNumber(geometry.heightMm)}" role="img" aria-labelledby="template-title template-desc">
  <title id="template-title">${title}</title>
  <desc id="template-desc">True-size mounting-hole template. Verify the calibration bar before use.</desc>
  ${style()}
  ${templateElements(geometry)}
</svg>
`;
}

function pageCount(total, printable, step) {
  if (total <= printable) {
    return 1;
  }
  return Math.ceil((total - printable) / step) + 1;
}

export function renderPageSvgs(geometry, paperName) {
  if (paperName === undefined) {
    return [];
  }
  const paper = PAPER[paperName];
  if (paper === undefined) {
    throw new Error(`Unsupported paper size: ${paperName}`);
  }
  const printableWidth = paper.widthMm - PAGE_MARGIN_MM * 2;
  const printableHeight = paper.heightMm - PAGE_MARGIN_MM * 2;
  const stepX = printableWidth - PAGE_OVERLAP_MM;
  const stepY = printableHeight - PAGE_OVERLAP_MM;
  const columns = pageCount(geometry.widthMm, printableWidth, stepX);
  const rows = pageCount(geometry.heightMm, printableHeight, stepY);
  const totalPages = rows * columns;
  if (totalPages > MAX_PAGE_COUNT) {
    throw new ProjectError(
      "TEMPLATE_TOO_LARGE",
      `Paper tiling would require ${totalPages} pages; the maximum is ${MAX_PAGE_COUNT} pages.`,
    );
  }
  const content = templateElements(geometry);
  const pages = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = pages.length + 1;
      const filename = `page-${String(index).padStart(2, "0")}.svg`;
      const clipId = `page-clip-${index}`;
      const originX = column * stepX;
      const originY = row * stepY;
      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${formatNumber(paper.widthMm)}mm" height="${formatNumber(paper.heightMm)}mm" viewBox="0 0 ${formatNumber(paper.widthMm)} ${formatNumber(paper.heightMm)}" role="img" aria-labelledby="page-title-${index}">
  <title id="page-title-${index}">${escapeXml(geometry.projectName)} — page ${index} of ${totalPages}</title>
  ${style()}
  <defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect x="${PAGE_MARGIN_MM}" y="${PAGE_MARGIN_MM}" width="${formatNumber(printableWidth)}" height="${formatNumber(printableHeight)}"/></clipPath></defs>
  <text x="${PAGE_MARGIN_MM}" y="6" class="note">Page ${index}/${totalPages} · row ${row + 1}, column ${column + 1} · overlap ${PAGE_OVERLAP_MM} mm</text>
  <g clip-path="url(#${clipId})">
    <g transform="translate(${formatNumber(PAGE_MARGIN_MM - originX)} ${formatNumber(PAGE_MARGIN_MM - originY)})">
      ${content}
    </g>
  </g>
  <path d="M${PAGE_MARGIN_MM - 3} ${PAGE_MARGIN_MM}h6M${PAGE_MARGIN_MM} ${PAGE_MARGIN_MM - 3}v6" class="cross"/>
  <path d="M${formatNumber(paper.widthMm - PAGE_MARGIN_MM - 3)} ${PAGE_MARGIN_MM}h6M${formatNumber(paper.widthMm - PAGE_MARGIN_MM)} ${PAGE_MARGIN_MM - 3}v6" class="cross"/>
  <line x1="${PAGE_MARGIN_MM}" y1="${formatNumber(paper.heightMm - 6)}" x2="${PAGE_MARGIN_MM + 50}" y2="${formatNumber(paper.heightMm - 6)}" class="calibration"/>
  <text x="${PAGE_MARGIN_MM}" y="${formatNumber(paper.heightMm - 7)}" class="note">50 mm print check</text>
</svg>
`;
      pages.push({ filename, row: row + 1, column: column + 1, svg });
    }
  }
  return pages;
}
