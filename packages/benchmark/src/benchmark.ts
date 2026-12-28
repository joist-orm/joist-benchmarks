import {
  booleanArgument,
  enumArrayArgument,
  numberArgument,
  numberArrayArgument,
  parseCliArguments,
} from "@cloud-copilot/cli";
import * as drizzle from "benchmark-drizzle";
import * as joist_next from "benchmark-joist-next";
import * as joist_v1 from "benchmark-joist-v1";
import * as joist_v2 from "benchmark-joist-v2";
import * as mikro from "benchmark-mikroorm";
import * as node_pg from "benchmark-node-pg";
import * as postgres_js from "benchmark-postgres";
import * as postgrejs from "benchmark-postgrejs";
import * as prisma_v6 from "benchmark-prisma-v6";
import * as prisma_v7 from "benchmark-prisma-v7";
import * as prisma_v8 from "benchmark-prisma-v8";
import * as typeorm from "benchmark-typeorm";
import Table from "cli-table3";
import colors from "colors";
import fs from "fs/promises";
import { findPackageJSON } from "node:module";
import postgres from "postgres";
import { type AllOperations, type Context, expectedChecksum, getDatabaseUrl, getData, operations } from "seed-data";
import { buildTable, type Details, drivers, type Results, type TableCell, type Tone } from "../../../docs/table.mjs";
import { buildDetails, readCode } from "./details.ts";
import { renderSvg } from "./svg.ts";
import { setToxiproxyLatency } from "./toxi-init.ts";

export type OrmConfig = {
  getContext: () => Promise<any>;
  getOperations: () => AllOperations<any>;
  workspace: string;
  library: string;
  headline?: true;
};

/**
 * The ORMs to benchmark.
 *
 * `workspace` and `library` tell us which installed version each ORM ran with. `headline` marks the latest
 * stable version of each ORM, because the README only has room for these.
 *
 * The `_preload` entries run the same Joist version with its `JsonAggregatePreloader` plugin, which loads an entity
 * and its relations in one query.
 */
const orms: Record<string, OrmConfig> = {
  // Low level drivers
  node_pg: {
    getContext: node_pg.getContext,
    getOperations: node_pg.getOperations,
    workspace: "benchmark-node-pg",
    library: "pg",
  },
  node_pg_serial: {
    getContext: () => node_pg.getContext(false),
    getOperations: node_pg.getOperations,
    workspace: "benchmark-node-pg",
    library: "pg",
  },
  postgres_js: {
    getContext: postgres_js.getContext,
    getOperations: postgres_js.getOperations,
    workspace: "benchmark-postgres",
    library: "postgres",
  },
  postgrejs: {
    getContext: postgrejs.getContext,
    getOperations: postgrejs.getOperations,
    workspace: "benchmark-postgrejs",
    library: "postgrejs",
  },
  postgrejs_serial: {
    getContext: () => postgrejs.getContext(false),
    getOperations: postgrejs.getOperations,
    workspace: "benchmark-postgrejs",
    library: "postgrejs",
  },
  // High level orms
  typeorm: {
    getContext: typeorm.getContext,
    getOperations: typeorm.getOperations,
    workspace: "benchmark-typeorm",
    library: "typeorm",
    headline: true,
  },
  mikro: {
    getContext: mikro.getContext,
    getOperations: mikro.getOperations,
    workspace: "benchmark-mikroorm",
    library: "@mikro-orm/core",
    headline: true,
  },
  prisma_v6: {
    getContext: prisma_v6.getContext,
    getOperations: prisma_v6.getOperations,
    workspace: "benchmark-prisma-v6",
    library: "@prisma/client",
  },
  prisma_v7: {
    getContext: prisma_v7.getContext,
    getOperations: prisma_v7.getOperations,
    workspace: "benchmark-prisma-v7",
    library: "@prisma/client",
  },
  prisma_v8: {
    getContext: prisma_v8.getContext,
    getOperations: prisma_v8.getOperations,
    workspace: "benchmark-prisma-v8",
    library: "@prisma/orm-postgres",
    headline: true,
  },
  drizzle: {
    getContext: drizzle.getContext,
    getOperations: drizzle.getOperations,
    workspace: "benchmark-drizzle",
    library: "drizzle-orm",
    headline: true,
  },
  joist_next: {
    getContext: joist_next.getContext,
    getOperations: joist_next.getOperations,
    workspace: "benchmark-joist-next",
    library: "joist-orm",
  },
  joist_next_preload: {
    getContext: joist_next.getContextPreload,
    getOperations: joist_next.getOperations,
    workspace: "benchmark-joist-next",
    library: "joist-orm",
  },
  joist_v1: {
    getContext: joist_v1.getContext,
    getOperations: joist_v1.getOperations,
    workspace: "benchmark-joist-v1",
    library: "joist-orm",
  },
  joist_v2: {
    getContext: joist_v2.getContext,
    getOperations: joist_v2.getOperations,
    workspace: "benchmark-joist-v2",
    library: "joist-orm",
    headline: true,
  },
  joist_v2_preload: {
    getContext: joist_v2.getContextPreload,
    getOperations: joist_v2.getOperations,
    workspace: "benchmark-joist-v2",
    library: "joist-orm",
  },
};

