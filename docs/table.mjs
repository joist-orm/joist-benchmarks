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
 * One distinct SQL statement. The ORM ran it `calls` times, and `chars` is the length of one call's SQL.
 *
 * `html` is the highlighted SQL. It can show much less SQL than `chars` counts, because `highlightSql` in
 * `details.ts` folds repeated rows and parameters.
 *
 * @typedef {{ calls: number, chars: number, html: string }} Statement
 */

/**
 * One ORM's code for an operation, with its SQL at each size, i.e. `sizes[100]`.
 *
 * `html` is the highlighted `run` method. `path` is the whole file,
 * i.e. `packages/benchmark-joist-v2/src/bulk-load.ts`.
 *
 * @typedef {{ path: string, html: string, sizes: Record<string, Statement[]> }} OperationDetails
 */

/**
 * The code and the SQL behind each cell, as stored in `details.json`. The keys are the ORM and then the operation,
 * i.e. `details.joist_v2.bulkLoad`.
 *
 * @typedef {Record<string, Record<string, OperationDetails>>} Details
 */

/**
 * A cell that is ready to render.
 *
 * `partial` marks a sum that is missing at least one size. A partial cell has no `place` (see `buildRow`).
 * `tone` highlights the two fastest and two slowest ORMs. Every other cell, including a partial one, has `none`.
 * `bar` compares the cell to the row's slowest time, i.e. 0.5 for half as long.
 * `label` is the text above the bar, i.e. `#1 12.3ms`, or `12.3ms partial` for a partial sum.
 * `detail` is the text below the bar. I.e. `#q=7 2kb` means 7 queries with 2kb of SQL.
 * `detailTone` highlights the two ORMs with the fewest queries, and the two with the most. Only the total row uses it.
 *
 * @typedef {"first" | "second" | "secondLast" | "last" | "none"} Tone
 * @typedef {Cell & {
 *   partial: boolean, place: number | undefined, tone: Tone, bar: number, label: string, detail: string, detailTone: Tone
 * }} TableCell
 */

/**
 * To sort by a row, pass its `id` to `buildTable` as `sortBy`, i.e. `bulkLoad-100`, or `bulkLoad` for its subtotal.
 * `total` sums every operation at every size.
 *
 * @typedef {{ id: string, cells: Record<string, TableCell> }} TableRow
 * @typedef {TableRow & { size: number, description: string }} SizeRow
 * @typedef {{ operation: string, subtotal: TableRow, rows: SizeRow[] }} TableGroup
 * @typedef {{ orms: string[], total: TableRow, groups: TableGroup[] }} Table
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
  // Only highlight the query counts here, because two highlighted lines in every row would be hard to scan.
  const total = buildRow("total", results.rows, orms, true);

  const sortRow = listRows({ total, groups }).find((row) => row.id === sortBy);
  if (!sortRow) throw new Error(`Unknown sort row ${sortBy}`);
  return { orms: sortOrms(sortRow, orms), total, groups };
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
 * @param {Pick<Table, "total" | "groups">} table
 * @returns {TableRow[]}
 */
export function listRows(table) {
  return [table.total, ...table.groups.flatMap((group) => [group.subtotal, ...group.rows])];
}

/**
 * Formats the length of some SQL, i.e. `380b` or `2kb`.
 *
 * @param {number} chars
 * @returns {string}
 */
export function formatSize(chars) {
  return chars < 1024 ? `${Math.round(chars)}b` : `${Math.round(chars / 1024)}kb`;
}

/**
 * Sums each ORM's cells over `rows`, and ranks the ORMs by time. The lowest time is the best.
 *
 * @param {string} id
 * @param {ResultRow[]} rows
 * @param {string[]} orms
 * @param {boolean} [highlightQueries] - Also ranks the query counts, to set each cell's `detailTone`.
 * @returns {TableRow}
 */
function buildRow(id, rows, orms, highlightQueries = false) {
  const sums = orms.flatMap((orm) => {
    const found = rows.flatMap((row) => row.orms[orm] ?? []);
    if (found.length === 0) return [];
    const ms = sum(found.map((cell) => cell.ms));
    const queries = sum(found.map((cell) => cell.queries));
    const chars = sum(found.map((cell) => cell.chars));
    return [{ orm, ms, queries, chars, partial: found.length < rows.length }];
  });

  // Leave partial sums out of the ranking. They cover less work, so they would look faster than they are.
  // I.e. when an ORM fails `bulkLoad` at size 100, its sum for sizes 1 and 10 could beat the full sums.
  const ranked = sums.filter((cell) => !cell.partial);
  // Partial sums still get a bar, so include them here. Otherwise, a high partial sum could overflow its bar.
  const slowest = Math.max(...sums.map((cell) => cell.ms));

  /** @type {Record<string, TableCell>} */
  const cells = {};
  for (const { orm, ...cell } of sums) {
    const { place, tone } = rank(cell, ranked, "ms");
    const time = `${cell.ms.toFixed(1)}ms`;
    cells[orm] = {
      ...cell,
      place,
      tone,
      bar: cell.ms / slowest,
      label: place ? `#${place} ${time}` : `${time} partial`,
      detail: `#q=${cell.queries} ${formatSize(cell.chars)}`,
      detailTone: highlightQueries ? rank(cell, ranked, "queries").tone : "none",
    };
  }
  return { id, cells };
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
 * Ranks a cell for one metric. The two lowest values are the best, and the two highest are the worst.
 *
 * @param {Cell & { partial: boolean }} cell
 * @param {Cell[]} ranked - The row's cells, without any partial sums.
 * @param {"ms" | "queries"} metric
 * @returns {{ place: number | undefined, tone: Tone }}
 */
function rank(cell, ranked, metric) {
  if (cell.partial) return { place: undefined, tone: "none" };
  const better = ranked.filter((other) => other[metric] < cell[metric]).length;
  const worse = ranked.filter((other) => other[metric] > cell[metric]).length;
  // Tied ORMs share a place, i.e. two ORMs at 11.06ms are both #2, and the next ORM is #4.
  // An ORM at 11.13ms also shows `11.1ms`, but it doesn't tie with them.
  return { place: better + 1, tone: toneFor(better, worse) };
}

/**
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
