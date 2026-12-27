/**
 * Turns benchmark results into a table. The terminal, the README's SVG, and the GitHub Pages site all use this
 * code, so their rankings match.
 *
 * This is plain JavaScript because browsers load it directly from GitHub Pages, without a build step.
 */

/**
 * One ORM's averages for an operation at one size.
 *
 * `ms` leaves out the two slowest samples. `queries` is the query count, and `chars` is the total length of their SQL.
 *
 * @typedef {{ ms: number, queries: number, chars: number }} Cell
 */

/**
 * One operation at one size. `orms` has no entry for an ORM that failed or that doesn't support the operation.
 *
 * @typedef {{ operation: string, size: number, description: string, orms: Record<string, Cell> }} ResultRow
 */

/**
 * An ORM's library and installed version. `headline` is true for the README's ORMs, which are also the page's
 * default columns.
 *
 * @typedef {{ library: string, version: string, headline: boolean }} OrmInfo
 */

/**
 * A benchmark run, as stored in `results.json`.
 *
 * @typedef {object} Results
 * @property {string} date - The day of the run, i.e. `2026-12-27`.
 * @property {string} node
 * @property {number} latency - The injected latency in milliseconds.
 * @property {Record<string, OrmInfo>} orms
 * @property {ResultRow[]} rows
 */

/**
 * A cell that is ready to render.
 *
 * `partial` marks a sum that is missing at least one size. A partial cell has no `place` (see `buildRow`).
 * `tone` highlights the two best and two worst ORMs. Every other cell, including a partial one, has `none`.
 * `bar` compares the cell to the row's highest time or query count, i.e. 0.5 for half the highest time.
 * `label` is the text above the bar, i.e. `#1 12.3ms`, `#2 264 queries`, or `12.3ms partial` for a partial sum.
 * `detail` is the text below the bar. I.e. `#q=7 2kb` means 7 queries with 2kb of SQL. The `queries` row already
 * shows the query count in its `label`, so its `detail` is only the size, i.e. `2kb of SQL`.
 *
 * @typedef {"first" | "second" | "secondLast" | "last" | "none"} Tone
 * @typedef {Cell & { partial: boolean, place: number | undefined, tone: Tone, bar: number, label: string, detail: string }} TableCell
 */

/**
 * To sort by a row, pass its `id` to `buildTable` as `sortBy`, i.e. `bulkLoad-100`, or `bulkLoad` for its subtotal.
 * `total` is the row of total times, and `queries` is the row of total query counts.
 *
 * @typedef {{ id: string, cells: Record<string, TableCell> }} TableRow
 * @typedef {TableRow & { label: string }} TotalRow
 * @typedef {TableRow & { size: number, description: string }} SizeRow
 * @typedef {{ operation: string, subtotal: TableRow, rows: SizeRow[] }} TableGroup
 * @typedef {{ orms: string[], totals: TotalRow[], groups: TableGroup[] }} Table
 */

/**
 * Builds the table for the given ORMs, ordered from best to worst in the `sortBy` row.
 *
 * Places and bars compare only the given ORMs, so they change when the visitor hides an ORM.
 *
 * @param {Results} results
 * @param {string[]} orms
 * @param {string} [sortBy]
 * @returns {Table}
 */
export function buildTable(results, orms, sortBy = "total") {
  const operations = [...new Set(results.rows.map((row) => row.operation))];
  const groups = operations.map((operation) => {
    const sizes = results.rows.filter((row) => row.operation === operation);
    return {
      operation,
      subtotal: buildRow(operation, sizes, orms),
      rows: sizes.map((row) => ({
        ...buildRow(`${operation}-${row.size}`, [row], orms),
        size: row.size,
        description: row.description,
      })),
    };
  });
  const totals = [
    { ...buildRow("total", results.rows, orms), label: "Total time" },
    { ...buildRow("queries", results.rows, orms, "queries"), label: "Total queries" },
  ];

  const sortRow = listRows({ totals, groups }).find((row) => row.id === sortBy);
  if (!sortRow) throw new Error(`Unknown sort row ${sortBy}`);
  return { orms: sortOrms(sortRow, orms), totals, groups };
}

/**
 * Returns the ORMs that the README and the page's default view show.
 *
 * @param {Results} results
 * @returns {string[]}
 */