const sql = postgres(getDatabaseUrl("driver"));

// I want a table of
// opOne_1    mikro | joist | etc. | fastest
// opOne_10   ...
// opTwo_1    ...
// opTwo_10   ...
export type BenchmarkResult = {
  operation: string;
  size: number;
  orms: Record<string, OrmResult>;
};

/**
 * One ORM's samples for an operation at one size.
 *
 * `queries` averages every sample, but `statements` only has the distinct SQL statements from the last one.
 * I.e. `prisma_v6` can average 102 queries, and have 101 calls in `statements`.
 */
type OrmResult = {
  durations: number[];
  queries: { count: number; chars: number };
  statements: { calls: number; sql: string }[];
};

// Track the connection pools to shutdown
const contexts: Map<string, Context> = new Map();

// How many times to run each operation; we'll take the average
const samples = 10;

// A wrong result invalidates the comparison, so the runner must stop before publishing it.
class ChecksumError extends Error {}

async function runBenchmark(
  ormKeys: string[],
  ops: string[],
  _sizes: number[] | undefined,
): Promise<BenchmarkResult[]> {
  const results: BenchmarkResult[] = [];
  for (const op of ops) {
    // Use the configured size, otherwise each operation has a default set of sizes
    const sizes = _sizes || (operations as any)[op].sizes;
    for (const size of sizes) {
      const row: Record<string, OrmResult> = {};
      const seedData = getData(size);
      const expected = expectedChecksum(op as keyof typeof operations, seedData);
      for (const [name, config] of Object.entries(orms)) {
        if (!ormKeys.includes(name)) continue;
        try {
          const ctx = contexts.get(name) ?? (await config.getContext());
          contexts.set(name, ctx);
          const o = config.getOperations()[op as keyof typeof operations];
          if (o) {
            console.log(`Running ${op} x ${name} x ${size}`);
            const runCtx = { ...ctx, size, seedData };
            // Loop to get some samples
            const durations: number[] = [];
            let queriesCount = 0;
            let queriesChars = 0;
            let statements: OrmResult["statements"] = [];
            for (const _ of Array(samples)) {
              // DELETE leaves dead rows and index entries that slow down later samples until PostgreSQL vacuums them.
              // Reset every adapter's tables before seeding, counting queries, or starting the timer.
              await sql`TRUNCATE book_tag, book_review, book, author, tag RESTART IDENTITY`;
              await o.beforeEach?.(runCtx);
              await sql`SELECT pg_stat_statements_reset()`;

              // Run the operation and measure the time taken
              const startTime = performance.now();
              const checksum = await o.run(runCtx);
              const endTime = performance.now();
              if (checksum !== expected) {
                throw new ChecksumError(`${name} ${op} x ${size}: expected checksum ${expected}, got ${checksum}`);
              }

              // Get the ORM's queries, and sort them by first use. The dialogs on the GitHub Pages site keep this
              // order, so a visitor can follow the operation step by step, i.e. from `BEGIN` to `COMMIT`.
              //
              // `stats_since` is the time when Postgres started counting a statement. We reset the counts before
              // each sample, so this is the time of the statement's first use in the current sample.
              //
              // Postgres can keep several entries for the same SQL text. Combine them by adding up their calls and
              // using their earliest `stats_since`.
              const stats = await sql`
                select sum(calls) as calls, query from pg_stat_statements
                where query not like '%pg_stat%' and query not like '%pg_catalog%'
                group by query
                order by min(stats_since)
              `;
              durations.push(endTime - startTime);
              queriesCount += stats.map((s) => Number(s.calls)).reduce(sum);
              queriesChars += stats.map((s) => Number(s.calls * s.query.length)).reduce(sum);
              statements = stats.map((s) => ({ calls: Number(s.calls), sql: s.query }));
              await fs.writeFile(
                `../../queries/${name}-${op}-${size}.sql`,
                stats.map((s) => `num=${s.calls} sql=${s.query}`).join("\n"),
              );
            }
            row[name] = {
              durations,
              queries: {
                count: Math.round(queriesCount / samples),
                chars: Math.round(queriesChars / samples),
              },
              statements,
            };
          }
        } catch (error) {
          if (error instanceof ChecksumError) throw error;
          console.error(`Error running benchmark for ${name} (${op}, size ${size}):`, error);
          console.log(`Skipping ${name} for this operation...`);
        }
      }
      results.push({ operation: op, size, orms: row });
    }
  }
  return results;
}

