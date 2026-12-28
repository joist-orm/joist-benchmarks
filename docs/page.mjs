import { buildTable, headlineOrms, listRows } from "./table.mjs";

/** @import { OrmInfo, Results, Table, TableCell, TableRow } from "./table.mjs" */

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

  byId("show-default").onclick = () => update({ orms: headlineOrms(results) });
  byId("show-prisma").onclick = () => {
    // I.e. `prisma_v6`, `prisma_v7`, and `prisma_v8`.
    update({ orms: Object.keys(results.orms).filter((orm) => orm.startsWith("prisma")) });
  };
  byId("show-all").onclick = () => update({ orms: Object.keys(results.orms) });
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
 * Draws the totals, and then one `tbody` per operation, with its subtotal above its sizes.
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
    const { operation, subtotal, rows } = group;
    const open = !view.collapsed.includes(operation);
    const toggle = el("button", { type: "button", id: `toggle-${operation}` }, `${open ? "▾" : "▸"} ${operation}`);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.onclick = () => {
      const others = view.collapsed.filter((other) => other !== operation);
      update({ collapsed: open ? [...others, operation] : others });
    };

    const summary = drawRow(table.orms, subtotal, toggle, "all", "All sizes", view.sort, onSort);
    summary.className = "summary";
    const sizes = rows.map((row) => {
      // Leave the operation blank, so that the sizes look like children of the subtotal row and not like its siblings.
      return drawRow(table.orms, row, "", String(row.size), row.description, view.sort, onSort);
    });
    return el("tbody", {}, summary, ...(open ? sizes : []));
  });

  const totals = table.totals.map((total) => {
    const row = drawRow(table.orms, total, total.label, "all", "All operations", view.sort, onSort);
    row.className = "summary";
    return row;
  });
  return [el("tbody", {}, ...totals), ...groups];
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
 */
function drawRow(orms, row, operation, size, description, sort, onSort) {
  const sorted = sort === row.id;
  const button = el("button", { type: "button", id: `sort-${row.id}` }, sorted ? `${size} ▶` : size);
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
    ...orms.map((orm) => drawCell(row.cells[orm])),
  );
}

/** @param {TableCell | undefined} cell - Undefined when the ORM has no result at any size in the row. */
function drawCell(cell) {
  if (cell === undefined) return el("td", { className: "cell" }, "N/A");

  const fill = el("div", {});
  fill.style.width = `${cell.bar * 100}%`;
  const td = el(
    "td",
    { className: "cell" },
    el("div", { className: cell.tone }, cell.label),
    el("div", { className: "bar" }, fill),
    el("div", {}, cell.detail),
  );
  if (cell.partial) td.title = "This ORM failed at least one size, so it isn't ranked.";
  return td;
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
    orms: orms ? Object.keys(results.orms).filter((orm) => orms.includes(orm)) : headlineOrms(results),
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
  if (view.orms.join() !== headlineOrms(results).join()) params.push(`orms=${view.orms.join(",")}`);
  if (view.sort !== "total") params.push(`sort=${view.sort}`);
  if (view.collapsed.length > 0) params.push(`collapsed=${view.collapsed.join(",")}`);
  // Join by hand, because `URLSearchParams` would turn each comma into `%2C`.
  history.replaceState(null, "", params.length > 0 ? `?${params.join("&")}` : location.pathname);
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