export function headlineOrms(results) {
  return Object.keys(results.orms).filter((orm) => results.orms[orm].headline);
}

/**
 * Lists every row that can sort the table.
 *
 * @param {Pick<Table, "totals" | "groups">} table
 * @returns {TableRow[]}
 */
export function listRows(table) {
  return [...table.totals, ...table.groups.flatMap((group) => [group.subtotal, ...group.rows])];
}

/**
 * Sums each ORM's cells over `rows`, and ranks the ORMs by time or by query count. The lowest value is the best.
 *
 * @param {string} id
 * @param {ResultRow[]} rows
 * @param {string[]} orms
 * @param {"ms" | "queries"} [metric]
 * @returns {TableRow}
 */
function buildRow(id, rows, orms, metric = "ms") {
  const sums = orms.flatMap((orm) => {
    const found = rows.flatMap((row) => row.orms[orm] ?? []);
    if (found.length === 0) return [];
    const ms = sum(found.map((cell) => cell.ms));
    const queries = sum(found.map((cell) => cell.queries));
    const chars = sum(found.map((cell) => cell.chars));
    return [{ orm, ms, queries, chars, partial: found.length < rows.length }];
  });

  // Leave partial sums out of the ranking. They cover less work, so their times and query counts are too low.
  // I.e. when an ORM fails `bulkLoad` at size 100, its sum for sizes 1 and 10 could beat the full sums.
  const ranked = sums.filter((cell) => !cell.partial);
  // Partial sums still get a bar, so include them here. Otherwise, a high partial sum could overflow its bar.
  const highest = Math.max(...sums.map((cell) => cell[metric]));

  /** @type {Record<string, TableCell>} */
  const cells = {};
  for (const { orm, ...cell } of sums) {
    const better = ranked.filter((other) => other[metric] < cell[metric]).length;
    const worse = ranked.filter((other) => other[metric] > cell[metric]).length;
    // An ORM's place is one more than the number of ORMs with a lower value, so tied ORMs share a place.
    // I.e. two ORMs with 264 queries are both #2, and the next ORM is #4.
    const place = cell.partial ? undefined : better + 1;
    cells[orm] = {
      ...cell,
      place,
      tone: cell.partial ? "none" : toneFor(better, worse),
      bar: cell[metric] / highest,
      ...describeCell(cell, place, metric),
    };
  }
  return { id, cells };
}

/**
 * Writes a cell's text, with the ranked value in `label` and the other values in `detail`.
 *
 * @param {Cell} cell
 * @param {number | undefined} place - Undefined for a partial sum.
 * @param {"ms" | "queries"} metric
 */
function describeCell(cell, place, metric) {
  const size = formatSize(cell.chars);
  const [value, detail] =
    metric === "ms"
      ? [`${cell.ms.toFixed(1)}ms`, `#q=${cell.queries} ${size}`]
      : [`${cell.queries} queries`, `${size} of SQL`];
  return { label: place ? `#${place} ${value}` : `${value} partial`, detail };
}

/**
 * Orders ORMs by their place in `row`. ORMs without a place go last.
 *
 * @param {TableRow} row
 * @param {string[]} orms
 * @returns {string[]}
 */
function sortOrms(row, orms) {
  /** @param {string} orm */
  function placeOf(orm) {
    return row.cells[orm]?.place ?? orms.length + 1;
  }
  return [...orms].sort((a, b) => placeOf(a) - placeOf(b));
}

/**
 * Highlights the two best and the two worst places in a row. ORMs that tie get the same highlight.
 *
 * @param {number} better - How many ORMs beat this one.
 * @param {number} worse - How many ORMs this one beats.
 * @returns {Tone}
 */
function toneFor(better, worse) {
  // Check the ends first. When two ORMs tie behind one winner, both have `better` = 1 and `worse` = 0, and get "last".
  if (better === 0) return "first";
  if (worse === 0) return "last";
  if (better === 1) return "second";
  if (worse === 1) return "secondLast";
  return "none";
}

/** @param {number[]} values */
function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * Formats the total length of a cell's SQL, i.e. `380b` or `2kb`.
 *
 * @param {number} chars
 */
function formatSize(chars) {
  return chars < 1024 ? `${Math.round(chars)}b` : `${Math.round(chars / 1024)}kb`;
}
