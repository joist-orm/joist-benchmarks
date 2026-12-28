import { buildTable, drivers, formatSize, listRows } from "./table.mjs";

/** @import { Details, OperationDetails, Results, SizeRow, Statement, Table, TableCell, TableRow } from "./table.mjs" */

/**
 * The visitor's choices. `orms` lists the visible columns, `sort` is a row id from `buildTable`, and `collapsed`
 * lists the operations with hidden sizes.
 *
 * @typedef {{ orms: string[], sort: string, collapsed: string[] }} View
 */

await main();

/** Loads the results, and redraws the table whenever the visitor changes the view. */
async function main() {
  const run = byId("run");
  /** @type {Results} */
  let results;
  try {
    const response = await fetch("./results.json");
    if (!response.ok) throw new Error(`results.json returned ${response.status}`);
    results = await response.json();
  } catch (error) {
    run.setAttribute("role", "alert");
    run.textContent = `Could not load the results: ${error}`;
    return;
  }

  run.textContent = `${results.date}, Node ${results.node}, ${results.latency}ms latency`;
  byId("results").hidden = false;
  const view = readView(results);

  /**
   * Applies the visitor's change, saves it to the URL, and redraws the table.
   *
   * @param {Partial<View>} change
   */
  function update(change) {
    Object.assign(view, change);
    writeView(results, view);
    draw(results, view, update);
  }

  const orms = Object.keys(results.orms);
  byId("show-default").onclick = () => update({ orms: latestVersions(results) });
  byId("show-joist").onclick = () => update({ orms: orms.filter((orm) => orm.startsWith("joist_")) });
  byId("show-prisma").onclick = () => update({ orms: orms.filter((orm) => orm.startsWith("prisma_")) });
  byId("show-drivers").onclick = () => update({ orms: orms.filter((orm) => drivers.includes(orm)) });
  byId("show-all").onclick = () => update({ orms });
  byId("toggle-all").onclick = () => {
    const operations = buildTable(results, []).groups.map((group) => group.operation);
    update({ collapsed: view.collapsed.length > 0 ? [] : operations });
  };
  draw(results, view, update);
}

/**
 * Redraws the ORM checkboxes and the table.
 *
 * @param {Results} results
 * @param {View} view
 * @param {(change: Partial<View>) => void} update
 */
function draw(results, view, update) {
  // `replaceChildren` removes the focused button or checkbox, so a keyboard user would lose their place.
  // Remember its id, and focus its replacement after we redraw.
  const focusedId = document.activeElement?.id;

  byId("orms").replaceChildren(
    ...Object.entries(results.orms).map(([orm, info]) => {
      const checked = view.orms.includes(orm);
      const input = el("input", { type: "checkbox", id: `orm-${orm}`, checked });
      input.onchange = () => {
        // Keep the order of `results.orms`, so that `writeView` can compare the choice to the default.
        const orms = Object.keys(results.orms);
        update({ orms: orms.filter((other) => (other === orm ? !checked : view.orms.includes(other))) });
      };
      return el("label", {}, input, ` ${orm} `, el("small", {}, info.version));
    }),
  );
  byId("toggle-all").textContent = view.collapsed.length > 0 ? "Expand all" : "Collapse all";

  const table = buildTable(results, view.orms, view.sort);
  byId("table").replaceChildren(drawHead(results, table), ...drawBodies(table, view, update));

  if (focusedId) document.getElementById(focusedId)?.focus();
}

/**
 * @param {Results} results
 * @param {Table} table
 */
function drawHead(results, table) {
  const labels = ["Operation", "Size", "Description"].map((label) => el("th", { scope: "col" }, label));
  const orms = table.orms.map((orm) => {
    const info = results.orms[orm];
    return el("th", { scope: "col", className: "orm" }, orm, el("small", {}, `${info.library} ${info.version}`));
  });
  return el("thead", {}, el("tr", {}, ...labels, ...orms));
}

/**
 * Draws the total, and then one `tbody` per operation, with a heading row above its sizes.
 *
 * @param {Table} table
 * @param {View} view
 * @param {(change: Partial<View>) => void} update
 */