/** Print the results as a table, with the fastest ORMs on the left. */
function displayResults(results: Results): void {
  const { orms: ormNames, total, groups } = buildTable(results, Object.keys(results.orms));
  const table = new Table({
    head: ["Operation", "Size", "Description", ...ormNames.map((orm) => colors.cyan(orm))],
    colAligns: ["left", "right", "left", ...ormNames.map(() => "center" as const)],
    // The longest name, `joist_next_preload`, needs 18 characters and 2 of padding.
    colWidths: [15, 6, 50, ...ormNames.map(() => 20)],
    wordWrap: true,
  });

  for (const group of groups) {
    for (const row of group.rows) {
      const cells = ormNames.map((orm) => formatCell(row.cells[orm]));
      table.push([group.operation, row.size, row.description, ...cells]);
    }
  }

  // Print the total last, so that it is still on screen when a long table scrolls.
  table.push(["Total", "", "", ...ormNames.map((orm) => formatCell(total.cells[orm]))]);
  console.log(table.toString());
}

/** Format a cell as its value, bar, and detail lines. `cell` is undefined when the ORM has no result in the row. */
function formatCell(cell: TableCell | undefined): string {
  if (cell === undefined) return "N/A";
  // I.e. 5 filled characters for an ORM that took half as long as the slowest one.
  const barLength = Math.round(cell.bar * 10);
  const bar = "█".repeat(barLength) + "░".repeat(10 - barLength);
  return [toneColors[cell.tone](cell.label), bar, toneColors[cell.detailTone](cell.detail)].join("\n");
}

const toneColors: Record<Tone, (s: string) => string> = {
  first: colors.green.bold,
  second: colors.dim.green,
  secondLast: colors.dim.red,
  last: colors.red.bold,
  none: (s) => s,
};

