import fs from "fs/promises";
import hljs from "highlight.js/lib/core";
import pgsql from "highlight.js/lib/languages/pgsql";
import typescript from "highlight.js/lib/languages/typescript";
import type { Details } from "../../../docs/table.mjs";
import type { BenchmarkResult, OrmConfig } from "./benchmark.ts";

hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("pgsql", pgsql);

/** The highlighted code for each ORM and operation, i.e. `code.joist_v2.bulkLoad`. */
type Code = Record<string, Record<string, { path: string; html: string }>>;

/** Read and highlight the `run` method of every operation, for the dialogs on the GitHub Pages site. */
export async function readCode(orms: Record<string, OrmConfig>, ormNames: string[], ops: string[]): Promise<Code> {
  const code: Code = {};
  for (const orm of ormNames) {
    code[orm] = {};
    for (const op of ops) code[orm][op] = await readRunMethod(orms[orm].workspace, op);
  }
  return code;
}

/** Combine the code from `readCode` with the SQL that each ORM ran. */
export function buildDetails(code: Code, results: BenchmarkResult[]): Details {
  const details: Details = {};
  for (const { operation, size, orms } of results) {
    for (const [orm, { statements }] of Object.entries(orms)) {
      const operations = (details[orm] ??= {});
      // Every size runs the same code, so only add it once.
      operations[operation] ??= { ...code[orm][operation], sizes: {} };
      operations[operation].sizes[size] = statements.map(({ calls, sql }) => {
        return { calls, chars: sql.length, html: highlightSql(sql) };
      });
    }
  }
  return details;
}

/** Read and highlight an operation's `run` method. We only time `run`, so this leaves out setup like `beforeEach`. */
async function readRunMethod(workspace: string, operation: string): Promise<{ path: string; html: string }> {
  // Each operation has its own file with a kebab-case name. I.e. `bulkLoad` is in `bulk-load.ts`.
  const file = operation.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const path = `packages/${workspace}/src/${file}.ts`;
  const source = await fs.readFile(`../../${path}`, "utf8");

  // Each operation is a top-level object, so its methods start and end with two spaces of indentation.
  // The code inside `run` has more indentation, so the first `},` with two spaces is the end of `run`.
  const run = source.match(/^  (async run\([^]*?^  }),$/m)?.[1];
  if (!run) throw new Error(`Could not find the run method in ${path}`);
  const code = run.replace(/^  /gm, "");
  return { path, html: hljs.highlight(code, { language: "typescript" }).value };
}

/** Turn a statement's SQL into short, highlighted HTML for the dialogs on the GitHub Pages site. */
function highlightSql(sql: string): string {
  return hljs.highlight(breakAfterCte(foldParams(sql)), { language: "pgsql" }).value;
}

/**
 * Replace repeated rows and parameters with a SQL comment that says how many there were.
 *
 * I.e. TypeORM inserts 10,000 reviews with 419kb of SQL, which becomes one row and `+ 9,999 more rows`.
 */
function foldParams(sql: string): string {
  // Match a row and the rows after it, i.e. `($1, $2), ($3, $4)`. Only fold rows that differ by parameter number.
  const rows = sql.replace(/(\([^()]*\))((?:\s*,\s*\([^()]*\))+)/g, (all: string, first: string, rest: string) => {
    const others = rest.match(/\([^()]*\)/g) ?? [];
    const same = others.every((row) => withoutNumbers(row) === withoutNumbers(first));
    return same ? `${first} /* + ${others.length.toLocaleString("en-US")} more rows */` : all;
  });
  // Match 10 or more parameters, i.e. `IN ($1, $2, ...)`. Our widest row has 7 columns, so this keeps rows whole.
  return rows.replace(/(\$\d+)((?:\s*,\s*\$\d+){9,})/g, (_, first: string, rest: string) => {
    return `${first} /* + ${(rest.split("$").length - 1).toLocaleString("en-US")} more params */`;
  });
}

/**
 * Start a new line after a statement's `WITH` clause, so that readers can quickly see what the statement does.
 *
 * I.e. Joist's `WITH data AS (...) INSERT INTO book ...` becomes two lines, and the second starts with `INSERT`.
 */
function breakAfterCte(sql: string): string {
  // Other statements already start with their main keyword. Without this check, we would also split
  // `INSERT INTO book (id) SELECT ...` before its `SELECT`.
  if (!/^\s*WITH\b/i.test(sql)) return sql;

  // Break at the first `)` that comes right before a keyword. In Joist's SQL, this `)` ends the `WITH` clause,
  // because the clause only contains a simple `SELECT unnest(...)`. A later match is part of the main statement,
  // i.e. the `SELECT` in `INSERT INTO book (id) SELECT * FROM data`, so it stays on its line.
  return sql.replace(/\)\s+(?=(INSERT|UPDATE|DELETE|SELECT)\b)/i, ")\n");
}

/** Remove the parameter numbers, i.e. `($1, $2)` and `($3, $4)` both become `($, $)`. */
function withoutNumbers(sql: string): string {
  return sql.replace(/\$\d+/g, "$");
}