function drawBodies(table, view, update) {
  /** @param {string} sort */
  function onSort(sort) {
    update({ sort });
  }

  const groups = table.groups.map((group) => {
    const { operation, rows } = group;
    const open = !view.collapsed.includes(operation);
    const toggle = el("button", { type: "button", id: `toggle-${operation}` }, `${open ? "▾" : "▸"} ${operation}`);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.onclick = () => {
      const others = view.collapsed.filter((other) => other !== operation);
      update({ collapsed: open ? [...others, operation] : others });
    };

    // Span the size, the description, and every ORM with one empty cell. Only the first cell stays in view while the
    // visitor scrolls sideways, so the toggle needs its own cell.
    const empty = el("td", { colSpan: 2 + table.orms.length });
    const heading = el("tr", { className: "heading" }, el("td", {}, toggle), empty);
    const sizes = rows.map((row) => {
      // Leave the operation blank, so that the sizes look like children of the heading row and not like its siblings.
      return drawRow(table.orms, row, "", String(row.size), row.description, view.sort, onSort, (orm) => {
        showDetails(orm, operation, row);
      });
    });
    return el("tbody", {}, heading, ...(open ? sizes : []));
  });

  const total = drawRow(table.orms, table.total, "Total", "all", "All operations", view.sort, onSort);
  total.className = "heading";
  return [el("tbody", {}, total), ...groups];
}

/**
 * Draws a row whose size is a button that sorts the ORM columns by that row.
 *
 * @param {string[]} orms
 * @param {TableRow} row
 * @param {Node | string} operation
 * @param {string} size
 * @param {string} description
 * @param {string} sort - The id of the row that currently sorts the columns.
 * @param {(id: string) => void} onSort
 * @param {(orm: string) => void} [onDetails] - Opens an ORM's code and SQL. Undefined for the total,
 *   because it sums every operation and `details.json` stores the SQL of each size separately.
 */
function drawRow(orms, row, operation, size, description, sort, onSort, onDetails) {
  const sorted = sort === row.id;
  const button = el("button", { type: "button", className: "sort", id: `sort-${row.id}` }, sorted ? `${size} ▶` : size);
  // The visible label is only a size, i.e. 100, so give screen readers the full row id.
  button.setAttribute("aria-label", `Sort ORMs by ${row.id}`);
  button.onclick = () => onSort(row.id);
  const sizeCell = el("th", { scope: "row" }, button);
  if (sorted) sizeCell.setAttribute("aria-sort", "ascending");

  return el(
    "tr",
    {},
    el("td", {}, operation),
    sizeCell,
    el("td", { className: "description" }, description),
    ...orms.map((orm) => drawCell(row.cells[orm], `${orm} ${row.id}`, onDetails && (() => onDetails(orm)))),
  );
}

/**
 * @param {TableCell | undefined} cell - Undefined when the ORM has no result in the row.
 * @param {string} name - The ORM and the row id, i.e. `joist_v2 bulkLoad-100`.
 * @param {() => void} [onDetails] - Undefined for the total.
 */
function drawCell(cell, name, onDetails) {
  if (cell === undefined) return el("td", { className: "cell" }, "N/A");

  const fill = el("div", {});
  fill.style.width = `${cell.bar * 100}%`;
  const detail = el("div", {}, el("span", { className: cell.detailTone }, cell.detail));
  if (onDetails) {
    const more = el("button", { type: "button", className: "more" }, "…");
    more.setAttribute("aria-label", `Show the code and SQL for ${name}`);
    more.onclick = onDetails;
    detail.append(" ", more);
  }
  const td = el(
    "td",
    { className: "cell" },
    el("div", { className: cell.tone }, cell.label),
    el("div", { className: "bar" }, fill),
    detail,
  );
  if (cell.partial) td.title = "This ORM failed at least one size, so its total isn't ranked.";
  return td;
}

/** @type {Promise<Details> | undefined} */
let detailsRequest;

/** Loads `details.json`, and reuses it for later dialogs. */
function loadDetails() {
  // This file is much larger than `results.json`, so only load it when a visitor opens a dialog.
  detailsRequest ??= fetchDetails().catch((error) => {
    // `??=` would keep reusing the failed request, so clear it to let the next dialog try again.
    detailsRequest = undefined;
    throw error;
  });
  return detailsRequest;
}

/** @returns {Promise<Details>} */
async function fetchDetails() {
  const response = await fetch("./details.json");
  if (!response.ok) throw new Error(`details.json returned ${response.status}`);
  return response.json();
}

/**
 * Opens a dialog with an ORM's code and SQL for one operation, at the size in `row`.
 *
 * @param {string} orm
 * @param {string} operation
 * @param {SizeRow} row
 */
