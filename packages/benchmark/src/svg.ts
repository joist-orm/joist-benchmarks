import { buildTable, headlineOrms, type Results, type TableCell, type Tone } from "../../../docs/table.mjs";

// GitHub shows READMEs at about 830px wide, and shrinks wider images until the text is hard to read.
// Five ORMs fit, because 110 + 50 + 5 * 130 = 810px.
const operationWidth = 110;
const sizeWidth = 50;
const ormWidth = 130;
const headHeight = 44;
const rowHeight = 52;
const footHeight = 28;
const barWidth = 88;

const colors: Record<Tone, string> = {
  first: "#9ece6a",
  second: "#7fa650",
  secondLast: "#cf6679",
  last: "#ff7a93",
  none: "#c0caf5",
};

/** Render the headline ORMs as an SVG. GitHub strips scripts and styles from a README's HTML, but shows images. */
export function renderSvg(results: Results): string {
  const table = buildTable(results, headlineOrms(results));
  const sizes = table.groups.flatMap((group) => {
    return group.rows.map((row) => ({ operation: group.operation, size: String(row.size), cells: row.cells }));
  });
  // Show the total first, because readers may not scroll past every operation.
  const rows = [{ operation: "Total", size: "", cells: table.total.cells }, ...sizes];

  const ormsLeft = operationWidth + sizeWidth;
  const width = ormsLeft + table.orms.length * ormWidth;
  const height = headHeight + rows.length * rowHeight + footHeight;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
    `<title>ORM benchmark results from ${results.date}</title>`,
    `<style>text { font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${colors.none}; }</style>`,
    `<rect width="${width}" height="${height}" fill="#1a1b26"/>`,
    // Give the total a lighter background, so that it stands apart from the operations.
    `<rect y="${headHeight}" width="${width}" height="${rowHeight}" fill="#24283b"/>`,
    text(12, 19, "Operation", `fill:#f7768e`),
    text(ormsLeft - 12, 19, "Size", `fill:#f7768e;text-anchor:end`),
  ];

  // Draw each ORM's name and version, i.e. `prisma_v8` above `8.0.1`.
  table.orms.forEach((orm, i) => {
    const center = ormsLeft + i * ormWidth + ormWidth / 2;
    parts.push(text(center, 19, orm, "fill:#4fd6be;text-anchor:middle"));
    parts.push(text(center, 35, results.orms[orm].version, "fill:#9aa5ce;text-anchor:middle"));
  });

  rows.forEach((row, i) => {
    const top = headHeight + i * rowHeight;
    parts.push(`<path d="M0 ${top + 0.5}H${width}" stroke="#414868"/>`);
    parts.push(text(12, top + 17, row.operation));
    parts.push(text(ormsLeft - 12, top + 17, row.size, "text-anchor:end"));
    table.orms.forEach((orm, j) => {
      parts.push(...renderCell(row.cells[orm], ormsLeft + j * ormWidth + ormWidth / 2, top));
    });
  });

  const run = `${results.date}, Node ${results.node}, ${results.latency}ms latency. Lower is better. Click for all ORMs.`;
  const footTop = height - footHeight;
  parts.push(`<path d="M0 ${footTop + 0.5}H${width}" stroke="#414868"/>`, text(12, footTop + 18, run, "fill:#9aa5ce"));
  return `${parts.join("\n")}\n</svg>\n`;
}

/** Draw a cell's label, bar, and detail. `cell` is undefined when the ORM has no result in the row. */
function renderCell(cell: TableCell | undefined, center: number, top: number): string[] {
  if (cell === undefined) return [text(center, top + 17, "N/A", "text-anchor:middle")];

  const left = center - barWidth / 2;
  return [
    text(center, top + 15, cell.label, toneStyle(cell.tone)),
    `<rect x="${left}" y="${top + 20}" width="${barWidth}" height="11" fill="#414868"/>`,
    `<rect x="${left}" y="${top + 20}" width="${(cell.bar * barWidth).toFixed(1)}" height="11" fill="#a9b1d6"/>`,
    text(center, top + 44, cell.detail, toneStyle(cell.detailTone)),
  ];
}

/** Style a line of a cell's text. The first and last places also get bold text. */
function toneStyle(tone: Tone): string {
  const weight = tone === "first" || tone === "last" ? "bold" : "normal";
  return `fill:${colors[tone]};font-weight:${weight};text-anchor:middle`;
}

function text(x: number, y: number, value: string, style = ""): string {
  return `<text x="${x}" y="${y}" style="${style}">${value}</text>`;
}