/** Look up the installed version of each ORM's library. */
async function getOrmInfos(ormNames: string[]): Promise<Results["orms"]> {
  const entries = await Promise.all(
    ormNames.map(async (orm) => {
      const { workspace, library, headline = false } = orms[orm];
      return [orm, { library, version: await getInstalledVersion(workspace, library), headline }] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/** Average each ORM's samples into the rows of the table. */
function averageResults(results: BenchmarkResult[]): Results["rows"] {
  return results.map((result) => ({
    operation: result.operation,
    size: result.size,
    description: operations[result.operation as keyof typeof operations].description(result.size),
    orms: Object.fromEntries(
      Object.entries(result.orms).map(([orm, { durations, queries }]) => {
        // The tables show one decimal, but rank by this number. Keep a second decimal so that 12.31ms still
        // ranks ahead of 12.34ms. Further decimals only measure random variation.
        const ms = Number(averageMilliseconds(durations).toFixed(2));
        return [orm, { ms, queries: queries.count, chars: queries.chars }];
      }),
    ),
  }));
}

/** Return a library's installed version in one workspace, i.e. 1.294.0 for joist-orm in `benchmark-joist-v1`. */
async function getInstalledVersion(workspace: string, library: string): Promise<string> {
  // Start from the workspace, because each one can install its own version of the same library.
  const path = findPackageJSON(library, new URL(`../../${workspace}/package.json`, import.meta.url));
  if (!path) throw new Error(`Could not find ${library} in ${workspace}`);
  return JSON.parse(await fs.readFile(path, "utf8")).version;
}

/** Write `results.json` and `details.json` for the GitHub Pages site, and `results.svg` for the README. */
async function saveResults(results: Results, details: Details): Promise<void> {
  await fs.writeFile("../../docs/results.json", `${JSON.stringify(results, undefined, 2)}\n`);
  await fs.writeFile("../../docs/details.json", `${JSON.stringify(details, undefined, 2)}\n`);
  await fs.writeFile("../../docs/results.svg", renderSvg(results));
  console.log("Saved docs/results.json, docs/details.json, and docs/results.svg");
}

/** Replace complete ORM columns while keeping the other measurements and the date of the last full run. */
async function updateColumns(published: Results, results: Results, details: Details): Promise<void> {
  const publishedDetails: Details = JSON.parse(await fs.readFile("../../docs/details.json", "utf8"));

  // We replace all of an ORM's code and SQL together. Skipping a row would leave its old timing under a new version.
  const names = Object.keys(results.orms);
  if (published.rows.length !== results.rows.length) throw new Error("Benchmark rows changed; run a full --save");
  for (const row of published.rows) {
    const fresh = results.rows.find((r) => r.operation === row.operation && r.size === row.size);
    if (!fresh || fresh.description !== row.description) throw new Error("Benchmark rows changed; run a full --save");
    for (const name of names) {
      if (!fresh.orms[name]) throw new Error(`Missing ${name} ${row.operation} x ${row.size}; results unchanged`);
      row.orms[name] = fresh.orms[name];
    }
  }
  Object.assign(published.orms, results.orms);
  Object.assign(publishedDetails, details);
  await saveResults(published, publishedDetails);
}

/** Drop each ORM's two slowest durations as likely outliers. */
function dropOutliers(ormNames: string[], results: BenchmarkResult[]): BenchmarkResult[] {
  for (const result of results) {
    for (const ormName of ormNames) {
      const mine = result.orms[ormName];
      if (mine && mine.durations.length > 2) {
        // Sort descending and drop the two slowest
        mine.durations = [...mine.durations].sort((a, b) => b - a).slice(2);
      }
    }
  }
  return results;
}

async function runAllBenchmarks(): Promise<void> {
  const allOrms = Object.keys(orms);
  const cli = await parseCliArguments(
    "benchmark",
    {},
    {
      orm: enumArrayArgument({
        description: `ORMs and drivers to run (${allOrms.join(", ")})`,
        validValues: allOrms,
      }),
      op: enumArrayArgument({
        description: "operations to run (" + Object.keys(operations).join(", ") + ")",
        validValues: Object.keys(operations),
      }),
      size: numberArrayArgument({ description: "sizes to invoke each operation with" }),
      latency: numberArgument({ description: "latency of SQL operation in millis", defaultValue: 2 }),
      save: booleanArgument({
        character: "s",
        description: "publish all results to docs/, or update selected columns with --orm",
      }),
    },
    { expectOperands: false },
  );

  if (cli.args.save && (cli.args.op?.length || cli.args.size?.length)) {
    throw new Error("--save needs every operation and size for each selected ORM");
  }

  // Visitors can show the drivers on GitHub Pages, so `--save` includes them by default.
  const defaults = cli.args.save ? allOrms : allOrms.filter((orm) => !drivers.includes(orm));
  const ormNames = cli.args.orm?.length ? cli.args.orm : defaults;
  const ops = cli.args.op && cli.args.op.length > 0 ? cli.args.op : Object.keys(operations);
  // cli.args.size is `number[]` but I expected `number[] | undefined` b/c it doesn't have a default
  const sizes = cli.args.size && cli.args.size.length > 0 ? cli.args.size : undefined;
  // cli.args.latency is `number | undefined`, but I expected `number` b/c it has a default
  const latency = cli.args.latency ?? 2;

  // The table reports one Node version and latency for all columns. Check both before running any samples.
  let published: Results | undefined;
  if (cli.args.save && cli.args.orm?.length) {
    published = JSON.parse(await fs.readFile("../../docs/results.json", "utf8")) as Results;
    if (published.node !== process.versions.node || published.latency !== latency) {
      throw new Error(`Use Node ${published.node} and --latency ${published.latency}, or run a full --save`);
    }
  }

  console.log(colors.green("=== ORM BENCHMARKS ==="));
  console.log(colors.green("orms=") + ormNames);
  console.log(colors.green("ops=") + ops);
  console.log(colors.green("sizes=") + (sizes ?? "defaults"));
  console.log(colors.green("latency=") + latency);
  console.log("");
  await setToxiproxyLatency(latency);
  // Look up the versions and the code first, so that a failed lookup doesn't throw away a finished run.
  const ormInfos = await getOrmInfos(ormNames);
  const code = cli.args.save ? await readCode(orms, ormNames, ops) : undefined;
  const results = await runBenchmark(ormNames, ops, sizes);
  const summary: Results = {
    date: new Date().toISOString().slice(0, 10),
    node: process.versions.node,
    latency,
    orms: ormInfos,
    rows: averageResults(dropOutliers(ormNames, results)),
  };
  displayResults(summary);
  if (code) {
    const details = buildDetails(code, results);
    if (published) await updateColumns(published, summary, details);
    else await saveResults(summary, details);
  }
}

/** Given the durations (based on the number of samples), return the average in milliseconds. */
function averageMilliseconds(durations: number[]): number {
  return durations.length === 0 ? 0 : durations.reduce(sum) / durations.length;
}

const sum = (a: number, b: number) => a + b;

runAllBenchmarks()
  .finally(async () => {
    await Promise.all([sql.end(), ...Array.from(contexts.values(), (ctx) => ctx.shutdown?.())]);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