async function showDetails(orm, operation, row) {
  const dialog = /** @type {HTMLDialogElement} */ (byId("details"));
  const cell = row.cells[orm];
  const close = el("button", { type: "button" }, "Close");
  close.onclick = () => dialog.close();
  const body = el("div", { className: "panes" }, el("p", {}, "Loading…"));
  dialog.replaceChildren(
    el("header", {}, el("h2", { id: "details-title" }, `${orm} ${operation}, size ${row.size}`), close),
    el("p", { className: "hint" }, row.description),
    el("p", {}, el("span", { className: cell.tone }, cell.label), ` ${cell.detail}`),
    body,
  );
  dialog.showModal();
  dialog.scrollTop = 0;

  try {
    const details = (await loadDetails())[orm]?.[operation];
    const statements = details?.sizes[row.size];
    if (!statements) throw new Error(`details.json has no ${orm} ${row.id}`);
    body.replaceChildren(...drawDetails(details, statements));
  } catch (error) {
    body.replaceChildren(el("p", { role: "alert" }, `Could not show the code and SQL: ${error}`));
  }
}

/**
 * Draws the dialog's code and SQL sections, with the call count and length above each statement.
 *
 * @param {OperationDetails} details
 * @param {Statement[]} statements
 */
function drawDetails(details, statements) {
  const href = `https://github.com/joist-orm/joist-benchmarks/blob/main/${details.path}`;
  // `benchmark --save` used highlight.js to escape the code and the SQL, so their HTML is safe to insert.
  // I.e. the browser shows `Map<number, any[]>` as text, and doesn't read `<number` as a tag.
  const code = el("pre", {}, el("code", { innerHTML: details.html }));
  const sql = statements.map((statement) => {
    const size = `${statement.calls}× ${formatSize(statement.chars)}`;
    return el("figure", {}, el("figcaption", {}, size), el("pre", {}, el("code", { innerHTML: statement.html })));
  });
  // Each section scrolls on its own, so make them focusable for visitors who scroll with the keyboard.
  return [
    el("section", { tabIndex: 0 }, el("h3", {}, "Code ", el("a", { href }, "View the full file")), code),
    el("section", { tabIndex: 0 }, el("h3", {}, "SQL"), ...sql),
  ];
}

/**
 * Reads the view from the URL, i.e. `?orms=joist_v2,prisma_v8&sort=bulkLoad-100&collapsed=simpleCreate`.
 *
 * An old link can name an ORM or a row that is missing from a newer run, so this ignores unknown names.
 *
 * @param {Results} results
 * @returns {View}
 */
function readView(results) {
  const params = new URLSearchParams(location.search);
  const orms = params.get("orms")?.split(",");
  const collapsed = params.get("collapsed")?.split(",") ?? [];
  const sort = params.get("sort");

  const table = buildTable(results, []);
  return {
    orms: orms ? Object.keys(results.orms).filter((orm) => orms.includes(orm)) : latestVersions(results),
    sort: listRows(table).find((row) => row.id === sort)?.id ?? "total",
    collapsed: table.groups.map((group) => group.operation).filter((operation) => collapsed.includes(operation)),
  };
}

/**
 * Writes the view to the URL so that the visitor can share it. The URL leaves out any default choices.
 *
 * @param {Results} results
 * @param {View} view
 */
function writeView(results, view) {
  const params = [];
  if (view.orms.join() !== latestVersions(results).join()) params.push(`orms=${view.orms.join(",")}`);
  if (view.sort !== "total") params.push(`sort=${view.sort}`);
  if (view.collapsed.length > 0) params.push(`collapsed=${view.collapsed.join(",")}`);
  // Join by hand, because `URLSearchParams` would turn each comma into `%2C`.
  history.replaceState(null, "", params.length > 0 ? `?${params.join("&")}` : location.pathname);
}

/**
 * Returns the default columns for the interactive table: the README's ORMs plus Joist Next configurations.
 * @param {Results} results
 */
function latestVersions(results) {
  return Object.keys(results.orms).filter((orm) => results.orms[orm].headline || orm.startsWith("joist_next"));
}

/** @param {string} id */
function byId(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no #${id}`);
  return element;
}

/**
 * Creates an element with the given properties and children.
 *
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Partial<HTMLElementTagNameMap[K]>} props
 * @param {...(Node | string)} children
 * @returns {HTMLElementTagNameMap[K]}
 */
function el(tag, props, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}
